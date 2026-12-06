const roomService = require('../services/RoomService');

// Nhận request phòng: tìm kiếm, chi tiết (công khai); quản lý phòng của người cho thuê (multipart, ảnh ở "images")
class RoomController {
  constructor(service) {
    this.roomService = service;
  }

  // GET /api/rooms?province=&district=&ward=&minPrice=&maxPrice=&minArea=&maxArea=&minOccupants=&amenityIds=&sort=&page=&limit=
  async search(req, res) {
    const result = await this.roomService.searchRooms(req.query);
    res.json({ data: result });
  }

  // GET /api/rooms/mine - phòng của chủ trọ đang đăng nhập (UC-20)
  async listMyRooms(req, res) {
    res.json({ data: await this.roomService.listMyRooms(req.user.id) });
  }

  // GET /api/rooms/locations - khu vực đang có phòng (bộ lọc tìm phòng)
  async listLocations(req, res) {
    res.json({ data: await this.roomService.listSearchLocations() });
  }

  // GET /api/rooms/:id - IP người xem dùng để không đếm trùng lượt xem
  async getDetail(req, res) {
    const room = await this.roomService.getRoomDetail(req.params.id, req.ip);
    res.json({ data: room });
  }

  // POST /api/rooms
  async createRoom(req, res) {
    const room = await this.roomService.createRoom(req.user.id, { ...req.body }, req.files);
    res.status(201).json({ message: 'Tạo phòng thành công', data: room });
  }

  // PUT /api/rooms/:id
  async updateRoom(req, res) {
    const room = await this.roomService.updateRoom(req.params.id, req.user.id, { ...req.body }, req.files);
    res.json({ message: 'Cập nhật phòng thành công', data: room });
  }

  // PATCH /api/rooms/:id/status
  async updateStatus(req, res) {
    const room = await this.roomService.updateStatus(req.params.id, req.user.id, req.body);
    res.json({ message: 'Cập nhật trạng thái phòng thành công', data: room });
  }

  // DELETE /api/rooms/:id
  async deleteRoom(req, res) {
    await this.roomService.deleteRoom(req.params.id, req.user.id);
    res.json({ message: 'Xóa phòng thành công' });
  }
}

module.exports = new RoomController(roomService);
