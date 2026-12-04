import { app } from './app'
import { processNotificationById } from './services/notifications'
import type { Env } from './types'

interface NotificationQueueMessage {
  type: 'notification'
  notificationId: number
}

export default {
  fetch: app.fetch,
  async queue(
    batch: MessageBatch<NotificationQueueMessage>,
    env: Env,
  ) {
    for (const message of batch.messages) {
      try {
        if (message.body.type === 'notification') {
          await processNotificationById(env, message.body.notificationId)
        }
        message.ack()
      } catch (error) {
        console.error(
          JSON.stringify({
            level: 'error',
            message: 'Queue notification processing failed',
            error: error instanceof Error ? error.message : String(error),
          }),
        )
        message.retry()
      }
    }
  },
}
