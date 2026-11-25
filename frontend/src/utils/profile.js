// Hồ sơ cá nhân hóa (UC-10): nhãn tiếng Việt cho các mã backend trả về, giữ nguyên mã khi gửi lên server

export const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'OTHER', label: 'Khác' },
  { value: 'UNDISCLOSED', label: 'Không muốn nói' },
]

export const OCCUPATION_OPTIONS = [
  { value: 'STUDENT', label: 'Sinh viên' },
  { value: 'EMPLOYEE', label: 'Đi làm' },
  { value: 'FREELANCER', label: 'Làm tự do' },
  { value: 'OTHER', label: 'Khác' },
]

export const HABIT_OPTIONS = [
  { value: 'NON_SMOKER', label: 'Không hút thuốc' },
  { value: 'COOKS', label: 'Có nấu ăn' },
  { value: 'HAS_PET', label: 'Nuôi thú cưng' },
  { value: 'LATE_NIGHT', label: 'Hay về khuya' },
]

const labelOf = (options, value) => options.find((option) => option.value === value)?.label ?? null

export const genderLabel = (value) => labelOf(GENDER_OPTIONS, value)
export const occupationLabel = (value) => labelOf(OCCUPATION_OPTIONS, value)
export const habitLabel = (value) => labelOf(HABIT_OPTIONS, value)

// Giới thiệu ngắn, giống backend (cột VARCHAR(300))
export const BIO_MAX_LENGTH = 300
// Tuổi tối thiểu khi nhập ngày sinh, giống backend
export const MIN_AGE = 15

// Tuổi tròn từ ngày sinh "YYYY-MM-DD" (theo ngày trên máy người dùng)
export function ageFromDay(day, now = new Date()) {
  if (!day) return null
  const [year, month, date] = day.split('-').map(Number)
  const age = now.getFullYear() - year
  const hadBirthday = now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= date)
  return hadBirthday ? age : age - 1
}

// "08:00-21:00" -> "8:00 – 21:00"
export function formatContactHours(value) {
  if (!value) return ''
  return value
    .split('-')
    .map((time) => time.replace(/^0(\d)/, '$1'))
    .join(' – ')
}

// Một dòng tóm tắt người thuê cho chủ trọ: "Sinh viên · 22 tuổi · Nữ" (bỏ mục trống, "Không muốn nói" không hiện)
export function tenantSummary({ occupation, age, gender }) {
  return [
    occupationLabel(occupation),
    age !== null && age !== undefined ? `${age} tuổi` : null,
    gender && gender !== 'UNDISCLOSED' ? genderLabel(gender) : null,
  ]
    .filter(Boolean)
    .join(' · ')
}
