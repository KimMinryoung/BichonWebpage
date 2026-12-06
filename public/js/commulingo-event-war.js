// War layout of an event page (partials/commulingo-event-war.ejs): the
// narrative and the map with its timeline.
//
// Phones show one at a time behind two tabs, each keeping its own scroll
// position, and a part's 「지도」 button opens the map tab at that part's date.
// Wide screens show both, the map pinned beside the text, and the map follows
// the part being read. Memoir parts are folded <details>; a link to one opens it.
(function () {
    'use strict';
    var war = document.querySelector('[data-war]');
    if (!war) return;
    var tabRow = war.querySelector('[data-war-tabs]');
    var tabs = Array.prototype.slice.call(war.querySelectorAll('[data-war-tab]'));
    var wide = window.matchMedia('(min-width: 1000px)');
    var crumb = document.querySelector('.commu-crumb');
    var current = 'text';
    var kept = { text: null, map: null };

    function crumbHeight() {
        return crumb && getComputedStyle(crumb).position === 'sticky' ? crumb.getBoundingClientRect().height : 0;
    }
    function fitTop() { war.style.setProperty('--war-top', crumbHeight() + 'px'); }
    fitTop();
    window.addEventListener('resize', fitTop);

    function top() { return war.getBoundingClientRect().top + window.scrollY - crumbHeight(); }

    // `at` is where the page should stand afterwards: a number, or nothing for
    // where the reader left that tab (its top on a first visit).
    function select(name, at) {
        if (name !== current) {
            kept[current] = window.scrollY;
            current = name;
            war.setAttribute('data-tab', name);
            tabs.forEach(function (tab) {
                var on = tab.getAttribute('data-war-tab') === name;
                tab.setAttribute('aria-selected', on ? 'true' : 'false');
                tab.classList.toggle('is-active', on);
            });
            // The map was laid out while hidden; let it measure itself again.
            window.dispatchEvent(new Event('resize'));
        }
        if (wide.matches) return;
        if (at === undefined) at = kept[name] === null || kept[name] < top() ? top() : kept[name];
        window.scrollTo(0, at);
    }

    war.setAttribute('data-tab', current);
    tabRow.hidden = false;
    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () { select(tab.getAttribute('data-war-tab')); });
    });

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
                select('map', top());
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

    // Wide screens: the map shows the date of the part under the reader's eye
    // (the last one whose heading has passed the upper third). It moves only
    // when that part changes, so the slider stays the reader's between parts.
    var dated = parts.filter(function (part) { return phaseOf(part) !== null; });
    var reading = null;
    var queued = false;
    function follow() {
        queued = false;
        if (!wide.matches || !dated.length) return;
        var line = window.innerHeight / 3;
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
    // that holds the target and bring its tab forward.
    function reveal() {
        var id = decodeURIComponent(location.hash.slice(1));
        var target = id && document.getElementById(id);
        if (!target || !war.contains(target)) return;
        var folded = target.closest('details.commu-event-sec');
        if (folded) folded.open = true;
        var panel = target.closest('[data-war-panel]');
        if (!panel) return;
        var name = panel.getAttribute('data-war-panel');
        if (name !== current) {
            select(name, 0);
        }
        target.scrollIntoView({ block: 'start' });
    }
    window.addEventListener('hashchange', reveal);
    if (location.hash) reveal();
})();
