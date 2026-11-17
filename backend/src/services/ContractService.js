const contractRepository = require('../repositories/ContractRepository');
const AppError = require('../utils/AppError');
const { parseId, assertFound } = require('../utils/ownership');
const { parseInteger, collect } = require('../utils/validators');
const { toDay } = require('../utils/dates');

const NOT_FOUND = 'Không tìm thấy hợp đồng';
const INVOICE_STATUSES = ['UNPAID', 'PAID'];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

// Nhà trọ kèm đơn giá điện nước và phí dịch vụ
function toPropertyView(property) {
  return {
    id: property.id,
    name: property.name,
    address: property.address,
    ward: property.ward,
    district: property.district,
    province: property.province,
    electricPrice: property.electricPrice,
    waterPrice: property.waterPrice,
    serviceFees: property.serviceFees.map(({ id, name, price, unit }) => ({ id, name, price, unit })),
    serviceFeeTotal: property.serviceFees.reduce((sum, fee) => sum + fee.price, 0),
  };
}

// Hợp đồng hiệu lực cho trang "Điện nước & hóa đơn" của chủ trọ: kèm đơn giá để xem trước tiền,
// chỉ số và hóa đơn gần nhất để tự điền chỉ số cũ, tháng kế tiếp
function toActiveContractView(contract) {
  const { room, tenant } = contract;
  const reading = contract.meterReadings[0];
  const invoice = contract.invoices[0];
  return {
    id: contract.id,
    code: contract.code,
    startDate: toDay(contract.startDate),
    endDate: toDay(contract.endDate),
    price: contract.price,
    deposit: contract.deposit,
    room: { id: room.id, code: room.code },
    property: toPropertyView(room.property),
    tenant,
    latestReading: reading
      ? { month: reading.month, year: reading.year, electricNew: reading.electricNew, waterNew: reading.waterNew }
      : null,
    latestInvoice: invoice
      ? { id: invoice.id, month: invoice.month, year: invoice.year, totalAmount: invoice.totalAmount, status: invoice.status }
      : null,
  };
}

// UC-14: hợp đồng xem bởi người thuê hoặc chủ trọ: phòng, nhà trọ, hai bên, thời hạn, giá, cọc, tiền còn nợ
function toContractView(contract, unpaid = { unpaidCount: 0, unpaidAmount: 0 }) {
  return {
    id: contract.id,
    code: contract.code,
    status: contract.status,
    startDate: toDay(contract.startDate),
    endDate: toDay(contract.endDate),
    price: contract.price,
    deposit: contract.deposit,
    terminatedAt: contract.terminatedAt,
    createdAt: contract.createdAt,
    room: { id: contract.room.id, code: contract.room.code },
    property: toPropertyView(contract.room.property),
    tenant: contract.tenant,
    owner: contract.owner,
    unpaidCount: unpaid.unpaidCount,
    unpaidAmount: unpaid.unpaidAmount,
  };
}

// Một hóa đơn trong danh sách của người thuê
function toTenantInvoiceItem(invoice) {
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
  };
}

// Nghiệp vụ hợp đồng (UC-05: hợp đồng hiệu lực của chủ trọ; sơ đồ lớp UC-14 Xem hợp đồng và hóa đơn)
class ContractService {
  constructor(contractRepo) {
    this.contractRepository = contractRepo;
  }

  async listActiveByOwner(ownerId) {
    const contracts = await this.contractRepository.findActiveByOwner(ownerId);
    return contracts.map(toActiveContractView);
  }

  // Gắn số hóa đơn và tổng tiền chưa thanh toán vào từng hợp đồng
  async withUnpaid(contracts) {
    const unpaid = await this.contractRepository.sumUnpaidByContract(contracts.map((c) => c.id));
    return contracts.map((contract) => toContractView(contract, unpaid.get(contract.id)));
  }

  // UC-14: TENANT xem hợp đồng mình thuê; OWNER xem hợp đồng các phòng của mình
  async listContracts(user) {
    const contracts =
      user.role === 'TENANT'
        ? await this.contractRepository.findByTenant(user.id)
        : await this.contractRepository.findByOwner(user.id);
    return this.withUnpaid(contracts);
  }

  // UC-14: chi tiết một hợp đồng; chỉ người thuê hoặc chủ trọ của hợp đồng xem được, người khác nhận 404
  async getContract(rawId, user) {
    const contract = assertFound(
      await this.contractRepository.findAccessibleById(parseId(rawId, NOT_FOUND), user.id),
      NOT_FOUND,
    );
    const [view] = await this.withUnpaid([contract]);
    return view;
  }

  // Đọc ?status=&year=&contractId=&page=&limit= ; sai thì 400, limit lớn hơn 50 thì hạ về 50
  parseInvoiceQuery(query) {
    const optional = (raw, label, min) => (raw === undefined || raw === '' ? { value: undefined } : parseInteger(raw, label, min));
    const errors = {};
    let status;
    if (query.status !== undefined && query.status !== '') {
      if (INVOICE_STATUSES.includes(query.status)) status = query.status;
      else errors.status = 'Trạng thái chỉ được là UNPAID hoặc PAID';
    }
    const { values, errors: fieldErrors } = collect({
      year: optional(query.year, 'Năm', YEAR_MIN),
      contractId: optional(query.contractId, 'Hợp đồng', 1),
      page: query.page === undefined ? { value: 1 } : parseInteger(query.page, 'Trang', 1),
      limit: query.limit === undefined ? { value: DEFAULT_LIMIT } : parseInteger(query.limit, 'Số dòng mỗi trang', 1),
    });
    Object.assign(errors, fieldErrors);
    if (!errors.year && values.year > YEAR_MAX) errors.year = `Năm tối đa ${YEAR_MAX}`;
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Tham số không hợp lệ', errors);
    const { page, limit, ...filter } = values;
    return { filter: { ...filter, status }, page, limit: Math.min(limit, MAX_LIMIT) };
  }

  // UC-14: hóa đơn của người thuê theo tháng; summary tính trên cùng bộ lọc năm / hợp đồng (bỏ lọc trạng thái)
  // nên unpaidAmount luôn là tổng nợ còn lại
  async listInvoices(tenantId, query = {}) {
    const { filter, page, limit } = this.parseInvoiceQuery(query);
    const [invoices, total, sums] = await Promise.all([
      this.contractRepository.findInvoices(tenantId, filter, { skip: (page - 1) * limit, take: limit }),
      this.contractRepository.countInvoices(tenantId, filter),
      this.contractRepository.sumInvoices(tenantId, filter),
    ]);
    return {
      items: invoices.map(toTenantInvoiceItem),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      summary: {
        count: sums.count,
        totalAmount: sums.paidAmount + sums.unpaidAmount,
        paidAmount: sums.paidAmount,
        unpaidAmount: sums.unpaidAmount,
        unpaidCount: sums.unpaidCount,
      },
    };
  }
}

module.exports = new ContractService(contractRepository);
