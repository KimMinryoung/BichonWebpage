// Security headers. Every library is served from this origin
// (public/js/vendor/: marked and DOMPurify for the chat and report pages, Three.js for the armored train and underground press games,
// @simplewebauthn/browser for the passkey pages). The CSP allows
// Cloudflare Web Analytics (the beacon Cloudflare injects, and the endpoint it
// reports to) and the asset host for images; everything else is same-origin.
const helmet = require('helmet');
const { inlineScriptHashes } = require('./csp-inline');

const securityHeaders = helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: {
            defaultSrc: ["'self'"],
            // No 'unsafe-inline': the page's own inline scripts are named by hash.
            scriptSrc: ["'self'", 'https://static.cloudflareinsights.com', "'inline-speculation-rules'", ...inlineScriptHashes()],
            workerSrc: ["'self'", 'blob:'],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'https://assets.cyber-lenin.com'],
            connectSrc: ["'self'", 'https://cloudflareinsights.com'],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            // Neither falls back to default-src: without them an injected <base>
            // or a form could send the page's requests elsewhere.
            baseUri: ["'self'"],
            formAction: ["'self'"],
            frameAncestors: ["'none'"]
        }
    },
    crossOriginEmbedderPolicy: false
});

module.exports = { securityHeaders };
