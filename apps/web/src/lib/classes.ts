import { request } from './api'

export type ClassStatus = 'active' | 'rescheduled' | 'inactive' | 'removed'

export interface ClassListItem {
  id: number
  uuid: string
  status: ClassStatus
  startedAt: string
  endedAt: string | null
  remarks: string | null
  studentId: number
  studentUuid: string
  studentName: string
  teacherId: number
  teacherUuid: string
  teacherCode: string
  teacherName: string
  moduleName: string | null
  chapter: string | null
}

export interface ClassListResponse {
  items: ClassListItem[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface ClassDetail {
  id: number
  uuid: string
  status: ClassStatus
  startedAt: string
  endedAt: string | null
  remarks: string | null
  transferredFromTeacherId: number | null
  transferredToTeacherId: number | null
  studentId: number
  studentUuid: string
  studentName: string
  studentPhone: string
  teacherId: number
  teacherUuid: string
  teacherCode: string
  teacherName: string
  moduleId: number | null
  moduleName: string | null
  chapter: string | null
  chapterLabel: string | null
  lessons: Array<{
    id: number
    uuid: string
    date: string
    grade: string | null
    moduleName: string | null
    chapter: string | null
    credit: number
  }>
  studentClasses: Array<{
    id: number
    uuid: string
    status: ClassStatus
    startedAt: string
    endedAt: string | null
    teacherCode: string
    moduleName: string | null
  }>
  classSchedules: Array<{
    id: number
    uuid: string
    day: string
    startTime: string
    endTime: string
    status: string
  }>
}

export interface ClassOptions {
  students: Array<{
    uuid: string
    name: string
    phone: string
    status: string
    mode: string
    teacherUuid: string | null
  }>
  teachers: Array<{
    uuid: string
    code: string
    name: string
    type: string
  }>
  modules: Array<{
    id: number
    name: string
    chapter: string
    chapterLabel: string | null
    chapterFrom: number
    chapterTo: number
  }>
}

export interface ClassInput {
  studentUuid: string
  teacherUuid: string
  moduleId?: number | null
  startedAt: string
  remarks?: string | null
}

export function listClasses(params: {
  q?: string
  status?: string
  teacherUuid?: string
  studentUuid?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.status) search.set('status', params.status)
  if (params.teacherUuid) search.set('teacherUuid', params.teacherUuid)
  if (params.studentUuid) search.set('studentUuid', params.studentUuid)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<ClassListResponse>(`/classes?${search.toString()}`)
}

export function getClass(uuid: string) {
  return request<ClassDetail>(`/classes/${uuid}`)
}

export function getClassOptions() {
  return request<ClassOptions>('/classes/options')
}

export function createClass(input: ClassInput) {
  return request<{ classUuid: string }>('/classes', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function transferClass(
  uuid: string,
  input: {
    teacherUuid: string
    moduleId?: number | null
    startedAt?: string
    remarks?: string | null
  },
) {
  return request<{ classUuid: string }>(`/classes/${uuid}/transfer`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function endClass(
  uuid: string,
  input: { reason: string; endedAt?: string },
) {
  return request<{ ok: boolean }>(`/classes/${uuid}/end`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
