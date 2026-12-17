import { request } from './api'

export type StudentStatus = 'active' | 'inactive' | 'removed' | 'waiting'
export type StudentMode = 'kbo' | 'kbi' | 'kbb'

export interface StudentListItem {
  id: number
  uuid: string
  status: StudentStatus
  mode: StudentMode
  intake: string
  currentTeacherId: number | null
  teacherCode: string | null
  name: string
  email: string | null
  phone: string
  userStatus: string
}

export interface StudentListResponse {
  items: StudentListItem[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface StudentProfileRow {
  id: number
  studentId: number
  joinReason: string | null
  goal: string | null
  prevExperience: string | null
  tag: string | null
}

export interface UserProfileRow {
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

export interface PackageRow {
  id: number
  code: string
  name: string
  mode: StudentMode
  priceSen: number
  credit: number
  creditHour: number
  isDefault: boolean
  status: string
}

export interface StudentClassRow {
  id: number
  uuid: string
  status: string
  startedAt: string
  moduleName: string | null
  chapter: string | null
}

export interface StudentLessonRow {
  id: number
  uuid: string
  date: string
  grade: string | null
  moduleName: string | null
  chapter: string | null
  credit: number
  attended: boolean
}

export interface StudentInvoiceRow {
  id: number
  uuid: string
  periodMonth: string
  packageCode: string
  packageName: string | null
  amountSen: number
  status: string
}

export interface StudentStatusEvent {
  id: number
  status: StudentStatus
  effectiveDate: string
  reason: string | null
  createdAt: string
}

export interface StudentPackageRow {
  id: number
  studentId: number
  packageId: number
  startMonth: string
  endMonth: string | null
  isDefault: boolean
}

export interface StudentDetail {
  studentId: number
  uuid: string
  userId: number
  status: StudentStatus
  mode: StudentMode
  intake: string
  currentTeacherId: number | null
  currentPackageId: number | null
  defaultPackageId: number | null
  currentModule: string | null
  currentPage: number | null
  name: string
  email: string | null
  phone: string
  userStatus: string
  userLocale: string
  teacherCode: string | null
  teacherUuid: string | null
  profile: StudentProfileRow | null
  userProfile: UserProfileRow | null
  currentPackage: PackageRow | null
  defaultPackage: PackageRow | null
  classes: StudentClassRow[]
  lessons: StudentLessonRow[]
  invoices: StudentInvoiceRow[]
  statusEvents: StudentStatusEvent[]
  packageHistory: StudentPackageRow[]
  creditBalance: number
  creditEntries: Array<{
    id: number
    delta: number
    reason: string
    periodMonth: string
    note: string | null
    createdAt: string
  }>
}

export interface StudentOptions {
  teachers: Array<{
    uuid: string
    code: string
    name: string
    type: string
  }>
  packages: PackageRow[]
  modules: Array<{
    id: number
    name: string
    chapter: string
    chapterLabel: string | null
    chapterFrom: number
    chapterTo: number
  }>
}

export interface StudentInput {
  name: string
  email?: string | null
  phone: string
  intake: string
  mode?: StudentMode
  teacherUuid?: string | null
  currentPackageCode?: string | null
  defaultPackageCode?: string | null
  occupation?: string | null
  address?: string | null
  state?: string | null
  country?: string | null
  dob?: string | null
  gender?: 'male' | 'female' | null
  maritalStatus?: 'single' | 'married' | 'divorced' | 'widowed' | null
  joinReason?: string | null
  goal?: string | null
  prevExperience?: string | null
  tag?: string | null
}

export function listStudents(params: {
  q?: string
  status?: string
  mode?: string
  teacherUuid?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.status) search.set('status', params.status)
  if (params.mode) search.set('mode', params.mode)
  if (params.teacherUuid) search.set('teacherUuid', params.teacherUuid)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<StudentListResponse>(`/students?${search.toString()}`)
}

export function getStudent(uuid: string) {
  return request<StudentDetail>(`/students/${uuid}`)
}

export function getStudentOptions() {
  return request<StudentOptions>('/students/options')
}

export function createStudent(input: StudentInput) {
  return request<{ studentUuid: string }>('/students', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateStudent(uuid: string, input: Partial<StudentInput>) {
  return request<{ studentUuid: string }>(`/students/${uuid}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function setStudentStatus(
  uuid: string,
  input: {
    status: StudentStatus
    reason?: string | null
    effectiveDate?: string
  },
) {
  return request<{ ok: boolean }>(`/students/${uuid}/status`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}
