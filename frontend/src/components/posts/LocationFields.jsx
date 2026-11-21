import { Alert, Button, Col, Form, Row, Select } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { listProvinces, listWards } from '../../services/locationService'
import { searchKey } from '../../utils/address'

const toOptions = (items) => items.map(({ name }) => ({ value: name, label: name, key: searchKey(name) }))

// Gõ tìm không cần dấu, khớp một phần tên ("hai chau" -> "Phường Hải Châu")
const SEARCH = { filterOption: (input, option) => option.key.includes(searchKey(input).trim()) }

// Hai ô chọn địa chỉ theo địa giới sau sáp nhập 01/07/2025: tỉnh/thành phố -> phường/xã (không còn quận/huyện).
// Đặt bên trong Form (trường "province", "ward"). legacy: địa chỉ đang lưu của nhà trọ khi sửa, để nhận ra
// địa chỉ theo đơn vị hành chính cũ và nhắc chủ trọ chọn lại.
export default function LocationFields({ form, legacy }) {
  const [provinces, setProvinces] = useState({ status: 'loading', items: [] })
  const [wardsByCode, setWardsByCode] = useState({})
  const [reloadKey, setReloadKey] = useState(0)
  const province = Form.useWatch('province', form)
  const ward = Form.useWatch('ward', form)

  useEffect(() => {
    let active = true
    listProvinces()
      .then((items) => active && setProvinces({ status: 'ready', items }))
      .catch((err) => active && setProvinces({ status: 'error', items: [], message: err.message }))
    return () => {
      active = false
    }
  }, [reloadKey])

  const provinceCode = provinces.items.find((item) => item.name === province)?.code
  const wards = provinceCode ? wardsByCode[provinceCode] : undefined

  useEffect(() => {
    if (!provinceCode || wardsByCode[provinceCode]) return undefined
    let active = true
    listWards(provinceCode)
      .then((items) => active && setWardsByCode((prev) => ({ ...prev, [provinceCode]: { status: 'ready', items } })))
      .catch((err) => active && setWardsByCode((prev) => ({ ...prev, [provinceCode]: { status: 'error', items: [], message: err.message } })))
    return () => {
      active = false
    }
  }, [provinceCode, wardsByCode])

  const provinceOptions = useMemo(() => toOptions(provinces.items), [provinces.items])
  const wardOptions = useMemo(() => toOptions(wards?.items ?? []), [wards])

  // Địa chỉ cũ: tỉnh không có trong danh mục mới, hoặc phường không thuộc tỉnh đó. Chỉ nhắc khi chủ trọ còn
  // giữ nguyên tỉnh/phường cũ (chọn lại rồi thì thôi).
  const keepsLegacy = Boolean(legacy) && province === legacy.province && ward === legacy.ward
  const legacyProvince = provinces.status === 'ready' && !provinceCode
  const legacyWard = wards?.status === 'ready' && !wards.items.some((item) => item.name === ward)
  const showLegacy = keepsLegacy && (legacyProvince || legacyWard)

  const retryWards = () =>
    setWardsByCode((prev) => {
      const next = { ...prev }
      delete next[provinceCode]
      return next
    })

  return (
    <>
      {showLegacy && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          title="Địa chỉ đang theo đơn vị hành chính cũ, hãy chọn lại theo địa giới mới"
          description={`Đang lưu: ${[legacy.ward, legacy.district, legacy.province].filter(Boolean).join(', ')}. Từ 01/07/2025 không còn quận/huyện; chọn lại tỉnh/thành phố và phường/xã để địa chỉ tìm được trên bản đồ. Giữ nguyên thì nhà trọ vẫn lưu địa chỉ cũ.`}
        />
      )}
      {provinces.status === 'error' && (
        <Alert
          type="error"
          showIcon
          role="alert"
          style={{ marginBottom: 16 }}
          title={`Không tải được danh sách tỉnh/thành phố: ${provinces.message}`}
          action={
            <Button size="small" onClick={() => setReloadKey((key) => key + 1)}>
              Thử lại
            </Button>
          }
        />
      )}
      {wards?.status === 'error' && (
        <Alert
          type="error"
          showIcon
          role="alert"
          style={{ marginBottom: 16 }}
          title={`Không tải được danh sách phường/xã: ${wards.message}`}
          action={
            <Button size="small" onClick={retryWards}>
              Thử lại
            </Button>
          }
        />
      )}
      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item name="province" label="Tỉnh/thành phố" rules={[{ required: true, message: 'Vui lòng chọn tỉnh/thành phố' }]}>
            <Select
              showSearch={SEARCH}
              options={provinceOptions}
              loading={provinces.status === 'loading'}
              placeholder="Chọn hoặc gõ tên tỉnh/thành"
              notFoundContent="Không có tỉnh/thành phù hợp"
              onChange={() => form.setFieldValue('ward', undefined)}
            />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item name="ward" label="Phường/xã" rules={[{ required: true, message: 'Vui lòng chọn phường/xã' }]}>
            <Select
              showSearch={SEARCH}
              options={wardOptions}
              disabled={!provinceCode}
              loading={Boolean(provinceCode) && !wards}
              placeholder={provinceCode ? 'Chọn hoặc gõ tên phường/xã' : 'Chọn tỉnh/thành phố trước'}
              notFoundContent="Không có phường/xã phù hợp"
            />
          </Form.Item>
        </Col>
      </Row>
    </>
  )
}
