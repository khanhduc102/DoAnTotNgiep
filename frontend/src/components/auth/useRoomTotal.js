import { useEffect, useState } from 'react'
import { searchRooms } from '../../services/roomService'

// Số phòng đang cho thuê (tổng kết quả tìm phòng, API công khai có sẵn). Gọi một lần mỗi phiên,
// dùng chung cho đầu trang và chân trang các trang xác thực. Lỗi thì trả null (ẩn con số).
let totalPromise = null

function loadTotal() {
  if (!totalPromise) {
    totalPromise = searchRooms('limit=1')
      .then((data) => data.pagination.total)
      .catch((err) => {
        totalPromise = null
        throw err
      })
  }
  return totalPromise
}

export default function useRoomTotal() {
  const [total, setTotal] = useState(null)
  useEffect(() => {
    let active = true
    loadTotal()
      .then((value) => active && setTotal(value))
      .catch(() => active && setTotal(null))
    return () => {
      active = false
    }
  }, [])
  return total
}
