import { request } from './httpClient'

// UC-01: { fullName, email, password, phone, role } -> { token, user }
export function register(data) {
  return request('/auth/register', { method: 'POST', body: data })
}

// UC-02: -> { token, user }
export function login(email, password) {
  return request('/auth/login', { method: 'POST', body: { email, password } })
}
