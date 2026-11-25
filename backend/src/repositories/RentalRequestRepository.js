const prisma = require('../config/prisma');
const { withDeadlockRetry } = require('../utils/transactionRetry');

const PROPERTY_SUMMARY = { id: true, name: true, address: true, ward: true, district: true, province: true };

// Phòng rút gọn đi kèm yêu cầu: ảnh bìa và nhà trọ
const ROOM_SUMMARY = {
  include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 }, property: { select: PROPERTY_SUMMARY } },
};

// Yêu cầu chủ trọ nhận được: thêm thông tin liên hệ và hồ sơ người thuê (không có mật khẩu, ngày sinh chỉ để tính tuổi)
const RECEIVED_INCLUDE = {
  room: ROOM_SUMMARY,
  tenant: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      email: true,
      gender: true,
      birthDate: true,
      bio: true,
      occupation: true,
      habits: { select: { habit: true }, orderBy: { habit: 'asc' } },
    },
  },
};

// Một yêu cầu kèm phòng (có id chủ trọ để kiểm tra quyền) và trạng thái tài khoản người thuê
const DETAIL_INCLUDE = {
  room: {
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      property: { select: { ...PROPERTY_SUMMARY, ownerId: true } },
    },
  },
  tenant: { select: { id: true, status: true } },
};

// Điều kiện lọc chung: trạng thái, phòng (bỏ trống = không lọc)
function listWhere(base, { status, roomId }) {
  return { ...base, ...(status && { status }), ...(roomId && { roomId }) };
}

// Truy cập bảng rental_requests (sơ đồ lớp UC-03, UC-04, UC-13; danh sách nhận được và hủy là phần bổ sung).
// Theo sơ đồ UC-04, việc tạo hợp đồng (createContract) và đổi phòng sang đã thuê cũng nằm ở đây
// để dùng chung một transaction.
class RentalRequestRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Chạy work trong một transaction có khóa dòng phòng (SELECT ... FOR UPDATE):
  // các lệnh gửi yêu cầu / duyệt yêu cầu của cùng một phòng sẽ xếp hàng chờ nhau.
  // work nhận một RentalRequestRepository dùng chung transaction đó; work ném lỗi thì mọi thay đổi bị hủy (rollback).
  // MySQL báo deadlock thì chạy lại cả transaction (tối đa 3 lần).
  withRoomLock(roomId, work) {
    return withDeadlockRetry(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM rooms WHERE id = ${roomId} FOR UPDATE`;
        return work(new RentalRequestRepository(tx));
      }),
    );
  }

  // Phòng kèm chủ trọ (trạng thái tài khoản) và tin đã duyệt, để kiểm tra phòng có đang cho thuê công khai
  findRoomById(roomId) {
    return this.prisma.room.findUnique({
      where: { id: roomId },
      include: {
        property: { select: { ownerId: true, owner: { select: { status: true } } } },
        posts: { where: { status: 'APPROVED' }, select: { id: true }, take: 1 },
      },
    });
  }

  // Yêu cầu đang chờ của người thuê này cho phòng này
  findPending(roomId, tenantId) {
    return this.prisma.rentalRequest.findFirst({ where: { roomId, tenantId, status: 'PENDING' } });
  }

  create(data) {
    return this.prisma.rentalRequest.create({ data, include: { room: ROOM_SUMMARY } });
  }

  // UC-13: yêu cầu của người thuê, mới nhất trước
  findByTenant(tenantId, { status, roomId, skip, take }) {
    return this.prisma.rentalRequest.findMany({
      where: listWhere({ tenantId }, { status, roomId }),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
      include: { room: ROOM_SUMMARY },
    });
  }

  countByTenant(tenantId, { status, roomId }) {
    return this.prisma.rentalRequest.count({ where: listWhere({ tenantId }, { status, roomId }) });
  }

  // Yêu cầu gửi đến các phòng thuộc nhà trọ của chủ trọ, mới nhất trước
  findByOwner(ownerId, { status, skip, take }) {
    return this.prisma.rentalRequest.findMany({
      where: listWhere({ room: { property: { ownerId } } }, { status }),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
      include: RECEIVED_INCLUDE,
    });
  }

  countByOwner(ownerId, { status }) {
    return this.prisma.rentalRequest.count({ where: listWhere({ room: { property: { ownerId } } }, { status }) });
  }

  // Yêu cầu kèm phòng (id chủ trọ) và trạng thái người thuê
  findById(id) {
    return this.prisma.rentalRequest.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  }

  // UC-04: đổi trạng thái chỉ khi yêu cầu vẫn đang chờ (UPDATE ... WHERE status = 'PENDING').
  // Hai lệnh xử lý cùng lúc thì chỉ một lệnh khớp điều kiện. Trả về số dòng đã đổi (0 hoặc 1).
  async updateStatus(id, data) {
    const { count } = await this.prisma.rentalRequest.updateMany({ where: { id, status: 'PENDING' }, data });
    return count;
  }

  // Xóa yêu cầu chỉ khi vẫn đang chờ (câu DELETE ... WHERE status = 'PENDING'). Trả về số dòng đã xóa (0 hoặc 1).
  async deletePending(id) {
    const { count } = await this.prisma.rentalRequest.deleteMany({ where: { id, status: 'PENDING' } });
    return count;
  }

  countActiveContracts(roomId) {
    return this.prisma.contract.count({ where: { roomId, status: 'ACTIVE' } });
  }

  // Mã hợp đồng lớn nhất có tiền tố này (vd "HD-202611-"); mã dài hơn là số lớn hơn (0999 < 1000 < 10000)
  async findLastContractCode(prefix) {
    const rows = await this.prisma.$queryRaw`
      SELECT code FROM contracts WHERE code LIKE ${`${prefix}%`} ORDER BY CHAR_LENGTH(code) DESC, code DESC LIMIT 1`;
    return rows[0]?.code ?? null;
  }

  // UC-04: tạo hợp đồng khi duyệt yêu cầu
  createContract(data) {
    return this.prisma.contract.create({ data });
  }

  markRoomRented(roomId) {
    return this.prisma.room.update({ where: { id: roomId }, data: { status: 'RENTED' } });
  }

  // Các yêu cầu đang chờ khác của phòng: tự từ chối khi phòng đã có người thuê. Trả về số yêu cầu đã đổi.
  async rejectOtherPending(roomId, exceptId, data) {
    const { count } = await this.prisma.rentalRequest.updateMany({
      where: { roomId, status: 'PENDING', id: { not: exceptId } },
      data: { ...data, status: 'REJECTED' },
    });
    return count;
  }

  // Hợp đồng mới nhất của từng cặp (phòng, người thuê): Map "roomId|tenantId" -> { id, code }
  async findContracts(pairs) {
    if (pairs.length === 0) return new Map();
    const contracts = await this.prisma.contract.findMany({
      where: { OR: pairs.map(({ roomId, tenantId }) => ({ roomId, tenantId })) },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, code: true, roomId: true, tenantId: true },
    });
    // Sắp tăng dần nên hợp đồng mới hơn ghi đè hợp đồng cũ của cùng cặp
    return new Map(contracts.map((c) => [`${c.roomId}|${c.tenantId}`, { id: c.id, code: c.code }]));
  }
}

module.exports = new RentalRequestRepository(prisma);
