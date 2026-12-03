// Test cấu hình gửi thư (MailService): chế độ gửi, kiểm tra kết nối SMTP, mô tả lỗi, cảnh báo khi khởi động.
// Không gửi thư thật: chế độ smtp chỉ thử kết nối tới một cổng đóng trên máy (127.0.0.1).
const assert = require('node:assert/strict');
const net = require('node:net');
const { MailService } = require('../src/services/MailService');

const KEYS = ['MAIL_TRANSPORT', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'];
let saved;

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
  for (const key of KEYS) delete process.env[key];
});

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  jest.restoreAllMocks();
});

// Một cổng chắc chắn đang đóng: mở rồi đóng ngay một server tạm
async function closedPort() {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

describe('Chế độ gửi thư', () => {
  test('SMTP_HOST trống -> chế độ log, verify báo chưa gửi được', async () => {
    const result = await new MailService().verify();
    assert.deepEqual(result, { mode: 'log', ok: false, error: null });
  });

  test('MAIL_TRANSPORT=memory -> giữ thư trong bộ nhớ', async () => {
    process.env.MAIL_TRANSPORT = 'memory';
    const mail = new MailService();
    assert.equal((await mail.verify()).ok, true);
    await mail.send({ to: 'a@test.duchome.local', subject: 's', text: 't' });
    assert.equal(mail.outbox.length, 1);
  });

  test('Có SMTP_HOST nhưng thiếu tài khoản -> báo thiếu SMTP_USER hoặc SMTP_PASS', async () => {
    process.env.SMTP_HOST = 'smtp.example.test';
    const result = await new MailService().verify();
    assert.equal(result.mode, 'smtp');
    assert.equal(result.ok, false);
    assert.match(result.error, /SMTP_USER hoặc SMTP_PASS/);
  });

  test('Máy chủ thư không kết nối được -> verify trả lỗi kèm gợi ý, không lộ mật khẩu', async () => {
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = String(await closedPort());
    process.env.SMTP_USER = 'nguoigui@test.duchome.local';
    process.env.SMTP_PASS = 'mat-khau-bi-mat-123';
    const result = await new MailService().verify();
    assert.equal(result.ok, false);
    assert.match(result.error, /ECONNREFUSED|ECONNECTION|ESOCKET/);
    assert.ok(!result.error.includes('mat-khau-bi-mat-123'));
  });
});

describe('App Password của Gmail', () => {
  test('Bỏ dấu cách trong App Password khi dùng smtp.gmail.com', () => {
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PASS = 'abcd efgh ijkl mnop';
    assert.equal(new MailService().password(), 'abcdefghijklmnop');
  });

  test('Máy chủ khác giữ nguyên mật khẩu', () => {
    process.env.SMTP_HOST = 'smtp.example.test';
    process.env.SMTP_PASS = 'a b';
    assert.equal(new MailService().password(), 'a b');
  });
});

describe('Mô tả lỗi gửi thư', () => {
  test('Sai đăng nhập (EAUTH): có mã lỗi, câu trả lời của máy chủ và gợi ý App Password', () => {
    const err = Object.assign(new Error('Invalid login'), {
      code: 'EAUTH',
      responseCode: 535,
      response: '535-5.7.8 Username and Password not accepted.\n535 5.7.8 https://support.google.com/mail',
    });
    const text = new MailService().describeError(err);
    assert.match(text, /^EAUTH - 535-5\.7\.8 Username and Password not accepted\./);
    assert.match(text, /App Password/);
    assert.ok(!text.includes('\n'));
  });

  test('Quá thời gian kết nối (ETIMEDOUT): gợi ý cổng bị chặn', () => {
    const text = new MailService().describeError(Object.assign(new Error('Connection timeout'), { code: 'ETIMEDOUT' }));
    assert.match(text, /ETIMEDOUT - Connection timeout - .*chặn/);
  });
});

describe('Báo cáo khi khởi động server', () => {
  test('Chưa cấu hình SMTP -> cảnh báo thư sẽ không được gửi', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await new MailService().startupReport();
    assert.equal(warn.mock.calls.length, 1);
    assert.match(warn.mock.calls[0][0], /KHÔNG được gửi/);
  });

  test('Cấu hình SMTP sai -> báo lỗi, không ném ngoại lệ', async () => {
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = String(await closedPort());
    process.env.SMTP_USER = 'nguoigui@test.duchome.local';
    process.env.SMTP_PASS = 'x';
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const result = await new MailService().startupReport();
    assert.equal(result.ok, false);
    assert.match(error.mock.calls[0][0], /chưa dùng được, thư sẽ không gửi đi/);
  });
});
