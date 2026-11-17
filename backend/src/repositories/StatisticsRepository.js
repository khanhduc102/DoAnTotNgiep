const { Prisma } = require('@prisma/client');
const prisma = require('../config/prisma');

// MySQL trả SUM là DECIMAL, COUNT là BIGINT -> đổi về số thường (tiền là số nguyên VND, đủ nhỏ để chính xác)
const toNumber = (value) => (value === null || value === undefined ? 0 : Number(value));

// Truy vấn gộp cho thống kê (sơ đồ lớp UC-09: StatisticsRepository.sumInvoices, countByRole, countPosts).
// Mọi phép cộng, đếm đều làm trong DB (GROUP BY / aggregate), không lấy từng bản ghi về rồi cộng.
class StatisticsRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Tổng hóa đơn đã thanh toán theo tháng nhận tiền (paidAt, giờ Việt Nam = UTC+7), paidAt trong [start, end).
  // ownerId = id chủ trọ -> doanh thu của chủ trọ đó; ownerId = null -> toàn hệ thống (thống kê Admin).
  // Prisma groupBy không gộp theo biểu thức tháng nên dùng truy vấn raw có tham số.
  // Bí danh paidMonth (không đặt "month" vì trùng cột invoices.month, MySQL sẽ gộp theo cột thay vì biểu thức).
  async sumInvoices(ownerId, start, end) {
    const ownerFilter = ownerId == null ? Prisma.empty : Prisma.sql`AND c.ownerId = ${ownerId}`;
    const rows = await this.prisma.$queryRaw`
      SELECT DATE_FORMAT(DATE_ADD(i.paidAt, INTERVAL 7 HOUR), '%Y-%m') AS paidMonth,
             SUM(i.roomAmount) AS roomAmount,
             SUM(i.electricAmount) AS electricAmount,
             SUM(i.waterAmount) AS waterAmount,
             SUM(i.otherFees) AS otherFees,
             SUM(i.totalAmount) AS total,
             COUNT(*) AS invoiceCount
      FROM invoices i
      JOIN contracts c ON c.id = i.contractId
      WHERE i.status = 'PAID' AND i.paidAt >= ${start} AND i.paidAt < ${end} ${ownerFilter}
      GROUP BY paidMonth`;
    return rows.map((row) => ({
      month: row.paidMonth,
      roomAmount: toNumber(row.roomAmount),
      electricAmount: toNumber(row.electricAmount),
      waterAmount: toNumber(row.waterAmount),
      otherFees: toNumber(row.otherFees),
      total: toNumber(row.total),
      invoiceCount: toNumber(row.invoiceCount),
    }));
  }

  // Công nợ hiện tại: mọi hóa đơn chưa thanh toán của chủ trọ
  async sumDebt(ownerId) {
    const result = await this.prisma.invoice.aggregate({
      where: { status: 'UNPAID', contract: { ownerId } },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
    return { total: toNumber(result._sum.totalAmount), invoiceCount: result._count._all };
  }

  // Công nợ theo tháng của hóa đơn (month/year), các năm từ fromYear đến toYear (service lọc tiếp theo tháng)
  async sumDebtByMonth(ownerId, fromYear, toYear) {
    const groups = await this.prisma.invoice.groupBy({
      by: ['year', 'month'],
      where: { status: 'UNPAID', contract: { ownerId }, year: { gte: fromYear, lte: toYear } },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
    return groups.map((g) => ({
      month: `${g.year}-${String(g.month).padStart(2, '0')}`,
      total: toNumber(g._sum.totalAmount),
      invoiceCount: g._count._all,
    }));
  }

  // Số phòng của chủ trọ theo trạng thái (AVAILABLE / RENTED) tại thời điểm hiện tại
  async countRoomsByStatus(ownerId) {
    const groups = await this.prisma.room.groupBy({
      by: ['status'],
      where: { property: { ownerId } },
      _count: { _all: true },
    });
    return Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
  }

  // Số yêu cầu thuê gửi đến phòng của chủ trọ theo trạng thái, gửi trong [start, end)
  async countRequestsByStatus(ownerId, start, end) {
    const groups = await this.prisma.rentalRequest.groupBy({
      by: ['status'],
      where: { room: { property: { ownerId } }, createdAt: { gte: start, lt: end } },
      _count: { _all: true },
    });
    return Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
  }

  // ---- Toàn hệ thống (thống kê Admin) ----

  // Số tài khoản theo vai trò tại thời điểm hiện tại: { TENANT, OWNER, ADMIN }
  async countByRole() {
    const groups = await this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } });
    return Object.fromEntries(groups.map((g) => [g.role, g._count._all]));
  }

  // Số tài khoản theo trạng thái: { ACTIVE, LOCKED }
  async countUsersByStatus() {
    const groups = await this.prisma.user.groupBy({ by: ['status'], _count: { _all: true } });
    return Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
  }

  // Tài khoản mới theo tháng đăng ký (createdAt, giờ Việt Nam) và vai trò, createdAt trong [start, end).
  // Bí danh signupMonth/userRole khác tên cột để GROUP BY gộp đúng theo biểu thức (ONLY_FULL_GROUP_BY).
  async countNewUsersByMonth(start, end) {
    const rows = await this.prisma.$queryRaw`
      SELECT DATE_FORMAT(DATE_ADD(u.createdAt, INTERVAL 7 HOUR), '%Y-%m') AS signupMonth,
             u.role AS userRole,
             COUNT(*) AS userCount
      FROM users u
      WHERE u.createdAt >= ${start} AND u.createdAt < ${end}
      GROUP BY signupMonth, userRole`;
    return rows.map((row) => ({ month: row.signupMonth, role: row.userRole, count: toNumber(row.userCount) }));
  }

  // Số tin đăng theo trạng thái kiểm duyệt: { PENDING, APPROVED, REJECTED }
  async countPosts() {
    const groups = await this.prisma.post.groupBy({ by: ['status'], _count: { _all: true } });
    return Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
  }

  // Số hợp đồng theo trạng thái: { ACTIVE, TERMINATED }
  async countContractsByStatus() {
    const groups = await this.prisma.contract.groupBy({ by: ['status'], _count: { _all: true } });
    return Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
  }
}

module.exports = new StatisticsRepository(prisma);
