const rateLimit = require('express-rate-limit');
const { intFromEnv: intEnv } = require('../config/env');

function buildLimiter({ windowMs, max, message, skipSuccessfulRequests = false }) {
    return rateLimit({
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests,
        message: { error: message },
    });
}

const webauthnLimiter = buildLimiter({
    windowMs: intEnv('RATE_LIMIT_WEBAUTHN_WINDOW_MS', 15 * 60 * 1000),
    max: intEnv('RATE_LIMIT_WEBAUTHN_MAX', 30),
    message: 'too many authentication attempts',
});

const signupLimiter = buildLimiter({
    windowMs: intEnv('RATE_LIMIT_SIGNUP_WINDOW_MS', 60 * 60 * 1000),
    max: intEnv('RATE_LIMIT_SIGNUP_MAX', 10),
    message: 'too many signup attempts',
});

const chatProxyLimiter = buildLimiter({
    windowMs: intEnv('RATE_LIMIT_CHAT_WINDOW_MS', 60 * 1000),
    max: intEnv('RATE_LIMIT_CHAT_MAX', 10),
    message: 'too many chat requests',
});

// Wrong passwords for one account, whoever sends them: the address limiters
// above count per Cloudflare edge, so a guesser moving between edges would get
// a fresh allowance each time. Counted by the username as typed (the lookup is
// exact); a successful sign-in is not counted. A request without a username
// is refused by the handler and has no account to protect.
const loginUsername = req => (req.body && typeof req.body.username === 'string' ? req.body.username.trim() : '');
const passwordFailureLimiter = rateLimit({
    windowMs: intEnv('RATE_LIMIT_LOGIN_FAILURE_WINDOW_MS', 15 * 60 * 1000),
    limit: intEnv('RATE_LIMIT_LOGIN_FAILURE_MAX', 10),
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: req => `user:${loginUsername(req)}`,
    skip: req => !loginUsername(req),
    message: { error: 'too many failed sign-ins' },
});

const adminApiLimiter = buildLimiter({
    windowMs: intEnv('RATE_LIMIT_ADMIN_API_WINDOW_MS', 60 * 1000),
    max: intEnv('RATE_LIMIT_ADMIN_API_MAX', 120),
    message: 'too many admin API requests',
});

module.exports = {
    webauthnLimiter,
    signupLimiter,
    chatProxyLimiter,
    passwordFailureLimiter,
    adminApiLimiter,
};
