import { Badge, Button, Col, Drawer, Grid, Pagination, Row, Select, Spin } from 'antd'
import { SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import PageState from '../components/common/PageState'
import RoomCard from '../components/rooms/RoomCard'
import SearchFilters from '../components/rooms/SearchFilters'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'
import PageHeader from '../components/ui/PageHeader'
import SectionCard from '../components/ui/SectionCard'
import { listAmenities } from '../services/amenityService'
import { searchRooms } from '../services/roomService'
import { buildSearch, describeFilters, hasFilters, PAGE_SIZE, readSearch, SORT_OPTIONS } from '../utils/searchParams'
import '../components/rooms/rooms.css'

// UC-11: tìm phòng, công khai. Bộ lọc, cách sắp xếp, trang đều nằm trên URL
// nên làm mới trang, Quay lại/Tiến tới và chia sẻ link đều giữ nguyên kết quả.
export default function SearchRoomsPage() {
  const screens = Grid.useBreakpoint()
  const isDesktop = screens.lg
  const [searchParams, setSearchParams] = useSearchParams()
  const { filters, sort, page } = readSearch(searchParams)
  const filtersKey = buildSearch({ filters }).toString()

  const query = buildSearch({ filters, sort, page })
  query.set('limit', String(PAGE_SIZE))
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = `${query}|${reloadKey}`
  const loading = result?.key !== requestKey

  const [amenities, setAmenities] = useState([])
  const [amenityError, setAmenityError] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    listAmenities()
      .then(setAmenities)
      .catch(() => setAmenityError('Không tải được danh sách tiện ích'))
  }, [])

  useEffect(() => {
    let active = true
    const [queryString] = requestKey.split('|')
    searchRooms(queryString)
      .then((data) => active && setResult({ key: requestKey, ...data }))
      .catch((err) => active && setResult({ key: requestKey, error: err }))
    return () => {
      active = false
    }
  }, [requestKey])

  const goTo = (next) => {
    setSearchParams(buildSearch({ filters, sort, page: 1, ...next }))
    window.scrollTo({ top: 0 })
  }
  const applyFilters = (nextFilters) => {
    goTo({ filters: nextFilters })
    setDrawerOpen(false)
  }
  const clearFilters = () => applyFilters({})

  const chips = describeFilters(filters, amenities)
  const filterForm = (
    <SearchFilters
      key={filtersKey}
      filters={filters}
      amenities={amenities}
      amenityError={amenityError}
      onApply={applyFilters}
      onReset={clearFilters}
    />
  )

  const renderContent = () => {
    if (!result) return <PageState status="loading" skeleton="grid" />
    if (result.error?.status === 400) {
      const details = Object.values(result.error.errors ?? {}).join('. ')
      return (
        <EmptyState
          tone="error"
          title={result.error.message}
          description={details}
          action={
            <Button type="primary" onClick={clearFilters}>
              Xóa bộ lọc
            </Button>
          }
        />
      )
    }
    if (result.error) {
      return <PageState status="error" message={result.error.message} onRetry={() => setReloadKey((k) => k + 1)} />
    }
    if (result.items.length === 0) {
      if (!hasFilters(filters)) {
        return <EmptyState title="Hiện chưa có phòng nào đang cho thuê" description="Bạn quay lại sau nhé, phòng mới được đăng mỗi ngày." />
      }
      return (
        <EmptyState
          icon={SearchX}
          title="Không tìm thấy phòng phù hợp với bộ lọc"
          description="Thử bỏ bớt điều kiện ở các thẻ bộ lọc phía trên, hoặc xóa hết để xem mọi phòng."
          action={
            <Button type="primary" onClick={clearFilters}>
              Xóa tất cả bộ lọc
            </Button>
          }
        />
      )
    }
    return (
      <>
        <h2 className="dh-sr-only">Kết quả tìm kiếm</h2>
        <Row gutter={[16, 16]}>
          {result.items.map((room) => (
            <Col key={room.id} xs={24} sm={12} xl={8}>
              <RoomCard room={room} />
            </Col>
          ))}
        </Row>
        {result.pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            style={{ marginTop: 24 }}
            current={page}
            pageSize={PAGE_SIZE}
            total={result.pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ page: next })}
          />
        )}
      </>
    )
  }

  const total = result && !result.error ? result.pagination.total : null

  return (
    <>
      <PageHeader
        title="Tìm phòng"
        description={<span aria-live="polite">{total !== null ? `Tìm thấy ${total} phòng đang cho thuê` : 'Đang tìm phòng…'}</span>}
        actions={
          <div className="dh-search-toolbar">
            {!isDesktop && (
              <Badge count={chips.length} color="var(--dh-color-accent)">
                <Button icon={<Icon as={SlidersHorizontal} size={18} />} onClick={() => setDrawerOpen(true)}>
                  Bộ lọc
                </Button>
              </Badge>
            )}
            <Select
              aria-label="Sắp xếp"
              value={SORT_OPTIONS.some((option) => option.value === sort) ? sort : undefined}
              placeholder="Sắp xếp"
              options={SORT_OPTIONS}
              onChange={(value) => goTo({ sort: value })}
            />
          </div>
        }
      />
      <Row gutter={[24, 24]}>
        {isDesktop && (
          <Col lg={7}>
            <SectionCard title="Bộ lọc">{filterForm}</SectionCard>
          </Col>
        )}
        <Col xs={24} lg={17}>
          {chips.length > 0 && (
            <div className="dh-active-filters" aria-label="Bộ lọc đang áp dụng">
              {chips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="dh-filter-chip"
                  aria-label={`Bỏ lọc ${chip.label}`}
                  onClick={() => applyFilters(chip.remove(filters))}
                >
                  {chip.label}
                  <Icon as={X} size={16} />
                </button>
              ))}
              <Button type="link" onClick={clearFilters}>
                Xóa tất cả
              </Button>
            </div>
          )}
          <Spin spinning={loading && Boolean(result)}>{renderContent()}</Spin>
        </Col>
      </Row>
      {!isDesktop && (
        <Drawer title="Bộ lọc" open={drawerOpen} onClose={() => setDrawerOpen(false)} size={340}>
          {filterForm}
        </Drawer>
      )}
    </>
  )
}
