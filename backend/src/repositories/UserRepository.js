const prisma = require('../config/prisma');

// Các cột hiện trong bảng quản lý tài khoản (UC-08), không có mật khẩu
const LIST_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatar: true,
  role: true,
  status: true,
  createdAt: true,
};

// Điều kiện lọc danh sách tài khoản: vai trò, trạng thái, từ khóa trong email hoặc họ tên
function listWhere({ role, status, q }) {
  const where = {};
  if (role) where.role = role;
  if (status) where.status = status;
  if (q) where.OR = [{ email: { contains: q } }, { fullName: { contains: q } }];
  return where;
}

// Truy cập bảng users (sơ đồ lớp UC-01, UC-02, UC-08, UC-10)
class UserRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  findByEmail(email) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  create(data) {
    return this.prisma.user.create({ data });
  }

  update(id, data) {
    return this.prisma.user.update({ where: { id }, data });
  }

  // UC-17: đổi mật khẩu chỉ khi hash hiện tại vẫn là currentHash (cập nhật có điều kiện); trả về số dòng đã đổi
  async updatePassword(id, currentHash, newHash) {
    const result = await this.prisma.user.updateMany({ where: { id, password: currentHash }, data: { password: newHash } });
    return result.count;
  }

  // UC-08: danh sách tài khoản, mới tạo trước
  findAll(filter, { skip, take }) {
    return this.prisma.user.findMany({
      where: listWhere(filter),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
      select: LIST_SELECT,
    });
  }

  countAll(filter) {
    return this.prisma.user.count({ where: listWhere(filter) });
  }

  // UC-08: chỉ đổi khi trạng thái hiện tại đúng fromStatus, nên hai Admin bấm cùng lúc
  // thì chỉ một người thành công. Trả về true nếu đã đổi.
  async updateStatus(id, fromStatus, toStatus) {
    const result = await this.prisma.user.updateMany({ where: { id, status: fromStatus }, data: { status: toStatus } });
    return result.count === 1;
  }
}

module.exports = new UserRepository(prisma);
