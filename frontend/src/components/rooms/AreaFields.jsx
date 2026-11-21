import { Col, Form, Select } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { listRoomLocations } from '../../services/roomService'
import { searchKey } from '../../utils/address'

const toOptions = (items) => items.map(({ name, roomCount }) => ({ value: name, label: name, roomCount, key: searchKey(name) }))

// Gõ tìm không cần dấu, khớp một phần tên ("da nang" -> "Thành phố Đà Nẵng")
const SEARCH = { filterOption: (input, option) => option.key.includes(searchKey(input).trim()) }

// Mỗi dòng trong danh sách: tên khu vực và số phòng đang cho thuê
const renderOption = (option) => (
  <span className="dh-area-option">
    <span>{option.label}</span>
    <span className="dh-area-option__count">{option.data.roomCount} phòng</span>
  </span>
)

// Hai ô chọn khu vực cho tìm phòng (UC-11): tỉnh/thành -> phường/xã, chỉ gồm nơi đang có phòng cho thuê.
// Đặt trong Form (trường "province", "ward"). colProps: bọc mỗi ô trong <Col> (dùng ở trang chủ).
export default function AreaFields({ form, colProps }) {
  const [locations, setLocations] = useState({ status: 'loading', items: [] })
  const province = Form.useWatch('province', form)

  useEffect(() => {
    let active = true
    listRoomLocations()
      .then((items) => active && setLocations({ status: 'ready', items }))
      .catch((err) => active && setLocations({ status: 'error', items: [], message: err.message }))
    return () => {
      active = false
    }
  }, [])

  const provinceOptions = useMemo(() => toOptions(locations.items), [locations.items])
  const wardOptions = useMemo(
    () => toOptions(locations.items.find((item) => item.name === province)?.wards ?? []),
    [locations.items, province],
  )
  const notFound =
    locations.status === 'error' ? `Không tải được danh sách khu vực: ${locations.message}` : 'Không có khu vực phù hợp'

  const fields = [
    <Form.Item key="province" name="province" label="Tỉnh/Thành phố">
      <Select
        showSearch={SEARCH}
        allowClear
        options={provinceOptions}
        optionRender={renderOption}
        loading={locations.status === 'loading'}
        placeholder="Tất cả tỉnh/thành"
        notFoundContent={notFound}
        onChange={() => form.setFieldValue('ward', undefined)}
        style={{ width: '100%' }}
      />
    </Form.Item>,
    <Form.Item key="ward" name="ward" label="Phường/Xã">
      <Select
        showSearch={SEARCH}
        allowClear
        options={wardOptions}
        optionRender={renderOption}
        disabled={!province}
        placeholder={province ? 'Tất cả phường/xã' : 'Chọn tỉnh/thành trước'}
        notFoundContent={notFound}
        style={{ width: '100%' }}
      />
    </Form.Item>,
  ]
  if (!colProps) return fields
  return fields.map((field) => (
    <Col key={field.key} {...colProps}>
      {field}
    </Col>
  ))
}
