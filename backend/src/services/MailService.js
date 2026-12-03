const nodemailer = require('nodemailer');

// Gửi email (UC-17 Quên mật khẩu, UC-22 báo đổi mật khẩu). Chọn cách gửi theo biến môi trường:
//  - SMTP_HOST có giá trị: gửi thật qua SMTP (vd Gmail: smtp.gmail.com, cổng 465, SMTP_PASS là App Password)
//  - MAIL_TRANSPORT=memory: không gửi, giữ thư trong bộ nhớ (bộ kiểm thử đọc this.outbox)
//  - còn lại (chưa cấu hình SMTP): không gửi, in nội dung chính ra log server để vẫn thử được khi phát triển
class MailService {
  constructor() {
    this.transporter = null;
    this.outbox = [];
  }

  mode() {
    if (process.env.MAIL_TRANSPORT === 'memory') return 'memory';
    return process.env.SMTP_HOST ? 'smtp' : 'log';
  }

  port() {
    return Number(process.env.SMTP_PORT) || 465;
  }

  // Google hiển thị App Password thành 4 nhóm cách nhau dấu cách; Gmail cần chuỗi liền nên bỏ dấu cách
  password() {
    const pass = process.env.SMTP_PASS || '';
    return /gmail\.com$/i.test(process.env.SMTP_HOST || '') ? pass.replace(/\s+/g, '') : pass;
  }

  getTransporter() {
    if (!this.transporter) {
      const port = this.port();
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: this.password() },
        // Không treo lâu khi mạng hoặc VPS chặn cổng gửi thư
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
      });
    }
    return this.transporter;
  }

  // Mô tả lỗi gửi thư để ghi log: mã lỗi, dòng đầu câu trả lời của máy chủ thư và gợi ý cách sửa.
  // Không bao giờ chứa mật khẩu.
  describeError(err) {
    const code = err?.code || err?.name || 'Error';
    const reply = String(err?.response || err?.message || '').split('\n')[0].trim().slice(0, 200);
    const hint = MAIL_ERROR_HINTS[code] || (err?.responseCode === 535 ? MAIL_ERROR_HINTS.EAUTH : '');
    return [code, reply, hint].filter(Boolean).join(' - ');
  }

  // Kiểm tra cấu hình gửi thư: chế độ smtp thì thử kết nối và đăng nhập máy chủ thư (không gửi thư nào).
  // Trả { mode, ok, error }.
  async verify() {
    const mode = this.mode();
    if (mode !== 'smtp') return { mode, ok: mode === 'memory', error: null };
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return { mode, ok: false, error: 'Thiếu SMTP_USER hoặc SMTP_PASS' };
    }
    try {
      await this.getTransporter().verify();
      return { mode, ok: true, error: null };
    } catch (err) {
      return { mode, ok: false, error: this.describeError(err) };
    }
  }

  // In một dòng về khả năng gửi thư khi server khởi động, để biết ngay thư quên mật khẩu có đi được không
  async startupReport() {
    const result = await this.verify();
    const target = `${process.env.SMTP_HOST}:${this.port()}`;
    if (result.mode === 'log') {
      console.warn('[Mail] Chưa cấu hình SMTP (SMTP_HOST trống): thư quên mật khẩu và thư báo đổi mật khẩu sẽ KHÔNG được gửi, liên kết chỉ in ra log này. Xem README mục 4.1.');
    } else if (result.mode === 'smtp' && result.ok) {
      console.info(`[Mail] Đã đăng nhập máy chủ thư ${target} bằng ${maskEmail(process.env.SMTP_USER)}, sẵn sàng gửi thư.`);
    } else if (result.mode === 'smtp') {
      console.error(`[Mail] Cấu hình SMTP ${target} chưa dùng được, thư sẽ không gửi đi: ${result.error}`);
    }
    return result;
  }

  async send({ to, subject, text, html, logLine }) {
    const mode = this.mode();
    if (mode === 'memory') {
      this.outbox.push({ to, subject, text, html });
      return;
    }
    if (mode === 'log') {
      console.info(`[Mail] Chưa cấu hình SMTP, không gửi thư tới ${to}. ${logLine}`);
      return;
    }
    await this.getTransporter().sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
  }

  // Thư đặt lại mật khẩu chứa liên kết có hạn dùng
  async sendPasswordReset(user, link, minutes) {
    const text = [
      `Xin chào ${user.fullName},`,
      '',
      'Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu tài khoản DUCHOME của bạn.',
      `Mở liên kết sau để đặt mật khẩu mới (hiệu lực ${minutes} phút, chỉ dùng được 1 lần):`,
      link,
      '',
      'Nếu bạn không yêu cầu, hãy bỏ qua thư này; mật khẩu hiện tại vẫn giữ nguyên.',
    ].join('\n');
    const html = `
      <p>Xin chào <strong>${escapeHtml(user.fullName)}</strong>,</p>
      <p>Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu tài khoản <strong>DUCHOME</strong> của bạn.</p>
      <p><a href="${link}" style="display:inline-block;padding:10px 16px;background:#1677ff;color:#fff;border-radius:6px;text-decoration:none">Đặt mật khẩu mới</a></p>
      <p>Liên kết có hiệu lực ${minutes} phút và chỉ dùng được 1 lần.</p>
      <p style="color:#8c8c8c">Nếu bạn không yêu cầu, hãy bỏ qua thư này; mật khẩu hiện tại vẫn giữ nguyên.</p>`;
    await this.send({
      to: user.email,
      subject: 'DUCHOME - Đặt lại mật khẩu',
      text,
      html,
      logLine: `Liên kết đặt lại mật khẩu: ${link}`,
    });
  }

  // UC-22: thư báo mật khẩu vừa được đổi; nếu không phải chủ tài khoản đổi thì dùng Quên mật khẩu ngay
  async sendPasswordChanged(user, forgotLink, at = new Date()) {
    const when = formatVietnamTime(at);
    const text = [
      `Xin chào ${user.fullName},`,
      '',
      `Mật khẩu tài khoản DUCHOME của bạn vừa được đổi lúc ${when}. Các thiết bị khác đã được đăng xuất.`,
      '',
      'Nếu không phải bạn đổi, hãy đặt lại mật khẩu ngay tại:',
      forgotLink,
    ].join('\n');
    const html = `
      <p>Xin chào <strong>${escapeHtml(user.fullName)}</strong>,</p>
      <p>Mật khẩu tài khoản <strong>DUCHOME</strong> của bạn vừa được đổi lúc ${escapeHtml(when)}. Các thiết bị khác đã được đăng xuất.</p>
      <p>Nếu không phải bạn đổi, hãy <a href="${forgotLink}">đặt lại mật khẩu ngay</a>.</p>`;
    await this.send({
      to: user.email,
      subject: 'DUCHOME - Mật khẩu đã được đổi',
      text,
      html,
      logLine: `Báo đổi mật khẩu lúc ${when}`,
    });
  }
}

// Gợi ý theo mã lỗi thường gặp của nodemailer
const MAIL_ERROR_HINTS = {
  EAUTH: 'Sai SMTP_USER hoặc SMTP_PASS; Gmail phải dùng App Password 16 ký tự (bật Xác minh 2 bước), không dùng mật khẩu đăng nhập Gmail',
  ETIMEDOUT: 'Không kết nối được tới cổng này (mạng hoặc nhà cung cấp VPS chặn); thử SMTP_PORT=587 hoặc hỏi nhà cung cấp mở cổng',
  ECONNECTION: 'Không kết nối được tới máy chủ thư; kiểm tra SMTP_HOST, SMTP_PORT và tường lửa',
  ESOCKET: 'Lỗi kết nối hoặc TLS; với Gmail dùng cổng 465 hoặc 587',
  ECONNREFUSED: 'Máy chủ thư từ chối kết nối; kiểm tra SMTP_HOST, SMTP_PORT',
  EDNS: 'Không tìm thấy máy chủ thư; kiểm tra SMTP_HOST',
  ENOTFOUND: 'Không tìm thấy máy chủ thư; kiểm tra SMTP_HOST',
  EENVELOPE: 'Địa chỉ người gửi hoặc người nhận không hợp lệ; kiểm tra MAIL_FROM',
};

// Che bớt email trong log: tengmail@gmail.com -> te***@gmail.com
function maskEmail(email) {
  const [name, domain] = String(email || '').split('@');
  if (!domain) return '***';
  return `${name.slice(0, 2)}***@${domain}`;
}

// Giờ Việt Nam cho nội dung thư (máy chủ có thể chạy ở múi giờ khác)
function formatVietnamTime(date) {
  return date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

module.exports = new MailService();
module.exports.MailService = MailService;
