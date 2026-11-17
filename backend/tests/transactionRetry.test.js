// Test thử lại transaction khi MySQL báo deadlock (không cần database)
const assert = require('node:assert/strict');
const { withDeadlockRetry, isDeadlock } = require('../src/utils/transactionRetry');
const AppError = require('../src/utils/AppError');

// Lỗi giống Prisma: P2034 (deadlock trong transaction), P2010 + mã MySQL (câu lệnh raw)
const prismaError = (code, meta) => Object.assign(new Error('lỗi giả'), { code, meta });

describe('withDeadlockRetry', () => {
  it('nhận diện deadlock: P2034, P2010 mã 1213/1205; không nhận lỗi khác', () => {
    assert.equal(isDeadlock(prismaError('P2034')), true);
    assert.equal(isDeadlock(prismaError('P2010', { code: '1213' })), true);
    assert.equal(isDeadlock(prismaError('P2010', { code: '1205' })), true);
    assert.equal(isDeadlock(prismaError('P2010', { code: '1062' })), false);
    assert.equal(isDeadlock(prismaError('P2002')), false);
    assert.equal(isDeadlock(new AppError(409, 'Phòng đã có người thuê')), false);
  });

  it('deadlock 2 lần rồi thành công: chạy lại và trả kết quả lần thứ 3', async () => {
    let calls = 0;
    const result = await withDeadlockRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw prismaError('P2034');
        return 'ok';
      },
      { delayMs: 1 },
    );
    assert.equal(result, 'ok');
    assert.equal(calls, 3);
  });

  it('deadlock cả 3 lần: ném lỗi deadlock sau lần thứ 3', async () => {
    let calls = 0;
    await assert.rejects(
      withDeadlockRetry(
        async () => {
          calls += 1;
          throw prismaError('P2034');
        },
        { delayMs: 1 },
      ),
      (err) => err.code === 'P2034',
    );
    assert.equal(calls, 3);
  });

  it('lỗi nghiệp vụ hoặc trùng khóa: không chạy lại', async () => {
    for (const error of [new AppError(409, 'Yêu cầu đã được xử lý trước đó'), prismaError('P2002')]) {
      let calls = 0;
      await assert.rejects(
        withDeadlockRetry(async () => {
          calls += 1;
          throw error;
        }),
        (err) => err === error,
      );
      assert.equal(calls, 1);
    }
  });
});
