// Security headers. The CSP allows the two script CDNs (marked/DOMPurify on
// the chat and report pages; the passkey pages' @simplewebauthn/browser is
// served from this origin, public/js/vendor/),
// Cloudflare Web Analytics (the beacon Cloudflare injects, and the endpoint it
// reports to) and the asset host for images; everything else is same-origin.
const helmet = require('helmet');

const securityHeaders = helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://cdnjs.cloudflare.com', 'https://static.cloudflareinsights.com', "'unsafe-inline'"],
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
