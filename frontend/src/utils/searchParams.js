import { formatArea, formatMoney } from './format'

// Bộ lọc tìm phòng (UC-11) <-> query trên URL, để làm mới trang / chia sẻ link vẫn giữ bộ lọc

export const PAGE_SIZE = 12
export const DEFAULT_SORT = 'newest'
export const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp đến cao' },
  { value: 'price_desc', label: 'Giá cao đến thấp' },
]

// Quận/huyện không còn ô nhập (địa giới mới 07/2025 không có cấp này) nhưng vẫn đọc từ URL cũ để không mất bộ lọc
const TEXT_KEYS = ['province', 'district', 'ward']
const NUMBER_KEYS = ['minPrice', 'maxPrice', 'minArea', 'maxArea', 'minOccupants']
const FILTER_KEYS = [...TEXT_KEYS, ...NUMBER_KEYS, 'amenityIds']

// Mốc chọn nhanh cho khoảng giá (đ/tháng) và diện tích (m²); "custom" = tự nhập từ / đến
export const CUSTOM_RANGE = 'custom'
export const PRICE_PRESETS = [
  { value: 'p1', label: 'Đến 2 triệu', max: 2000000 },
  { value: 'p2', label: '2 – 3 triệu', min: 2000000, max: 3000000 },
  { value: 'p3', label: '3 – 5 triệu', min: 3000000, max: 5000000 },
  { value: 'p4', label: 'Từ 5 triệu trở lên', min: 5000000 },
]
export const AREA_PRESETS = [
  { value: 'a1', label: 'Đến 20 m²', max: 20 },
  { value: 'a2', label: '20 – 30 m²', min: 20, max: 30 },
  { value: 'a3', label: 'Từ 30 m² trở lên', min: 30 },
]

// Khoảng (min, max) đang lọc -> mốc tương ứng; không lọc -> undefined; khoảng khác các mốc -> "custom"
export function presetOf(presets, min, max) {
  if (min === undefined && max === undefined) return undefined
  return presets.find((preset) => preset.min === min && preset.max === max)?.value ?? CUSTOM_RANGE
}

const isBlank = (value) => value === undefined || value === null || String(value).trim() === ''

// URL -> { filters, sort, page }. filters giữ nguyên chuỗi trên URL (amenityIds dạng "1,2");
// giá trị sai kiểu vẫn được gửi đi để backend trả 400 và trang báo lỗi rõ ràng.
export function readSearch(searchParams) {
  const filters = {}
  for (const key of FILTER_KEYS) {
    const value = searchParams.get(key)
    if (!isBlank(value)) filters[key] = value.trim()
  }
  const page = Number(searchParams.get('page'))
  return {
    filters,
    sort: searchParams.get('sort') || DEFAULT_SORT,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  }
}

// { filters, sort, page } -> URLSearchParams; bỏ ô trống và giá trị mặc định cho URL gọn
export function buildSearch({ filters = {}, sort = DEFAULT_SORT, page = 1 }) {
  const params = new URLSearchParams()
  for (const key of FILTER_KEYS) {
    if (!isBlank(filters[key])) params.set(key, String(filters[key]).trim())
  }
  if (sort !== DEFAULT_SORT) params.set('sort', sort)
  if (page > 1) params.set('page', String(page))
  return params
}

export function hasFilters(filters) {
  return Object.keys(filters).length > 0
}

// filters (chuỗi) -> giá trị cho form bộ lọc (số, mảng id)
export function filtersToForm(filters) {
  const values = {}
  for (const key of TEXT_KEYS) values[key] = filters[key]
  for (const key of NUMBER_KEYS) {
    values[key] = /^\d+(\.\d+)?$/.test(filters[key] ?? '') ? Number(filters[key]) : undefined
  }
  values.pricePreset = presetOf(PRICE_PRESETS, values.minPrice, values.maxPrice)
  values.areaPreset = presetOf(AREA_PRESETS, values.minArea, values.maxArea)
  values.amenityIds = (filters.amenityIds ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
  return values
}

// Giá trị form -> filters (chuỗi)
export function formToFilters(values) {
  const filters = {}
  for (const key of [...TEXT_KEYS, ...NUMBER_KEYS]) {
    if (!isBlank(values[key])) filters[key] = String(values[key]).trim()
  }
  if (values.amenityIds?.length) filters.amenityIds = values.amenityIds.join(',')
  return filters
}

function rangeLabel(min, max, format) {
  if (min !== undefined && max !== undefined) return `${format(min)} – ${format(max)}`
  return min !== undefined ? `từ ${format(min)}` : `đến ${format(max)}`
}

// Danh sách bộ lọc đang áp dụng để hiện thành thẻ có nút xóa: [{ key, label, remove(filters) }]
export function describeFilters(filters, amenities = []) {
  const chips = []
  const without = (...keys) => (current) => {
    const next = { ...current }
    keys.forEach((key) => delete next[key])
    return next
  }
  const labels = { province: 'Tỉnh/TP', district: 'Quận/Huyện', ward: 'Phường/Xã' }
  for (const key of TEXT_KEYS) {
    if (filters[key]) chips.push({ key, label: `${labels[key]}: ${filters[key]}`, remove: without(key) })
  }
  const toNumber = (value) => (value === undefined ? undefined : Number(value))
  if (filters.minPrice || filters.maxPrice) {
    const money = (value) => formatMoney(value)
    chips.push({
      key: 'price',
      label: `Giá ${rangeLabel(toNumber(filters.minPrice), toNumber(filters.maxPrice), money)}`,
      remove: without('minPrice', 'maxPrice'),
    })
  }
  if (filters.minArea || filters.maxArea) {
    chips.push({
      key: 'area',
      label: `Diện tích ${rangeLabel(toNumber(filters.minArea), toNumber(filters.maxArea), formatArea)}`,
      remove: without('minArea', 'maxArea'),
    })
  }
  if (filters.minOccupants) {
    chips.push({ key: 'occupants', label: `Từ ${filters.minOccupants} người ở`, remove: without('minOccupants') })
  }
  const ids = filtersToForm(filters).amenityIds
  for (const id of ids) {
    const name = amenities.find((amenity) => amenity.id === id)?.name ?? `Tiện ích #${id}`
    chips.push({
      key: `amenity-${id}`,
      label: name,
      remove: (current) => formToFilters({ ...filtersToForm(current), amenityIds: ids.filter((other) => other !== id) }),
    })
  }
  return chips
}
