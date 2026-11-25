import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// { user, token, notice, loggedOut, login, register, logout, clearNotice, changePassword, updateUser }
export function useAuth() {
  return useContext(AuthContext)
}
