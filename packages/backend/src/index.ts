/**
 * 模块：Express 应用入口
 *
 * 函数作用：
 *   Express HTTP 服务器入口文件。根据 INSTALL_LOCKED 环境变量决定启动模式：
 *   - 未安装模式（false）：启动安装向导服务器
 *   - 正常模式（true）：启动生产/开发服务器
 * Purpose:
 *   Express HTTP server entry point. Determines startup mode based on INSTALL_LOCKED env var:
 *   - Install mode (false): starts the setup wizard server
 *   - Normal mode (true): starts the production/development server
 *
 * 中文关键词：
 *   Express，服务器，入口，安装，路由
 * English keywords:
 *   Express, server, entry, install, routes
 */
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import * as dotenv from 'dotenv';
import path from 'path';
import { serveStoredUpload } from './middleware/serveStoredUpload';
import { configuredStorage } from './infrastructure/services/system/ObjectStorage';
import { requireAuthHidden } from './middleware/auth';
import fs from 'fs';
import { i18next, i18nextMiddleware } from './i18n';
import { i18nErrorTranslationMiddleware } from './middleware/i18nErrorTranslation';
import { validateRuntimeSecurityConfig } from './lib/securityConfig';
import { getErrorCodeFromUnknown, getStatusCodeForErrorCode } from './lib/httpErrors';
import { humanVerificationContext } from './middleware/humanVerificationContext';

// 强制从后端目录加载 .env 文件，确保路径独立于 cwd
const envPath = path.resolve(__dirname, '../.env');
if (!fs.existsSync(envPath)) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ERR_ENV_FILE_MISSING');
  }
  fs.writeFileSync(envPath, '');
}
// E2E launches the server with an isolated test environment. Preserve those
// injected secrets while keeping the existing .env precedence for dev/prod.
dotenv.config({ path: envPath, override: process.env.NODE_ENV !== 'test' });
validateRuntimeSecurityConfig();

const app = express();
app.disable('x-powered-by');
const port = process.env.PORT || 3001;
const listenPort = typeof port === 'string' ? Number.parseInt(port, 10) : port;

// ── 全局中间件 ──
app.use('/api/human-verification', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && !req.is('application/json')) {
    res.status(415).json({ error: 'ERR_HUMAN_VERIFICATION_INVALID' }); return;
  }
  next();
}, express.json({ limit: 32 * 1024, inflate: false }));
app.use('/api/human-verification', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  // Do not log parser bodies: they can contain private challenge answers.
  const tooLarge = typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.too.large';
  res.status(tooLarge ? 413 : 400).json({ error: tooLarge ? 'ERR_HUMAN_VERIFICATION_TOO_LARGE' : 'ERR_HUMAN_VERIFICATION_INVALID' });
});
app.use(express.json({ limit: '100kb', inflate: false }));
app.use(express.urlencoded({ limit: '100kb', extended: true, inflate: false }));
app.use(cookieParser());
app.use(humanVerificationContext);
app.use(i18nextMiddleware.handle(i18next));
app.use(i18nErrorTranslationMiddleware);

// 安装状态检测端点（在两种模式下均可用）
// Install status endpoint (available in both install and production mode)
app.get('/api/public/install-status', (req, res) => {
  res.json({ setupRequired: process.env.INSTALL_LOCKED !== 'true' });
});

const isInstalled = process.env.INSTALL_LOCKED === 'true';

if (!isInstalled) {
  // ── 未安装模式：启动安装向导 ──
  const installModule = require('./routes/install');
  app.use('/install', installModule.default);
  
  /** 将非安装路径的请求重定向到安装页面 */
  app.use((req, res, next) => {
    if (req.path.startsWith('/install')) return next();
    res.redirect('/install');
  });

  /** 启动安装服务器 */
  app.listen(listenPort, '0.0.0.0', () => {
    console.log(`Setup server running. Please visit http://localhost:${port}/install to configure the system.`);
  });
} else {
  // ── 正常运行模式 ──
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  } else {
    app.set('trust proxy', false);
  }

  const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',');
  app.use(cors({ 
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('ERR_CORS_NOT_ALLOWED'));
      }
    }, 
    credentials: true 
  }));
  const proxyOwnsDuplicateSecurityHeaders = process.env.TRUST_PROXY === 'true';
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: { policy: 'credentialless' },
    crossOriginResourcePolicy: { policy: 'same-site' },
    xXssProtection: true,
    xContentTypeOptions: !proxyOwnsDuplicateSecurityHeaders,
    xFrameOptions: proxyOwnsDuplicateSecurityHeaders ? false : { action: 'sameorigin' },
  }));
  
  const { auditMiddleware } = require('./middleware/audit');
  app.use(auditMiddleware);

  /**
   * CSRF 防护中间件
   * 对 /api 下的非安全方法（POST/PUT/DELETE 等）：
   * - 校验 Origin 头在允许的域名列表中
   * - 校验 X-Requested-With 头为 XMLHttpRequest
   */
  app.use('/api', (req, res, next) => {
    const safeMethods = ['GET', 'HEAD', 'OPTIONS', 'TRACE'];
    if (!safeMethods.includes(req.method)) {
      const origin = req.headers.origin;
      if (origin && !allowedOrigins.includes(origin)) {
        res.status(403).json({ error: 'ERR_CSRF_ORIGIN_MISMATCH' });
        return;
      }

      const requestedWith = req.headers['x-requested-with'];
      if (requestedWith !== 'XMLHttpRequest') {
        res.status(403).json({ error: 'ERR_CSRF_TOKEN_MISSING_OR_INVALID' });
        return;
      }
    }
    next();
  });

  const { APP_NAME } = require('@myndbbs/shared');
  /** 健康检查端点 */
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', app: APP_NAME });
  });

const authRoutes = require('./routes/auth').default;
const oidcAuthRoutes = require('./routes/oidcAuth').default;
const publicRoutes = require('./routes/public').default;
  const userRoutes = require('./routes/user').default;
  const adminRoutes = require('./routes/admin').default;
  const postRoutes = require('./routes/post').default;
  const categoryRoutes = require('./routes/category').default;
  const messageRoutes = require('./routes/message').default;
  const uploadRoutes = require('./routes/upload').default;
  const friendRoutes = require('./routes/friend').default;
  const searchRoutes = require('./routes/search').default;
  const wikiRoutes = require('./routes/wiki').default;
  const eventsRoutes = require('./routes/events').default;
  const reportRoutes = require('./routes/report').default;
  const tagRoutes = require('./routes/tag').default;
  const draftsRoutes = require('./routes/drafts').default;
  const notificationRoutes = require('./routes/notification').default;
  const journalRoutes = require('./routes/journal').default;
  const journalQueryRoutes = require('./routes/journalQuery').default;
  const pluginRoutes = require('./routes/plugins').default;
  const humanVerificationRoutes = require('./routes/humanVerification').default;

  // Initialize Domain Event Subscribers
  const { bootstrapDomainSubscribers } = require('./startup/bootstrapDomainSubscribers');
  bootstrapDomainSubscribers();
  const { bootstrapWebSocketPushBridge } = require('./infrastructure/websocket/WebSocketPushBridge');
  bootstrapWebSocketPushBridge();

  // Initialize timed message cleanup task
  const { bootstrapMessageCleanup } = require('./startup/bootstrapMessageCleanup');
  bootstrapMessageCleanup();

  // Seed built-in badges and start the badge auto-grant evaluation job
  const { bootstrapBadgeSeed } = require('./startup/bootstrapBadgeSeed');
  bootstrapBadgeSeed().catch((err: unknown) => {
    console.error('[Startup] Badge seed failed:', err);
  });
  const { bootstrapBadgeEvaluation } = require('./startup/bootstrapBadgeEvaluation');
  bootstrapBadgeEvaluation();

  // Initialize search indexer
  const { bootstrapSearchIndexer } = require('./infrastructure/search/SearchIndexer');
  bootstrapSearchIndexer().catch((err: unknown) => {
    console.error('[Startup] Search indexer bootstrap failed:', err);
  });

  // Initialize email worker
  const { bootstrapEmailWorker } = require('./infrastructure/services/identity/EmailWorker');
  bootstrapEmailWorker();

  app.get('/api', (_req, res) => {
    res.status(404).json({ error: 'ERR_NOT_FOUND' });
  });
  app.get('/api/', (_req, res) => {
    res.status(404).json({ error: 'ERR_NOT_FOUND' });
  });

  app.use('/api/v1/auth', authRoutes);
  // OIDC routes: /api/v1/auth/oidc/start (from frontend button),
  // /api/auth/oidc/callback (from SSO redirect, exact match for registered redirect_uri)
  app.use('/api/v1/auth/oidc', oidcAuthRoutes);
  app.use('/api/auth/oidc', oidcAuthRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/v1/user', userRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/v1/messages', messageRoutes);
  app.use('/api/v1/messages/upload', uploadRoutes);
  app.use('/api/v1/friends', friendRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/wikis', wikiRoutes);
  app.use('/api/v1/events', eventsRoutes);
  app.use('/api/plugins', pluginRoutes);
  app.use('/api/human-verification', humanVerificationRoutes);
  app.use('/api/v1/reports', reportRoutes);
  app.use('/api/tags', tagRoutes);
  app.use('/api/v1/drafts', draftsRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api', journalRoutes);
  app.use('/api', journalQueryRoutes);

  // 所有没有匹配到具体路由的 API 请求，都返回统一 JSON，避免 Express 默认 HTML 暴露路径细节。
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'ERR_NOT_FOUND' });
  });

  const storage = configuredStorage();
  if (storage) {
    app.use('/uploads/messages', requireAuthHidden);
    app.use('/uploads', serveStoredUpload(storage));
  }
  app.use('/uploads', (req, res, next) => {
    const requestedPath = req.path;
    if (requestedPath === '/' || requestedPath === '') {
      res.status(404).json({ error: 'ERR_NOT_FOUND' });
      return;
    }

    const isInlineMessageImage = /^\/messages\/[^/]+\.(?:jpe?g|png|gif|webp|bmp|tiff?)$/i.test(requestedPath);
    const isInlinePostImage = /^\/posts\/[0-9a-fA-F-]+\/[0-9a-fA-F-]+\.(?:jpe?g|png|gif|webp)$/i.test(requestedPath);

    if (requestedPath.startsWith('/avatars/') || isInlineMessageImage || isInlinePostImage) {
      res.setHeader('Content-Disposition', 'inline');
      if (!res.hasHeader('Cache-Control')) res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    } else {
      res.setHeader('Content-Disposition', 'attachment');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    next();
  }, express.static(path.resolve(process.env.UPLOAD_DIR?.trim() || 'uploads'), {
    dotfiles: 'ignore',
    index: false,
  }));

  /**
   * 全局错误处理中间件
   * 捕获所有未处理的异常，将 ERR_ 前缀错误码映射为对应 HTTP 状态码。
   */
  app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled Error:', err);
    const errorCode = getErrorCodeFromUnknown(err);
    const statusCode = getStatusCodeForErrorCode(errorCode);

    res.status(statusCode).json({ error: errorCode });
  });

  /** 启动主服务器 */
  const server = app.listen(listenPort, '0.0.0.0', () => {
    console.log(`Server running on port ${port}`);
  });

  const { wsConnectionManager } = require('./infrastructure/websocket/WebSocketServer');
  wsConnectionManager.bootstrap(server);

  const shutdown = async () => {
    try {
      const { shutdownQueues } = require('./infrastructure/queues/queueFactory');
      const { shutdownWebSocketPushBridge } = require('./infrastructure/websocket/WebSocketPushBridge');
      await shutdownQueues();
      await shutdownWebSocketPushBridge();
      const { pluginEventBridge } = require('./infrastructure/plugins/PluginEventBridge');
      await pluginEventBridge.stop();
      wsConnectionManager.shutdown();
    } catch (err) {
      console.error('[Shutdown] Failed to close background services:', err);
    } finally {
      server.close(() => process.exit(0));
    }
  };

  process.once('SIGINT', () => {
    void shutdown();
  });
  process.once('SIGTERM', () => {
    void shutdown();
  });
}
