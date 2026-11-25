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

  getTransporter() {
    if (!this.transporter) {
      const port = Number(process.env.SMTP_PORT) || 465;
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
    }
    return this.transporter;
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

// Giờ Việt Nam cho nội dung thư (máy chủ có thể chạy ở múi giờ khác)
function formatVietnamTime(date) {
  return date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

module.exports = new MailService();
