const invoiceRepository = require('../repositories/InvoiceRepository');
const AppError = require('../utils/AppError');
const { parseId, assertFound, assertOwner } = require('../utils/ownership');
const { parseInteger, parseDateOnly, collect } = require('../utils/validators');
const { todayInVietnam, toDay, monthRange } = require('../utils/dates');

const NOT_FOUND = 'Không tìm thấy hóa đơn';
const CONTRACT_NOT_FOUND = 'Không tìm thấy hợp đồng';
const MONTH_TAKEN = 'Tháng này đã có hóa đơn';
// Giới hạn của cột INT trong MySQL (tiền, chỉ số)
const INT_MAX = 2147483647;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;
// Danh sách hóa đơn (UC-06)
const INVOICE_STATUSES = ['UNPAID', 'PAID'];
const LIST_DEFAULT_LIMIT = 10;
const LIST_MAX_LIMIT = 50;
const ALREADY_PAID = 'Hóa đơn đã được ghi nhận thanh toán';

// Một dòng trong danh sách hóa đơn của chủ trọ
function toListItem(invoice) {
  const { contract } = invoice;
  return {
    id: invoice.id,
    contractId: invoice.contractId,
    month: invoice.month,
    year: invoice.year,
    roomAmount: invoice.roomAmount,
    electricAmount: invoice.electricAmount,
    waterAmount: invoice.waterAmount,
    otherFees: invoice.otherFees,
    totalAmount: invoice.totalAmount,
    status: invoice.status,
    paidAt: invoice.paidAt,
    createdAt: invoice.createdAt,
    contract: { id: contract.id, code: contract.code },
    room: { id: contract.room.id, code: contract.room.code },
    property: contract.room.property,
    tenant: contract.tenant,
  };
}

// Lỗi trùng khóa unique (contractId, month, year) khi hai request lập cùng tháng chạy cùng lúc
const isDuplicateMonth = (err) => err?.code === 'P2002';

// "YYYY-MM" để so sánh tháng
const monthKey = (month, year) => `${year}-${String(month).padStart(2, '0')}`;

// Đơn giá đã dùng khi lập hóa đơn, suy ra từ thành tiền / mức dùng (hóa đơn không lưu đơn giá; mọi số đều nguyên
// nên phép chia luôn chính xác). Tháng dùng 0 thì không suy ra được -> null.
const unitPrice = (amount, used) => (used > 0 ? amount / used : null);

// Chi tiết hóa đơn trả về client: từng khoản tiền, chỉ số cũ/mới, mức dùng, đơn giá, hợp đồng, phòng, người thuê.
// firstMonth: hóa đơn đầu tiên của hợp đồng (chỉ số cũ do chủ trọ nhập tay, sửa được)
function toInvoiceView(invoice, reading, firstMonth) {
  const { contract } = invoice;
  return {
    id: invoice.id,
    contractId: invoice.contractId,
    month: invoice.month,
    year: invoice.year,
    roomAmount: invoice.roomAmount,
    electricAmount: invoice.electricAmount,
    waterAmount: invoice.waterAmount,
    otherFees: invoice.otherFees,
    totalAmount: invoice.totalAmount,
    status: invoice.status,
    paidAt: invoice.paidAt,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
    reading: reading && {
      electricOld: reading.electricOld,
      electricNew: reading.electricNew,
      electricUsed: reading.electricNew - reading.electricOld,
      electricUnitPrice: unitPrice(invoice.electricAmount, reading.electricNew - reading.electricOld),
      waterOld: reading.waterOld,
      waterNew: reading.waterNew,
      waterUsed: reading.waterNew - reading.waterOld,
      waterUnitPrice: unitPrice(invoice.waterAmount, reading.waterNew - reading.waterOld),
      firstMonth,
    },
    contract: {
      id: contract.id,
      code: contract.code,
      ownerId: contract.ownerId,
      startDate: toDay(contract.startDate),
      endDate: toDay(contract.endDate),
      room: { id: contract.room.id, code: contract.room.code, property: contract.room.property },
      tenant: contract.tenant,
    },
  };
}

// Nghiệp vụ hóa đơn (sơ đồ lớp UC-05 Nhập chỉ số điện nước và tạo hóa đơn, UC-06 Ghi nhận thanh toán)
class InvoiceService {
  constructor(invoiceRepo) {
    this.invoiceRepository = invoiceRepo;
  }

  // Công thức: điện = mức dùng x đơn giá điện; nước = mức dùng x đơn giá nước; tiền phòng = giá trên hợp đồng;
  // phí khác = tổng phí dịch vụ của nhà trọ. Tiền là số nguyên VND: từng khoản làm tròn đến đồng (Math.round)
  // trước khi cộng tổng. Hiện mọi đơn giá và chỉ số đều là số nguyên nên không phát sinh số lẻ.
  calcTotal({ contractPrice, electricPrice, waterPrice, serviceFees, electricUsed, waterUsed }) {
    const roomAmount = Math.round(contractPrice);
    const electricAmount = Math.round(electricUsed * electricPrice);
    const waterAmount = Math.round(waterUsed * waterPrice);
    const otherFees = Math.round(serviceFees.reduce((sum, fee) => sum + fee.price, 0));
    const totalAmount = roomAmount + electricAmount + waterAmount + otherFees;
    return { roomAmount, electricAmount, waterAmount, otherFees, totalAmount };
  }

  // Đọc chỉ số: số nguyên không âm trong giới hạn cột INT
  parseReading(raw, label) {
    const parsed = parseInteger(raw, label, 0);
    if (!parsed.error && parsed.value > INT_MAX) return { error: `${label} quá lớn` };
    return parsed;
  }

  // Dữ liệu lập hóa đơn; chỉ số cũ chỉ đọc khi có gửi lên (tháng đầu bắt buộc, kiểm tra ở generateInvoice)
  validateInvoiceInput(data) {
    const optional = (raw, label) => (raw === undefined || raw === null || raw === '' ? { value: undefined } : this.parseReading(raw, label));
    const { values, errors } = collect({
      contractId: parseInteger(data.contractId, 'Hợp đồng', 1),
      month: parseInteger(data.month, 'Tháng', 1),
      year: parseInteger(data.year, 'Năm', YEAR_MIN),
      electricNew: this.parseReading(data.electricNew, 'Chỉ số điện mới'),
      waterNew: this.parseReading(data.waterNew, 'Chỉ số nước mới'),
      electricOld: optional(data.electricOld, 'Chỉ số điện cũ'),
      waterOld: optional(data.waterOld, 'Chỉ số nước cũ'),
    });
    if (!errors.month && values.month > 12) errors.month = 'Tháng chỉ từ 1 đến 12';
    if (!errors.year && values.year > YEAR_MAX) errors.year = `Năm tối đa ${YEAR_MAX}`;
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  // Hợp đồng theo id: không có -> 404, không phải của chủ trọ này -> 403, không còn hiệu lực -> 409
  async getActiveContract(contractId, ownerId) {
    const contract = assertFound(await this.invoiceRepository.findContractById(contractId), CONTRACT_NOT_FOUND);
    assertOwner(contract.ownerId, ownerId, 'Bạn không có quyền với hợp đồng này');
    if (contract.status !== 'ACTIVE') throw new AppError(409, 'Hợp đồng không còn hiệu lực');
    return contract;
  }

  // Tháng phải nằm trong thời hạn hợp đồng và không ở tương lai (giờ Việt Nam)
  checkMonth(contract, month, year) {
    const [first, last] = monthRange(month, year);
    if (last < toDay(contract.startDate) || first > toDay(contract.endDate)) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', { month: 'Tháng nằm ngoài thời hạn hợp đồng' });
    }
    if (monthKey(month, year) > todayInVietnam().slice(0, 7)) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', { month: 'Chưa đến tháng này, không lập hóa đơn trước được' });
    }
  }

  // Chỉ số mới không nhỏ hơn chỉ số cũ; tiền mỗi khoản không vượt giới hạn cột INT
  computeAmounts(contract, { electricOld, electricNew, waterOld, waterNew }) {
    const errors = {};
    if (electricNew < electricOld) errors.electricNew = `Chỉ số điện mới phải lớn hơn hoặc bằng chỉ số cũ (${electricOld})`;
    if (waterNew < waterOld) errors.waterNew = `Chỉ số nước mới phải lớn hơn hoặc bằng chỉ số cũ (${waterOld})`;
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);

    const { property } = contract.room;
    const amounts = this.calcTotal({
      contractPrice: contract.price,
      electricPrice: property.electricPrice,
      waterPrice: property.waterPrice,
      serviceFees: property.serviceFees,
      electricUsed: electricNew - electricOld,
      waterUsed: waterNew - waterOld,
    });
    if (Object.values(amounts).some((amount) => amount > INT_MAX)) throw new AppError(400, 'Số tiền quá lớn, vui lòng kiểm tra lại chỉ số');
    return amounts;
  }

  // Chỉ số cũ: lấy chỉ số mới của lần ghi gần nhất trước tháng này; tháng đầu (chưa có lần ghi nào) lấy từ dữ liệu gửi lên
  oldReadings(previous, values) {
    if (previous) return { electricOld: previous.electricNew, waterOld: previous.waterNew };
    const errors = {};
    if (values.electricOld === undefined) errors.electricOld = 'Tháng đầu tiên cần nhập chỉ số điện cũ (lúc bàn giao phòng)';
    if (values.waterOld === undefined) errors.waterOld = 'Tháng đầu tiên cần nhập chỉ số nước cũ (lúc bàn giao phòng)';
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return { electricOld: values.electricOld, waterOld: values.waterOld };
  }

  // UC-05: ghi chỉ số tháng và lập hóa đơn trong MỘT transaction
  async generateInvoice(ownerId, data) {
    const values = this.validateInvoiceInput(data || {});
    const { contractId, month, year } = values;
    const contract = await this.getActiveContract(contractId, ownerId);
    this.checkMonth(contract, month, year);
    if (await this.invoiceRepository.findByMonth(contractId, month, year)) throw new AppError(409, MONTH_TAKEN);
    // Lập theo thứ tự tháng: chèn một tháng vào trước tháng đã có sẽ làm lệch chỉ số cũ của tháng sau
    const latest = await this.invoiceRepository.findLatestReading(contractId);
    if (latest && monthKey(latest.month, latest.year) > monthKey(month, year)) {
      throw new AppError(409, `Phải lập hóa đơn theo thứ tự tháng (đã có hóa đơn tháng ${latest.month}/${latest.year})`);
    }

    const reading = { ...this.oldReadings(latest, values), electricNew: values.electricNew, waterNew: values.waterNew };
    const amounts = this.computeAmounts(contract, reading);
    try {
      const created = await this.invoiceRepository.withTransaction(async (repo) => {
        await repo.saveReading({ contractId, month, year, ...reading });
        return repo.create({ contractId, month, year, ...amounts });
      });
      return this.getInvoiceView(created.id);
    } catch (err) {
      if (isDuplicateMonth(err)) throw new AppError(409, MONTH_TAKEN);
      throw err;
    }
  }

  // Hóa đơn kèm chỉ số tháng đó; firstMonth = không có lần ghi nào trước tháng này
  async getInvoiceView(id) {
    const invoice = await this.invoiceRepository.findById(id);
    const [reading, previous] = await Promise.all([
      this.invoiceRepository.findReading(invoice.contractId, invoice.month, invoice.year),
      this.invoiceRepository.findReadingBefore(invoice.contractId, invoice.month, invoice.year),
    ]);
    return toInvoiceView(invoice, reading, !previous);
  }

  // Xem chi tiết hóa đơn: chủ trọ hoặc người thuê của hợp đồng. Người khác nhận 404 như hóa đơn không tồn tại
  // (UC-14: không để lộ hóa đơn của người khác có tồn tại hay không)
  async getInvoice(rawId, user) {
    const invoice = assertFound(await this.invoiceRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    const { ownerId, tenantId } = invoice.contract;
    if (user.id !== ownerId && user.id !== tenantId) throw new AppError(404, NOT_FOUND);
    return this.getInvoiceView(invoice.id);
  }

  // Đọc ?status=&month=&year=&roomId=&page=&limit= ; bỏ trống = không lọc; sai thì 400, limit lớn hơn 50 thì hạ về 50
  parseListQuery(query) {
    const optional = (raw, label, min) => (raw === undefined || raw === '' ? { value: undefined } : parseInteger(raw, label, min));
    const errors = {};
    let status;
    if (query.status !== undefined && query.status !== '') {
      if (INVOICE_STATUSES.includes(query.status)) status = query.status;
      else errors.status = 'Trạng thái chỉ được là UNPAID hoặc PAID';
    }
    const { values, errors: fieldErrors } = collect({
      month: optional(query.month, 'Tháng', 1),
      year: optional(query.year, 'Năm', YEAR_MIN),
      roomId: optional(query.roomId, 'Phòng', 1),
      page: query.page === undefined ? { value: 1 } : parseInteger(query.page, 'Trang', 1),
      limit: query.limit === undefined ? { value: LIST_DEFAULT_LIMIT } : parseInteger(query.limit, 'Số dòng mỗi trang', 1),
    });
    Object.assign(errors, fieldErrors);
    if (!errors.month && values.month > 12) errors.month = 'Tháng chỉ từ 1 đến 12';
    if (!errors.year && values.year > YEAR_MAX) errors.year = `Năm tối đa ${YEAR_MAX}`;
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Tham số không hợp lệ', errors);
    const { page, limit, ...filter } = values;
    return { filter: { ...filter, status }, page, limit: Math.min(limit, LIST_MAX_LIMIT) };
  }

  // UC-06: danh sách hóa đơn của chủ trọ kèm tổng tiền đã thu / chưa thu của toàn bộ kết quả lọc
  async listByOwner(ownerId, query = {}) {
    const { filter, page, limit } = this.parseListQuery(query);
    const [invoices, total, sums] = await Promise.all([
      this.invoiceRepository.findByOwner(ownerId, filter, { skip: (page - 1) * limit, take: limit }),
      this.invoiceRepository.countByOwner(ownerId, filter),
      this.invoiceRepository.sumByOwner(ownerId, filter),
    ]);
    return {
      items: invoices.map(toListItem),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      summary: { count: total, totalAmount: sums.paidAmount + sums.unpaidAmount, ...sums },
    };
  }

  // Ngày nhận tiền: bỏ trống = bây giờ; có gửi thì "YYYY-MM-DD", không sau hôm nay (giờ Việt Nam)
  // và không trước ngày 1 của tháng hóa đơn (người thuê có thể trả trước khi hóa đơn được lập)
  parsePaidAt(raw, invoice) {
    if (raw === undefined || raw === null || raw === '') return new Date();
    const parsed = parseDateOnly(raw, 'Ngày nhận tiền');
    let error = parsed.error;
    if (!error && parsed.value > todayInVietnam()) error = 'Ngày nhận tiền không được ở tương lai';
    if (!error && parsed.value < monthRange(invoice.month, invoice.year)[0]) {
      error = `Ngày nhận tiền không được trước tháng ${invoice.month}/${invoice.year} của hóa đơn`;
    }
    if (error) throw new AppError(400, 'Dữ liệu không hợp lệ', { paidAt: error });
    // 00:00 giờ Việt Nam của ngày nhận tiền
    return new Date(`${parsed.value}T00:00:00+07:00`);
  }

  // UC-06: chủ trọ ghi nhận đã nhận tiền. Chỉ chiều CHƯA THANH TOÁN -> ĐÃ THANH TOÁN, không hoàn tác.
  async confirmPayment(rawId, ownerId, data) {
    const invoice = assertFound(await this.invoiceRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    assertOwner(invoice.contract.ownerId, ownerId, 'Bạn không có quyền với hóa đơn này');
    const paidAt = this.parsePaidAt((data || {}).paidAt, invoice);
    if (invoice.status !== 'UNPAID' || (await this.invoiceRepository.updateStatus(invoice.id, 'PAID', paidAt)) === 0) {
      throw new AppError(409, ALREADY_PAID);
    }
    return this.getInvoiceView(invoice.id);
  }

  // Sửa chỉ số của hóa đơn MỚI NHẤT của hợp đồng khi còn chưa thanh toán (tháng đầu sửa được cả chỉ số cũ),
  // rồi tính lại tiền theo đơn giá hiện tại. Chỉ số và hóa đơn sửa trong cùng transaction.
  async updateInvoice(rawId, ownerId, data) {
    const invoice = assertFound(await this.invoiceRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    assertOwner(invoice.contract.ownerId, ownerId, 'Bạn không có quyền với hóa đơn này');
    const body = data || {};
    const optional = (raw, label) => (raw === undefined || raw === null || raw === '' ? { value: undefined } : this.parseReading(raw, label));
    const { values, errors } = collect({
      electricNew: this.parseReading(body.electricNew, 'Chỉ số điện mới'),
      waterNew: this.parseReading(body.waterNew, 'Chỉ số nước mới'),
      electricOld: optional(body.electricOld, 'Chỉ số điện cũ'),
      waterOld: optional(body.waterOld, 'Chỉ số nước cũ'),
    });
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);

    if (invoice.status !== 'UNPAID') throw new AppError(409, 'Hóa đơn đã thanh toán, không sửa được');
    const latest = await this.invoiceRepository.findLatestInvoice(invoice.contractId);
    if (latest.id !== invoice.id) throw new AppError(409, 'Chỉ sửa được hóa đơn mới nhất của hợp đồng');

    const { contractId, month, year } = invoice;
    const [current, previous, contract] = await Promise.all([
      this.invoiceRepository.findReading(contractId, month, year),
      this.invoiceRepository.findReadingBefore(contractId, month, year),
      this.invoiceRepository.findContractById(contractId),
    ]);
    // Tháng sau dựa vào tháng trước: chỉ số cũ giữ theo lần ghi trước; tháng đầu thì lấy giá trị mới gửi lên (nếu có)
    const old = previous
      ? { electricOld: previous.electricNew, waterOld: previous.waterNew }
      : { electricOld: values.electricOld ?? current.electricOld, waterOld: values.waterOld ?? current.waterOld };
    const reading = { ...old, electricNew: values.electricNew, waterNew: values.waterNew };
    const amounts = this.computeAmounts(contract, reading);

    await this.invoiceRepository.withTransaction(async (repo) => {
      if ((await repo.updateIfUnpaid(invoice.id, amounts)) === 0) throw new AppError(409, 'Hóa đơn đã thanh toán, không sửa được');
      await repo.updateReading(current.id, reading);
    });
    return this.getInvoiceView(invoice.id);
  }
}

module.exports = new InvoiceService(invoiceRepository);
