import { request } from './httpClient'

// UC-05 (OWNER): hợp đồng đang hiệu lực kèm đơn giá điện nước, phí dịch vụ, chỉ số và hóa đơn gần nhất
export function listActiveContracts() {
  return request('/contracts/active')
}

// UC-14: hợp đồng của tôi (TENANT: hợp đồng mình thuê; OWNER: hợp đồng các phòng của mình), kèm tiền còn nợ
export function listMyContracts() {
  return request('/contracts/mine')
}

// UC-14: chi tiết một hợp đồng (người thuê hoặc chủ trọ của hợp đồng)
export function getContract(id) {
  return request(`/contracts/${id}`)
}
