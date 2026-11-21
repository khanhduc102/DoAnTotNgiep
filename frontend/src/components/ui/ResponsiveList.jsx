import { Grid, Pagination, Spin, Table } from 'antd'
import './ui.css'
import './list.css'

// Bảng trên màn rộng, danh sách thẻ trên màn hẹp (không cuộn ngang).
// Nhận đúng props của antd Table; renderCard(record) vẽ nội dung một thẻ.
// cardsBelow: mốc antd mà dưới đó hiện dạng thẻ: 'md' (mặc định, điện thoại) | 'lg' | 'xl' (bảng nhiều cột).
export default function ResponsiveList({ renderCard, cardsBelow = 'md', dataSource = [], rowKey = 'id', pagination, locale, loading, ...tableProps }) {
  const screens = Grid.useBreakpoint()
  // Lần render đầu chưa đo xong màn hình thì coi như màn rộng
  if (screens[cardsBelow] !== false) {
    return <Table rowKey={rowKey} dataSource={dataSource} pagination={pagination} locale={locale} loading={loading} {...tableProps} />
  }
  const keyOf = (record) => (typeof rowKey === 'function' ? rowKey(record) : record[rowKey])
  return (
    <Spin spinning={Boolean(loading)}>
      {dataSource.length === 0 ? (
        <div className="dh-card-list__item">{locale?.emptyText}</div>
      ) : (
        <ul className="dh-card-list">
          {dataSource.map((record) => (
            <li key={keyOf(record)}>{renderCard(record)}</li>
          ))}
        </ul>
      )}
      {pagination && pagination.total > pagination.pageSize && (
        <Pagination simple className="dh-pagination" align="center" {...pagination} />
      )}
    </Spin>
  )
}
