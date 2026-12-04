import { request } from './api'

export interface TodayClassItem {
  scheduleUuid: string
  classUuid: string
  classStatus: string
  studentUuid: string
  studentName: string
  studentMode: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
  startTime: string
  endTime: string
  moduleName: string | null
  chapter: string | null
  lessonUuid: string | null
  lessonGrade: 'A' | 'B' | 'C' | null
  lessonAttended: boolean | null
  lessonCredit: number | null
  cancellationUuid: string | null
  cancellationStatus: string | null
  canceledBy: string | null
  cancellationReason: string | null
  cancellationNewDate: string | null
  cancellationNewTime: string | null
  isRescheduled: boolean
  originalDate: string | null
}

export interface TodayClassesResponse {
  date: string
  day: string
  items: TodayClassItem[]
  summary: {
    total: number
    scored: number
    pending: number
    canceled: number
    rescheduled: number
    teachers: number
    absent: number
  }
}

export interface LessonClassOption {
  uuid: string
  studentUuid: string
  studentName: string
  studentMode: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
  moduleName: string | null
  chapter: string | null
}

export interface LessonPrefill {
  date: string
  day: string
  class: {
    uuid: string
    status: string
    startedAt: string
    studentUuid: string
    studentName: string
    studentMode: string
    studentStatus: string
    teacherUuid: string
    teacherCode: string
    teacherName: string
    teacherStatus: string
    moduleId: number | null
    moduleName: string | null
    chapter: string | null
    chapterLabel: string | null
    chapterFrom: number | null
    chapterTo: number | null
  }
  schedule: {
    uuid: string
    day: string
    startTime: string
    endTime: string
  } | null
  existingLesson: {
    uuid: string
    timeStart: string | null
    timeEnd: string | null
    attended: boolean
    absentReason: string | null
    credit: number
    creditHour: number
    moduleName: string | null
    chapter: string | null
    pageFrom: number | null
    pageTo: number | null
    checklist: string | null
    grade: 'A' | 'B' | 'C' | null
    remarks: string | null
    correctionReason: string | null
    correctedAt: string | null
  } | null
  previousLesson: {
    date: string
    moduleName: string | null
    chapter: string | null
    pageFrom: number | null
    pageTo: number | null
    grade: 'A' | 'B' | 'C' | null
    credit: number
  } | null
  checklistFields: string[]
  suggested: {
    timeStart: string | null
    timeEnd: string | null
    moduleName: string | null
    chapter: string | null
    pageFrom: number | null
    pageTo: number | null
    credit: number
    creditHour: number
  }
}

export interface LessonFormInput {
  classUuid: string
  date: string
  timeStart?: string | null
  timeEnd?: string | null
  attended?: boolean
  absentReason?: string | null
  credit: number
  creditHour?: number | null
  moduleName?: string | null
  chapter?: string | null
  pageFrom?: number | null
  pageTo?: number | null
  checklist?: string | null
  grade?: 'A' | 'B' | 'C' | null
  remarks?: string | null
}

export function getTodayClasses(params: {
  q?: string
  teacherUuid?: string
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.teacherUuid) search.set('teacherUuid', params.teacherUuid)
  const suffix = search.toString()

  return request<TodayClassesResponse>(
    `/lessons/today${suffix ? `?${suffix}` : ''}`,
  )
}

export function getLessonClassOptions() {
  return request<LessonClassOption[]>('/lessons/class-options')
}

export function getLessonPrefill(params: {
  classUuid: string
  date?: string
}) {
  const search = new URLSearchParams({ classUuid: params.classUuid })
  if (params.date) search.set('date', params.date)
  return request<LessonPrefill>(`/lessons/prefill?${search.toString()}`)
}

export function createLesson(input: LessonFormInput) {
  return request<{ lessonUuid: string }>('/lessons', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateLesson(
  uuid: string,
  input: Omit<LessonFormInput, 'classUuid' | 'date'> & {
    correctionReason: string
  },
) {
  return request<{ ok: boolean }>(`/lessons/${uuid}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export interface LessonListItem {
  id: number
  uuid: string
  date: string
  periodMonth: string
  timeStart: string | null
  timeEnd: string | null
  attended: boolean
  absentReason: string | null
  credit: number
  creditHour: number
  moduleName: string | null
  chapter: string | null
  pageFrom: number | null
  pageTo: number | null
  grade: 'A' | 'B' | 'C' | null
  remarks: string | null
  studentUuid: string
  studentName: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
  classUuid: string
}

export interface LessonListResponse {
  items: LessonListItem[]
  summary: {
    total: number
    attended: number
    absent: number
    gradeA: number
    gradeB: number
    gradeC: number
    credit: number
    creditHour: number
  }
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
}

export interface LessonDetail extends LessonListItem {
  checklist: string | null
  createdBy: number
  createdByName: string | null
  createdAt: string
  correctedBy: number | null
  correctedAt: string | null
  correctionReason: string | null
  classStatus: string
  studentPhone: string
  corrections: Array<{
    id: number
    uuid: string
    lessonId: number
    requestedBy: number
    reason: string
    proposed: string
    status: 'pending' | 'approved' | 'rejected'
    decidedBy: number | null
    decidedAt: string | null
    decisionNote: string | null
    periodMonth: string
    createdAt: string
  }>
}

export function listLessons(params: {
  q?: string
  studentUuid?: string
  teacherUuid?: string
  classUuid?: string
  month?: string
  from?: string
  to?: string
  grade?: string
  attended?: string
  page?: number
  perPage?: number
}) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.studentUuid) search.set('studentUuid', params.studentUuid)
  if (params.teacherUuid) search.set('teacherUuid', params.teacherUuid)
  if (params.classUuid) search.set('classUuid', params.classUuid)
  if (params.month) search.set('month', params.month)
  if (params.from) search.set('from', params.from)
  if (params.to) search.set('to', params.to)
  if (params.grade) search.set('grade', params.grade)
  if (params.attended) search.set('attended', params.attended)
  search.set('page', String(params.page ?? 1))
  search.set('perPage', String(params.perPage ?? 30))

  return request<LessonListResponse>(`/lessons?${search.toString()}`)
}

export function getLessonDetail(uuid: string) {
  return request<LessonDetail>(`/lessons/${uuid}`)
}

export function createCorrectionRequest(
  lessonUuid: string,
  input: {
    reason: string
    proposed: Omit<LessonFormInput, 'classUuid' | 'date'>
  },
) {
  return request<{ correctionUuid: string }>(
    `/lessons/${lessonUuid}/corrections`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}
