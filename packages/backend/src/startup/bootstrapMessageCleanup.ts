import { PrismaPrivateMessageRepository } from '../infrastructure/repositories/PrismaPrivateMessageRepository';
import { PrismaUnitOfWork } from '../infrastructure/repositories/PrismaUnitOfWork';
import { createWorker, CLEANUP_QUEUE_NAME, getCleanupQueue } from '../infrastructure/queues/queueFactory';
import { getEventBus } from '../infrastructure/events/EventBusFactory';
import { MessageRemovedEvent } from '../domain/shared/events/DomainEvents';

export async function cleanupExpiredMessages(): Promise<void> {
  const repo = new PrismaPrivateMessageRepository();
  const unitOfWork = new PrismaUnitOfWork();
  const expiredMessages = await repo.findExpiredForCleanup();
  for (const candidate of expiredMessages) {
    try {
      const removed = await unitOfWork.execute(async () => {
        const message = await repo.findByIdForUpdate(candidate.id);
        if (!message || !message.expiresAt || message.expiresAt > new Date() ||
            message.deletedBy.includes(message.receiverId)) return null;
        if (message.deleteForUser(message.receiverId, false)) {
          await repo.delete(message.id);
        } else {
          await repo.save(message);
        }
        return { id: message.id, receiverId: message.receiverId, senderId: message.senderId };
      });
      if (removed) {
        await getEventBus().publish(
          new MessageRemovedEvent(removed.id, removed.receiverId, removed.senderId, 'expired'),
        );
      }
    } catch (err) {
      console.error('[MessageCleanup] Error cleaning expired message:', err);
    }
  }
}

export function bootstrapMessageCleanup(): void {
  if (!process.env.REDIS_URL) {
    bootstrapFallbackCleanup();
    return;
  }

  const worker = createWorker(CLEANUP_QUEUE_NAME, cleanupExpiredMessages);
  worker.on('failed', (_job: unknown, err: Error) => {
    console.error('[MessageCleanup] Job failed:', err);
  });
  getCleanupQueue().add('cleanup-expired-messages', {}, {
    repeat: { every: 30000 },
    removeOnComplete: 100,
    removeOnFail: 50,
  }).catch((err: unknown) => {
    console.error('[MessageCleanup] Failed to schedule repeatable job:', err);
    bootstrapFallbackCleanup();
  });
}

function bootstrapFallbackCleanup(): void {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await cleanupExpiredMessages();
    } catch (err) {
      console.error('[MessageCleanup] Error cleaning expired messages:', err);
    } finally {
      running = false;
    }
  }, 30_000);
}
