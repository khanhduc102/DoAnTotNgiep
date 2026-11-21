import './ui.css'
import './form.css'

// Khối nội dung có tiêu đề (h2 trong HTML), viền mảnh, bóng nhẹ.
// step: số thứ tự bước (form nhiều phần); description: một dòng giải thích dưới tiêu đề.
export default function SectionCard({ title, description, step, extra, children, className = '', bodyStyle }) {
  return (
    <section className={`dh-section ${className}`.trim()}>
      {(title || extra) && (
        <div className="dh-section__head">
          {title && (
            <div className="dh-section__heading">
              {step && <span className="dh-section__step" aria-hidden="true">{step}</span>}
              <div>
                <h2 className="dh-section__title">
                  {step && <span className="dh-sr-only">Bước {step}: </span>}
                  {title}
                </h2>
                {description && <p className="dh-section__description">{description}</p>}
              </div>
            </div>
          )}
          {extra}
        </div>
      )}
      <div className="dh-section__body" style={bodyStyle}>
        {children}
      </div>
    </section>
  )
}
