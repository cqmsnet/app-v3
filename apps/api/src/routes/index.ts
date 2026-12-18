import { Hono } from 'hono'
import { authRoutes } from './auth'
import { cancellationRoutes } from './cancellations'
import { classRoutes } from './classes'
import { correctionRoutes } from './corrections'
import { creditRoutes } from './credits'
import { fileRoutes } from './files'
import { healthRoutes } from './health'
import { invoiceRoutes } from './invoices'
import { lessonRoutes } from './lessons'
import { meRoutes } from './me'
import { metaRoutes } from './meta'
import {
  notificationRoutes,
  whatsappWebhookRoutes,
} from './notifications'
import { packageRoutes } from './packages'
import { paymentRoutes } from './payments'
import { payoutRoutes } from './payouts'
import { publicRoutes } from './public'
import { receiptRoutes } from './receipts'
import { reportRoutes } from './reports'
import { scheduleRoutes } from './schedules'
import { studentRoutes } from './students'
import { teacherRoutes } from './teachers'
import { teacherScoreRoutes } from './teacherScore'
import { ticketRoutes } from './tickets'
import { webhookRoutes } from './webhooks'
import type { AppEnv } from '../types'

export const apiRoutes = new Hono<AppEnv>()

apiRoutes.route('/', healthRoutes)
apiRoutes.route('/', metaRoutes)
apiRoutes.route('/', authRoutes)
apiRoutes.route('/', webhookRoutes)
apiRoutes.route('/', whatsappWebhookRoutes)
apiRoutes.route('/', publicRoutes)
apiRoutes.route('/', meRoutes)
apiRoutes.route('/', teacherRoutes)
apiRoutes.route('/', teacherScoreRoutes)
apiRoutes.route('/', studentRoutes)
apiRoutes.route('/', classRoutes)
apiRoutes.route('/', scheduleRoutes)
apiRoutes.route('/', reportRoutes)
apiRoutes.route('/', lessonRoutes)
apiRoutes.route('/', cancellationRoutes)
apiRoutes.route('/', correctionRoutes)
apiRoutes.route('/', creditRoutes)
apiRoutes.route('/', packageRoutes)
apiRoutes.route('/', invoiceRoutes)
apiRoutes.route('/', paymentRoutes)
apiRoutes.route('/', payoutRoutes)
apiRoutes.route('/', receiptRoutes)
apiRoutes.route('/', fileRoutes)
apiRoutes.route('/', notificationRoutes)
apiRoutes.route('/', ticketRoutes)
apiRoutes.route('/', webhookRoutes)
