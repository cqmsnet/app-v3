import { request } from './api'
import type { Day } from './teachers'

export interface AssignClassScheduleInput {
  teacherUuid: string
  studentUuid: string
  day: Day
  startTime: string
}

export function assignClassSchedule(input: AssignClassScheduleInput) {
  return request<{ scheduleUuid: string; classUuid: string }>('/schedules', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function unassignClassSchedule(uuid: string) {
  return request<{ ok: boolean }>(`/schedules/${uuid}`, {
    method: 'DELETE',
  })
}
