// Thử lại transaction khi MySQL báo deadlock hoặc hết thời gian chờ khóa.
// Khi nhiều transaction cùng khóa dữ liệu, MySQL chọn hủy một transaction (rollback toàn bộ) và
// khuyến nghị ứng dụng chạy lại. Lỗi nghiệp vụ (AppError) hay lỗi khác thì không thử lại.
const DEADLOCK_ATTEMPTS = 3;
// Mã lỗi MySQL: 1213 deadlock, 1205 hết thời gian chờ khóa
const MYSQL_LOCK_ERRORS = ['1213', '1205'];

function isDeadlock(err) {
  // P2034: Prisma báo "write conflict or deadlock" trong transaction
  if (err?.code === 'P2034') return true;
  // P2010: câu lệnh raw (vd SELECT ... FOR UPDATE) lỗi, mã MySQL nằm trong meta.code
  return err?.code === 'P2010' && MYSQL_LOCK_ERRORS.includes(String(err.meta?.code));
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Chạy runTransaction(); gặp deadlock thì chờ một chút (tăng dần, có ngẫu nhiên để các bên không đụng lại ngay)
// rồi chạy lại, tối đa `attempts` lần. Mỗi lần chạy là một transaction mới vì lần trước đã bị rollback.
async function withDeadlockRetry(runTransaction, { attempts = DEADLOCK_ATTEMPTS, delayMs = 30 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await runTransaction();
    } catch (err) {
      if (!isDeadlock(err) || attempt >= attempts) throw err;
      await wait(delayMs * attempt + Math.floor(Math.random() * delayMs));
    }
  }
}

module.exports = { withDeadlockRetry, isDeadlock };
