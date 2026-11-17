const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/UserRepository');
const AppError = require('../utils/AppError');
const toPublicUser = require('../utils/publicUser');
const { fullNameError, phoneError } = require('../utils/validators');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGISTER_ROLES = ['TENANT', 'OWNER'];
const PASSWORD_MIN_LENGTH = 8;
const SALT_ROUNDS = 10;

// Nghiệp vụ đăng ký, đăng nhập (sơ đồ lớp UC-01, UC-02)
class AuthService {
  constructor(userRepo) {
    this.userRepository = userRepo;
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

  // Payload chỉ gồm id và role; bí mật và thời hạn lấy từ .env (kiểm tra ở config/env.js)
  generateToken(user) {
    return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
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
}

module.exports = new AuthService(userRepository);
