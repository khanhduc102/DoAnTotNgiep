const prisma = require('../config/prisma');
const { withDeadlockRetry } = require('../utils/transactionRetry');

// Mới nhất trước theo năm, tháng
const LATEST_FIRST = [{ year: 'desc' }, { month: 'desc' }];

// Hóa đơn kèm hợp đồng, phòng, nhà trọ và người thuê (để hiển thị và kiểm tra quyền)
const INVOICE_INCLUDE = {
  contract: {
    include: {
      room: { include: { property: { select: { id: true, name: true, address: true, ward: true, district: true, province: true } } } },
      tenant: { select: { id: true, fullName: true, phone: true } },
    },
  },
};

// Hóa đơn trong danh sách của chủ trọ: kèm mã hợp đồng, phòng, nhà trọ và người thuê
const LIST_INCLUDE = {
  contract: {
    select: {
      id: true,
      code: true,
      room: { select: { id: true, code: true, property: { select: { id: true, name: true } } } },
      tenant: { select: { id: true, fullName: true, phone: true } },
    },
  },
};

// Hóa đơn thuộc hợp đồng của chủ trọ, lọc theo trạng thái, tháng, năm, phòng (bỏ trống = không lọc)
function ownerWhere(ownerId, { status, month, year, roomId }) {
  return {
    contract: { ownerId, ...(roomId && { roomId }) },
    ...(status && { status }),
    ...(month && { month }),
    ...(year && { year }),
  };
}

// Chỉ số của các tháng trước (year, month)
const before = (month, year) => ({ OR: [{ year: { lt: year } }, { year, month: { lt: month } }] });

// Truy cập bảng invoices và meter_readings (sơ đồ lớp UC-05: saveReading, findContractById, create;
// UC-06: findById, updateStatus).
// Chỉ số và hóa đơn ghi trong cùng một transaction nên để chung ở đây.
class InvoiceRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Chạy work trong một transaction; work nhận InvoiceRepository dùng chung transaction.
  // work ném lỗi thì mọi thay đổi bị hủy (không còn chỉ số "mồ côi" thiếu hóa đơn).
  // MySQL báo deadlock thì chạy lại cả transaction (tối đa 3 lần).
  withTransaction(work) {
    return withDeadlockRetry(() => this.prisma.$transaction((tx) => work(new InvoiceRepository(tx))));
  }

  // Hợp đồng kèm giá phòng, nhà trọ (đơn giá điện nước) và phí dịch vụ
  findContractById(id) {
    return this.prisma.contract.findUnique({
      where: { id },
      include: { room: { include: { property: { include: { serviceFees: { orderBy: { id: 'asc' } } } } } } },
    });
  }

  findLatestReading(contractId) {
    return this.prisma.meterReading.findFirst({ where: { contractId }, orderBy: LATEST_FIRST });
  }

  // Lần ghi chỉ số gần nhất trước tháng (month, year): chỉ số mới của lần này là chỉ số cũ của tháng đang lập
  findReadingBefore(contractId, month, year) {
    return this.prisma.meterReading.findFirst({ where: { contractId, ...before(month, year) }, orderBy: LATEST_FIRST });
  }

  findReading(contractId, month, year) {
    return this.prisma.meterReading.findUnique({ where: { contractId_month_year: { contractId, month, year } } });
  }

  findByMonth(contractId, month, year) {
    return this.prisma.invoice.findUnique({ where: { contractId_month_year: { contractId, month, year } } });
  }

  findLatestInvoice(contractId) {
    return this.prisma.invoice.findFirst({ where: { contractId }, orderBy: LATEST_FIRST });
  }

  // UC-05: lưu chỉ số điện nước của tháng
  saveReading(data) {
    return this.prisma.meterReading.create({ data });
  }

  // UC-05: lưu hóa đơn (trạng thái mặc định UNPAID)
  create(data) {
    return this.prisma.invoice.create({ data });
  }

  findById(id) {
    return this.prisma.invoice.findUnique({ where: { id }, include: INVOICE_INCLUDE });
  }

  updateReading(id, data) {
    return this.prisma.meterReading.update({ where: { id }, data });
  }

  // UC-06: danh sách hóa đơn của chủ trọ, tháng mới nhất trước
  findByOwner(ownerId, filter, { skip, take }) {
    return this.prisma.invoice.findMany({
      where: ownerWhere(ownerId, filter),
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { id: 'desc' }],
      skip,
      take,
      include: LIST_INCLUDE,
    });
  }

  countByOwner(ownerId, filter) {
    return this.prisma.invoice.count({ where: ownerWhere(ownerId, filter) });
  }

  // Tổng tiền theo trạng thái trên toàn bộ kết quả lọc (không chỉ trang hiện tại)
  async sumByOwner(ownerId, filter) {
    const groups = await this.prisma.invoice.groupBy({
      by: ['status'],
      where: ownerWhere(ownerId, filter),
      _sum: { totalAmount: true },
    });
    const sumOf = (status) => groups.find((g) => g.status === status)?._sum.totalAmount ?? 0;
    return { paidAmount: sumOf('PAID'), unpaidAmount: sumOf('UNPAID') };
  }

  // UC-06: đổi trạng thái chỉ khi hóa đơn vẫn chưa thanh toán (UPDATE ... WHERE status = 'UNPAID').
  // Bấm hai lần cùng lúc thì chỉ một lần khớp điều kiện. Trả về số dòng đã đổi (0 hoặc 1).
  async updateStatus(id, status, paidAt) {
    const { count } = await this.prisma.invoice.updateMany({ where: { id, status: 'UNPAID' }, data: { status, paidAt } });
    return count;
  }

  // Sửa hóa đơn chỉ khi vẫn chưa thanh toán (UPDATE ... WHERE status = 'UNPAID'). Trả về số dòng đã sửa (0 hoặc 1).
  async updateIfUnpaid(id, data) {
    const { count } = await this.prisma.invoice.updateMany({ where: { id, status: 'UNPAID' }, data });
    return count;
  }
}

module.exports = new InvoiceRepository(prisma);
