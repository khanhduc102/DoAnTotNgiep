const roomAssistantService = require('../services/RoomAssistantService');

// Nhận request của trợ lý tìm phòng (UC-23) - công khai; người thuê đã đăng nhập được điền sẵn nhu cầu thuê
class RoomAssistantController {
  constructor(service) {
    this.roomAssistantService = service;
  }

  // POST /api/assistant/room-search - JSON { message, currentFilter? }
  async searchByMessage(req, res) {
    const result = await this.roomAssistantService.searchByMessage(req.body, req.user);
    res.json({ data: result });
  }
}

module.exports = new RoomAssistantController(roomAssistantService);
