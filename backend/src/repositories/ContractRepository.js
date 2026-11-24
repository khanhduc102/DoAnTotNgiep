const prisma = require('../config/prisma');
const { withDeadlockRetry } = require('../utils/transactionRetry');

// Mới nhất trước theo năm, tháng
const LATEST_FIRST = [{ year: 'desc' }, { month: 'desc' }];

// Hợp đồng kèm phòng (ảnh bìa: ảnh đầu tiên), nhà trọ (đơn giá điện nước, phí dịch vụ), người thuê và chủ trọ
// (chỉ tên, số điện thoại)
const DETAIL_INCLUDE = {
  room: {
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
      property: { include: { serviceFees: { orderBy: { id: 'asc' } } } },
    },
  },
  tenant: { select: { id: true, fullName: true, phone: true } },
  owner: { select: { id: true, fullName: true, phone: true } },
};

// Hóa đơn trong danh sách của người thuê: kèm mã hợp đồng, phòng, nhà trọ
const INVOICE_LIST_INCLUDE = {
  contract: {
    select: { id: true, code: true, room: { select: { id: true, code: true, property: { select: { id: true, name: true } } } } },
  },
};

// Hóa đơn thuộc hợp đồng của người thuê, lọc theo trạng thái, năm, hợp đồng (bỏ trống = không lọc)
function tenantInvoiceWhere(tenantId, { status, year, contractId }) {
  return {
    contract: { tenantId, ...(contractId && { id: contractId }) },
    ...(status && { status }),
    ...(year && { year }),
  };
}

// Truy cập bảng contracts (UC-05: hợp đồng hiệu lực của chủ trọ; UC-14: hợp đồng và hóa đơn của người thuê)
class ContractRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Hợp đồng ACTIVE của chủ trọ kèm phòng, nhà trọ (đơn giá điện nước, phí dịch vụ), người thuê,
  // chỉ số điện nước và hóa đơn gần nhất
  findActiveByOwner(ownerId) {
    return this.prisma.contract.findMany({
      where: { ownerId, status: 'ACTIVE' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        room: { include: { property: { include: { serviceFees: { orderBy: { id: 'asc' } } } } } },
        tenant: { select: { id: true, fullName: true, phone: true } },
        meterReadings: { orderBy: LATEST_FIRST, take: 1 },
        invoices: { orderBy: LATEST_FIRST, take: 1 },
      },
    });
  }

  // UC-14: hợp đồng của người thuê (mọi trạng thái), mới nhất trước
  findByTenant(tenantId) {
    return this.prisma.contract.findMany({
      where: { tenantId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: DETAIL_INCLUDE,
    });
  }

  // Hợp đồng của chủ trọ (mọi trạng thái), mới nhất trước
  findByOwner(ownerId) {
    return this.prisma.contract.findMany({
      where: { ownerId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: DETAIL_INCLUDE,
    });
  }

  // Hợp đồng theo id chỉ khi người dùng là người thuê hoặc chủ trọ của hợp đồng; người khác -> null (như không tồn tại)
  findAccessibleById(id, userId) {
    return this.prisma.contract.findFirst({
      where: { id, OR: [{ tenantId: userId }, { ownerId: userId }] },
      include: DETAIL_INCLUDE,
    });
  }

  // UC-18: chạy work(repo) trong MỘT transaction, khóa dòng hợp đồng trước (SELECT ... FOR UPDATE)
  // để hai bên cùng bấm "Kết thúc" một lúc thì chỉ một bên thành công
  withContractLock(contractId, work) {
    return withDeadlockRetry(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM contracts WHERE id = ${contractId} FOR UPDATE`;
        return work(new ContractRepository(tx));
      }),
    );
  }

  // UC-18: ACTIVE -> TERMINATED (chỉ khi còn ACTIVE); trả về số dòng đã đổi (0 = đã kết thúc trước đó)
  async terminate(id, { note, terminatedAt }) {
    const { count } = await this.prisma.contract.updateMany({
      where: { id, status: 'ACTIVE' },
      data: { status: 'TERMINATED', note, terminatedAt },
    });
    return count;
  }

  // UC-18: phòng về "còn trống" nếu không còn hợp đồng hiệu lực nào khác
  async releaseRoomIfFree(roomId) {
    const active = await this.prisma.contract.count({ where: { roomId, status: 'ACTIVE' } });
    if (active === 0) await this.prisma.room.update({ where: { id: roomId }, data: { status: 'AVAILABLE' } });
  }

  // Số hóa đơn và tổng tiền chưa thanh toán của từng hợp đồng: Map contractId -> { unpaidCount, unpaidAmount }
  async sumUnpaidByContract(contractIds) {
    if (contractIds.length === 0) return new Map();
    const groups = await this.prisma.invoice.groupBy({
      by: ['contractId'],
      where: { contractId: { in: contractIds }, status: 'UNPAID' },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
    return new Map(groups.map((g) => [g.contractId, { unpaidCount: g._count._all, unpaidAmount: g._sum.totalAmount ?? 0 }]));
  }

  // UC-14: hóa đơn của người thuê, tháng mới nhất trước
  findInvoices(tenantId, filter, { skip, take }) {
    return this.prisma.invoice.findMany({
      where: tenantInvoiceWhere(tenantId, filter),
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
      skip,
      take,
      include: INVOICE_LIST_INCLUDE,
    });
  }

  countInvoices(tenantId, filter) {
    return this.prisma.invoice.count({ where: tenantInvoiceWhere(tenantId, filter) });
  }

  // Tổng tiền đã trả / còn nợ theo bộ lọc (bỏ lọc trạng thái để "tổng nợ" luôn là tổng các hóa đơn chưa thanh toán)
  async sumInvoices(tenantId, filter) {
    const groups = await this.prisma.invoice.groupBy({
      by: ['status'],
      where: tenantInvoiceWhere(tenantId, { ...filter, status: undefined }),
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
    const of = (status) => groups.find((g) => g.status === status);
    return {
      count: groups.reduce((sum, g) => sum + g._count._all, 0),
      paidAmount: of('PAID')?._sum.totalAmount ?? 0,
      unpaidAmount: of('UNPAID')?._sum.totalAmount ?? 0,
      unpaidCount: of('UNPAID')?._count._all ?? 0,
    };
  }
}

module.exports = new ContractRepository(prisma);
