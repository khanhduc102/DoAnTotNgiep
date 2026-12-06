const checkEnv = require('./config/env');

checkEnv();

const app = require('./app');
const mailService = require('./services/MailService');
const claudeClient = require('./services/ClaudeClient');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`DUCHOME API đang chạy tại http://localhost:${PORT}/api`);
  // Báo ngay thư quên mật khẩu có gửi được không; lỗi cấu hình thư không làm dừng server
  mailService.startupReport().catch((err) => console.error(`[Mail] Không kiểm tra được cấu hình thư: ${err.message}`));
  // Báo trợ lý tìm phòng (UC-23) đang bật hay tắt
  claudeClient.startupReport();
});
