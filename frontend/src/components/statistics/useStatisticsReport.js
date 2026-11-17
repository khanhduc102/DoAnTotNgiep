import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

// Khoảng tháng nằm trên URL (?from=YYYY-MM&to=YYYY-MM) để làm mới trang / chia sẻ link vẫn giữ.
// setRange(null) xóa khỏi URL -> backend lấy 6 tháng gần nhất.
export function useMonthRangeParams() {
  const [searchParams, setSearchParams] = useSearchParams()
  const range = { from: searchParams.get('from') || undefined, to: searchParams.get('to') || undefined }
  const setRange = (next) => setSearchParams(next ? { from: next.from, to: next.to } : {})
  return [range, setRange]
}

// Gọi API thống kê theo khoảng tháng. Trong lúc tải khoảng mới vẫn giữ số liệu cũ (loading = true)
// để trang không nháy; result = { key, data } hoặc { key, error }.
export function useStatisticsReport(fetcher, range) {
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = `${range.from ?? ''}|${range.to ?? ''}|${reloadKey}`

  useEffect(() => {
    let active = true
    const [from, to] = requestKey.split('|')
    fetcher({ from, to })
      .then((data) => active && setResult({ key: requestKey, data }))
      .catch((error) => active && setResult({ key: requestKey, error }))
    return () => {
      active = false
    }
  }, [fetcher, requestKey])

  return {
    result,
    loading: result?.key !== requestKey,
    reload: () => setReloadKey((key) => key + 1),
  }
}
