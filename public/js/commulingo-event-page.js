// An event page's own controls (partials/commulingo-event-panel.ejs):
// the button that brings out the folded rows of 「이 시기의 문서」, and the
// reading bar that names the part being read and opens the contents list.
(function () {
    'use strict';
    Array.prototype.forEach.call(document.querySelectorAll('[data-relations-more]'), function (button) {
        var box = button.closest('.commu-event-relations-box');
        button.addEventListener('click', function () {
            var folded = box.classList.toggle('is-folded');
            button.setAttribute('aria-expanded', folded ? 'false' : 'true');
            button.textContent = button.getAttribute(folded ? 'data-label-more' : 'data-label-less');
            // Folding from the bottom of a long list would leave the reader
            // far below it.
            if (folded) box.scrollIntoView({ block: 'nearest' });
        });
    });

    // A person page lists its own headings: the contents list arrives empty
    // (data-toc-auto) and takes every section heading of the page, in order.
    var auto = document.querySelector('[data-event-toc][data-toc-auto]');
    if (auto) (function () {
        var ol = auto.querySelector('ol');
        var heads = auto.parentNode.querySelectorAll('section > h2');
        Array.prototype.forEach.call(heads, function (head) {
            var section = head.parentNode;
            var id = head.id || section.id;
            if (!id || !head.textContent.trim()) return;
            var li = document.createElement('li');
            var link = document.createElement('a');
            link.href = '#' + id;
            var label = document.createElement('span');
            label.className = 'commu-event-toc-label';
            label.textContent = head.textContent.trim();
            link.appendChild(label);
            li.appendChild(link);
            ol.appendChild(li);
        });
        if (ol.children.length < 3) return;
        auto.querySelector('.commu-event-toc-count').textContent = ol.children.length;
        // One column: folded at first, so the page does not open on a screen of
        // contents; the reading bar offers the same list further down.
        if (window.matchMedia('(max-width: 999px)').matches) auto.querySelector('details').open = false;
        auto.hidden = false;
        auto.parentNode.classList.add('has-toc');
    })();

    var bar = document.querySelector('[data-readbar]');
    var panel = document.querySelector('[data-readpanel]');
    var list = document.querySelector('[data-event-toc] ol');
    if (!bar || !panel || !list || !list.children.length) return;
    panel.appendChild(list.cloneNode(true));
    var title = bar.querySelector('[data-readbar-title]');
    var dock = bar.closest('[data-readdock]'); // an ordinary event: the bar lies over the text
    var crumb = document.querySelector('.commu-crumb');
    var links = Array.prototype.slice.call(panel.querySelectorAll('a'));
    var ownLinks = Array.prototype.slice.call(list.querySelectorAll('a')); // beside the article on a wide screen
    var targets = links.map(function (link) { return document.getElementById(decodeURIComponent(link.hash.slice(1))); });
    // The last two entries (timeline, people) are not the article: over an
    // ordinary event the bar goes away there, where the timeline pins its map.
    // A page that is one article throughout keeps the bar to the end.
    var articleEnd = dock && dock.hasAttribute('data-read-whole') ? links.length : links.length - 2;
    bar.hidden = false;
    // The war layout on a wide screen keeps the list open under the map
    // (the styles show the panel whatever its state) and drops the page's own.
    var war = bar.closest('[data-war]');
    if (war) war.classList.add('has-readpanel');
    function keepCurrentInView() {
        var current = panel.querySelector('[aria-current]');
        if (!current || !panel.clientHeight) return;
        if (current.offsetTop < panel.scrollTop || current.offsetTop + current.offsetHeight > panel.scrollTop + panel.clientHeight) {
            panel.scrollTop = current.offsetTop - panel.clientHeight / 3;
        }
    }

    function crumbBottom() {
        return crumb && getComputedStyle(crumb).position === 'sticky' ? crumb.getBoundingClientRect().bottom : 0;
    }
    function open(state) {
        panel.classList.toggle('is-closed', !state);
        bar.setAttribute('aria-expanded', state ? 'true' : 'false');
        if (!state) return;
        var current = panel.querySelector('[aria-current]');
        if (current) panel.scrollTop = current.offsetTop - panel.clientHeight / 3;
    }
    var reading = -2;
    var queued = false;
    function follow() {
        queued = false;
        // The other tab of a paired page is not laid out; the dock itself is
        // hidden on a wide screen, where the list beside the page is marked.
        if (!(dock ? dock.parentNode : bar.parentNode).getClientRects().length) return;
        var from = crumbBottom();
        document.documentElement.style.setProperty('--read-top', from + 'px');
        // The part whose heading has passed the upper third of what is in view.
        var line = from + (window.innerHeight - from) / 3;
        var found = -1;
        targets.forEach(function (target, index) {
            if (target && target.getClientRects().length && target.getBoundingClientRect().top <= line) found = index;
        });
        // Before the article the page's own list is at hand; over an
        // ordinary event the bar also leaves when the article ends. A docked
        // bar waits until it is pinned under the crumb: still in the page's
        // flow it would lie, with no line over it, on the page's own list.
        var on = found >= 0 && (!dock || (found < articleEnd && dock.getBoundingClientRect().top <= from + 1));
        bar.classList.toggle('is-on', on);
        if (!on && dock) open(false);
        if (found === reading) return;
        reading = found;
        links.concat(ownLinks).forEach(function (link, index) {
            if (index % links.length === found) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
        });
        var label = found < 0 ? null : links[found].querySelector('.commu-event-toc-label').cloneNode(true);
        if (label) Array.prototype.forEach.call(label.querySelectorAll('.commu-event-toc-tag'), function (tag) { tag.remove(); });
        title.textContent = label ? label.textContent.trim() : '';
        keepCurrentInView();
    }
    bar.addEventListener('click', function () { open(panel.classList.contains('is-closed')); });
    panel.addEventListener('click', function (event) { if (event.target.closest('a')) open(false); });
    document.addEventListener('click', function (event) {
        if (!panel.classList.contains('is-closed') && !event.target.closest('[data-readbar], [data-readpanel]')) open(false);
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') open(false); });
    window.addEventListener('scroll', function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(follow);
    }, { passive: true });
    window.addEventListener('resize', follow);
    follow();
})();
