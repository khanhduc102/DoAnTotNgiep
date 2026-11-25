import { Button, Select, Tabs } from 'antd'
import { CircleCheck, DoorOpen, EyeOff, FileText, House, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StatusTag from '../../components/common/StatusTag'
import RoomThumb from '../../components/rooms/RoomThumb'
import KpiCard from '../../components/statistics/KpiCard'
import CtaButton from '../../components/ui/CtaButton'
import Icon from '../../components/ui/Icon'
import ItemCard from '../../components/ui/ItemCard'
import MoneyText from '../../components/ui/MoneyText'
import PageHeader from '../../components/ui/PageHeader'
import { ToneBadge } from '../../components/ui/StatusBadge'
import { POST_STATUSES } from '../../config/statuses'
import { listMyRooms } from '../../services/roomService'
import { formatAddress } from '../../utils/address'
import { formatArea, formatDay, formatNumber } from '../../utils/format'
import '../../components/statistics/statistics.css'
import '../../components/rooms/rooms.css'
import '../../components/ui/list.css'

// Bộ lọc theo trạng thái (trên URL ?status=): tất cả, còn trống, đã thuê, còn trống mà chưa hiện trên trang tìm phòng
const FILTERS = [
  { key: '', label: 'Tất cả', test: () => true, count: (s) => s.total },
  { key: 'AVAILABLE', label: 'Còn trống', test: (room) => room.status === 'AVAILABLE', count: (s) => s.available },
  { key: 'RENTED', label: 'Đã thuê', test: (room) => room.status === 'RENTED', count: (s) => s.rented },
  { key: 'UNLISTED', label: 'Chưa hiển thị', test: (room) => room.status === 'AVAILABLE' && !room.listed, count: (s) => s.unlisted },
]

// Tin đăng của phòng: huy hiệu theo trạng thái tin mới nhất, chưa có tin thì ghi rõ
function PostBadge({ post }) {
  if (!post) return <ToneBadge tone="neutral">Chưa có tin</ToneBadge>
  return <ToneBadge tone={POST_STATUSES[post.status]?.tone}>Tin: {POST_STATUSES[post.status]?.label.toLowerCase()}</ToneBadge>
}

// Một phòng: trạng thái phòng và tin; dải ba con số (giá thuê, diện tích, người thuê); hợp đồng nếu đã thuê;
// lý do từ chối nếu tin bị từ chối; các nút đi tiếp
function RoomItem({ room }) {
  const navigate = useNavigate()
  const { post, contract } = room

  let tenant = <span className="dh-figures__empty">Chưa có</span>
  if (contract) tenant = contract.tenant.fullName
  else if (room.status === 'RENTED') tenant = <span className="dh-figures__empty">Đánh dấu thủ công</span>

  return (
    <ItemCard
      className="dh-item--photo"
      data-room-id={room.id}
      headingLevel={3}
      media={<RoomThumb src={room.coverImage} />}
      title={`Phòng ${room.code}`}
      badges={
        <>
          <StatusTag type="room" status={room.status} />
          <PostBadge post={post} />
          {room.listed && <ToneBadge tone="success">Đang hiển thị</ToneBadge>}
        </>
      }
      actions={
        <>
          {post?.status === 'APPROVED' && <Button onClick={() => navigate(`/rooms/${room.id}`)}>Xem tin</Button>}
          {post ? (
            <Button onClick={() => navigate(`/owner/posts?status=${post.status}`)}>Quản lý tin</Button>
          ) : (
            <Button type="primary" onClick={() => navigate('/owner/posts/new')}>
              Đăng tin cho phòng này
            </Button>
          )}
          {contract && <Button onClick={() => navigate('/owner/contracts')}>Xem hợp đồng</Button>}
        </>
      }
    >
      <dl className="dh-figures dh-item__figures dh-item__figures--first">
        <div>
          <dt>Giá thuê</dt>
          <dd>
            <MoneyText value={room.price} variant="strong" />
            <span className="dh-figures__unit">/tháng</span>
          </dd>
        </div>
        <div>
          <dt>Diện tích</dt>
          <dd>{formatArea(room.area)}</dd>
        </div>
        <div>
          <dt>Người thuê</dt>
          <dd>{tenant}</dd>
        </div>
      </dl>
      {contract && (
        <p className="dh-item__meta">
          <Icon as={FileText} size={16} />
          <span>
            Hợp đồng {contract.code} · đến {formatDay(contract.endDate.slice(0, 10))} ·{' '}
            <a href={`tel:${contract.tenant.phone}`}>{contract.tenant.phone}</a>
          </span>
        </p>
      )}
      {!contract && room.status === 'RENTED' && (
        <p className="dh-item__meta">Phòng được đánh dấu đã thuê, chưa có hợp đồng trên hệ thống.</p>
      )}
      {post?.status === 'REJECTED' && (
        <div className="dh-reply dh-reply--danger">
          <span className="dh-reply__label">Lý do Admin từ chối tin</span>
          {post.rejectReason || 'Không ghi lý do'}
        </div>
      )}
    </ItemCard>
  )
}

// UC-20: Phòng của tôi - chủ trọ biết mình có bao nhiêu phòng, phòng nào còn trống, phòng nào đã có người thuê.
// Bộ lọc trạng thái và nhà trọ nằm trên URL (?status=&property=) để F5 hay quay lại vẫn giữ.
export default function MyRoomsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)

  const filterKey = searchParams.get('status') ?? ''
  const filter = FILTERS.find((item) => item.key === filterKey) ?? FILTERS[0]
  const propertyId = Number(searchParams.get('property')) || null

  useEffect(() => {
    let active = true
    listMyRooms()
      .then((data) => active && setResult({ key: reloadKey, data }))
      .catch((err) => active && setResult({ key: reloadKey, error: err.message }))
    return () => {
      active = false
    }
  }, [reloadKey])

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  // Nhóm phòng theo nhà trọ (giữ thứ tự từ API); mỗi nhóm kèm số phòng trống / tổng
  const groups = useMemo(() => {
    const map = new Map()
    for (const room of result?.data?.items ?? []) {
      if (!map.has(room.property.id)) map.set(room.property.id, { property: room.property, rooms: [] })
      map.get(room.property.id).rooms.push(room)
    }
    return [...map.values()]
  }, [result])

  const loading = !result || result.key !== reloadKey
  const reload = () => setReloadKey((key) => key + 1)

  const renderContent = () => {
    if (loading) return <PageState status="loading" />
    if (result.error) return <PageState status="error" message={result.error} onRetry={reload} />
    const { summary } = result.data
    if (summary.total === 0) {
      return (
        <PageState
          status="empty"
          message="Bạn chưa có phòng nào. Tạo nhà trọ, phòng và tin đăng ở trang Đăng tin."
          action={
            <Button type="primary" onClick={() => navigate('/owner/posts/new')}>
              Đăng tin
            </Button>
          }
        />
      )
    }

    const visibleGroups = groups
      .filter((group) => !propertyId || group.property.id === propertyId)
      .map((group) => ({ ...group, shown: group.rooms.filter(filter.test) }))
      .filter((group) => group.shown.length > 0)

    return (
      <>
        <div className="dh-kpi-grid">
          <KpiCard icon={House} title="Tổng số phòng" value={formatNumber(summary.total)} description={`${groups.length} nhà trọ`} />
          <KpiCard
            icon={DoorOpen}
            title="Còn trống"
            value={formatNumber(summary.available)}
            description="Phòng đang chờ người thuê"
          />
          <KpiCard
            icon={CircleCheck}
            title="Đã cho thuê"
            value={formatNumber(summary.rented)}
            description={`Lấp đầy ${formatNumber(Math.round((summary.rented / summary.total) * 1000) / 10)}%`}
          />
          <KpiCard
            icon={EyeOff}
            iconTone={summary.unlisted > 0 ? 'pending' : 'default'}
            title="Trống nhưng chưa hiển thị"
            value={formatNumber(summary.unlisted)}
            description="Chưa có tin đã duyệt nên người thuê không tìm thấy"
          />
        </div>

        <div className="dh-toolbar">
          <Tabs
            activeKey={filter.key}
            onChange={(key) => setParam('status', key)}
            items={FILTERS.map((item) => ({ key: item.key, label: `${item.label} (${item.count(summary)})` }))}
          />
          {groups.length > 1 && (
            <span className="dh-inline-field">
              <span aria-hidden="true">Nhà trọ</span>
              <Select
                style={{ minWidth: 200 }}
                value={propertyId ?? ''}
                onChange={(value) => setParam('property', value ? String(value) : '')}
                options={[
                  { value: '', label: 'Tất cả nhà trọ' },
                  ...groups.map(({ property }) => ({ value: property.id, label: property.name })),
                ]}
                // antd Select không chuyển aria-labelledby xuống ô nhập; tên đọc chứa đúng chữ đang hiện ("Nhà trọ")
                aria-label="Lọc theo nhà trọ"
              />
            </span>
          )}
        </div>

        {visibleGroups.length === 0 ? (
          <PageState status="empty" message={`Không có phòng nào ở mục "${filter.label.toLowerCase()}"`} />
        ) : (
          visibleGroups.map(({ property, rooms, shown }) => {
            const free = rooms.filter((room) => room.status === 'AVAILABLE').length
            return (
              <section key={property.id} className="dh-room-group" aria-labelledby={`property-${property.id}`}>
                <header className="dh-room-group__head">
                  <h2 id={`property-${property.id}`}>{property.name}</h2>
                  <p>
                    {formatAddress(property)} · {rooms.length} phòng, {free} còn trống
                  </p>
                </header>
                <div className="dh-list">
                  {shown.map((room) => (
                    <RoomItem key={room.id} room={room} />
                  ))}
                </div>
              </section>
            )
          })
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Phòng của tôi"
        description="Xem nhanh mọi phòng: phòng nào còn trống, phòng nào đã có người thuê và tin đăng của từng phòng."
        actions={
          <CtaButton icon={<Icon as={Plus} size={18} />} onClick={() => navigate('/owner/posts/new')}>
            Đăng tin cho thuê
          </CtaButton>
        }
      />
      {renderContent()}
    </>
  )
}
