import { and, asc, eq, isNull, like, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import {
  classCancellations,
  classSchedules,
  classes,
  createDb,
  creditLedger,
  invoices,
  lessons,
  modules,
  notifications,
  packages,
  payments,
  payouts,
  students,
  teachers,
  users,
} from '@cqms/db'
import type { Env } from '../types'

const studentUser = alias(users, 'report_student_user')
const teacherUser = alias(users, 'report_teacher_user')

function countOf(row: { count: number } | undefined) {
  return row?.count ?? 0
}

export async function getPeopleClassReport(env: Env) {
  const db = createDb(env.DB)

  const [
    activeStudents,
    activeTeachers,
    activeClasses,
    activeSchedules,
    studentsByStatus,
    studentsByMode,
    teachersByStatus,
    teachersByType,
    classesByStatus,
    classesByModule,
    teacherWorkloadRaw,
    unscheduledClasses,
    activeStudentsWithoutTeacher,
    activeStudentsWithoutClass,
    duplicateActiveClassRows,
    activeClassesWithoutSchedule,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(students)
      .where(eq(students.status, 'active'))
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(teachers)
      .where(eq(teachers.status, 'active'))
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(classes)
      .where(eq(classes.status, 'active'))
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(classSchedules)
      .where(eq(classSchedules.status, 'active'))
      .get(),
    db
      .select({
        status: students.status,
        count: sql<number>`count(*)`,
      })
      .from(students)
      .groupBy(students.status)
      .all(),
    db
      .select({
        mode: students.mode,
        count: sql<number>`count(*)`,
      })
      .from(students)
      .where(eq(students.status, 'active'))
      .groupBy(students.mode)
      .all(),
    db
      .select({
        status: teachers.status,
        count: sql<number>`count(*)`,
      })
      .from(teachers)
      .groupBy(teachers.status)
      .all(),
    db
      .select({
        type: teachers.type,
        count: sql<number>`count(*)`,
      })
      .from(teachers)
      .where(eq(teachers.status, 'active'))
      .groupBy(teachers.type)
      .all(),
    db
      .select({
        status: classes.status,
        count: sql<number>`count(*)`,
      })
      .from(classes)
      .groupBy(classes.status)
      .all(),
    db
      .select({
        moduleId: modules.id,
        moduleName: modules.name,
        count: sql<number>`count(*)`,
      })
      .from(classes)
      .leftJoin(modules, eq(classes.moduleId, modules.id))
      .where(eq(classes.status, 'active'))
      .groupBy(modules.id, modules.name)
      .all(),
    db
      .select({
        uuid: teachers.uuid,
        code: teachers.code,
        name: users.name,
        type: teachers.type,
        status: teachers.status,
        activeStudents: sql<number>`(
          select count(*) from students s
          where s.current_teacher_id = ${teachers.id} and s.status = 'active'
        )`,
        activeClasses: sql<number>`(
          select count(*) from classes c
          where c.teacher_id = ${teachers.id} and c.status = 'active'
        )`,
        bookedSlots: sql<number>`(
          select count(*) from class_schedules cs
          where cs.teacher_id = ${teachers.id} and cs.status = 'active'
        )`,
      })
      .from(teachers)
      .innerJoin(users, eq(teachers.userId, users.id))
      .all(),
    db
      .select({
        uuid: classes.uuid,
        studentUuid: students.uuid,
        studentName: studentUser.name,
        teacherUuid: teachers.uuid,
        teacherCode: teachers.code,
        teacherName: teacherUser.name,
        moduleName: modules.name,
        startedAt: classes.startedAt,
      })
      .from(classes)
      .innerJoin(students, eq(classes.studentId, students.id))
      .innerJoin(studentUser, eq(students.userId, studentUser.id))
      .innerJoin(teachers, eq(classes.teacherId, teachers.id))
      .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
      .leftJoin(modules, eq(classes.moduleId, modules.id))
      .where(
        and(
          eq(classes.status, 'active'),
          sql`not exists (
            select 1 from class_schedules cs
            where cs.class_id = ${classes.id} and cs.status = 'active'
          )`,
        ),
      )
      .orderBy(asc(classes.startedAt))
      .all(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(students)
      .where(
        and(
          eq(students.status, 'active'),
          isNull(students.currentTeacherId),
        ),
      )
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(students)
      .where(
        and(
          eq(students.status, 'active'),
          sql`not exists (
            select 1 from classes c
            where c.student_id = ${students.id} and c.status = 'active'
          )`,
        ),
      )
      .get(),
    db
      .select({
        studentId: classes.studentId,
        count: sql<number>`count(*)`,
      })
      .from(classes)
      .where(eq(classes.status, 'active'))
      .groupBy(classes.studentId)
      .having(sql`count(*) > 1`)
      .all(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(classes)
      .where(
        and(
          eq(classes.status, 'active'),
          sql`not exists (
            select 1 from class_schedules cs
            where cs.class_id = ${classes.id} and cs.status = 'active'
          )`,
        ),
      )
      .get(),
  ])

  const teacherWorkload = teacherWorkloadRaw
    .map((row) => ({
      ...row,
      activeStudents: Number(row.activeStudents),
      activeClasses: Number(row.activeClasses),
      bookedSlots: Number(row.bookedSlots),
    }))
    .sort(
      (a, b) =>
        b.activeStudents - a.activeStudents ||
        a.code.localeCompare(b.code),
    )

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      activeStudents: countOf(activeStudents),
      activeTeachers: countOf(activeTeachers),
      activeClasses: countOf(activeClasses),
      activeSchedules: countOf(activeSchedules),
    },
    studentsByStatus,
    studentsByMode,
    teachersByStatus,
    teachersByType,
    classesByStatus,
    classesByModule,
    teacherWorkload,
    unscheduledClasses,
    dataHealth: {
      activeStudentsWithoutTeacher: countOf(activeStudentsWithoutTeacher),
      activeStudentsWithoutClass: countOf(activeStudentsWithoutClass),
      studentsWithMultipleActiveClasses: duplicateActiveClassRows.length,
      activeClassesWithoutSchedule: countOf(activeClassesWithoutSchedule),
    },
  }
}

function reasonMap(rows: Array<{ reason: string; delta: number }>) {
  return new Map(rows.map((row) => [row.reason, Number(row.delta)]))
}

export async function getDashboardKpis(env: Env, periodMonth: string) {
  const db = createDb(env.DB)
  const people = await getPeopleClassReport(env)

  const [newStudents, lessonStats, cancelledClasses, creditRows, invoiceRows, paymentRows, payoutRows, notificationRows] =
    await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(students)
        .where(like(students.intake, `${periodMonth}-%`))
        .get(),
      db
        .select({
          total: sql<number>`count(*)`,
          attended: sql<number>`coalesce(sum(case when ${lessons.attended} = 1 then 1 else 0 end), 0)`,
          absent: sql<number>`coalesce(sum(case when ${lessons.attended} = 0 then 1 else 0 end), 0)`,
          credit: sql<number>`coalesce(sum(${lessons.credit}), 0)`,
        })
        .from(lessons)
        .where(eq(lessons.periodMonth, periodMonth))
        .get(),
      db
        .select({ count: sql<number>`count(*)` })
        .from(classCancellations)
        .where(eq(classCancellations.periodMonth, periodMonth))
        .get(),
      db
        .select({
          reason: creditLedger.reason,
          delta: sql<number>`coalesce(sum(${creditLedger.delta}), 0)`,
        })
        .from(creditLedger)
        .where(eq(creditLedger.periodMonth, periodMonth))
        .groupBy(creditLedger.reason)
        .all(),
      db
        .select({
          status: invoices.status,
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${invoices.amountSen}), 0)`,
        })
        .from(invoices)
        .where(eq(invoices.periodMonth, periodMonth))
        .groupBy(invoices.status)
        .all(),
      db
        .select({
          status: payments.status,
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${payments.amountSen}), 0)`,
        })
        .from(payments)
        .where(eq(payments.periodMonth, periodMonth))
        .groupBy(payments.status)
        .all(),
      db
        .select({
          status: payouts.status,
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${payouts.amountSen}), 0)`,
        })
        .from(payouts)
        .where(eq(payouts.periodMonth, periodMonth))
        .groupBy(payouts.status)
        .all(),
      db
        .select({
          status: notifications.status,
          count: sql<number>`count(*)`,
        })
        .from(notifications)
        .groupBy(notifications.status)
        .all(),
    ])

  const invoiceAmount = invoiceRows
    .filter((row) => row.status !== 'void')
    .reduce((sum, row) => sum + Number(row.amountSen), 0)
  const collected = paymentRows
    .filter((row) => row.status === 'succeeded')
    .reduce((sum, row) => sum + Number(row.amountSen), 0)
  const credit = reasonMap(creditRows)
  const notificationMap = new Map(
    notificationRows.map((row) => [row.status, Number(row.count)]),
  )
  const lessonTotal = Number(lessonStats?.total ?? 0)
  const lessonAttended = Number(lessonStats?.attended ?? 0)

  return {
    generatedAt: new Date().toISOString(),
    periodMonth,
    people: {
      summary: people.summary,
      dataHealth: people.dataHealth,
    },
    students: {
      active: people.summary.activeStudents,
      newThisMonth: Number(newStudents?.count ?? 0),
    },
    lessons: {
      total: lessonTotal,
      attended: lessonAttended,
      absent: Number(lessonStats?.absent ?? 0),
      attendanceRate:
        lessonTotal > 0 ? Math.round((lessonAttended / lessonTotal) * 1000) / 10 : 0,
      credit: Number(lessonStats?.credit ?? 0),
    },
    cancellations: Number(cancelledClasses?.count ?? 0),
    credits: {
      granted: Number(credit.get('monthly_grant') ?? 0),
      used: Math.abs(Number(credit.get('lesson_attended') ?? 0)),
      burned: Math.abs(Number(credit.get('burn') ?? 0)),
      carryForward: Number(credit.get('carry_forward') ?? 0),
      manualAdjustment: Number(credit.get('manual_adjustment') ?? 0),
    },
    invoices: {
      issued: invoiceRows.reduce((sum, row) => sum + Number(row.count), 0),
      amountSen: invoiceAmount,
    },
    payments: {
      collectedSen: collected,
      outstandingSen: Math.max(invoiceAmount - collected, 0),
    },
    payouts: {
      recorded: payoutRows
        .filter((row) => row.status !== 'void')
        .reduce((sum, row) => sum + Number(row.amountSen), 0),
      pendingApprovals: Number(
        payoutRows.find((row) => row.status === 'submitted')?.count ?? 0,
      ),
    },
    notifications: {
      pending: notificationMap.get('pending') ?? 0,
      sent: notificationMap.get('sent') ?? 0,
      failed: notificationMap.get('failed') ?? 0,
    },
  }
}

export async function getOperationalReport(env: Env, periodMonth: string) {
  const db = createDb(env.DB)
  const people = await getPeopleClassReport(env)

  const [lessonStats, cancellationRows, teacherLessonRows, packageRows, missingScores, gradeRows] =
    await Promise.all([
      db
        .select({
          total: sql<number>`count(*)`,
          attended: sql<number>`coalesce(sum(case when ${lessons.attended} = 1 then 1 else 0 end), 0)`,
          absent: sql<number>`coalesce(sum(case when ${lessons.attended} = 0 then 1 else 0 end), 0)`,
          credit: sql<number>`coalesce(sum(${lessons.credit}), 0)`,
          creditHour: sql<number>`coalesce(sum(${lessons.creditHour}), 0)`,
        })
        .from(lessons)
        .where(eq(lessons.periodMonth, periodMonth))
        .get(),
      db
        .select({
          canceledBy: classCancellations.canceledBy,
          status: classCancellations.status,
          count: sql<number>`count(*)`,
        })
        .from(classCancellations)
        .where(eq(classCancellations.periodMonth, periodMonth))
        .groupBy(classCancellations.canceledBy, classCancellations.status)
        .all(),
      db
        .select({
          teacherUuid: teachers.uuid,
          teacherCode: teachers.code,
          teacherName: users.name,
          lessonCount: sql<number>`count(*)`,
          credit: sql<number>`coalesce(sum(${lessons.credit}), 0)`,
          lastLessonDate: sql<string>`max(${lessons.date})`,
        })
        .from(lessons)
        .innerJoin(teachers, eq(lessons.teacherId, teachers.id))
        .innerJoin(users, eq(teachers.userId, users.id))
        .where(eq(lessons.periodMonth, periodMonth))
        .groupBy(teachers.id)
        .orderBy(sql`count(*) desc`)
        .all(),
      db
        .select({
          packageCode: packages.code,
          packageName: packages.name,
          count: sql<number>`count(*)`,
        })
        .from(students)
        .innerJoin(packages, eq(students.currentPackageId, packages.id))
        .where(eq(students.status, 'active'))
        .groupBy(packages.id)
        .orderBy(sql`count(*) desc`)
        .all(),
      db
        .select({
          classUuid: classes.uuid,
          studentUuid: students.uuid,
          studentName: studentUser.name,
          teacherUuid: teachers.uuid,
          teacherCode: teachers.code,
          teacherName: teacherUser.name,
          moduleName: modules.name,
          startedAt: classes.startedAt,
        })
        .from(classes)
        .innerJoin(students, eq(classes.studentId, students.id))
        .innerJoin(studentUser, eq(students.userId, studentUser.id))
        .innerJoin(teachers, eq(classes.teacherId, teachers.id))
        .innerJoin(teacherUser, eq(teachers.userId, teacherUser.id))
        .leftJoin(modules, eq(classes.moduleId, modules.id))
        .where(
          and(
            eq(classes.status, 'active'),
            sql`not exists (
              select 1 from lessons l
              where l.class_id = ${classes.id} and l.period_month = ${periodMonth}
            )`,
          ),
        )
        .orderBy(asc(classes.startedAt))
        .limit(100)
        .all(),
      db
        .select({
          grade: lessons.grade,
          count: sql<number>`count(*)`,
        })
        .from(lessons)
        .where(eq(lessons.periodMonth, periodMonth))
        .groupBy(lessons.grade)
        .all(),
    ])

  return {
    generatedAt: new Date().toISOString(),
    periodMonth,
    people,
    lessons: {
      total: Number(lessonStats?.total ?? 0),
      attended: Number(lessonStats?.attended ?? 0),
      absent: Number(lessonStats?.absent ?? 0),
      credit: Number(lessonStats?.credit ?? 0),
      creditHour: Number(lessonStats?.creditHour ?? 0),
      grades: gradeRows.map((row) => ({
        grade: row.grade,
        count: Number(row.count),
      })),
    },
    cancellations: cancellationRows.map((row) => ({
      ...row,
      count: Number(row.count),
    })),
    teacherActivity: teacherLessonRows.map((row) => ({
      ...row,
      lessonCount: Number(row.lessonCount),
      credit: Number(row.credit),
    })),
    packages: packageRows.map((row) => ({
      ...row,
      count: Number(row.count),
    })),
    missingScores,
  }
}

export async function getOperationsHealth(env: Env, periodMonth: string) {
  const db = createDb(env.DB)
  const people = await getPeopleClassReport(env)

  const [notificationRows, failedNotifications, invoiceRows, paymentRows, pendingPayouts] =
    await Promise.all([
      db
        .select({
          status: notifications.status,
          count: sql<number>`count(*)`,
        })
        .from(notifications)
        .groupBy(notifications.status)
        .all(),
      db
        .select({
          uuid: notifications.uuid,
          recipient: notifications.recipient,
          templateKey: notifications.templateKey,
          status: notifications.status,
          attempts: notifications.attempts,
          error: notifications.error,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(eq(notifications.status, 'failed'))
        .orderBy(sql`${notifications.createdAt} desc`)
        .limit(10)
        .all(),
      db
        .select({
          status: invoices.status,
          count: sql<number>`count(*)`,
          amountSen: sql<number>`coalesce(sum(${invoices.amountSen}), 0)`,
        })
        .from(invoices)
        .where(eq(invoices.periodMonth, periodMonth))
        .groupBy(invoices.status)
        .all(),
      db
        .select({
          status: payments.status,
          count: sql<number>`count(*)`,
        })
        .from(payments)
        .where(eq(payments.periodMonth, periodMonth))
        .groupBy(payments.status)
        .all(),
      db
        .select({ count: sql<number>`count(*)` })
        .from(payouts)
        .where(
          and(
            eq(payouts.periodMonth, periodMonth),
            eq(payouts.status, 'submitted'),
          ),
        )
        .get(),
    ])

  const notificationMap = new Map(
    notificationRows.map((row) => [row.status, Number(row.count)]),
  )
  const invoiceMap = new Map(invoiceRows.map((row) => [row.status, row]))
  const paymentMap = new Map(
    paymentRows.map((row) => [row.status, Number(row.count)]),
  )

  return {
    generatedAt: new Date().toISOString(),
    periodMonth,
    dataHealth: people.dataHealth,
    notifications: {
      pending: notificationMap.get('pending') ?? 0,
      failed: notificationMap.get('failed') ?? 0,
      sent: notificationMap.get('sent') ?? 0,
      recentFailed: failedNotifications,
    },
    invoices: {
      unpaid: Number(invoiceMap.get('unpaid')?.count ?? 0),
      partial: Number(invoiceMap.get('partial')?.count ?? 0),
      unpaidAmountSen: Number(invoiceMap.get('unpaid')?.amountSen ?? 0),
      partialAmountSen: Number(invoiceMap.get('partial')?.amountSen ?? 0),
    },
    payments: {
      pending: paymentMap.get('pending') ?? 0,
      failed: paymentMap.get('failed') ?? 0,
    },
    payouts: {
      pendingApprovals: Number(pendingPayouts?.count ?? 0),
    },
  }
}
