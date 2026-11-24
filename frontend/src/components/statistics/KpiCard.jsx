import './statistics.css'

// Một chỉ số trong dải số liệu (.dh-kpi-grid): tên chỉ số, giá trị lớn, children (vd thanh tiến độ),
// dòng giải thích, action (liên kết đi tiếp).
// iconTone: 'default' | 'unpaid' | 'pending': tô màu trạng thái cho con số cần chú ý.
// icon: giữ để tương thích nơi gọi cũ, không còn vẽ (dải số liệu không dùng ô icon).
// eslint-disable-next-line no-unused-vars
export default function KpiCard({ title, value, description, children, action, testId, icon, iconTone = 'default' }) {
  return (
    <section className={`dh-kpi${iconTone === 'default' ? '' : ` dh-kpi--${iconTone}`}`} data-testid={testId}>
      <div className="dh-kpi__head">
        <h2 className="dh-kpi__title">{title}</h2>
      </div>
      <div className="dh-kpi__value" data-kpi-value>
        {value}
      </div>
      {children}
      {description && <p className="dh-kpi__description">{description}</p>}
      {action && <div className="kpi-card-action">{action}</div>}
    </section>
  )
}
