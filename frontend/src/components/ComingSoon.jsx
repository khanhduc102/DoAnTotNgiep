import { Card, Typography } from 'antd'

const { Title, Paragraph } = Typography

// Khung tạm cho các trang theo vai trò, sẽ thay bằng chức năng thật ở các task sau
export default function ComingSoon({ title, description, features }) {
  return (
    <Card>
      <Title level={3}>{title}</Title>
      <Paragraph>{description}</Paragraph>
      <Paragraph strong>Chức năng sắp có:</Paragraph>
      <ul>
        {features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
    </Card>
  )
}
