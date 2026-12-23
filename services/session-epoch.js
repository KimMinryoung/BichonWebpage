// Ending an account's other sessions. Each account has a counter in Redis
// (beside the sessions themselves, so the two are lost or kept together); a
// session remembers the count at its login, and the session gate
// (config/session.js) drops one whose count is behind. Raising the counter
// therefore signs the account out everywhere except where the new count is
// written back: a password change keeps the session that made it, an account
// deleted or merged away by an admin keeps none.
const redisClient = require('../config/redis');

const key = userId => `auth:epoch:${userId}`;

async function sessionEpoch(userId) {
    return Number(await redisClient.get(key(userId))) || 0;
}

async function endOtherSessions(userId) {
    return Number(await redisClient.incr(key(userId)));
}

module.exports = { sessionEpoch, endOtherSessions };
