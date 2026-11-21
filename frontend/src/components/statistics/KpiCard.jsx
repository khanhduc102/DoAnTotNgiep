import Icon from '../ui/Icon'
import './statistics.css'

// Thẻ số liệu: tên chỉ số (+ icon), giá trị lớn, children (vd thanh tiến độ), dòng giải thích, action (liên kết đi tiếp).
// iconTone: 'default' | 'unpaid' | 'pending' (nền icon theo tông trạng thái)
export default function KpiCard({ title, value, description, children, action, testId, icon, iconTone = 'default' }) {
  return (
    <section className="dh-kpi" data-testid={testId}>
      <div className="dh-kpi__head">
        <h2 className="dh-kpi__title">{title}</h2>
        {icon && (
          <span className={`dh-kpi__icon dh-kpi__icon--${iconTone}`}>
            <Icon as={icon} />
          </span>
        )}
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
