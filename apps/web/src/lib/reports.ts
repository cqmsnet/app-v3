import { request } from './api'

export interface StatusCount {
  status: string
  count: number
}

export interface ModeCount {
  mode: string
  count: number
}

export interface TypeCount {
  type: string
  count: number
}

export interface ModuleCount {
  moduleId: number | null
  moduleName: string | null
  count: number
}

export interface TeacherWorkloadRow {
  uuid: string
  code: string
  name: string
  type: string
  status: string
  activeStudents: number
  activeClasses: number
  bookedSlots: number
}

export interface UnscheduledClassRow {
  uuid: string
  studentUuid: string
  studentName: string
  teacherUuid: string
  teacherCode: string
  teacherName: string
  moduleName: string | null
  startedAt: string
}

export interface PeopleClassReport {
  generatedAt: string
  summary: {
    activeStudents: number
    activeTeachers: number
    activeClasses: number
    activeSchedules: number
  }
  studentsByStatus: StatusCount[]
  studentsByMode: ModeCount[]
  teachersByStatus: StatusCount[]
  teachersByType: TypeCount[]
  classesByStatus: StatusCount[]
  classesByModule: ModuleCount[]
  teacherWorkload: TeacherWorkloadRow[]
  unscheduledClasses: UnscheduledClassRow[]
  dataHealth: {
    activeStudentsWithoutTeacher: number
    activeStudentsWithoutClass: number
    studentsWithMultipleActiveClasses: number
    activeClassesWithoutSchedule: number
  }
}

export function getPeopleClassReport() {
  return request<PeopleClassReport>('/reports/people-classes')
}

export interface DashboardKpis {
  generatedAt: string
  periodMonth: string
  people: {
    summary: PeopleClassReport['summary']
    dataHealth: PeopleClassReport['dataHealth']
  }
  students: {
    active: number
    newThisMonth: number
  }
  lessons: {
    total: number
    attended: number
    absent: number
    attendanceRate: number
    credit: number
  }
  cancellations: number
  credits: {
    granted: number
    used: number
    burned: number
    carryForward: number
    manualAdjustment: number
  }
  invoices: {
    issued: number
    amountSen: number
  }
  payments: {
    collectedSen: number
    outstandingSen: number
  }
  payouts: {
    recorded: number
    pendingApprovals: number
  }
  notifications: {
    pending: number
    sent: number
    failed: number
  }
}

export interface OperationalReport {
  generatedAt: string
  periodMonth: string
  people: PeopleClassReport
  lessons: {
    total: number
    attended: number
    absent: number
    credit: number
    creditHour: number
    grades: Array<{ grade: string | null; count: number }>
  }
  cancellations: Array<{
    canceledBy: string
    status: string
    count: number
  }>
  teacherActivity: Array<{
    teacherUuid: string
    teacherCode: string
    teacherName: string
    lessonCount: number
    credit: number
    lastLessonDate: string | null
  }>
  packages: Array<{
    packageCode: string
    packageName: string
    count: number
  }>
  missingScores: Array<{
    classUuid: string
    studentUuid: string
    studentName: string
    teacherUuid: string
    teacherCode: string
    teacherName: string
    moduleName: string | null
    startedAt: string
  }>
}

export interface OperationsHealthReport {
  generatedAt: string
  periodMonth: string
  dataHealth: PeopleClassReport['dataHealth']
  notifications: {
    pending: number
    failed: number
    sent: number
    recentFailed: Array<{
      uuid: string
      recipient: string
      templateKey: string
      status: string
      attempts: number
      error: string | null
      createdAt: string
    }>
  }
  invoices: {
    unpaid: number
    partial: number
    unpaidAmountSen: number
    partialAmountSen: number
  }
  payments: {
    pending: number
    failed: number
  }
  payouts: {
    pendingApprovals: number
  }
}

export function getDashboardKpis(periodMonth: string) {
  return request<DashboardKpis>(
    `/reports/dashboard?periodMonth=${periodMonth}`,
  )
}

export function getOperationalReport(periodMonth: string) {
  return request<OperationalReport>(
    `/reports/operations?periodMonth=${periodMonth}`,
  )
}

export function getOperationsHealth(periodMonth: string) {
  return request<OperationsHealthReport>(
    `/reports/operations-health?periodMonth=${periodMonth}`,
  )
}
