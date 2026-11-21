const contractService = require('../services/ContractService');

// Nhận request hợp đồng (UC-05: hợp đồng hiệu lực của chủ trọ; sơ đồ lớp UC-14: getContracts, getInvoices)
class ContractController {
  constructor(service) {
    this.contractService = service;
  }

  // GET /api/contracts/active
  async getActiveContracts(req, res) {
    const contracts = await this.contractService.listActiveByOwner(req.user.id);
    res.json({ data: contracts });
  }

  // GET /api/contracts/mine (TENANT: hợp đồng mình thuê; OWNER: hợp đồng phòng của mình)
  async getContracts(req, res) {
    const contracts = await this.contractService.listContracts(req.user);
    res.json({ data: contracts });
  }

  // GET /api/contracts/:id (người thuê hoặc chủ trọ của hợp đồng; người khác 404)
  async getContract(req, res) {
    const contract = await this.contractService.getContract(req.params.id, req.user);
    res.json({ data: contract });
  }

  // PATCH /api/contracts/:id/terminate { reason } (UC-18: người thuê hoặc chủ trọ của hợp đồng)
  async terminateContract(req, res) {
    const contract = await this.contractService.terminate(req.params.id, req.user, req.body);
    res.json({ message: 'Đã kết thúc hợp đồng, phòng đã chuyển về còn trống', data: contract });
  }

  // GET /api/invoices/mine?status=&year=&contractId=&page=&limit= (TENANT)
  async getInvoices(req, res) {
    const result = await this.contractService.listInvoices(req.user.id, req.query);
    res.json({ data: result });
  }
}

module.exports = new ContractController(contractService);
