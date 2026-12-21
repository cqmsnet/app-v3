import { request } from './api'
import type {
  LessonClassOption,
  LessonFormInput,
  LessonPrefill,
} from './lessons'

export interface PublicScoreLinkContext {
  teacher: {
    uuid: string
    name: string
    code: string
  }
  classes: LessonClassOption[]
  today: string
}

export interface PublicScorePreviousLesson {
  uuid: string
  date: string
  periodMonth: string
  timeStart: string | null
  timeEnd: string | null
  attended: boolean
  absentReason: string | null
  credit: number
  moduleName: string | null
  chapter: string | null
  pageFrom: number | null
  pageTo: number | null
  grade: 'A' | 'B' | 'C' | null
  remarks: string | null
  correctedAt: string | null
}

export function getPublicScoreLink(token: string) {
  return request<PublicScoreLinkContext>(
    `/public/teacher-score/${encodeURIComponent(token)}`,
  )
}

export function getPublicScorePrefill(
  token: string,
  params: { classUuid: string; date?: string },
) {
  const search = new URLSearchParams({ classUuid: params.classUuid })
  if (params.date) search.set('date', params.date)
  return request<LessonPrefill>(
    `/public/teacher-score/${encodeURIComponent(token)}/prefill?${search.toString()}`,
  )
}

export function getPublicScorePreviousLessons(
  token: string,
  params: { classUuid: string; beforeDate?: string },
) {
  const search = new URLSearchParams({ classUuid: params.classUuid })
  if (params.beforeDate) search.set('beforeDate', params.beforeDate)
  return request<{ items: PublicScorePreviousLesson[] }>(
    `/public/teacher-score/${encodeURIComponent(token)}/previous-lessons?${search.toString()}`,
  )
}

export function createPublicLessonScore(
  token: string,
  input: LessonFormInput,
) {
  return request<{ lessonUuid: string }>(
    `/public/teacher-score/${encodeURIComponent(token)}/lessons`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

export function updatePublicLessonScore(
  token: string,
  uuid: string,
  input: Omit<LessonFormInput, 'classUuid' | 'date'> & {
    correctionReason: string
  },
) {
  return request<{ ok: boolean }>(
    `/public/teacher-score/${encodeURIComponent(token)}/lessons/${encodeURIComponent(uuid)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  )
}
