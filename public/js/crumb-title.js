// A crumb bar's title that does not fit: on a phone the title cell keeps only
// a few characters beside the bar's icons and buttons. When it is cut off,
// tapping it opens the whole title in a strip under the bar; tapping the title
// or the strip again closes it. For the CommuLingo entry pages
// (.has-crumb-title) and the war games' pages (.games-crumb, whose bar also
// gains and loses buttons while a game is played). The document reader has
// the same behaviour of its own (commulingo-doc.js, fullTitle).
(function () {
    'use strict';
    document.querySelectorAll('.has-crumb-title .commu-crumb, .cw-shell .games-crumb').forEach(function (bar) {
    var title = bar.querySelector('.commu-crumb-current, .games-crumb-current');
    if (!title) return;
    var stripClass = bar.classList.contains('games-crumb') ? 'games-crumb-full' : 'commu-crumb-full';
    var strip = null;
    function clipped() { return title.scrollWidth > title.clientWidth + 1; }
    function sync() {
        var can = Boolean(strip) || clipped();
        title.classList.toggle('is-expandable', can);
        if (can) {
            title.setAttribute('role', 'button');
            title.setAttribute('tabindex', '0');
            title.setAttribute('aria-expanded', strip ? 'true' : 'false');
        } else {
            title.removeAttribute('role');
            title.removeAttribute('tabindex');
            title.removeAttribute('aria-expanded');
        }
    }
    function toggle() {
        if (strip) {
            strip.remove();
            strip = null;
        } else {
            if (!clipped()) return;
            strip = document.createElement('div');
            strip.className = stripClass;
            strip.textContent = title.textContent;
            strip.addEventListener('click', toggle);
            bar.appendChild(strip);
        }
        sync();
    }
    title.addEventListener('click', toggle);
    title.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        toggle();
    });
    window.addEventListener('resize', sync);
    // The bar's own contents change its title's room (the games' bar).
    if (window.ResizeObserver) new ResizeObserver(sync).observe(title);
    sync();
    });
})();
