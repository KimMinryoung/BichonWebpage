// Hover previews for the dictionary, reference-library and course links in any page's text (loaded by
// partials/head site-wide and by the reference reader, 2026-11-28): with a mouse, resting on a person, event,
// term or reference-library link shows its name, years and one line in a box under the link —
// GET /commulingo/api/preview/<person|event|term>/<id> (on a phone, fetched ahead
// in batches: GET /commulingo/api/previews?keys=…). The link still opens
// its page. While the box is in use the link's title (the browser's own
// tooltip, 「이름: 소개」) is taken off, so the two never stack; a link with no
// preview gets it back.
//
// Touch (owner, 2026-11-28): a tap on the link shows the box at once (text
// filled in when it loads, 2026-12-01) instead of
// opening; the whole box is the button that opens the page, and a tap
// anywhere else only closes it. A long press is left to the browser, whose
// menu (new tab, copy link) the owner wants kept. Opening from the box goes the
// way the link itself would: a new tab where the surface stamped
// target="_blank" (courses, events, chat — linkify.js SURFACES.newTab, so a
// lesson or a long event page is not lost), the same tab elsewhere (moving
// between dictionary pages). Button-style lists (data-link-preview="button")
// are the exception: their box is for the mouse only, and a tap opens the page.
(function () {
    'use strict';
    if (!window.fetch) return;
    var hoverable = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

    var SELECTOR = 'a.commu-person-link, a.commu-event-link, a.commu-term-link, a.commu-doc-link, a.commu-book-link, [data-link-preview] a';
    var KINDS = { people: 'person', events: 'event', terms: 'term', docs: 'doc' };
    var prefix = /^\/en\//.test(window.location.pathname) ? '/en' : '';
    var previews = {};
    var known = {}; // key -> preview data or null, once loaded
    var touching = false; // the last pointer was a finger or pen
    var pendingTap = null; // the link a tap is loading a box for
    var hovered = null;
    var hoverTimer = null;
    var closeTimer = null;
    var open = null; // { el, anchor }

    // Two ways in. Links in running text carry a linker's class (linkify.js,
    // doc-presentation.js, commulingo-decision.js stamp them, never a menu).
    // Anything else opts in on its container with data-link-preview:
    //   "text"   — plain links read like text (the reader's header line,
    //              which keeps its own faint underline): as the classes.
    //   "button" — button-style rows and chips (related events, documents,
    //              terms): the box is for the mouse only, and a tap
    //              opens the page at once (owner 2026-11-28).
    // A link with no preview kind (a genealogy chart) is left alone by keyOf.
    function linkOf(target) {
        return target && target.closest ? target.closest(SELECTOR) : null;
    }
    function hoverOnly(a) {
        var box = a.closest('[data-link-preview]');
        return !!box && box.getAttribute('data-link-preview') === 'button';
    }
    function keyOf(a) {
        var href = a.getAttribute('href') || '';
        var book = href.match(/^(?:https?:\/\/[^/]+)?(?:\/en)?\/commulingo\/book\/([a-z0-9-]+)(?:#lesson=([^&]+))?/);
        if (book) return 'book/' + book[1] + (book[2] ? '?lesson=' + encodeURIComponent(decodeURIComponent(book[2])) : '');
        var m = href.match(/^(?:https?:\/\/[^/]+)?(?:\/en)?\/commulingo\/(people|events|terms|docs)\/([a-z0-9-]+)/);
        return m ? KINDS[m[1]] + '/' + m[2] : null;
    }
    function load(key) {
        if (!previews[key]) {
            previews[key] = fetch(prefix + '/commulingo/api/preview/' + key, { headers: { Accept: 'application/json' } })
                .then(function (r) {
                    if (r.ok) return r.json();
                    // 404: the entry has no box, and that is remembered. Any
                    // other failure may pass, so the next reach asks again.
                    if (r.status !== 404) throw new Error('preview unavailable');
                    return null;
                })
                .then(function (data) { known[key] = data; return data; })
                .catch(function () { delete previews[key]; return null; });
        }
        return previews[key];
    }
    // On a phone the boxes are fetched ahead (owner 2026-12-01: tapping
    // should find the box ready): links within a screen of the view are
    // gathered for a moment and asked for in one request
    // (GET /commulingo/api/previews?keys=…), so a tap reads from memory. A
    // key the batch misses falls back to the single request above.
    var BATCH_MAX = 60;
    var queued = [];
    var flushTimer = null;
    var waiting = {}; // key -> resolve, for keys a batch is fetching
    function settle(key, data) {
        known[key] = data;
        if (waiting[key]) { waiting[key](data); delete waiting[key]; }
    }
    function flush() {
        flushTimer = null;
        while (queued.length) {
            var keys = queued.splice(0, BATCH_MAX);
            (function (keys) {
                fetch(prefix + '/commulingo/api/previews?keys=' + keys.map(encodeURIComponent).join(','), { headers: { Accept: 'application/json' } })
                    .then(function (r) { return r.ok ? r.json() : {}; })
                    .catch(function () { return {}; })
                    .then(function (got) {
                        keys.forEach(function (key) {
                            if (Object.prototype.hasOwnProperty.call(got, key)) { settle(key, got[key]); return; }
                            // Not answered: forget the batch promise, ask alone.
                            var resolve = waiting[key];
                            delete waiting[key];
                            delete previews[key];
                            if (resolve) load(key).then(resolve);
                        });
                    });
            })(keys);
        }
    }
    function queue(key) {
        if (previews[key]) return;
        previews[key] = new Promise(function (resolve) { waiting[key] = resolve; });
        queued.push(key);
        if (!flushTimer) flushTimer = setTimeout(flush, 120);
    }
    if (!hoverable && window.IntersectionObserver) {
        var seen = new WeakSet();
        var watcher = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                watcher.unobserve(entry.target);
                var key = keyOf(entry.target);
                if (key) queue(key);
            });
        }, { rootMargin: '100% 0px' });
        var scan = function () {
            var links = document.querySelectorAll(SELECTOR);
            for (var i = 0; i < links.length; i++) {
                var a = links[i];
                if (seen.has(a)) continue;
                seen.add(a);
                if (!hoverOnly(a) && keyOf(a)) watcher.observe(a);
            }
        };
        var scanTimer = null;
        var start = function () {
            scan();
            // Text drawn later (search results, chat answers, a reader page).
            if (window.MutationObserver) {
                new MutationObserver(function () {
                    if (!scanTimer) scanTimer = setTimeout(function () { scanTimer = null; scan(); }, 300);
                }).observe(document.body, { childList: true, subtree: true });
            }
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
        else start();
    }

    function hideTitle(a) {
        if (!a.hasAttribute('title')) return;
        a.setAttribute('data-preview-title', a.getAttribute('title'));
        a.removeAttribute('title');
    }
    function restoreTitle(a) {
        var title = a.getAttribute('data-preview-title');
        if (title === null) return;
        a.setAttribute('title', title);
        a.removeAttribute('data-preview-title');
    }

    function cancelClose() {
        if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    }
    function close() {
        cancelClose();
        if (!open) return;
        open.el.remove();
        open = null;
    }
    function scheduleClose() {
        cancelClose();
        closeTimer = setTimeout(close, 220);
    }

    // Where the link would have gone, the way it would have gone there.
    function follow(a) {
        if (a.target === '_blank') window.open(a.href, '_blank', 'noopener');
        else window.location.assign(a.href);
    }

    // A button row's box only describes the row the mouse is on: the pointer
    // passes through it (to the next row it covers) and it goes the moment
    // the mouse leaves the row. A text link's box can be entered, as ever.
    function box(data, tapAnchor, passive) {
        var pop = document.createElement('div');
        pop.className = 'link-pop' + (tapAnchor ? ' is-tap' : '') + (passive ? ' is-passive' : '');
        pop.setAttribute('role', tapAnchor ? 'link' : 'tooltip');
        var head = document.createElement('div');
        head.className = 'link-pop-head';
        var title = document.createElement('strong');
        title.textContent = data.title || '';
        head.appendChild(title);
        if (data.meta) {
            var meta = document.createElement('span');
            meta.className = 'link-pop-meta';
            meta.textContent = data.meta;
            head.appendChild(meta);
        }
        pop.appendChild(head);
        if (data.loading) {
            // Shaped like the box it becomes: a wide box and two thin text
            // lines pulsing (the words are for screen readers only, so a
            // long name never wraps for them).
            pop.className += ' is-loading';
            var wait = document.createElement('span');
            wait.className = 'visually-hidden';
            wait.setAttribute('role', 'status');
            wait.textContent = prefix ? 'Loading…' : '불러오는 중…';
            head.appendChild(wait);
            var lines = document.createElement('div');
            lines.className = 'link-pop-lines';
            lines.setAttribute('aria-hidden', 'true');
            lines.appendChild(document.createElement('span'));
            lines.appendChild(document.createElement('span'));
            pop.appendChild(lines);
        } else if (data.text) {
            var text = document.createElement('div');
            text.className = 'link-pop-body';
            text.textContent = data.text;
            pop.appendChild(text);
        }
        if (tapAnchor) {
            var go = document.createElement('div');
            go.className = 'link-pop-open';
            go.textContent = prefix ? 'Open →' : '열기 →';
            pop.appendChild(go);
            pop.addEventListener('click', function (event) {
                event.preventDefault();
                close();
                follow(tapAnchor);
            });
        } else if (!passive) {
            pop.addEventListener('mouseenter', cancelClose);
            pop.addEventListener('mouseleave', scheduleClose);
        }
        return pop;
    }
    // Under the line the pointer is on (a link broken over two lines has two
    // boxes), kept inside the viewport.
    function place(pop, anchor, x, y) {
        var rects = anchor.getClientRects();
        var rect = rects[0];
        for (var i = 0; i < rects.length; i++) {
            if (y >= rects[i].top && y <= rects[i].bottom) { rect = rects[i]; break; }
        }
        if (!rect) return;
        var viewport = document.documentElement.clientWidth;
        var width = pop.offsetWidth;
        var left = Math.min(Math.max(12, rect.left), viewport - 12 - width);
        pop.style.left = (left + window.scrollX) + 'px';
        pop.style.top = (rect.bottom + window.scrollY + 6) + 'px';
    }
    function show(anchor, data, x, y, tap) {
        close();
        var passive = !tap && hoverOnly(anchor);
        var pop = box(data, tap ? anchor : null, passive);
        document.body.appendChild(pop);
        place(pop, anchor, x, y);
        open = { el: pop, anchor: anchor, tap: !!tap, passive: passive, loading: !!data.loading };
    }

    // ---- touch: tap shows, the box opens ----
    // The box no longer waits on the network (owner 2026-12-01: the wait made
    // the tap feel dead): the finger going down already starts the request,
    // and a tap on a link not yet loaded opens the box at once with the
    // link's own words and loading bars, filled in when the answer lands.
    // The box is the button to the page from the first frame.
    function prefetch(target) {
        var a = linkOf(target);
        if (!a || hoverOnly(a)) return;
        var key = keyOf(a);
        if (key) load(key);
    }
    function notePointer(event) {
        touching = event.pointerType === 'touch' || event.pointerType === 'pen';
        if (touching) prefetch(event.target);
    }
    if (window.PointerEvent) {
        document.addEventListener('pointerdown', notePointer, true);
    } else {
        document.addEventListener('touchstart', function (event) { touching = true; prefetch(event.target); }, { capture: true, passive: true });
        document.addEventListener('mousedown', function () { touching = false; }, true);
    }
    // While a tapped box is open, a tap outside it (and off another previewed
    // link) only closes it: capture on window, before anything on the page acts.
    window.addEventListener('click', function (event) {
        if (!open || !open.tap) return;
        if (open.el.contains(event.target)) return;
        var a = linkOf(event.target);
        if (a && keyOf(a) && !hoverOnly(a)) return;
        event.preventDefault();
        event.stopPropagation();
        close();
    }, true);
    // Bubble phase, so a page's own capture handler (the reader's paragraph
    // picker) that already took the tap wins.
    document.addEventListener('click', function (event) {
        if (!touching || event.defaultPrevented) return;
        var a = linkOf(event.target);
        if (!a || hoverOnly(a)) return; // a button opens at once
        var key = keyOf(a);
        if (!key || known[key] === null) return; // no box: the link opens as ever
        event.preventDefault();
        if (open && open.anchor === a) { close(); follow(a); return; } // tapped again
        var x = event.clientX;
        var y = event.clientY;
        clearTimeout(hoverTimer);
        hideTitle(a);
        if (known[key]) { pendingTap = null; show(a, known[key], x, y, true); return; }
        pendingTap = a;
        show(a, { title: (a.textContent || '').trim(), loading: true }, x, y, true);
        load(key).then(function (data) {
            if (pendingTap !== a) return;
            pendingTap = null;
            if (!open || open.anchor !== a || !open.loading) return; // closed or already left
            if (!data) { close(); restoreTitle(a); follow(a); return; }
            show(a, data, x, y, true);
        });
    });

    // ---- mouse: rest on the link ----
    document.addEventListener('mouseover', function (event) {
        if (!hoverable || touching) return; // a tap's emulated mouseover
        var a = linkOf(event.target);
        if (!a || hovered === a) return;
        hovered = a;
        if (open && open.anchor === a) { cancelClose(); return; }
        var key = keyOf(a);
        if (!key) return;
        hideTitle(a);
        var x = event.clientX;
        var y = event.clientY;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(function () {
            load(key).then(function (data) {
                if (!data) { restoreTitle(a); return; }
                if (hovered !== a) return;
                cancelClose();
                show(a, data, x, y);
            });
        }, 300);
    });
    document.addEventListener('mouseout', function (event) {
        if (!hoverable) return;
        var a = linkOf(event.target);
        if (!a || (event.relatedTarget && a.contains(event.relatedTarget))) return;
        hovered = null;
        clearTimeout(hoverTimer);
        if (open && open.anchor === a) {
            if (open.passive) close();
            else scheduleClose();
        }
    });
    // A click opens the page (a new tab, mostly): the box goes with it.
    document.addEventListener('click', function () { if (open && !open.tap) close(); });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') close(); });
    window.addEventListener('scroll', function () { pendingTap = null; close(); }, { passive: true });
})();
