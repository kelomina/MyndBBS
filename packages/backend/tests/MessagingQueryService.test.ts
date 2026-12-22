import { messagingQueryService } from '../src/queries/messaging/MessagingQueryService';
import { prisma } from '../src/db';

jest.mock('../src/db', () => ({
  prisma: {
    friendship: {
      findMany: jest.fn(),
    },
    privateMessage: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));

describe('MessagingQueryService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('listFriends', () => {
    it('should map friends correctly including requester and addressee data', async () => {
      const mockFriends = [
        {
          id: 'friendship-1',
          requesterId: 'user-1',
          addresseeId: 'user-2',
          status: 'PENDING',
          createdAt: new Date(),
          requester: { id: 'user-1', username: 'requester-username' },
          addressee: { id: 'user-2', username: 'addressee-username' },
        },
      ];

      (prisma.friendship.findMany as jest.Mock).mockResolvedValue(mockFriends);

      const result = await messagingQueryService.listFriends('user-1');

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: 'friendship-1',
        requesterId: 'user-1',
        addresseeId: 'user-2',
        status: 'PENDING',
        createdAt: mockFriends[0].createdAt,
        requester: { id: 'user-1', username: 'requester-username' },
        addressee: { id: 'user-2', username: 'addressee-username' },
      });
      expect(prisma.friendship.findMany).toHaveBeenCalledWith({
        where: { OR: [{ requesterId: 'user-1' }, { addresseeId: 'user-1' }] },
        include: {
          requester: { select: { id: true, username: true } },
          addressee: { select: { id: true, username: true } },
        },
      });
    });
  });

  describe('getUnreadCount', () => {
    it('should return the sum of unread private messages', async () => {
      (prisma.privateMessage.count as jest.Mock).mockResolvedValue(3);

      const result = await messagingQueryService.getUnreadCount('user-1');

      expect(result).toBe(3);
      expect(prisma.privateMessage.count).toHaveBeenCalledWith({
        where: {
          receiverId: 'user-1',
          isRead: false,
          NOT: { deletedBy: { has: 'user-1' } },
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: expect.any(Date) } },
          ],
        },
      });
    });
  });

  describe('getMessages', () => {
    it('uses the last returned message as the next cursor and filters expiry in the query', async () => {
      const message = (id: string) => ({
        id,
        sender: { username: 'sender', avatarUrl: null },
        receiver: { username: 'receiver', avatarUrl: null },
      });
      (prisma.privateMessage.findMany as jest.Mock)
        .mockResolvedValueOnce([message('3'), message('2'), message('1')])
        .mockResolvedValueOnce([message('1')]);

      const first = await messagingQueryService.getMessages('user-1', 2);
      expect(first.messages.map(item => item.id)).toEqual(['2', '3']);
      expect(first.nextCursor).toBe('2');
      expect(first.hasMore).toBe(true);
      expect(prisma.privateMessage.findMany).toHaveBeenNthCalledWith(1, expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([expect.objectContaining({
            OR: [
              { receiverId: { not: 'user-1' } },
              { expiresAt: null },
              { expiresAt: { gt: expect.any(Date) } },
            ],
          })]),
        }),
      }));

      const second = await messagingQueryService.getMessages('user-1', 2, first.nextCursor);
      expect(second.messages.map(item => item.id)).toEqual(['1']);
      expect(second.hasMore).toBe(false);
      expect(prisma.privateMessage.findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({
        cursor: { id: '2' },
        skip: 1,
      }));
    });
  });
});
