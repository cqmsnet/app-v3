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

export function isPureTeacherAccount(session: {
  roles: string[]
  teacherUuid?: string | null
}) {
  const roles = session.roles
  return (
    Boolean(session.teacherUuid) &&
    roles.includes('teacher') &&
    !roles.includes('supervisor') &&
    !roles.includes('operations_admin') &&
    !roles.includes('super_admin')
  )
}

export function canSwitchTeacherMode(session: {
  roles: string[]
  teacherUuid?: string | null
}) {
  const roles = session.roles
  return (
    Boolean(session.teacherUuid) &&
    roles.includes('teacher') &&
    roles.includes('supervisor') &&
    !roles.includes('operations_admin') &&
    !roles.includes('super_admin')
  )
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

  if (!session.teacherUuid) return false
  if (isPureTeacherAccount(session)) return true
  return canSwitchTeacherMode(session) && mode === 'teacher'
}
