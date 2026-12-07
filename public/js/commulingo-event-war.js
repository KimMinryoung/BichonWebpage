// War layout of an event page (partials/commulingo-event-war.ejs): the
// narrative and the timeline in one column, with the map pinned over them.
//
// A phone keeps the map folded to a bar under the crumb; the bar, a part's
// 「지도」 button (at that part's date) or a timeline row opens it over the
// text, which goes on scrolling beneath. Wide screens show the map beside the
// text. Either way the map follows the part being read. Memoir parts are
// folded <details>; a link to one opens it.
(function () {
    'use strict';
    var war = document.querySelector('[data-war]');
    if (!war) return;
    var wide = window.matchMedia('(min-width: 1000px)');
    var crumb = document.querySelector('.commu-crumb');
    var dock = war.querySelector('[data-mapdock]');
    var root = document.documentElement;

    function crumbHeight() {
        return crumb && getComputedStyle(crumb).position === 'sticky' ? crumb.getBoundingClientRect().height : 0;
    }
    // --war-dock is what the pinned map takes off the top of the text column
    // (nothing on a wide screen, where it stands beside): link targets stop
    // below it.
    function fitTop() {
        war.style.setProperty('--war-top', crumbHeight() + 'px');
        war.style.setProperty('--war-dock', (wide.matches || !dock ? 0 : dock.getBoundingClientRect().height) + 'px');
    }
    fitTop();
    window.addEventListener('resize', fitTop);

    // The pinned map takes room in the column, so opening it pushes the text
    // down by its height: the lines under the bar end up under the map. Scroll
    // anchoring would instead hold the text still behind the map, so it is
    // off while the dock changes size.
    function setFolded(folded) {
        if (!dock || dock.classList.contains('is-folded') === folded) return;
        dock.dispatchEvent(new CustomEvent('commu-mapdock-fold', { detail: { folded: folded } }));
    }
    function withoutAnchoring() {
        root.style.overflowAnchor = 'none';
        requestAnimationFrame(function () {
            fitTop();
            requestAnimationFrame(function () { root.style.overflowAnchor = ''; });
        });
    }
    if (dock) {
        dock.addEventListener('click', function (event) {
            if (event.target.closest('[data-mapdock-fold]')) withoutAnchoring();
        }, true);
        dock.addEventListener('commu-mapdock-fold', withoutAnchoring, true);
    }
    // The legend can run to several lines: on a phone it waits behind a button.
    var legendToggle = dock && dock.querySelector('[data-legend-toggle]');
    if (legendToggle) {
        legendToggle.hidden = false;
        legendToggle.addEventListener('click', function () {
            withoutAnchoring();
            legendToggle.setAttribute('aria-expanded', dock.classList.toggle('is-legend-open') ? 'true' : 'false');
        });
    }
    function fitLayout() { setFolded(!wide.matches); fitTop(); }
    fitLayout();
    if (wide.addEventListener) wide.addEventListener('change', fitLayout);

    function showPhase(index) {
        document.dispatchEvent(new CustomEvent('commu-event-phase', { detail: { phase: index } }));
    }
    function phaseOf(part) {
        var value = part.getAttribute('data-control-phase');
        return value === null ? null : parseInt(value, 10);
    }

    var parts = Array.prototype.slice.call(war.querySelectorAll('.commu-event-sec'));
    parts.forEach(function (part) {
        var button = part.querySelector('[data-sec-map]');
        if (button) {
            button.hidden = false;
            button.addEventListener('click', function () {
                showPhase(phaseOf(part));
                setFolded(false);
            });
        }
        var fold = part.querySelector('[data-sec-fold]');
        if (fold) {
            fold.hidden = false;
            fold.addEventListener('click', function () {
                part.open = false;
                part.scrollIntoView({ block: 'start' });
            });
        }
    });

    // A timeline row marks its place on the map: bring the map out for it.
    var timeline = war.querySelector('[data-war-timeline]');
    if (timeline) {
        timeline.addEventListener('click', function (event) {
            if (event.target.closest('a')) return;
            if (event.target.closest('.commu-event-timeline-list > li[data-geo-num], .commu-event-timeline-list > li[data-control-phase]')) setFolded(false);
        });
    }

    // The map shows the date of the part under the reader's eye (the last one
    // whose heading has passed the upper third of the text left in view). It
    // moves only when that part changes, so the slider stays the reader's
    // between parts.
    var dated = parts.filter(function (part) { return phaseOf(part) !== null; });
    var reading = null;
    var inTimeline = false;
    var queued = false;
    function follow() {
        queued = false;
        var from = wide.matches || !dock ? 0 : dock.getBoundingClientRect().bottom;
        // A phone opens the map as the timeline comes up under the bar (the
        // heading lands just below the opened map) and folds it on the way
        // out, once per arrival: a reader who folds it inside the timeline
        // keeps it folded until they come back.
        if (timeline && !wide.matches) {
            var box = timeline.getBoundingClientRect();
            var inside = box.top <= from + 8 && box.bottom > from + 8;
            if (inside !== inTimeline) setFolded(!inside);
            inTimeline = inside;
        }
        if (!dated.length) return;
        var line = from + (window.innerHeight - from) / 3;
        var found = null;
        dated.forEach(function (part) {
            if (part.getBoundingClientRect().top <= line) found = part;
        });
        if (found === reading) return;
        reading = found;
        if (found) showPhase(phaseOf(found));
    }
    window.addEventListener('scroll', function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(follow);
    }, { passive: true });
    document.addEventListener('commu-event-map-ready', follow);

    // A brief of four sides or more scrolls sideways on a phone. As on the
    // war game's board, the side past either edge is named on a button
    // above the table; pressing it slides the table to that column.
    var briefScroll = document.querySelector('[data-brief-scroll]');
    var briefEdges = document.querySelector('[data-brief-edges]');
    function briefEdgeMarks() {
        if (!briefScroll || !briefEdges) return;
        if (briefScroll.scrollWidth <= briefScroll.clientWidth + 2) { briefEdges.hidden = true; briefEdges.replaceChildren(); return; }
        var view = briefScroll.getBoundingClientRect();
        var label = briefScroll.querySelector('thead td');
        var left = view.left + (label ? label.getBoundingClientRect().width : 0);
        var cols = Array.prototype.slice.call(briefScroll.querySelectorAll('thead th'));
        var hidden = function (th, dir) {
            var r = th.getBoundingClientRect();
            return dir < 0 ? r.left < left - 4 : r.right > view.right + 4;
        };
        var before = cols.filter(function (th) { return hidden(th, -1); }).pop();
        var after = cols.filter(function (th) { return hidden(th, 1); })[0];
        var mark = function (th, dir) {
            if (!th) return null;
            var name = th.textContent.trim();
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'commu-event-brief-edge' + (dir > 0 ? ' is-right' : '');
            // The arrow stays whole when a long name is cut short.
            var text = document.createElement('span');
            text.textContent = name;
            var arrow = document.createElement('span');
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = dir < 0 ? '◀' : '▶';
            b.setAttribute('aria-label', name);
            if (dir < 0) b.append(arrow, text); else b.append(text, arrow);
            b.addEventListener('click', function () {
                var r = th.getBoundingClientRect();
                var by = dir < 0 ? r.left - left : r.right - view.right;
                briefScroll.scrollBy({ left: by, behavior: 'smooth' });
            });
            return b;
        };
        briefEdges.replaceChildren.apply(briefEdges, [mark(before, -1), mark(after, 1)].filter(Boolean));
        briefEdges.hidden = !briefEdges.children.length;
    }
    if (briefScroll && briefEdges) {
        var briefQueued = false;
        briefScroll.addEventListener('scroll', function () {
            if (briefQueued) return;
            briefQueued = true;
            requestAnimationFrame(function () { briefQueued = false; briefEdgeMarks(); });
        }, { passive: true });
        window.addEventListener('resize', briefEdgeMarks);
        briefEdgeMarks();
    }

    // Decision plates in the narrative: each drawing is fetched when the
    // reader comes within a screen of it. A failed load leaves the caption.
    var plates = Array.prototype.slice.call(war.querySelectorAll('[data-plate-src]'));
    function loadPlate(box) {
        var src = box.getAttribute('data-plate-src');
        if (!src) return;
        box.removeAttribute('data-plate-src');
        fetch(src, { credentials: 'same-origin' })
            .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.text(); })
            .then(function (svg) { box.innerHTML = svg; })
            .catch(function () { box.hidden = true; });
    }
    if (plates.length) {
        if ('IntersectionObserver' in window) {
            var watcher = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    watcher.unobserve(entry.target);
                    loadPlate(entry.target);
                });
            }, { rootMargin: '100% 0px' });
            plates.forEach(function (box) { watcher.observe(box); });
        } else {
            plates.forEach(loadPlate);
        }
    }

    // A link into the page (contents list, shared URL): open the folded part
    // that holds the target, and the map for the timeline.
    function reveal() {
        var id = decodeURIComponent(location.hash.slice(1));
        var target = id && document.getElementById(id);
        if (!target || !war.contains(target)) return;
        var folded = target.closest('details.commu-event-sec');
        if (folded) folded.open = true;
        if (timeline && timeline.contains(target)) setFolded(false);
        target.scrollIntoView({ block: 'start' });
    }
    window.addEventListener('hashchange', reveal);
    if (location.hash) reveal();
})();
