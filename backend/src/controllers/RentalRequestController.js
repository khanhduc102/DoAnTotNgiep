const rentalRequestService = require('../services/RentalRequestService');

// Nhận request yêu cầu thuê (sơ đồ lớp UC-03, UC-04, UC-13; getReceivedRequests, cancelRequest là phần bổ sung)
class RentalRequestController {
  constructor(service) {
    this.rentalRequestService = service;
  }

  // POST /api/rental-requests  body: { roomId, expectedMoveIn: 'YYYY-MM-DD', note }
  async createRequest(req, res) {
    const request = await this.rentalRequestService.createRequest(req.user.id, req.body);
    res.status(201).json({ message: 'Đã gửi yêu cầu thuê, vui lòng chờ chủ trọ phản hồi', data: request });
  }

  // GET /api/rental-requests/mine?status=&roomId=&page=&limit=
  async getMyRequests(req, res) {
    const result = await this.rentalRequestService.listByTenant(req.user.id, req.query);
    res.json({ data: result });
  }

  // GET /api/rental-requests/received?status=&page=&limit=
  async getReceivedRequests(req, res) {
    const result = await this.rentalRequestService.listByOwner(req.user.id, req.query);
    res.json({ data: result });
  }

  // PATCH /api/rental-requests/:id/approve  body: { startDate, endDate, deposit, ownerReply? }
  async approveRequest(req, res) {
    const result = await this.rentalRequestService.approve(req.params.id, req.user.id, req.body);
    res.json({ message: `Đã duyệt yêu cầu và tạo hợp đồng ${result.contract.code}`, data: result });
  }

  // PATCH /api/rental-requests/:id/reject  body: { ownerReply }
  async rejectRequest(req, res) {
    const request = await this.rentalRequestService.reject(req.params.id, req.user.id, req.body?.ownerReply);
    res.json({ message: 'Đã từ chối yêu cầu thuê', data: { request } });
  }

  // DELETE /api/rental-requests/:id
  async cancelRequest(req, res) {
    await this.rentalRequestService.cancel(req.params.id, req.user.id);
    res.json({ message: 'Đã hủy yêu cầu thuê' });
  }
}

module.exports = new RentalRequestController(rentalRequestService);
