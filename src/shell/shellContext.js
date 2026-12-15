import { createContext, useContext } from 'react'

export const ShellContext = createContext({ user: null, openAuth: () => {}, openCreate: () => {} })
export const useShell = () => useContext(ShellContext)
