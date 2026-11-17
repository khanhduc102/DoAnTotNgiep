const statisticsRepository = require('../repositories/StatisticsRepository');
const AppError = require('../utils/AppError');
const { currentMonthKey, addMonths, monthKeysBetween, vietnamMonthStart } = require('../utils/dates');

const MONTH_KEY = /^(\d{4})-(\d{2})$/;
const MAX_MONTHS = 24;
const DEFAULT_MONTHS = 6;
const USER_ROLES = ['TENANT', 'OWNER', 'ADMIN'];
const EMPTY_REVENUE = { roomAmount: 0, electricAmount: 0, waterAmount: 0, otherFees: 0, total: 0, invoiceCount: 0 };

// "YYYY-MM" hợp lệ (tháng 01-12) thì trả về chính chuỗi đó, sai thì null
function parseMonthKey(raw) {
  const match = typeof raw === 'string' ? MONTH_KEY.exec(raw.trim()) : null;
  if (!match) return null;
  const [year, month] = [Number(match[1]), Number(match[2])];
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12 ? match[0] : null;
}

// Đủ mọi tháng trong khoảng theo thứ tự; tháng không có dòng dữ liệu lấy giá trị empty (0)
function fillMonths(months, rows, empty) {
  const byMonth = new Map(rows.map((row) => [row.month, row]));
  return months.map((month) => ({ ...empty, ...byMonth.get(month), month }));
}

// Bảng đếm theo khóa cố định: khóa không có trong DB = 0
function countKeys(keys, counts) {
  return Object.fromEntries(keys.map((key) => [key, counts[key] ?? 0]));
}

// Nghiệp vụ thống kê (sơ đồ lớp UC-09). Phần chủ trọ: doanh thu, công nợ, tỷ lệ lấp đầy, yêu cầu thuê.
// Phần Admin: người dùng, tin đăng, tổng giá trị giao dịch, hợp đồng của toàn hệ thống.
class StatisticsService {
  constructor(statisticsRepo) {
    this.statisticsRepository = statisticsRepo;
  }

  // Khoảng tháng ?from=YYYY-MM&to=YYYY-MM: bỏ trống cả hai = 6 tháng gần nhất; thiếu một đầu, sai định dạng,
  // from sau to hoặc quá 24 tháng -> 400. Tháng tương lai được phép (số liệu bằng 0).
  parseRange(query) {
    const blank = (value) => value === undefined || value === '';
    if (blank(query.from) && blank(query.to)) {
      const to = currentMonthKey();
      const from = addMonths(to, -(DEFAULT_MONTHS - 1));
      return { from, to, months: monthKeysBetween(from, to) };
    }
    const errors = {};
    const from = parseMonthKey(query.from);
    const to = parseMonthKey(query.to);
    if (!from) errors.from = blank(query.from) ? 'Cần nhập tháng bắt đầu (YYYY-MM)' : 'Tháng bắt đầu phải có dạng YYYY-MM';
    if (!to) errors.to = blank(query.to) ? 'Cần nhập tháng kết thúc (YYYY-MM)' : 'Tháng kết thúc phải có dạng YYYY-MM';
    if (from && to && from > to) errors.to = 'Tháng kết thúc phải sau hoặc bằng tháng bắt đầu';
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Khoảng thời gian không hợp lệ', errors);
    const months = monthKeysBetween(from, to);
    if (months.length > MAX_MONTHS) {
      throw new AppError(400, 'Khoảng thời gian không hợp lệ', { to: `Khoảng thời gian tối đa ${MAX_MONTHS} tháng` });
    }
    return { from, to, months };
  }

  // Tổng doanh thu và phân rã của cả khoảng: cộng các dòng đã gộp theo tháng (tối đa 24 dòng)
  totalRevenue(monthly) {
    return monthly.reduce(
      (sum, row) => ({
        roomAmount: sum.roomAmount + row.roomAmount,
        electricAmount: sum.electricAmount + row.electricAmount,
        waterAmount: sum.waterAmount + row.waterAmount,
        otherFees: sum.otherFees + row.otherFees,
        total: sum.total + row.total,
        invoiceCount: sum.invoiceCount + row.invoiceCount,
      }),
      { ...EMPTY_REVENUE },
    );
  }

  // UC-09 (chủ trọ): báo cáo kinh doanh theo khoảng tháng, chỉ dữ liệu nhà trọ của ownerId.
  // Doanh thu tính theo tháng nhận tiền (paidAt, giờ Việt Nam); công nợ theo tháng của hóa đơn.
  async generate(ownerId, query = {}) {
    const { from, to, months } = this.parseRange(query);
    const start = vietnamMonthStart(from);
    const end = vietnamMonthStart(addMonths(to, 1));
    const [revenueRows, debt, debtRows, rooms, requests] = await Promise.all([
      this.statisticsRepository.sumInvoices(ownerId, start, end),
      this.statisticsRepository.sumDebt(ownerId),
      this.statisticsRepository.sumDebtByMonth(ownerId, Number(from.slice(0, 4)), Number(to.slice(0, 4))),
      this.statisticsRepository.countRoomsByStatus(ownerId),
      this.statisticsRepository.countRequestsByStatus(ownerId, start, end),
    ]);

    // Đủ mọi tháng trong khoảng; tháng không có dữ liệu = 0
    const monthly = fillMonths(months, revenueRows, EMPTY_REVENUE);
    const { total, invoiceCount, ...breakdown } = this.totalRevenue(monthly);

    const rentedRooms = rooms.RENTED ?? 0;
    const totalRooms = rentedRooms + (rooms.AVAILABLE ?? 0);
    const requestCounts = { PENDING: requests.PENDING ?? 0, APPROVED: requests.APPROVED ?? 0, REJECTED: requests.REJECTED ?? 0 };

    return {
      range: { from, to, months: months.length },
      revenue: { total, invoiceCount, breakdown, monthly },
      debt: {
        total: debt.total,
        invoiceCount: debt.invoiceCount,
        monthly: fillMonths(months, debtRows, { total: 0, invoiceCount: 0 }),
      },
      occupancy: {
        totalRooms,
        rentedRooms,
        availableRooms: totalRooms - rentedRooms,
        // Phần trăm, làm tròn 1 chữ số thập phân; chưa có phòng thì 0
        rate: totalRooms === 0 ? 0 : Math.round((rentedRooms / totalRooms) * 1000) / 10,
      },
      rentalRequests: { total: requestCounts.PENDING + requestCounts.APPROVED + requestCounts.REJECTED, ...requestCounts },
    };
  }

  // UC-09 (Admin): số liệu toàn hệ thống. Người dùng, tin đăng, hợp đồng là số hiện tại;
  // tài khoản mới theo tháng đăng ký và tổng giá trị giao dịch (hóa đơn đã thanh toán, theo paidAt) trong khoảng tháng.
  // Nền tảng không thu hoa hồng nên đây là tổng giá trị giao dịch giữa chủ trọ và người thuê, không phải doanh thu nền tảng.
  async generateSystem(query = {}) {
    const { from, to, months } = this.parseRange(query);
    const start = vietnamMonthStart(from);
    const end = vietnamMonthStart(addMonths(to, 1));
    const [roles, userStatuses, newUserRows, posts, contracts, transactionRows] = await Promise.all([
      this.statisticsRepository.countByRole(),
      this.statisticsRepository.countUsersByStatus(),
      this.statisticsRepository.countNewUsersByMonth(start, end),
      this.statisticsRepository.countPosts(),
      this.statisticsRepository.countContractsByStatus(),
      this.statisticsRepository.sumInvoices(null, start, end),
    ]);

    const byRole = countKeys(USER_ROLES, roles);
    const postCounts = countKeys(['PENDING', 'APPROVED', 'REJECTED'], posts);

    // Dòng (tháng, vai trò, số lượng) -> mỗi tháng một dòng { month, total, TENANT, OWNER, ADMIN }
    const newUsers = new Map();
    for (const row of newUserRows) {
      const entry = newUsers.get(row.month) ?? { month: row.month, total: 0 };
      entry[row.role] = row.count;
      entry.total += row.count;
      newUsers.set(row.month, entry);
    }
    const emptyNewUsers = { total: 0, ...countKeys(USER_ROLES, {}) };

    const monthly = fillMonths(months, transactionRows, EMPTY_REVENUE);
    const { total, invoiceCount, ...breakdown } = this.totalRevenue(monthly);

    return {
      range: { from, to, months: months.length },
      users: {
        total: USER_ROLES.reduce((sum, role) => sum + byRole[role], 0),
        byRole,
        byStatus: countKeys(['ACTIVE', 'LOCKED'], userStatuses),
        newByMonth: fillMonths(months, [...newUsers.values()], emptyNewUsers),
      },
      posts: {
        total: postCounts.PENDING + postCounts.APPROVED + postCounts.REJECTED,
        byStatus: postCounts,
        pending: postCounts.PENDING,
      },
      transactionValue: { total, invoiceCount, breakdown, monthly },
      contracts: { active: contracts.ACTIVE ?? 0, terminated: contracts.TERMINATED ?? 0 },
    };
  }
}

module.exports = new StatisticsService(statisticsRepository);
