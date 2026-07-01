'use client'

import { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react'
import type { UIPreferences } from '@/lib/ui-preferences'
import { DEFAULT_UI_PREFS } from '@/lib/ui-preferences'
import { updateUIPreferences } from '@/app/actions/ui-preferences'

interface UIPreferencesContextValue {
  prefs:        UIPreferences
  updatePrefs:  (patch: Partial<UIPreferences>) => void
}

const UIPreferencesContext = createContext<UIPreferencesContextValue>({
  prefs:        DEFAULT_UI_PREFS,
  updatePrefs:  () => {},
})

export function UIPreferencesProvider({
  children,
  initialPrefs,
}: {
  children:     React.ReactNode
  initialPrefs: UIPreferences
}) {
  const [prefs, setPrefs] = useState<UIPreferences>(initialPrefs)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Apply density class to <html> so components can read data-density
  useEffect(() => {
    document.documentElement.setAttribute('data-density', prefs.density)
  }, [prefs.density])

  const updatePrefs = useCallback((patch: Partial<UIPreferences>) => {
    setPrefs(prev => {
      const next = { ...prev, ...patch }
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        updateUIPreferences(next).catch(console.error)
      }, 600)
      return next
    })
  }, [])

  return (
    <UIPreferencesContext.Provider value={{ prefs, updatePrefs }}>
      {children}
    </UIPreferencesContext.Provider>
  )
}

export const useUIPreferences = () => useContext(UIPreferencesContext)
