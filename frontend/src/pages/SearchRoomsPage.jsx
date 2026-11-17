import { Badge, Button, Card, Col, Drawer, Empty, Flex, Grid, Pagination, Result, Row, Select, Spin, Tag, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import PageState from '../components/common/PageState'
import RoomCard from '../components/rooms/RoomCard'
import SearchFilters from '../components/rooms/SearchFilters'
import { listAmenities } from '../services/amenityService'
import { searchRooms } from '../services/roomService'
import { buildSearch, describeFilters, hasFilters, PAGE_SIZE, readSearch, SORT_OPTIONS } from '../utils/searchParams'

const { Title, Text } = Typography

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
    if (!result) return <PageState status="loading" />
    if (result.error?.status === 400) {
      const details = Object.values(result.error.errors ?? {}).join('. ')
      return (
        <Result
          status="warning"
          title={result.error.message}
          subTitle={details}
          extra={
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
      if (!hasFilters(filters)) return <Empty description="Hiện chưa có phòng nào đang cho thuê" style={{ padding: 32 }} />
      return (
        <Empty description="Không tìm thấy phòng phù hợp với bộ lọc" style={{ padding: 32 }}>
          <Text type="secondary">Thử bỏ bớt bộ lọc:</Text>
          <Flex gap={8} wrap justify="center" style={{ margin: '8px 0 16px' }}>
            {chips.map((chip) => (
              <Tag
                key={chip.key}
                closable
                onClose={(e) => {
                  e.preventDefault()
                  applyFilters(chip.remove(filters))
                }}
              >
                {chip.label}
              </Tag>
            ))}
          </Flex>
          <Button type="primary" onClick={clearFilters}>
            Xóa tất cả bộ lọc
          </Button>
        </Empty>
      )
    }
    return (
      <Flex vertical gap={16}>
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
            current={page}
            pageSize={PAGE_SIZE}
            total={result.pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ page: next })}
          />
        )}
      </Flex>
    )
  }

  const total = result && !result.error ? result.pagination.total : null

  return (
    <Row gutter={[16, 16]}>
      {isDesktop && (
        <Col lg={7}>
          <Card title="Bộ lọc" size="small">
            {filterForm}
          </Card>
        </Col>
      )}
      <Col xs={24} lg={17}>
        <Flex justify="space-between" align="center" gap={8} wrap style={{ marginBottom: 12 }}>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              Tìm phòng
            </Title>
            {total !== null && <Text type="secondary">Tìm thấy {total} phòng</Text>}
          </div>
          <Flex gap={8} align="center">
            {!isDesktop && (
              <Badge count={chips.length} size="small">
                <Button onClick={() => setDrawerOpen(true)}>Bộ lọc</Button>
              </Badge>
            )}
            <Select
              aria-label="Sắp xếp"
              value={SORT_OPTIONS.some((option) => option.value === sort) ? sort : undefined}
              placeholder="Sắp xếp"
              options={SORT_OPTIONS}
              onChange={(value) => goTo({ sort: value })}
              style={{ width: 170 }}
            />
          </Flex>
        </Flex>
        <Spin spinning={loading && Boolean(result)}>{renderContent()}</Spin>
      </Col>
      {!isDesktop && (
        <Drawer title="Bộ lọc" open={drawerOpen} onClose={() => setDrawerOpen(false)} size={340}>
          {filterForm}
        </Drawer>
      )}
    </Row>
  )
}
