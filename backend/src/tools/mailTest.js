// Gửi một thư thử để kiểm tra cấu hình SMTP (không cần database).
//   máy cá nhân:  npm run mail:test -- tengmail@gmail.com
//   Docker / VPS: docker compose exec backend npm run mail:test -- tengmail@gmail.com
const mailService = require('../services/MailService');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function main() {
  const to = (process.argv[2] || '').trim();
  if (!EMAIL_REGEX.test(to)) {
    console.error('Cách dùng: npm run mail:test -- <email nhận thư thử>');
    return 1;
  }
  const check = await mailService.verify();
  if (check.mode !== 'smtp') {
    console.error('Chưa cấu hình SMTP (SMTP_HOST trống) nên hệ thống không gửi thư nào. Điền SMTP_* theo README mục 4.1 rồi chạy lại.');
    return 1;
  }
  if (!check.ok) {
    console.error(`Không dùng được máy chủ thư ${process.env.SMTP_HOST}:${mailService.port()}: ${check.error}`);
    return 1;
  }
  try {
    await mailService.send({
      to,
      subject: 'DUCHOME - Thư thử cấu hình gửi email',
      text: 'Nếu bạn đọc được thư này, chức năng gửi email (quên mật khẩu, báo đổi mật khẩu) của DUCHOME đã hoạt động.',
      logLine: '',
    });
  } catch (err) {
    console.error(`Gửi thư thử thất bại: ${mailService.describeError(err)}`);
    return 1;
  }
  console.log(`Đã gửi thư thử tới ${to}. Kiểm tra Hộp thư đến, kể cả mục Thư rác.`);
  return 0;
}

main().then((code) => process.exit(code));
