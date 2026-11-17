const invoiceService = require('../services/InvoiceService');

// Nhận request hóa đơn (sơ đồ lớp UC-05). Ghi chỉ số (recordMeter) gộp vào createInvoice:
// chỉ số và hóa đơn lưu trong cùng một transaction.
class InvoiceController {
  constructor(service) {
    this.invoiceService = service;
  }

  // POST /api/invoices  body: { contractId, month, year, electricNew, waterNew, electricOld?, waterOld? }
  async createInvoice(req, res) {
    const invoice = await this.invoiceService.generateInvoice(req.user.id, req.body);
    res.status(201).json({ message: `Đã lập hóa đơn tháng ${invoice.month}/${invoice.year}`, data: invoice });
  }

  // GET /api/invoices/:id (chủ trọ hoặc người thuê của hợp đồng)
  async getInvoice(req, res) {
    const invoice = await this.invoiceService.getInvoice(req.params.id, req.user);
    res.json({ data: invoice });
  }

  // GET /api/invoices?status=&month=&year=&roomId=&page=&limit=
  async listInvoices(req, res) {
    const result = await this.invoiceService.listByOwner(req.user.id, req.query);
    res.json({ data: result });
  }

  // PATCH /api/invoices/:id/pay  body: { paidAt?: 'YYYY-MM-DD' }
  async markPaid(req, res) {
    const invoice = await this.invoiceService.confirmPayment(req.params.id, req.user.id, req.body);
    res.json({ message: `Đã ghi nhận thanh toán hóa đơn tháng ${invoice.month}/${invoice.year}`, data: invoice });
  }

  // PUT /api/invoices/:id  body: { electricNew, waterNew, electricOld?, waterOld? }
  async updateInvoice(req, res) {
    const invoice = await this.invoiceService.updateInvoice(req.params.id, req.user.id, req.body);
    res.json({ message: 'Đã cập nhật hóa đơn', data: invoice });
  }
}

module.exports = new InvoiceController(invoiceService);
