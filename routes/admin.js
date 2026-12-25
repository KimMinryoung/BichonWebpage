const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { isConnectionError } = require('../config/database');
const { requireAuth, redirectIfAuthenticated } = require('../middleware/auth');
const { MENUS, menuLabel } = require('../services/menu-views');
const webVitals = require('../services/web-vitals');
const visitStats = require('../services/visit-stats');
const { fetchWithTimeout, clampInteger } = require('../utils/http');
const { CHAT_API_URL, leninbotAdminHeaders } = require('../config/services');
const { adminApiLimiter } = require('../middleware/rate-limit');
const { endOtherSessions } = require('../services/session-epoch');

// Login page (Passkey ceremony happens entirely client-side; see routes/webauthn.js)
router.get('/login', redirectIfAuthenticated, (req, res) => {
    res.render('admin/login');
});

// Passkey management page
router.get('/passkeys', requireAuth, (req, res) => {
    res.render('admin/passkeys');
});

// Logout
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout error:', err);
        }
        res.redirect('/');
    });
});

// Page views per site menu (services/menu-views.js), both languages summed,
// in menu order; a menu without views shows zeros. Days are Korean dates.
async function loadMenuViews(lang) {
    try {
        const { rows } = await db.query(
            `SELECT menu,
                    COALESCE(SUM(views) FILTER (WHERE day = today), 0)::int AS today,
                    COALESCE(SUM(views) FILTER (WHERE day > today - 7), 0)::int AS week,
                    COALESCE(SUM(views), 0)::int AS month
               FROM site_menu_views, (SELECT (now() AT TIME ZONE 'Asia/Seoul')::date AS today) t
              WHERE day > today - 30
              GROUP BY menu`
        );
        const byMenu = new Map(rows.map(row => [row.menu, row]));
        return MENUS.map(([menu]) => ({ label: menuLabel(menu, lang), ...(byMenu.get(menu) || { today: 0, week: 0, month: 0 }) }));
    } catch (err) {
        console.error('menu views:', err.message);
        return null;
    }
}

// Real-user Core Web Vitals over the last 7 days (services/web-vitals.js):
// p75 per menu and device, menus in menu order, only those with samples.
async function loadWebVitals(lang) {
    try {
        const { rows } = await db.query(
            `SELECT menu, device, metric, bucket, SUM(samples)::int AS samples
               FROM site_web_vitals
              WHERE day > (now() AT TIME ZONE 'Asia/Seoul')::date - 7
              GROUP BY menu, device, metric, bucket`
        );
        const out = [];
        for (const [menu] of MENUS) {
            const mine = rows.filter(row => row.menu === menu);
            if (!mine.length) continue;
            const cell = (device, metric) => webVitals.p75(metric, mine.filter(row => row.device === device && row.metric === metric));
            out.push({
                label: menuLabel(menu, lang),
                mobile: { lcp: cell('mobile', 'lcp'), inp: cell('mobile', 'inp'), cls: cell('mobile', 'cls') },
                desktop: { lcp: cell('desktop', 'lcp'), inp: cell('desktop', 'inp'), cls: cell('desktop', 'cls') },
            });
        }
        return out;
    } catch (err) {
        console.error('web vitals:', err.message);
        return null;
    }
}

// The site's own script errors over the last 7 days, most frequent first.
async function loadClientErrors() {
    try {
        const { rows } = await db.query(
            `SELECT source, message, SUM(hits)::int AS hits, MAX(day) AS last_day
               FROM site_client_errors
              WHERE day > (now() AT TIME ZONE 'Asia/Seoul')::date - 7
              GROUP BY source, message
              ORDER BY hits DESC, last_day DESC
              LIMIT 20`
        );
        return rows;
    } catch (err) {
        console.error('client errors:', err.message);
        return null;
    }
}

// Dashboard
router.get('/', requireAuth, async (req, res) => {
    try {
        const { rows: totalResult } = await db.query('SELECT COUNT(*) as count FROM posts');

        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const { rows: recentResult } = await db.query(
            'SELECT COUNT(*) as count FROM posts WHERE created_at >= $1',
            [startOfMonth]
        );

        const { rows: recentPosts } = await db.query(
            'SELECT id, title, created_at FROM posts ORDER BY created_at DESC LIMIT 5'
        );

        res.render('admin/dashboard', {
            stats: {
                totalPosts: totalResult[0].count,
                recentPosts: recentResult[0].count
            },
            recentPosts,
            menuViews: await loadMenuViews(res.locals.lang),
            webVitals: await loadWebVitals(res.locals.lang),
            clientErrors: await loadClientErrors(),
            docCache: {
                body: require('../data/commulingo/docs-store').docCacheStats(),
                links: require('../data/commulingo/doc-presentation').linkStats,
            },
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.render('admin/dashboard', {
            stats: { totalPosts: 0, recentPosts: 0 },
            recentPosts: []
        });
    }
});

// Posts management
router.get('/posts', requireAuth, async (req, res) => {
    try {
        const { rows: posts } = await db.query(
            'SELECT * FROM posts ORDER BY created_at DESC'
        );
        res.render('admin/posts', {
            posts,
            message: req.query.message,
            messageType: req.query.type || 'success'
        });
    } catch (error) {
        console.error('Error fetching posts:', error);
        res.render('admin/posts', { posts: [], message: null });
    }
});

// New post form
router.get('/posts/new', requireAuth, (req, res) => {
    res.render('admin/edit-post', { isEdit: false, post: null, error: null });
});

// Create new post
router.post('/posts/new', requireAuth, async (req, res) => {
    const { title, content } = req.body;

    if (!title || !content) {
        return res.render('admin/edit-post', {
            isEdit: false,
            post: { title, content },
            error: 'Title and content are required'
        });
    }

    try {
        // Prevent duplicate: skip if identical post was created within the last 30 seconds
        const { rows: existing } = await db.query(
            'SELECT id FROM posts WHERE title = $1 AND content = $2 AND created_at > NOW() - INTERVAL \'30 seconds\'',
            [title, content]
        );
        if (existing.length > 0) {
            return res.redirect('/admin/posts?message=Post created successfully');
        }

        await db.query(
            'INSERT INTO posts (title, content) VALUES ($1, $2)',
            [title, content]
        );
        res.redirect('/admin/posts?message=Post created successfully');
    } catch (error) {
        if (isConnectionError(error)) {
            console.error('[DB Connection Failed] Create Post - Database connection failed:', error.message);
            console.error('[DB Connection Failed] Create Post - Error code:', error.code);
        } else {
            console.error('Error creating post:', error);
        }
        res.render('admin/edit-post', {
            isEdit: false,
            post: { title, content },
            error: 'Failed to create post'
        });
    }
});

// Edit post form
router.get('/posts/edit/:id', requireAuth, async (req, res) => {
    try {
        const { rows: posts } = await db.query('SELECT * FROM posts WHERE id = $1', [req.params.id]);

        if (posts.length === 0) {
            return res.redirect('/admin/posts?message=Post not found&type=error');
        }

        res.render('admin/edit-post', { isEdit: true, post: posts[0], error: null });
    } catch (error) {
        console.error('Error fetching post:', error);
        res.redirect('/admin/posts?message=Error loading post&type=error');
    }
});

// Update post
router.post('/posts/edit/:id', requireAuth, async (req, res) => {
    const { title, content } = req.body;
    const postId = req.params.id;

    if (!title || !content) {
        return res.render('admin/edit-post', {
            isEdit: true,
            post: { id: postId, title, content },
            error: 'Title and content are required'
        });
    }

    try {
        const result = await db.query(
            'UPDATE posts SET title = $1, content = $2 WHERE id = $3',
            [title, content, postId]
        );

        if (result.rowCount === 0) {
            return res.redirect('/admin/posts?message=Post not found&type=error');
        }

        res.redirect('/post/' + postId);
    } catch (error) {
        if (isConnectionError(error)) {
            console.error('[DB Connection Failed] Update Post - Database connection failed:', error.message);
            console.error('[DB Connection Failed] Update Post - Error code:', error.code);
        } else {
            console.error('Error updating post:', error);
        }
        res.render('admin/edit-post', {
            isEdit: true,
            post: { id: postId, title, content },
            error: 'Failed to update post'
        });
    }
});

// Delete post
router.post('/posts/delete/:id', requireAuth, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const result = await db.query('DELETE FROM posts WHERE id = $1', [id]);

        if (result.rowCount === 0) {
            return res.redirect('/admin/posts?message=Post not found&type=error');
        }

        res.redirect('/admin/posts?message=Post deleted successfully');
    } catch (error) {
        console.error('Error deleting post:', error);
        res.redirect('/admin/posts?message=Failed to delete post&type=error');
    }
});

// Visit statistics: daily totals, menus, pages, referrers, failed searches.
router.get('/visits', requireAuth, async (req, res) => {
    let visits = null;
    try {
        visits = await visitStats.load(req.query.days, res.locals.lang);
    } catch (err) {
        console.error('visit stats:', err.message);
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(visits ? 200 : 503).render('admin/visits', { visits });
});

// Chat Logs
router.get('/chat-logs', requireAuth, (req, res) => {
    res.render('admin/chat-logs');
});

// User account management
router.get('/users', requireAuth, (req, res) => {
    res.render('admin/users');
});

// Private reports shell
router.get('/private-reports', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.render('admin/private-reports');
});

// ── LeninBot admin API proxies ─────────────────────────────────────────
// Validation happens per handler; the shared part is fetch → status
// passthrough → 502. passErrorJson forwards the upstream error body (the
// mutating endpoints return actionable messages); the read endpoints keep
// their opaque shape.
async function proxyLeninbot(res, path, { method, body, timeoutMs = 6000, passErrorJson = false, logLabel, failMessage, onSuccess }) {
    try {
        const options = {
            method,
            headers: leninbotAdminHeaders(body ? { 'Content-Type': 'application/json' } : {}),
            timeoutMs,
        };
        if (body) options.body = JSON.stringify(body);
        const response = await fetchWithTimeout(`${CHAT_API_URL}${path}`, options);
        if (passErrorJson) {
            const data = await response.json().catch(() => ({}));
            if (response.ok && onSuccess) await onSuccess().catch(err => console.error(`${logLabel} follow-up failed:`, err.message));
            return res.status(response.ok ? 200 : response.status).json(data);
        }
        if (!response.ok) return res.status(response.status).json({ error: 'LeninBot API error' });
        return res.json(await response.json());
    } catch (err) {
        console.error(`${logLabel} proxy error:`, err.message);
        return res.status(502).json({ error: failMessage });
    }
}

// Chat Logs API proxy — forwards to LeninBot with admin key
router.get('/api/logs', requireAuth, adminApiLimiter, (req, res) => {
    const limit = clampInteger(req.query.limit, { fallback: 50, min: 1, max: 200 });
    const offset = clampInteger(req.query.offset, { fallback: 0, min: 0, max: 100000 });
    return proxyLeninbot(res, `/logs?limit=${limit}&offset=${offset}`, {
        timeoutMs: 5000, logLabel: 'Chat logs', failMessage: 'Failed to fetch logs from LeninBot',
    });
});

// User account API proxies — forward to LeninBot with admin key.
router.get('/api/users', requireAuth, adminApiLimiter, (req, res) => {
    const limit = clampInteger(req.query.limit, { fallback: 50, min: 1, max: 200 });
    const offset = clampInteger(req.query.offset, { fallback: 0, min: 0, max: 100000 });
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : '';
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (search) params.set('search', search);
    return proxyLeninbot(res, `/admin/users?${params.toString()}`, {
        logLabel: 'Users', failMessage: 'Failed to fetch users from LeninBot',
    });
});

router.get('/api/users/:id', requireAuth, adminApiLimiter, (req, res) => {
    const userId = clampInteger(req.params.id, { fallback: 0, min: 0, max: 2147483647 });
    if (!userId) return res.status(400).json({ error: 'invalid user id' });
    return proxyLeninbot(res, `/admin/users/${userId}`, {
        logLabel: 'User detail', failMessage: 'Failed to fetch user from LeninBot',
    });
});

router.patch('/api/users/:id', requireAuth, adminApiLimiter, (req, res) => {
    const userId = clampInteger(req.params.id, { fallback: 0, min: 0, max: 2147483647 });
    if (!userId) return res.status(400).json({ error: 'invalid user id' });
    return proxyLeninbot(res, `/admin/users/${userId}`, {
        method: 'PATCH', body: { username: req.body && req.body.username }, passErrorJson: true,
        logLabel: 'User rename', failMessage: 'Failed to rename user',
    });
});

router.post('/api/users/:id/merge', requireAuth, adminApiLimiter, (req, res) => {
    const sourceId = clampInteger(req.params.id, { fallback: 0, min: 0, max: 2147483647 });
    const targetUserId = clampInteger(req.body && req.body.targetUserId, { fallback: 0, min: 1, max: 2147483647 });
    if (!sourceId || !targetUserId) return res.status(400).json({ error: 'invalid user id' });
    return proxyLeninbot(res, `/admin/users/${sourceId}/merge`, {
        method: 'POST', body: { target_user_id: targetUserId }, passErrorJson: true,
        // The merged-away account is gone: its sessions end.
        onSuccess: () => endOtherSessions(sourceId),
        logLabel: 'User merge', failMessage: 'Failed to merge user',
    });
});

router.delete('/api/users/:id', requireAuth, adminApiLimiter, (req, res) => {
    const userId = clampInteger(req.params.id, { fallback: 0, min: 0, max: 2147483647 });
    const confirmUsername = typeof req.body?.confirmUsername === 'string' ? req.body.confirmUsername.trim() : '';
    if (!userId || !confirmUsername) return res.status(400).json({ error: 'invalid delete confirmation' });
    const params = new URLSearchParams({ confirm_username: confirmUsername });
    return proxyLeninbot(res, `/admin/users/${userId}?${params.toString()}`, {
        method: 'DELETE', passErrorJson: true,
        onSuccess: () => endOtherSessions(userId),
        logLabel: 'User delete', failMessage: 'Failed to delete user',
    });
});

module.exports = router;
