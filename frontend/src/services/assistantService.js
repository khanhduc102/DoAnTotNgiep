import { request } from './httpClient'

// UC-23 Trợ lý tìm phòng (công khai). message: câu người dùng gõ (tối đa 300 ký tự);
// currentFilter: bộ lọc đang dùng, để hỏi tiếp kiểu "rẻ hơn chút" vẫn hiểu đúng.
// Trả về { understood, reply, filter, total, rooms } - rooms tối đa 3 phòng đầu.
export function askRoomAssistant(message, currentFilter) {
  return request('/assistant/room-search', { method: 'POST', body: { message, currentFilter } })
}
