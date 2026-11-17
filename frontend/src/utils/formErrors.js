// Gắn lỗi theo từng trường do server trả về (err.errors) vào đúng ô của antd Form.
// fieldNames: các ô có trên form.
// fieldMap (tùy chọn): tên trường của server -> tên ô trên form, vd { description: 'roomDescription' }.
// Trả về true nếu đã gắn được ít nhất một lỗi.
export function applyServerErrors(form, err, fieldNames, fieldMap = {}) {
  if (!err?.errors) return false
  const fields = Object.entries(err.errors)
    .map(([name, message]) => [fieldMap[name] ?? name, message])
    .filter(([name]) => fieldNames.includes(name))
    .map(([name, message]) => ({ name, errors: [message] }))
  form.setFields(fields)
  return fields.length > 0
}
