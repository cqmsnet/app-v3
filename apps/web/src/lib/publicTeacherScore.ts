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
