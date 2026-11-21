import { Button, Flex, Select } from 'antd'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import Icon from '../ui/Icon'
import PropertyFormModal from './PropertyFormModal'

// Chọn nhà trọ (control của antd Form.Item) + nút tạo nhà trọ mới.
// id: Form.Item truyền vào để nhãn "Nhà trọ" gắn đúng ô chọn.
export default function PropertySelect({ id, value, onChange, properties, onCreated, disabled = false }) {
  const [modalOpen, setModalOpen] = useState(false)

  const handleCreated = (property) => {
    setModalOpen(false)
    onCreated(property)
    onChange?.(property.id)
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
          label: `${property.name} — ${property.address}, ${property.district}`,
        }))}
      />
      <Button icon={<Icon as={Plus} size={18} />} onClick={() => setModalOpen(true)} disabled={disabled}>
        Tạo nhà trọ mới
      </Button>
      <PropertyFormModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={handleCreated} />
    </Flex>
  )
}
