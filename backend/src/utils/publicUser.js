const { toDay } = require('./dates');

// Bỏ mật khẩu trước khi trả user về client; ngày sinh dạng "YYYY-MM-DD";
// thói quen sinh hoạt (nếu đã lấy kèm) thành mảng mã, vd ['NON_SMOKER', 'COOKS']
function toPublicUser(user) {
  const { password, habits, ...rest } = user;
  if ('birthDate' in rest) rest.birthDate = toDay(rest.birthDate);
  if (habits) rest.habits = habits.map((item) => item.habit);
  return rest;
}

module.exports = toPublicUser;
