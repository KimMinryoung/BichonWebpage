// The browser's chat fingerprint: the UUID public/js/chat.js generates, with
// room for older ids. It is stamped into a proxy request header and stored
// against accounts, so nothing outside this alphabet may pass.
const FINGERPRINT_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function isValidFingerprint(fingerprint) {
    return typeof fingerprint === 'string' && FINGERPRINT_PATTERN.test(fingerprint);
}

module.exports = { isValidFingerprint };
