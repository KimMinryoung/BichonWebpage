// Pairs the campaign map with the timeline list. Both are rendered server
// side and share ①②… numbers (data-geo-num), so without JavaScript the
// pairing already reads like an atlas plate; this only adds highlighting.
//
// Two strengths of highlight, because the timeline is long and the map
// scrolls away: hovering a numbered row lights its geometry while the pointer
// stays; CLICKING a row pins the highlight, so the reader can scroll back up
// to the map with number ⑨ still lit. Clicking the same row again, an
// unnumbered row, Esc, or empty map clears the pin. Another numbered
// row replaces it. Tapping a map badge pins and scrolls to its row.
(function () {
    'use strict';
    // A timeline row that acts on a click is the button itself: reachable by
    // Tab, and Enter or Space clicks it (the click handlers do the rest).
    function rowButton(row) {
        if (row.hasAttribute('tabindex')) return;
        row.setAttribute('tabindex', '0');
        row.setAttribute('role', 'button');
        row.addEventListener('keydown', function (event) {
            if (event.target !== row) return;
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            row.click();
        });
    }
    // A city-scale event has no map numbers; its rows name their sites
    // (data-place), and pointing at one lights every row at the same site.
    var placeRows = Array.prototype.slice.call(
        document.querySelectorAll('.commu-event-timeline-list > li[data-place]'));
    placeRows.forEach(function (row) {
        var place = row.getAttribute('data-place');
        var mark = function (on) {
            placeRows.forEach(function (other) {
                other.classList.toggle('is-place-match', on && other.getAttribute('data-place') === place);
            });
        };
        row.addEventListener('mouseenter', function () { mark(true); });
        row.addEventListener('mouseleave', function () { mark(false); });
    });
    // Phones keep the map pinned above the timeline; the fold button lets a
    // reader take it away for plain reading (wide screens hide the button,
    // the map sits beside the list there).
    // The dock sticks flush under the crumb bar, whose height is measured
    // rather than assumed (it differs from --bar-height by a border or two).
    var crumb = document.querySelector('.commu-crumb');
    var docks = document.querySelectorAll('[data-mapdock]');
    function fitDockTop() {
        if (!crumb || getComputedStyle(crumb).position !== 'sticky') return;
        var top = crumb.getBoundingClientRect().height;
        Array.prototype.forEach.call(docks, function (dock) { dock.style.setProperty('--mapdock-top', top + 'px'); });
    }
    if (docks.length) {
        fitDockTop();
        window.addEventListener('resize', fitDockTop);
    }
    // Folding takes the map out of layout, so it measures itself again when
    // it comes back. The war layout folds and opens its dock from outside
    // (commulingo-event-war.js) with a `commu-mapdock-fold` event on the dock.
    Array.prototype.forEach.call(docks, function (dock) {
        var fold = dock.querySelector('[data-mapdock-fold]');
        if (!fold) return;
        function setFolded(folded) {
            if (dock.classList.contains('is-folded') === folded) return;
            dock.classList.toggle('is-folded', folded);
            fold.setAttribute('aria-expanded', folded ? 'false' : 'true');
            fold.textContent = fold.getAttribute(folded ? 'data-label-unfold' : 'data-label-fold');
            if (!folded) window.dispatchEvent(new Event('resize'));
        }
        fold.hidden = false;
        fold.addEventListener('click', function () { setFolded(!dock.classList.contains('is-folded')); });
        dock.addEventListener('commu-mapdock-fold', function (event) { setFolded(Boolean(event.detail && event.detail.folded)); });
    });
    // The page holds loading bars where the map goes and names its URL
    // (data-map-src); everything below needs the SVG, so it runs once the
    // map is in. A failed load leaves a note and the timeline as it is.
    var pendingMaps = Array.prototype.slice.call(document.querySelectorAll('.commu-event-map-viewport[data-map-src]'));
    Promise.all(pendingMaps.map(function (viewport) {
        return fetch(viewport.getAttribute('data-map-src'), { credentials: 'same-origin' })
            .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.text(); })
            .then(function (svg) { viewport.innerHTML = svg; viewport.removeAttribute('data-map-src'); })
            .catch(function () {
                var failed = document.createElement('p');
                failed.className = 'commu-event-map-failed';
                failed.textContent = document.documentElement.lang === 'en' ? 'The map could not be loaded. Reload the page to try again.' : '지도를 불러오지 못했습니다. 새로고침하면 다시 시도합니다.';
                viewport.replaceChildren(failed);
            });
    })).then(function () {
        initMaps();
        if (pendingMaps.length) document.dispatchEvent(new Event('commu-event-map-ready'));
    });

    function initMaps() {
        // Keep the full SVG (including its legend) reachable at every scale.
        // A fixed viewport uses native scrolling on both axes, including touch
        // and keyboard navigation, while the controls stay outside the scroller.
        document.querySelectorAll('.commu-event-map').forEach(function (figure) {
            var viewport = figure.querySelector('.commu-event-map-viewport');
            var svg = figure.querySelector('.emap-svg');
            var section = figure.closest('.commu-event-timeline');
            var tools = figure.querySelector('.commu-event-map-tools') || (section && section.querySelector('.commu-event-map-tools'));
            if (!viewport || !svg || !tools) return;
            // Read the attribute, not svg.viewBox: some clients (translation
            // proxies, bot engines) hand the page an element without the SVG DOM,
            // and svg.viewBox.baseVal threw there (site_client_errors, 2026-11).
            var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
            var box = { width: vb[2], height: vb[3] };
            if (!(box.width > 0) || !(box.height > 0)) return;
            var scale = 1;
            var maxZoom = 12;
            // Zooming in enlarges the whole SVG inside the scroller; zooming out
            // widens the nested map's viewBox into the surround the server drew
            // round the frame (data-surround), so the inset, legend and border
            // keep their places.
            var world = svg.querySelector('.emap-world');
            var surround = (svg.getAttribute('data-surround') || '').split(' ').map(Number);
            var minZoom = world && surround.length === 4 && surround[2] > 0 && surround[3] > 0
                ? Math.max(box.width / surround[2], box.height / surround[3]) : 1;
            var zoomIn = tools.querySelector('[data-map-action="zoom-in"]');
            var zoomOut = tools.querySelector('[data-map-action="zoom-out"]');
            viewport.style.aspectRatio = box.width + ' / ' + box.height;
            viewport.tabIndex = 0;
            viewport.setAttribute('role', 'region');
            viewport.setAttribute('aria-label', svg.getAttribute('aria-label') || document.title);
            tools.hidden = false;

            function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }

            // No scroll bars over the plate: two thin lines on its bottom and
            // right edges show which part of a zoomed map is in view (and
            // that it can be dragged). They lie over the map and take no room.
            var posX = document.createElement('i');
            var posY = document.createElement('i');
            posX.className = 'commu-event-map-pos is-x';
            posY.className = 'commu-event-map-pos is-y';
            posX.setAttribute('aria-hidden', 'true');
            posY.setAttribute('aria-hidden', 'true');
            figure.appendChild(posX);
            figure.appendChild(posY);
            function showPosition() {
                var w = viewport.clientWidth, h = viewport.clientHeight;
                var sw = viewport.scrollWidth, sh = viewport.scrollHeight;
                posX.hidden = sw <= w + 1;
                posY.hidden = sh <= h + 1;
                posX.style.width = (w * w / sw) + 'px';
                posX.style.left = (viewport.scrollLeft * w / sw) + 'px';
                posY.style.height = (h * h / sh) + 'px';
                posY.style.top = (viewport.scrollTop * h / sh) + 'px';
            }
            viewport.addEventListener('scroll', showPosition, { passive: true });

            // The viewport is capped in height (short phones, landscape); the
            // whole plate then shrinks to fit instead of scrolling at rest.
            function baseWidth() {
                return Math.min(viewport.clientWidth, viewport.clientHeight * box.width / box.height);
            }

            // (ax, ay) is the point of the viewport that stays put: the
            // pointer or the pinch centre, the middle for the buttons.
            function setScale(next, ax, ay) {
                next = clamp(next, minZoom, maxZoom);
                if (Math.abs(next - 1) < 1e-6) next = 1;
                if (ax === undefined) { ax = viewport.clientWidth / 2; ay = viewport.clientHeight / 2; }
                var enlarged = Math.max(next, 1);
                var ratio = enlarged / Math.max(scale, 1);
                var x = (viewport.scrollLeft + ax) * ratio - ax;
                var y = (viewport.scrollTop + ay) * ratio - ay;
                scale = next;
                svg.style.width = (enlarged * baseWidth()) + 'px';
                svg.style.maxWidth = 'none';
                if (world) {
                    // Widen round the frame's centre, slid back inside the surround.
                    var w = box.width / Math.min(next, 1);
                    var h = box.height / Math.min(next, 1);
                    var vx = next < 1 ? clamp((box.width - w) / 2, surround[0], surround[0] + surround[2] - w) : 0;
                    var vy = next < 1 ? clamp((box.height - h) / 2, surround[1], surround[1] + surround[3] - h) : 0;
                    world.setAttribute('viewBox', [vx, vy, w, h].join(' '));
                    svg.classList.toggle('is-zoomed-out', next < 1);
                    // Names shrink with the map; past the second step they are
                    // too small to read, so only the markers stay.
                    svg.classList.toggle('is-zoomed-far', next < 0.6);
                }
                viewport.scrollLeft = x;
                viewport.scrollTop = y;
                viewport.classList.toggle('is-map-zoomed', scale > 1);
                showPosition();
                zoomIn.disabled = scale >= maxZoom;
                zoomOut.disabled = scale <= minZoom + 1e-6;
            }

            tools.addEventListener('click', function (event) {
                var button = event.target.closest('[data-map-action]');
                if (!button || button.disabled) return;
                var action = button.getAttribute('data-map-action');
                if (action === 'zoom-in') setScale(scale / 0.72);
                else if (action === 'zoom-out') setScale(scale * 0.72);
                else if (action === 'reset') goHome();
            });
            // Ctrl/⌘ + wheel and a two-finger pinch zoom round the pointer; a
            // plain wheel or one finger keeps scrolling the page or the map.
            viewport.addEventListener('wheel', function (event) {
                if (!event.ctrlKey && !event.metaKey) return;
                event.preventDefault();
                var rect = viewport.getBoundingClientRect();
                setScale(scale * Math.exp(-event.deltaY / 300), event.clientX - rect.left, event.clientY - rect.top);
            }, { passive: false });
            var pinch = null;
            function spread(touches) {
                return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
            }
            viewport.addEventListener('touchstart', function (event) {
                pinch = event.touches.length === 2 ? { spread: spread(event.touches), scale: scale } : null;
            }, { passive: true });
            viewport.addEventListener('touchmove', function (event) {
                if (!pinch || event.touches.length !== 2 || !pinch.spread) return;
                event.preventDefault();
                var rect = viewport.getBoundingClientRect();
                setScale(pinch.scale * spread(event.touches) / pinch.spread,
                    (event.touches[0].clientX + event.touches[1].clientX) / 2 - rect.left,
                    (event.touches[0].clientY + event.touches[1].clientY) / 2 - rect.top);
            }, { passive: false });
            viewport.addEventListener('touchend', function () { pinch = null; });
            viewport.addEventListener('touchcancel', function () { pinch = null; });
            // The war layout opens its map on the battlefield: the frame keeps
            // a region round the markers, and a campaign that runs north to
            // south fills only the middle of it. Home is the scale at which
            // the markers and numbered moves fill the plate (at most 2.5x),
            // centred on them; the reset button returns there. Measured once
            // the map is on screen (a phone starts with it folded).
            var fitsMarkers = Boolean(figure.closest('[data-war]'));
            var homed = false;
            // Beside the text (a wide screen) the column is narrow and has
            // room below the plate, so the viewport takes the battlefield's
            // shape: as tall as the markers' spread asks, at most a square.
            // The plate's own shape returns in one column.
            var beside = window.matchMedia('(min-width: 1000px)');
            var marksShape = null; // the markers' width over their height, in plate units
            function shapeViewport() {
                var ratio = box.width / box.height;
                var shape = fitsMarkers && beside.matches && marksShape ? clamp(marksShape, 1, ratio) : ratio;
                viewport.style.aspectRatio = shape === ratio ? box.width + ' / ' + box.height : String(shape);
            }
            // How far the plate must be enlarged to fill a viewport taller than it.
            function cover() {
                var c = viewport.clientHeight / (baseWidth() * box.height / box.width);
                return c > 1.02 ? c : 1;
            }
            function goHome() {
                setScale(1);
                if (!fitsMarkers || !viewport.clientWidth) return;
                var plate = svg.getBoundingClientRect();
                var marks = svg.querySelectorAll('.emap-marker, .emap-badge');
                if (!marks.length || !plate.width || !plate.height) return;
                var x0 = 1, y0 = 1, x1 = 0, y1 = 0;
                Array.prototype.forEach.call(marks, function (mark) {
                    var r = mark.getBoundingClientRect();
                    x0 = Math.min(x0, (r.left - plate.left) / plate.width);
                    x1 = Math.max(x1, (r.right - plate.left) / plate.width);
                    y0 = Math.min(y0, (r.top - plate.top) / plate.height);
                    y1 = Math.max(y1, (r.bottom - plate.top) / plate.height);
                });
                homed = true;
                marksShape = (x1 - x0) * box.width / ((y1 - y0) * box.height);
                shapeViewport();
                var fill = cover();
                var fit = Math.max(clamp(Math.min(1 / ((x1 - x0) * 1.3), fill / ((y1 - y0) * 1.3)), 1, 2.5), fill);
                if (fit < 1.1) return;
                setScale(fit);
                viewport.scrollLeft = (x0 + x1) / 2 * viewport.scrollWidth - viewport.clientWidth / 2;
                viewport.scrollTop = (y0 + y1) / 2 * viewport.scrollHeight - viewport.clientHeight / 2;
                showPosition();
            }
            window.addEventListener('resize', function () {
                if (fitsMarkers && !homed) goHome();
                else setScale(scale);
            });
            if (fitsMarkers && beside.addEventListener) beside.addEventListener('change', function () { shapeViewport(); goHome(); });
            goHome();
        });

        // Territorial-control phases: a slider and a play button step through
        // the dated <g data-phase> layers; the timeline rows carry the phase in
        // force at their date, so hovering or pinning a row moves the map too.
        var setPhase = function () {};
        var control = document.querySelector('[data-event-control]');
        if (control) (function () {
            var layers = Array.prototype.slice.call(document.querySelectorAll('.emap-phase[data-phase]'));
            var range = control.querySelector('[data-control-range]');
            var play = control.querySelector('[data-control-play]');
            var caption = control.querySelector('[data-control-caption]');
            var track = control.querySelector('[data-control-track]');
            var stopBox = control.querySelector('[data-control-stops]');
            var stops = [];
            var data = control.querySelector('[data-control-phases]');
            var phases = [];
            try { phases = JSON.parse(data.textContent); } catch (e) { return; }
            if (!layers.length || !range || !phases.length) return;
            control.querySelector('.commu-event-control-bar').hidden = false;
            // Under ~14px a stop, the squares would touch.
            function fitStops() { if (track) track.classList.toggle('is-dense', track.clientWidth / phases.length < 14); }
            window.addEventListener('resize', fitStops);
            fitStops();
            if (stopBox) phases.forEach(function (phase, i) {
                var stop = document.createElement('i');
                stop.style.setProperty('--i', phases.length > 1 ? i / (phases.length - 1) : 0);
                stopBox.appendChild(stop);
                stops.push(stop);
            });
            var current = 0;
            var timer = null;

            setPhase = function (index) {
                index = Math.max(0, Math.min(phases.length - 1, index));
                current = index;
                layers.forEach(function (layer) {
                    layer.classList.toggle('is-current', layer.getAttribute('data-phase') === String(index));
                });
                range.value = String(index);
                var phase = phases[index];
                range.setAttribute('aria-valuetext', phase.date + ' ' + phase.label);
                caption.querySelector('strong').textContent = phase.date;
                caption.querySelector('span').textContent = phase.label;
                if (track) track.style.setProperty('--at', phases.length > 1 ? index / (phases.length - 1) : 0);
                stops.forEach(function (stop, i) { stop.classList.toggle('is-past', i <= index); });
            };

            function stop() {
                if (timer === null) return;
                clearInterval(timer);
                timer = null;
                play.setAttribute('aria-pressed', 'false');
            }

            range.addEventListener('input', function () {
                stop();
                setPhase(parseInt(range.value, 10));
            });
            play.addEventListener('click', function () {
                if (timer !== null) { stop(); return; }
                if (current >= phases.length - 1) setPhase(0);
                play.setAttribute('aria-pressed', 'true');
                timer = setInterval(function () {
                    if (current >= phases.length - 1) { stop(); return; }
                    setPhase(current + 1);
                }, 1600);
            });
            // A row without a map number still moves the map to its date.
            document.querySelectorAll('.commu-event-timeline-list > li[data-control-phase]').forEach(function (row) {
                if (row.hasAttribute('data-geo-num')) return;
                rowButton(row);
                row.addEventListener('click', function (event) {
                    if (event.target.closest('a')) return;
                    stop();
                    setPhase(parseInt(row.getAttribute('data-control-phase'), 10));
                });
            });
            setPhase(0);
            control.stopPlaying = stop;
            // The war layout asks for the phase of the part being read
            // (commulingo-event-war.js).
            document.addEventListener('commu-event-phase', function (event) {
                var index = event.detail && event.detail.phase;
                if (typeof index !== 'number' || index === current) return;
                stop();
                setPhase(index);
            });
        })();

        // Reading down the timeline moves the map: the row whose top has
        // passed the upper third of the list still in view is the one being
        // read. The map takes its date, and a numbered row lights its place
        // as hovering would. A pinned row holds the map until it is let go.
        var allRows = Array.prototype.slice.call(document.querySelectorAll('.commu-event-timeline-list > li'));
        var readingRow = null;
        var onRead = function () {};
        function readingLine() {
            var list = allRows[0].parentNode.getBoundingClientRect();
            var dock = document.querySelector('[data-mapdock]');
            var crumbBar = document.querySelector('.commu-crumb');
            var from = crumbBar && getComputedStyle(crumbBar).position === 'sticky' ? crumbBar.getBoundingClientRect().bottom : 0;
            // A map pinned above the list (one column) covers the top of it.
            if (dock) {
                var box = dock.getBoundingClientRect();
                if (box.height && box.right > list.left + 10 && box.left < list.right - 10) from = Math.max(from, Math.min(box.bottom, window.innerHeight / 2));
            }
            if (list.top > window.innerHeight || list.bottom < from) return null;
            return from + (window.innerHeight - from) / 3;
        }
        function followReading() {
            var line = allRows.length ? readingLine() : null;
            var found = null;
            if (line !== null) allRows.forEach(function (row) {
                if (row.getClientRects().length && row.getBoundingClientRect().top <= line) found = row;
            });
            if (found === readingRow) return;
            if (readingRow) readingRow.classList.remove('is-reading');
            readingRow = found;
            if (found) found.classList.add('is-reading');
            onRead(found);
        }
        if (allRows.length && control) {
            var readQueued = false;
            window.addEventListener('scroll', function () {
                if (readQueued) return;
                readQueued = true;
                requestAnimationFrame(function () { readQueued = false; followReading(); });
            }, { passive: true });
            onRead = function (row) {
                if (!row || !row.hasAttribute('data-control-phase') || row.hasAttribute('data-geo-num')) return;
                if (control.stopPlaying) control.stopPlaying();
                setPhase(parseInt(row.getAttribute('data-control-phase'), 10));
            };
        }

        function followRow(num) {
            if (!control || num === null) return;
            var row = document.querySelector('.commu-event-timeline-list > li[data-geo-num="' + num + '"][data-control-phase]');
            if (!row) return;
            if (control.stopPlaying) control.stopPlaying();
            setPhase(parseInt(row.getAttribute('data-control-phase'), 10));
        }

        // Both maps of the page carry the numbered geometry — the orientation map
        // at the top and the campaign map in the timeline section — and they
        // highlight together.
        var svgs = Array.prototype.slice.call(
            document.querySelectorAll('.commu-event-map .emap-svg'));
        var rows = Array.prototype.slice.call(
            document.querySelectorAll('.commu-event-timeline-list > li[data-geo-num]'));
        if (!svgs.length || !rows.length) return;

        function shapes(num) {
            return svgs.reduce(function (all, svg) {
                return all.concat(Array.prototype.slice.call(
                    svg.querySelectorAll('[data-geo-num="' + num + '"]')));
            }, []);
        }
        var shown = null;   // number currently lit
        var pinned = null;  // number held through mouseleave/scroll, or null

        // A zoomed-in map scrolls to the feature a reader pins from the list.
        function reveal(num) {
            shapes(num).forEach(function (el) {
                if (!el.classList.contains('emap-badge')) return;
                var viewport = el.closest('.commu-event-map-viewport');
                if (!viewport || (viewport.scrollWidth <= viewport.clientWidth + 1 && viewport.scrollHeight <= viewport.clientHeight + 1)) return;
                var at = el.getBoundingClientRect();
                var frame = viewport.getBoundingClientRect();
                viewport.scrollTo({
                    left: viewport.scrollLeft + at.left + at.width / 2 - frame.left - viewport.clientWidth / 2,
                    top: viewport.scrollTop + at.top + at.height / 2 - frame.top - viewport.clientHeight / 2,
                    behavior: 'smooth'
                });
            });
        }

        function markPinned() {
            rows.forEach(function (row) {
                var on = row.getAttribute('data-geo-num') === String(pinned);
                row.classList.toggle('is-map-pinned', on);
                row.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
        }

        function show(num) {
            if (shown === num) return;
            if (shown !== null) {
                shapes(shown).forEach(function (el) { el.classList.remove('is-active'); });
                rows.forEach(function (row) { row.classList.remove('is-map-active'); });
            }
            shown = num;
            svgs.forEach(function (svg) { svg.classList.toggle('has-active', num !== null); });
            if (num === null) return;
            followRow(num);
            shapes(num).forEach(function (el) { el.classList.add('is-active'); });
            rows.forEach(function (row) {
                if (row.getAttribute('data-geo-num') === String(num)) row.classList.add('is-map-active');
            });
        }

        rows.forEach(function (row) {
            var num = parseInt(row.getAttribute('data-geo-num'), 10);
            rowButton(row);
            row.setAttribute('aria-pressed', 'false');
            row.addEventListener('mouseenter', function () {
                if (pinned === null) show(num);
            });
            row.addEventListener('mouseleave', function () {
                if (pinned === null) show(null);
            });
            row.addEventListener('click', function (event) {
                if (event.target.closest('a, button')) return;
                pinned = pinned === num ? null : num;
                markPinned();
                show(pinned);       // a second click clears the row and map immediately
                if (pinned !== null) reveal(pinned);
            });
        });

        // A numbered row being read lights its place, unless one is pinned.
        var readPhase = onRead;
        onRead = function (row) {
            readPhase(row);
            if (pinned !== null) return;
            show(row && row.hasAttribute('data-geo-num') ? parseInt(row.getAttribute('data-geo-num'), 10) : null);
        };
        if (!control) {
            var litQueued = false;
            window.addEventListener('scroll', function () {
                if (litQueued) return;
                litQueued = true;
                requestAnimationFrame(function () { litQueued = false; followReading(); });
            }, { passive: true });
        }

        function clearPin() {
            pinned = null;
            markPinned();
            show(null);
        }

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && pinned !== null) clearPin();
        });
        document.querySelectorAll('.commu-event-timeline-list > li:not([data-geo-num])').forEach(function (row) {
            row.addEventListener('click', function (event) {
                if (!event.target.closest('a, button')) clearPin();
            });
        });

        svgs.forEach(function (svg) {
            svg.addEventListener('click', function (event) {
                var group = event.target.closest('[data-geo-num]');
                if (!group) {
                    clearPin();
                    return;
                }
                var num = parseInt(group.getAttribute('data-geo-num'), 10);
                pinned = num;
                markPinned();
                show(num);
                var row = rows.filter(function (r) {
                    return r.getAttribute('data-geo-num') === String(num);
                })[0];
                if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        });
    }
})();
