const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;
const { intFromEnv: intEnv } = require('../config/env');
const { clientIp } = require('../services/measurement-exclusion');

// Who a limiter counts. req.ip is nginx's peer, a Cloudflare edge shared by
// every visitor routed through it: counted by that, one visitor's requests
// used up the allowance of all the others on the same edge. The visitor's own
// address is Cloudflare's CF-Connecting-IP (the host firewall admits 443 from
// Cloudflare only, so the header cannot be forged from outside); a request
// without it (the tailnet admin host, local checks) counts by req.ip. An IPv6
// address counts as its /56.
const clientKey = req => ipKeyGenerator(clientIp(req) || 'unknown');

function buildLimiter({ windowMs, max, message, skipSuccessfulRequests = false }) {
    return rateLimit({
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests,
        keyGenerator: clientKey,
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
// above give a guesser a fresh allowance with every new address. Counted by the username as typed (the lookup is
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
    clientKey,
    webauthnLimiter,
    signupLimiter,
    chatProxyLimiter,
    passwordFailureLimiter,
    adminApiLimiter,
};
