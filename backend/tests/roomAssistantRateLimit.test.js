// Test giới hạn số lần hỏi trợ lý tìm phòng (UC-23): ASSISTANT_RATE_LIMIT câu hỏi mỗi giờ cho mỗi IP.
// Đặt ngưỡng thấp TRƯỚC khi nạp app (Jest nạp lại module riêng cho từng file). Không gọi AI:
// trợ lý tắt (không có key) nên mỗi câu hỏi hợp lệ nhận 503, nhưng vẫn bị tính vào giới hạn.
process.env.ASSISTANT_RATE_LIMIT = '2';

const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

afterAll(async () => {
  await prisma.$disconnect();
});

it('quá ASSISTANT_RATE_LIMIT lần trong 1 giờ: 429 kèm lời nhắc dùng bộ lọc', async () => {
  for (let i = 0; i < 2; i += 1) {
    const res = await request(app).post('/api/assistant/room-search').send({ message: 'phòng dưới 3 triệu' });
    assert.equal(res.status, 503);
  }
  const res = await request(app).post('/api/assistant/room-search').send({ message: 'phòng dưới 3 triệu' });
  assert.equal(res.status, 429);
  assert.match(res.body.message, /hỏi trợ lý quá nhiều lần/);
});
