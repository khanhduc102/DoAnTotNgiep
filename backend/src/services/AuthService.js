const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/UserRepository');
const mailService = require('./MailService');
const passwordFingerprint = require('../utils/passwordFingerprint');
const AppError = require('../utils/AppError');
const toPublicUser = require('../utils/publicUser');
const { fullNameError, phoneError } = require('../utils/validators');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGISTER_ROLES = ['TENANT', 'OWNER'];
const PASSWORD_MIN_LENGTH = 8;
const SALT_ROUNDS = 10;
const RESET_TOKEN_MINUTES = 15;
const RESET_PURPOSE = 'password-reset';
const INVALID_RESET_LINK = 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn';

// Nghiệp vụ đăng ký, đăng nhập, quên mật khẩu (sơ đồ lớp UC-01, UC-02, UC-17)
class AuthService {
  constructor(userRepo, mailer) {
    this.userRepository = userRepo;
    this.mailService = mailer;
  }

  // Gom lỗi của mọi trường; có lỗi thì ném AppError 400 kèm errors theo từng trường
  validateRegistration(data) {
    const { fullName, email, password, phone, role } = data;
    const errors = {};
    const nameError = fullNameError(fullName);
    if (nameError) errors.fullName = nameError;
    if (!email || !EMAIL_REGEX.test(email.trim())) errors.email = 'Email không hợp lệ';
    if (!password || password.length < PASSWORD_MIN_LENGTH) {
      errors.password = `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự`;
    }
    const phoneErr = phoneError(phone);
    if (phoneErr) errors.phone = phoneErr;
    if (!REGISTER_ROLES.includes(role)) errors.role = 'Vai trò chỉ được là Người thuê hoặc Người cho thuê';

    const messages = Object.values(errors);
    // message là lỗi đầu tiên, để client chỉ đọc message vẫn hiểu được
    if (messages.length > 0) throw new AppError(400, messages[0], errors);
    return true;
  }

  hashPassword(password) {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  verifyPassword(plain, hash) {
    return bcrypt.compare(plain, hash);
  }

  // Payload: id, role và dấu vân tay mật khẩu (pwd) để token tự hết hiệu lực khi đổi mật khẩu;
  // bí mật và thời hạn lấy từ .env (kiểm tra ở config/env.js)
  generateToken(user) {
    return jwt.sign({ id: user.id, role: user.role, pwd: passwordFingerprint(user.password) }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN,
    });
  }

  // UC-01: tạo tài khoản mới và trả về phiên đăng nhập
  async createUser(data) {
    const body = data || {};
    // Chỉ nhận chuỗi, tránh lỗi khi client gửi sai kiểu dữ liệu
    const input = {};
    for (const key of ['fullName', 'email', 'password', 'phone', 'role']) {
      input[key] = typeof body[key] === 'string' ? body[key] : undefined;
    }
    this.validateRegistration(input);

    const email = input.email.trim().toLowerCase();
    const existing = await this.userRepository.findByEmail(email);
    if (existing) throw new AppError(409, 'Email đã được sử dụng', { email: 'Email đã được sử dụng' });

    const user = await this.userRepository.create({
      fullName: input.fullName.trim(),
      email,
      password: await this.hashPassword(input.password),
      phone: input.phone.trim(),
      role: input.role,
    });
    return { token: this.generateToken(user), user: toPublicUser(user) };
  }

  // UC-02: kiểm tra email, mật khẩu, trạng thái khóa rồi tạo phiên đăng nhập
  async login(data) {
    const { email, password } = data || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      throw new AppError(400, 'Vui lòng nhập email và mật khẩu');
    }

    const user = await this.userRepository.findByEmail(email.trim().toLowerCase());
    // Dùng chung một thông báo để không lộ email nào đã đăng ký
    if (!user || !(await this.verifyPassword(password, user.password))) {
      throw new AppError(401, 'Email hoặc mật khẩu không đúng');
    }
    if (user.status === 'LOCKED') throw new AppError(403, 'Tài khoản đã bị khóa');

    return { token: this.generateToken(user), user: toPublicUser(user) };
  }

  // ---- UC-17 Quên mật khẩu ----

  // Địa chỉ trang web để ghép liên kết trong thư: địa chỉ đầu tiên trong CLIENT_URL
  appUrl() {
    const first = (process.env.CLIENT_URL || '').split(',')[0].trim();
    return (first || 'http://localhost:5173').replace(/\/+$/, '');
  }

  // Token đặt lại ký bằng JWT_SECRET + hash mật khẩu hiện tại: đổi mật khẩu xong thì token tự hết hiệu lực
  // (dùng 1 lần) mà không cần bảng lưu token
  resetSecret(user) {
    return `${process.env.JWT_SECRET}:${user.password}`;
  }

  createResetToken(user) {
    return jwt.sign({ id: user.id, purpose: RESET_PURPOSE }, this.resetSecret(user), { expiresIn: `${RESET_TOKEN_MINUTES}m` });
  }

  // Gửi thư chứa liên kết đặt lại. Luôn trả cùng một thông báo dù email có tồn tại hay không (không lộ
  // email nào đã đăng ký). Tài khoản bị khóa không được gửi thư. Lỗi gửi thư chỉ ghi log, không báo cho client.
  async requestPasswordReset(data) {
    const { email } = data || {};
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', { email: 'Vui lòng nhập email hợp lệ' });
    }
    const user = await this.userRepository.findByEmail(email.trim().toLowerCase());
    if (user && user.status === 'ACTIVE') {
      const link = `${this.appUrl()}/reset-password?token=${this.createResetToken(user)}`;
      try {
        await this.mailService.sendPasswordReset(user, link, RESET_TOKEN_MINUTES);
      } catch (err) {
        console.error(`[Mail] Gửi thư đặt lại mật khẩu thất bại: ${err.name} ${err.code ?? ''}`);
      }
    }
    return `Nếu email này đã đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu (hiệu lực ${RESET_TOKEN_MINUTES} phút). Vui lòng kiểm tra hộp thư, kể cả mục Thư rác.`;
  }

  // Đặt mật khẩu mới từ liên kết trong thư. Token sai, hết hạn hoặc đã dùng -> 400 (errors.token).
  // Đổi xong, mọi phiên đăng nhập cũ bị đăng xuất (dấu vân tay mật khẩu trong token đăng nhập không còn khớp).
  async resetPassword(data) {
    const { token, password } = data || {};
    const errors = {};
    if (typeof token !== 'string' || !token) errors.token = INVALID_RESET_LINK;
    if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
      errors.password = `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự`;
    }
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);

    const invalid = () => new AppError(400, INVALID_RESET_LINK, { token: INVALID_RESET_LINK });
    const claimed = jwt.decode(token);
    if (!claimed || !Number.isInteger(claimed.id)) throw invalid();
    const user = await this.userRepository.findById(claimed.id);
    if (!user) throw invalid();
    let payload;
    try {
      payload = jwt.verify(token, this.resetSecret(user));
    } catch {
      throw invalid();
    }
    if (payload.purpose !== RESET_PURPOSE) throw invalid();

    // Chỉ đổi khi mật khẩu vẫn là mật khẩu lúc tạo token: hai lần bấm cùng lúc chỉ một lần thành công
    const updated = await this.userRepository.updatePassword(user.id, user.password, await this.hashPassword(password));
    if (updated === 0) throw invalid();
    return 'Đổi mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.';
  }
}

module.exports = new AuthService(userRepository, mailService);
