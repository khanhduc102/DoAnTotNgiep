import './list.css'

// Thẻ một mục trong danh sách (tin đăng, yêu cầu thuê, hợp đồng, hóa đơn).
// media: ảnh nhỏ bên trái; title: tiêu đề (h2); badges: huy hiệu trạng thái; children: thông tin;
// actions: hàng nút dưới cùng (điện thoại chia đều bề ngang); highlighted: viền nổi (mở từ liên kết).
// Điện thoại: chỉ tiêu đề nằm cạnh ảnh, thông tin dàn hết bề ngang bên dưới. Từ 576px: thông tin nằm cạnh ảnh.
// Thuộc tính còn lại (vd data-post-id) gắn vào thẻ ngoài cùng.
// headingLevel: cấp tiêu đề (mặc định 2; 3 khi thẻ nằm dưới một tiêu đề nhóm h2, vd nhóm theo nhà trọ).
// className: lớp thêm cho thẻ ngoài (vd dh-item--photo: ảnh lớn hơn ở các trang chủ trọ).
export default function ItemCard({ media, title, badges, children, actions, highlighted = false, headingLevel = 2, className = '', ...rest }) {
  const Heading = `h${headingLevel}`
  return (
    <article className={`dh-item${highlighted ? ' dh-item--highlight' : ''}${className ? ` ${className}` : ''}`} {...rest}>
      <div className={`dh-item__main${media ? '' : ' dh-item__main--no-media'}`}>
        {media && <div className="dh-item__media">{media}</div>}
        <div className="dh-item__head">
          <Heading className="dh-item__title">{title}</Heading>
          {badges && <div className="dh-item__badges">{badges}</div>}
        </div>
        {children && <div className="dh-item__body">{children}</div>}
      </div>
      {actions && <div className="dh-item__actions">{actions}</div>}
    </article>
  )
}
