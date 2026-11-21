import { Button, Flex, Select } from 'antd'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import Icon from '../ui/Icon'
import PropertyFormModal from './PropertyFormModal'

// Chọn nhà trọ (control của antd Form.Item) + nút tạo nhà trọ mới + nút sửa nhà trọ đang chọn (UC-19).
// id: Form.Item truyền vào để nhãn "Nhà trọ" gắn đúng ô chọn.
// onUpdated(nhà trọ đã lưu): có thì hiện nút "Sửa nhà trọ này".
export default function PropertySelect({ id, value, onChange, properties, onCreated, onUpdated, disabled = false }) {
  // null | 'create' | 'edit'
  const [modal, setModal] = useState(null)
  const selected = properties.find((property) => property.id === value)

  const handleCreated = (property) => {
    setModal(null)
    onCreated(property)
    onChange?.(property.id)
  }
  const handleSaved = (property) => {
    setModal(null)
    onUpdated?.(property)
  }

  return (
    <Flex gap={8} wrap>
      <Select
        id={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder="Chọn nhà trọ"
        style={{ flex: '1 1 240px', minWidth: 0 }}
        notFoundContent="Chưa có nhà trọ, hãy tạo mới"
        options={properties.map((property) => ({
          value: property.id,
          label: `${property.name} — ${property.address}, ${property.ward}, ${property.district}, ${property.province}`,
        }))}
      />
      {onUpdated && selected && (
        <Button icon={<Icon as={Pencil} size={18} />} onClick={() => setModal('edit')}>
          Sửa nhà trọ này
        </Button>
      )}
      <Button icon={<Icon as={Plus} size={18} />} onClick={() => setModal('create')} disabled={disabled}>
        Tạo nhà trọ mới
      </Button>
      <PropertyFormModal
        open={modal !== null}
        property={modal === 'edit' ? selected : undefined}
        onClose={() => setModal(null)}
        onCreated={handleCreated}
        onSaved={handleSaved}
      />
    </Flex>
  )
}
