import './ui.css'
import './form.css'

// Khối nội dung có tiêu đề (h2 trong HTML), viền mảnh, bóng nhẹ.
// step: số thứ tự bước (form nhiều phần), stepCount: tổng số bước, hiện thành dòng chữ nhỏ "Bước 1/3" trên tiêu đề;
// description: một dòng giải thích dưới tiêu đề.
export default function SectionCard({ title, description, step, stepCount, extra, children, className = '', bodyStyle }) {
  return (
    <section className={`dh-section ${className}`.trim()}>
      {(title || extra) && (
        <div className="dh-section__head">
          {title && (
            <div className="dh-section__heading">
              <div>
                <h2 className="dh-section__title">
                  {step && (
                    <span className="dh-section__step">
                      Bước {step}
                      {stepCount ? `/${stepCount}` : ''}
                      <span className="dh-sr-only">: </span>
                    </span>
                  )}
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
