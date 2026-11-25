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

// Hồ sơ kèm thói quen sinh hoạt (UC-10)
const PROFILE_INCLUDE = { habits: { select: { habit: true }, orderBy: { habit: 'asc' } } };

// Nhu cầu thuê kèm id các tiện ích cần
const PREFERENCE_INCLUDE = { amenities: { select: { amenityId: true }, orderBy: { amenityId: 'asc' } } };

// Điều kiện lọc danh sách tài khoản: vai trò, trạng thái, từ khóa trong email hoặc họ tên
function listWhere({ role, status, q }) {
  const where = {};
  if (role) where.role = role;
  if (status) where.status = status;
  if (q) where.OR = [{ email: { contains: q } }, { fullName: { contains: q } }];
  return where;
}

// Truy cập bảng users, user_habits, tenant_preferences (sơ đồ lớp UC-01, UC-02, UC-08, UC-10)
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

  // UC-10: hồ sơ kèm thói quen sinh hoạt
  findProfile(id) {
    return this.prisma.user.findUnique({ where: { id }, include: PROFILE_INCLUDE });
  }

  // UC-10: cập nhật hồ sơ; habits khác undefined thì thay toàn bộ thói quen sinh hoạt (cùng một transaction)
  updateProfile(id, data, habits) {
    return this.prisma.$transaction(async (tx) => {
      if (habits !== undefined) {
        await tx.userHabit.deleteMany({ where: { userId: id } });
        if (habits.length > 0) await tx.userHabit.createMany({ data: habits.map((habit) => ({ userId: id, habit })) });
      }
      return tx.user.update({ where: { id }, data, include: PROFILE_INCLUDE });
    });
  }

  // Nhu cầu thuê của người thuê (null nếu chưa lưu lần nào)
  findPreference(userId) {
    return this.prisma.tenantPreference.findUnique({ where: { userId }, include: PREFERENCE_INCLUDE });
  }

  // Tạo hoặc thay nhu cầu thuê cùng danh sách tiện ích cần
  savePreference(userId, data, amenityIds) {
    return this.prisma.$transaction(async (tx) => {
      const preference = await tx.tenantPreference.upsert({ where: { userId }, create: { ...data, userId }, update: data });
      await tx.tenantPreferenceAmenity.deleteMany({ where: { preferenceId: preference.id } });
      if (amenityIds.length > 0) {
        await tx.tenantPreferenceAmenity.createMany({
          data: amenityIds.map((amenityId) => ({ preferenceId: preference.id, amenityId })),
        });
      }
      return tx.tenantPreference.findUnique({ where: { id: preference.id }, include: PREFERENCE_INCLUDE });
    });
  }

  // Trong danh sách id tiện ích, trả về các id có thật
  async findAmenityIds(ids) {
    if (ids.length === 0) return [];
    const amenities = await this.prisma.amenity.findMany({ where: { id: { in: ids } }, select: { id: true } });
    return amenities.map((amenity) => amenity.id);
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
