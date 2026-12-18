import { request } from './api'

export type TeacherStatus = 'active' | 'inactive' | 'probation' | 'terminated'
export type TeacherType = 'teacher' | 'supervisor'
export type TeacherTerm = 'supervisor' | 'probation' | 'fulltime' | 'parttime'
export type Day =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export interface TeacherListItem {
  id: number
  uuid: string
  code: string
  type: TeacherType
  status: TeacherStatus
  legacyPayGrade: string | null
  joinedAt: string
  name: string
  email: string | null
  phone: string
  userStatus: string
  bankNo: string | null
  bankName: string | null
  studentCount: number
  terma: TeacherTerm | null
}

export interface TeacherListResponse {
  items: TeacherListItem[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface TeacherTermRow {
  id: number
  teacherId: number
  terma: TeacherTerm
  probationMonth: number | null
  startMonth: string
  note: string | null
  createdAt: string
}

export interface TeacherProfile {
  id: number
  teacherId: number
  bankNo: string | null
  bankName: string | null
  teacherGrade: string | null
  teacherEducation: string | null
  teacherDescription: string | null
}

export interface UserProfile {
  id: number
  userId: number
  occupation: string | null
  address: string | null
  state: string | null
  country: string | null
  dob: string | null
  gender: string | null
  maritalStatus: string | null
}

export interface TeacherStudentRow {
  id: number
  uuid: string
  status: string
  mode: string
  name: string
  phone: string
  email: string | null
  creditBalance: number
}

export interface TeacherClassRow {
  id: number
  uuid: string
  status: string
  moduleName: string | null
  studentId: number
}

export interface TeacherLessonRow {
  id: number
  uuid: string
  date: string
  grade: string | null
  moduleName: string | null
  studentId: number
  credit: number
}

export interface TeacherPayoutRow {
  id: number
  uuid: string
  periodMonth: string
  amountSen: number
  status: string
}

export interface TeacherSlot {
  id: number
  teacherId: number
  day: Day
  startTime: string
  status: 'available' | 'blocked'
  active: boolean
}

export interface ClassScheduleRow {
  id: number
  uuid: string
  classId: number
  classUuid: string
  teacherId: number
  studentId: number
  studentUuid: string
  studentName: string
  day: Day
  startTime: string
  endTime: string
  status: string
}

export interface TeacherDetail {
  teacherId: number
  uuid: string
  userId: number
  code: string
  type: TeacherType
  status: TeacherStatus
  legacyPayGrade: string | null
  joinedAt: string
  leftAt: string | null
  name: string
  email: string | null
  phone: string
  userStatus: string
  userLocale: string
  profile: TeacherProfile | null
  userProfile: UserProfile | null
  terms: TeacherTermRow[]
  students: TeacherStudentRow[]
  classes: TeacherClassRow[]
  lessons: TeacherLessonRow[]
  payouts: TeacherPayoutRow[]
  schedule: {
    slots: TeacherSlot[]
    classSchedules: ClassScheduleRow[]
  }
}

export interface TeacherInput {
  name: string
  email?: string | null
  phone: string
  code: string
  type: TeacherType
  status: TeacherStatus
  joinedAt: string
  legacyPayGrade?: string | null
  occupation?: string | null
  address?: string | null
  state?: string | null
  country?: string | null
  dob?: string | null
  gender?: 'male' | 'female' | null
  maritalStatus?: 'single' | 'married' | 'divorced' | 'widowed' | null
  bankNo?: string | null
  bankName?: string | null
  teacherGrade?: string | null
  teacherEducation?: string | null
  teacherDescription?: string | null
  terma: TeacherTerm
  startMonth: string
  probationMonth?: number | null
}

export function listTeachers(params: {
  q?: string
  status?: string
  type?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()

  if (params.q) search.set('q', params.q)
  if (params.status) search.set('status', params.status)
  if (params.type) search.set('type', params.type)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<TeacherListResponse>(`/teachers?${search.toString()}`)
}

export function getTeacher(uuid: string) {
  return request<TeacherDetail>(`/teachers/${uuid}`)
}

export function createTeacher(input: TeacherInput) {
  return request<{ teacherUuid: string }>('/teachers', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateTeacher(uuid: string, input: Partial<TeacherInput>) {
  return request<{ teacherUuid: string }>(`/teachers/${uuid}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function setTeacherStatus(uuid: string, status: TeacherStatus) {
  return request<{ ok: boolean }>(`/teachers/${uuid}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function addTeacherTerm(
  uuid: string,
  input: { terma: TeacherTerm; startMonth: string; probationMonth?: number | null },
) {
  return request<{ ok: boolean }>(`/teachers/${uuid}/terms`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateTeacherSlot(
  uuid: string,
  day: Day,
  startTime: string,
  status: 'available' | 'blocked',
) {
  return request<{ ok: boolean }>(
    `/teachers/${uuid}/schedule/${day}/${encodeURIComponent(startTime)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ status }),
    },
  )
}

export function inviteTeacher(uuid: string) {
  return request<{ token: string; expiresAt: string; url: string }>(
    `/teachers/${uuid}/invite`,
    { method: 'POST' },
  )
}

export interface TeacherScoreLinkStatus {
  teacher: {
    uuid: string
    name: string
    code: string
    status: TeacherStatus
  }
  active: {
    createdAt: string
    expiresAt: string
    lastUsedAt: string | null
  } | null
}

export function getTeacherScoreLink(uuid: string) {
  return request<TeacherScoreLinkStatus>(`/teachers/${uuid}/score-link`)
}

export function createTeacherScoreLink(uuid: string) {
  return request<{ url: string; expiresAt: string }>(
    `/teachers/${uuid}/score-link`,
    { method: 'POST' },
  )
}

export function revokeTeacherScoreLink(uuid: string) {
  return request<{ ok: boolean }>(`/teachers/${uuid}/score-link`, {
    method: 'DELETE',
  })
}

export function formatSen(sen: number) {
  return `RM ${(sen / 100).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}
