// The crumb bar's title on an entry page (.has-crumb-title): on a phone the
// title cell keeps only a few characters beside the home, shelf and dictionary
// icons. When it is cut off, tapping it opens the whole title in a strip under
// the bar; tapping the title or the strip again closes it. The document reader
// has the same behaviour of its own (commulingo-doc.js, fullTitle).
(function () {
    'use strict';
    var bar = document.querySelector('.has-crumb-title .commu-crumb');
    var title = bar && bar.querySelector('.commu-crumb-current');
    if (!title) return;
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
            strip.className = 'commu-crumb-full';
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
    sync();
})();
