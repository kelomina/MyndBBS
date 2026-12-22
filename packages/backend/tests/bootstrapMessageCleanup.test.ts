import { cleanupExpiredMessages } from '../src/startup/bootstrapMessageCleanup';

const findExpiredForCleanup = jest.fn();
const findByIdForUpdate = jest.fn();
const save = jest.fn();
const remove = jest.fn();
const publish = jest.fn();

jest.mock('../src/infrastructure/repositories/PrismaPrivateMessageRepository', () => ({
  PrismaPrivateMessageRepository: jest.fn().mockImplementation(() => ({
    findExpiredForCleanup, findByIdForUpdate, save, delete: remove,
  })),
}));
jest.mock('../src/infrastructure/repositories/PrismaUnitOfWork', () => ({
  PrismaUnitOfWork: jest.fn().mockImplementation(() => ({ execute: (work: () => Promise<unknown>) => work() })),
}));
jest.mock('../src/infrastructure/queues/queueFactory', () => ({}));
jest.mock('../src/infrastructure/events/EventBusFactory', () => ({
  getEventBus: () => ({ publish }),
}));

describe('cleanupExpiredMessages', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rechecks the locked row and continues after an individual failure', async () => {
    findExpiredForCleanup.mockResolvedValue([{ id: 'failed' }, { id: 'gone' }, { id: 'expired' }]);
    const message = {
      id: 'expired', senderId: 'sender', receiverId: 'receiver',
      expiresAt: new Date(Date.now() - 1000), deletedBy: [],
      deleteForUser: jest.fn().mockReturnValue(false),
    };
    findByIdForUpdate.mockRejectedValueOnce(new Error('failed'))
      .mockResolvedValueOnce(null).mockResolvedValueOnce(message);
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await cleanupExpiredMessages();
    } finally {
      log.mockRestore();
    }
    expect(save).toHaveBeenCalledWith(message);
    expect(remove).not.toHaveBeenCalled();
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it('skips already cleaned messages and hard-deletes messages removed by both sides', async () => {
    findExpiredForCleanup.mockResolvedValue([{ id: 'cleaned' }, { id: 'both' }]);
    const cleaned = {
      id: 'cleaned', senderId: 'sender', receiverId: 'receiver',
      expiresAt: new Date(Date.now() - 1000), deletedBy: ['receiver'],
    };
    const both = {
      id: 'both', senderId: 'sender', receiverId: 'receiver',
      expiresAt: new Date(Date.now() - 1000), deletedBy: ['sender'],
      deleteForUser: jest.fn().mockReturnValue(true),
    };
    findByIdForUpdate.mockResolvedValueOnce(cleaned).mockResolvedValueOnce(both);

    await cleanupExpiredMessages();

    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith('both');
    expect(save).not.toHaveBeenCalled();
    expect(publish).toHaveBeenCalledTimes(1);
  });
});
