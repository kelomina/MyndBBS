import { IUserRepository } from '../../domain/identity/IUserRepository';
import { IPasskeyRepository } from '../../domain/identity/IPasskeyRepository';
import { IAbilityCache } from '../../domain/identity/IAbilityCache';
import { User } from '../../domain/identity/User';
import { UserStatus } from '@myndbbs/shared';
import { IPasswordHasher } from '../../domain/identity/IPasswordHasher';
import { ITotpPort } from '../../domain/identity/ports/ITotpPort';
import { IUnitOfWork } from '../../domain/shared/IUnitOfWork';
import { IStoragePort } from '../../domain/system/ports/IStoragePort';

/**
 * 类名称：UserApplicationService
 *
 * 函数作用：
 *   用户上下文的应用服务——编排用户资料、TOTP、角色、等级、状态和 Cookie 偏好的更新。
 * Purpose:
 *   User context application service — orchestrates updates to user profiles, TOTP, roles, levels, statuses, and cookie preferences.
 *
 * 调用方 / Called by:
 *   - userController
 *   - adminController
 *
 * 中文关键词：
 *   用户，应用服务，资料更新，TOTP，角色，等级
 * English keywords:
 *   user, application service, profile update, TOTP, role, level
 */
export interface UserApplicationServiceOptions {
  userRepository: IUserRepository
  passkeyRepository: IPasskeyRepository
  abilityCache: IAbilityCache
  passwordHasher: IPasswordHasher
  totpPort: ITotpPort
  unitOfWork: IUnitOfWork
  storagePort: IStoragePort
}
export class UserApplicationService {
  constructor(private readonly opts: UserApplicationServiceOptions) {}

  /**
   * 函数名称：updateProfile
   *
   * 函数作用：
   *   更新用户资料信息（邮箱、用户名、密码哈希）。校验邮箱和用户名的唯一性。
   * Purpose:
   *   Updates user profile info (email, username, hashed password). Validates email and username uniqueness.
   *
   * 调用方 / Called by:
   *   userController
   *
   * 被调用方 / Calls:
   *   - userRepository.findById / findByEmail / findByUsername
   *   - User.updateProfile
   *   - unitOfWork.execute
   *
   * 参数说明 / Parameters:
   *   - userId: string, 用户 ID
   *   - email: string | undefined, 新邮箱
   *   - username: string | undefined, 新用户名
   *   - hashedPassword: string | undefined, 新密码哈希
   *
   * 返回值说明 / Returns:
   *   { id, email, username, roleId }
   *
   * 错误处理 / Error handling:
   *   - ERR_USER_NOT_FOUND（用户不存在）
   *   - ERR_EMAIL_ALREADY_IN_USE / ERR_USERNAME_ALREADY_IN_USE（重复）
   *
   * 事务边界 / Transaction:
   *   内部通过 UnitOfWork 管理事务
   *
   * 中文关键词：
   *   更新资料，邮箱，用户名，密码
   * English keywords:
   *   update profile, email, username, password
   */
  public async updateProfile(userId: string, email?: string, username?: string, hashedPassword?: string): Promise<any> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');

      if (email && email !== user.email) {
        const existing = await this.opts.userRepository.findByEmail(email);
        if (existing) throw new Error('ERR_EMAIL_ALREADY_IN_USE');
      }
      if (username && username !== user.username) {
        const existing = await this.opts.userRepository.findByUsername(username);
        if (existing) throw new Error('ERR_USERNAME_ALREADY_IN_USE');
      }

      user.updateProfile(email, username, hashedPassword);
      await this.opts.userRepository.save(user);

      return { id: user.id, email: user.email, username: user.username, roleId: user.roleId };
    });
  }

  /** 更新个人简介（Phase 5 G15）：纯文本 ≤200 字符 */
  public async updateBio(userId: string, bio: string | null): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      user.setBio(bio);
      await this.opts.userRepository.save(user);
    });
  }

  /**
   * 函数名称：enableTotp
   *
   * 函数作用：
   *   为用户启用 TOTP 双因素认证。
   * Purpose:
   *   Enables TOTP two-factor authentication for a user.
   *
   * 调用方 / Called by:
   *   userController
   *
   * 事务边界 / Transaction:
   *   内部通过 UnitOfWork 管理
   *
   * 中文关键词：
   *   启用，TOTP，双因素认证
   * English keywords:
   *   enable, TOTP, two-factor auth
   */
  public async enableTotp(userId: string, secret: string): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      user.enableTotp(secret);
      await this.opts.userRepository.save(user);
    });
  }

  /**
   * 函数名称：disableTotp
   *
   * 函数作用：
   *   为用户禁用 TOTP 双因素认证。
   * Purpose:
   *   Disables TOTP two-factor authentication for a user.
   *
   * 调用方 / Called by:
   *   userController.disableTotp
   *
   * 事务边界 / Transaction:
   *   内部通过 UnitOfWork 管理
   *
   * 中文关键词：
   *   禁用，TOTP，双因素认证
   * English keywords:
   *   disable, TOTP, two-factor auth
   */
  public async disableTotp(userId: string): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      user.disableTotp();
      await this.opts.userRepository.save(user);
    });
  }

  /**
   * 函数名称：changeRole
   *
   * 函数作用：
   *   变更用户角色并使权限缓存失效。
   * Purpose:
   *   Changes a user's role and invalidates the ability cache.
   *
   * 调用方 / Called by:
   *   adminController
   *
   * 事务边界 / Transaction:
   *   内部通过 UnitOfWork 管理
   *
   * 中文关键词：
   *   变更角色，权限缓存
   * English keywords:
   *   change role, ability cache
   */
  public async changeRole(userId: string, roleId: string | null): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      user.changeRole(roleId);
      await this.opts.userRepository.save(user);
      await this.opts.abilityCache.invalidateUserRules(userId);
    });
  }

  /**
   * 函数名称：changeLevel
   *
   * 函数作用：
   *   变更用户安全等级，要求升级到 2 级以上时必须已有 Passkey。
   * Purpose:
   *   Changes a user's security level. Requires at least one passkey to promote above level 1.
   *
   * 调用方 / Called by:
   *   adminController
   *
   * 事务边界 / Transaction:
   *   内部通过 UnitOfWork 管理
   *
   * 中文关键词：
   *   变更等级，Passkey，安全等级
   * English keywords:
   *   change level, passkey, security level
   */
  public async changeLevel(userId: string, level: number): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');

      const passkeys = await this.opts.passkeyRepository.findByUserId(userId);
      user.changeLevel(level, passkeys.length > 0);

      await this.opts.userRepository.save(user);
      await this.opts.abilityCache.invalidateUserRules(userId);
    });
  }

  /**
   * 函数名称：changeStatus
   *
   * 函数作用：
   *   变更用户状态并使权限缓存失效。
   * Purpose:
   *   Changes a user's status and invalidates the ability cache.
   *
   * 调用方 / Called by:
   *   adminController
   *
   * 事务边界 / Transaction:
   *   内部通过 UnitOfWork 管理
   *
   * 中文关键词：
   *   变更状态，禁用，激活
   * English keywords:
   *   change status, ban, activate
   */
  public async changeStatus(userId: string, status: UserStatus): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      user.changeStatus(status);
      await this.opts.userRepository.save(user);
      await this.opts.abilityCache.invalidateUserRules(userId);
    });
  }

  /**
   * 函数名称：updateCookiePreferences
   *
   * 函数作用：
   *   更新用户 Cookie 偏好设置。
   * Purpose:
   *   Updates a user's cookie preferences.
   *
   * 调用方 / Called by:
   *   userController.updateCookiePreferences
   *
   * 事务边界 / Transaction:
   *   内部通过 UnitOfWork 管理
   *
   * 中文关键词：
   *   Cookie，偏好，更新
   * English keywords:
   *   cookie, preferences, update
   */
  public async updateCookiePreferences(userId: string, preferences: any): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      user.updateCookiePreferences(preferences);
      await this.opts.userRepository.save(user);
    });
  }

  /** 邮件通知开关（Phase 3 G8） */
  public async updateEmailNotifications(userId: string, enabled: boolean): Promise<void> {
    return this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      user.setEmailNotificationsEnabled(enabled);
      await this.opts.userRepository.save(user);
    });
  }

  public async updateAvatar(userId: string, content: Buffer, ext: string): Promise<string> {
    const avatarUrl = await this.opts.storagePort.saveAvatar(userId, content, ext);
    try {
      await this.commitAvatar(userId, avatarUrl);
    } catch (error) {
      // A lost commit acknowledgement does not mean the write rolled back.
      const current = await this.opts.userRepository.findById(userId).catch(() => undefined);
      if (current !== undefined && current?.avatarUrl !== avatarUrl) {
        await this.cleanupAvatar(avatarUrl);
      }
      throw error;
    }
    return avatarUrl;
  }

  private async cleanupAvatar(url: string): Promise<void> {
    try {
      await this.opts.storagePort.deleteAvatar(url);
    } catch {
      console.warn('Avatar cleanup failed');
    }
  }

  private async commitAvatar(userId: string, avatarUrl: string | null): Promise<void> {
    const old = await this.opts.unitOfWork.execute(async () => {
      const user = await this.opts.userRepository.findById(userId);
      if (!user) throw new Error('ERR_USER_NOT_FOUND');
      const previous = user.avatarUrl;
      user.updateAvatar(avatarUrl);
      await this.opts.userRepository.save(user);
      return previous;
    });
    if (old && old !== avatarUrl) await this.cleanupAvatar(old);
  }

  public async removeAvatar(userId: string): Promise<void> {
    await this.commitAvatar(userId, null);
  }
}
