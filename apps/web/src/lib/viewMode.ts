import { useEffect, useState } from 'react'

export type ViewMode = 'supervisor' | 'teacher'

const STORAGE_KEY = 'cqms_view_mode'

export function getViewMode(): ViewMode {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'teacher'
      ? 'teacher'
      : 'supervisor'
  } catch {
    return 'supervisor'
  }
}

export function setViewMode(mode: ViewMode) {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event('cqms-view-mode'))
}

export function useTeacherMode(session: {
  roles: string[]
  teacherUuid?: string | null
}) {
  const [mode, setModeState] = useState<ViewMode>(getViewMode)

  useEffect(() => {
    const sync = () => setModeState(getViewMode())
    window.addEventListener('cqms-view-mode', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('cqms-view-mode', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  return (
    mode === 'teacher' &&
    session.roles.includes('supervisor') &&
    session.roles.includes('teacher') &&
    Boolean(session.teacherUuid)
  )
}
