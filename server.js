// Application wiring: middleware order and route mounts. The order is
// load-bearing — language rewriting before cookies/session, the session
// before the chat proxy (fingerprints are stamped from it), the proxies
// before body parsing and CSRF (streaming integrity), static files before
// CSRF (assets never need a session). Each block lives in its own module;
// see the comments there for the why.
const env = require('./config/env');
env.validateEnv();

const express = require('express');
const path = require('path');
const compression = require('compression');
const cookieParser = require('cookie-parser');

const seo = require('./utils/seo');
const errorPage = require('./utils/error-page');
const csrfProtection = require('./middleware/csrf');
const { requireAdminIp, requireWriterAdminSession } = require('./middleware/auth');
const { webauthnLimiter, signupLimiter } = require('./middleware/rate-limit');
const { stripEnglishPrefix, redirectLanguageQuery, redirectEnglishCookie } = require('./middleware/language');
const { viewLocals } = require('./middleware/view-locals');
const { cachePolicy } = require('./middleware/cache-policy');
const { createSessionGate } = require('./config/session');
const { mountChatProxy } = require('./config/chat-proxy');
const { securityHeaders } = require('./config/security');
const { staticAssets, releasedAssets } = require('./config/static-assets');
const { isSessionFreeRequest } = require('./config/route-policy');
const redisClient = require('./config/redis');
const db = require('./config/database');

const app = express();

// Trust the reverse proxy (nginx) for client IPs and secure cookies.
if (env.IS_PRODUCTION) {
    app.set('trust proxy', 1);
}

app.use(require('./middleware/stall-watch').startStallWatch());
if (process.env.LOG_REQUESTS === '1') app.use(require('./middleware/request-log').requestLog);
app.use(require('./middleware/visitor-hash').visitorHash(env.SESSION_SECRET));
app.use(seo.canonicalHostRedirect);
app.use(stripEnglishPrefix);

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
// app.locals, not viewLocals: fragments rendered with app.render need it too.
Object.assign(app.locals, (({ localDate, localDateShort }) => ({ localDate, localDateShort }))(require('./utils/local-date')));
if (env.DEV_MODE) {
    app.disable('view cache');
}
// The dev preview only: pages may offer jumps that a live site must not (the war games' ?at=).
app.locals.devPreview = Boolean(env.DEV_MODE);

// cookieParser + session must run before the backend proxy so logged-in
// users' bound fingerprints can be stamped onto proxied LeninBot requests.
app.use(cookieParser());
app.use(redirectLanguageQuery);
app.use(redirectEnglishCookie);
app.use(createSessionGate(errorPage.serviceUnavailable));

// Chat/writer/A2A proxies — all before body parsers and CSRF. nginx sends
// these paths to the chat gateway (chat-gateway.js) so an app deploy does not
// cut a streaming answer; this copy answers while the gateway restarts.
mountChatProxy(app);

app.use(compression({
    threshold: 1024,
    filter: (req, res) => {
        if (req.path.startsWith('/api/proxy')) return false;
        return compression.filter(req, res);
    },
}));

// The post editor submits a urlencoded form, and Korean takes nine bytes a
// character encoded: the default 100 kB refused a post past 11,000 characters.
app.use('/admin/posts', requireAdminIp, express.urlencoded({ extended: true, limit: '4mb' }));
app.use(express.urlencoded({ extended: true }));
// A batch of chat answers runs to 80,000 characters (public/js/chat.js), and
// Korean takes three bytes a character: past the default 100 kB.
app.use('/commulingo/chat-links', express.json({ limit: '512kb' }));
app.use(express.json());
app.use(securityHeaders);

app.use('/auth/webauthn', webauthnLimiter);
app.use('/auth/password/signup', signupLimiter);
app.use('/auth/password/login', webauthnLimiter);
app.use('/auth/password/set', webauthnLimiter);
app.use('/admin/webauthn', requireAdminIp, webauthnLimiter);

app.use(viewLocals);
app.use(cachePolicy);

app.use(require('./routes/redirects'));
app.use(releasedAssets);
app.use(staticAssets);

// Anonymous learning writes use their own strict Origin/JSON guard.
app.use('/commulingo/measurement', require('./routes/commulingo-measurement'));
app.use('/commulingo/chat-links', require('./routes/commulingo-chat-links'));
app.use('/metrics/menu-view', require('./routes/menu-views'));
app.use('/metrics', require('./routes/site-metrics'));
app.use('/games/plays', require('./routes/war-plays'));

// CSRF protection (exclude API-key-authenticated routes and cacheable public reads)
// tokenPaths: the anonymous forms that embed the token before any session
// exists; every other page that renders it is behind a login (session cookie).
const csrfMiddleware = csrfProtection([], {
    tokenPaths: ['/auth/login', '/auth/signup', '/admin/login'],
});
app.use((req, res, next) => {
    if (isSessionFreeRequest(req)) return next();
    return csrfMiddleware(req, res, next);
});

// Routes
app.get('/writer', requireWriterAdminSession, (req, res) => res.redirect('/api/proxy/writer'));
app.use('/', require('./routes/public'));
app.use(require('./routes/search').router);
app.use('/auth', require('./routes/auth'));
app.use('/admin/webauthn', requireAdminIp, require('./routes/webauthn'));
app.get('/private', (req, res) => res.redirect('/reports'));
app.use('/admin', requireAdminIp, require('./routes/admin'));
app.use('/ai-diary', require('./routes/ai-diary'));
app.use('/commulingo', require('./routes/commulingo'));
app.use('/reports', require('./routes/reports'));
app.use('/hub', require('./routes/hub'));
app.use('/p', require('./routes/pages'));
app.get('/health', (req, res) => { res.status(200).send('ok'); });
app.get('/ready', require('./utils/readiness').readyHandler);

// 404 handler
app.use((req, res) => {
    errorPage.notFound(res);
});

// Error handler
app.use((err, req, res, next) => {
    // A body the parser refused (malformed JSON, too large) is the client's
    // error, not a server fault.
    if (err.expose && err.status >= 400 && err.status < 500) return res.status(err.status).end();
    console.error(err.stack);
    errorPage.serverError(res);
});

const server = app.listen(env.PORT, () => {
    console.log(`Server running on http://localhost:${env.PORT}`);
    // Pre-build the report-mentions reverse index so the first CommuLingo
    // person/event page after a restart doesn't pay the cold-start DB query.
    require('./services/report-mentions').warmReportMentions();
    // Reference documents are served from a DB snapshot; pull it (and any
    // missing bodies) now rather than on the first reader request.
    require('./data/commulingo/docs-store').loadCommuLingoDocs()
        .catch(err => console.error('[commulingo docs] warm-up failed:', err.message));
    // Auto-link indexes are rebuilt here after each data change, not by the
    // next reader of a document or event page.
    require('./data/commulingo/link-index-warm').startLinkIndexWarm();
    // Table-change notifications refresh the in-memory public previews.
    require('./utils/db-change-listener').startDbChangeListener(require('./config/database'));
});
server.on('error', (err) => {
    console.error('[server] listen failed:', err.code || '', err.message);
    process.exit(1);
});
// nginx keeps upstream connections open longer than Node's 5 s default; a
// socket Node closes while nginx is reusing it surfaces as a sporadic 502.
server.keepAliveTimeout = 65 * 1000;
server.headersTimeout = 66 * 1000;

// The CommuLingo admin MCP and pipeline ticks run in their own container
// (mcp/main.js); a stores_refresh there reaches this process as a notice.
require('./data/commulingo/store-refresh').listenForStoreRefresh();
// Edited entries' pages leave Cloudflare's edge cache (data/commulingo/edge-purge.js).
require('./data/commulingo/edge-purge').startEdgePurge();

// Express 4 does not route async handler rejections anywhere; without these,
// one rejected promise ends the process (Node ≥15 default) and a thrown
// exception leaves it in an unknown state. Log the rejection and keep serving;
// exit on an exception so Docker's restart policy brings up a clean process.
process.on('unhandledRejection', (reason) => {
    console.error('[process] unhandled rejection:', reason && reason.stack ? reason.stack : reason);
});
process.on('uncaughtException', (err) => {
    console.error('[process] uncaught exception, exiting:', err && err.stack ? err.stack : err);
    process.exit(1);
});

// Graceful shutdown: stop accepting connections, then close DB pool and Redis.
let shuttingDown = false;
function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[shutdown] ${signal} received, closing server`);
    const forceExit = setTimeout(() => {
        console.error('[shutdown] timed out, forcing exit');
        process.exit(1);
    }, 10000);
    forceExit.unref();
    // server.close() only stops accepting; idle keep-alive sockets and the
    // long-lived chat/SSE streams would otherwise hold it open until the
    // force-exit above fired on every deploy.
    server.closeIdleConnections();
    const closeAll = setTimeout(() => server.closeAllConnections(), 2000);
    closeAll.unref();
    server.close(async () => {
        try {
            await db.end();
            if (redisClient.isOpen) await redisClient.quit();
            console.log('[shutdown] clean exit');
            process.exit(0);
        } catch (err) {
            console.error('[shutdown] error during cleanup:', err.message);
            process.exit(1);
        }
    });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
