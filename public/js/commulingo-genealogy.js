// Genealogy chart page (/commulingo/genealogy/<id>): selecting a node.
//
// The svg is drawn server side (data/commulingo/genealogy-svg.js) and every
// node is an ordinary link to its dictionary entry, so without JavaScript the
// chart still works as a map of links. With it, a click selects the node
// instead: its lineage lights up and the rest of the chart dims, and a panel
// pinned to the bottom of the figure shows the node's note (otherwise only a
// hover tooltip, which a phone never shows), the link to its entry, and its
// direct connections as rows that select the node at the other end.
//
// The lineage is what came before and after the node along succession, split
// and merger lines, followed all the way up and down. Influence, antagonism
// and suppression lines are not lines of descent, so only the node's own such
// lines and their far ends light up.
//
// The selection lives in the address (#<node id>): an entry page's 계보도 link
// opens the chart with that node selected, and a reload keeps it.
(function () {
    'use strict';
    var svg = document.querySelector('.gen-svg');
    var panel = document.getElementById('gen-panel');
    var dataEl = document.getElementById('gen-data');
    if (!svg || !panel || !dataEl) return;
    var data;
    try { data = JSON.parse(dataEl.textContent); } catch (err) { return; }

    var FLOW = { succession: true, split: true, merge: true };
    var nodes = {};
    data.nodes.forEach(function (node) { nodes[node.id] = node; });
    var incoming = {};
    var outgoing = {};
    data.edges.forEach(function (edge) {
        (outgoing[edge.from] = outgoing[edge.from] || []).push(edge);
        (incoming[edge.to] = incoming[edge.to] || []).push(edge);
    });

    var nodeEls = {};
    Array.prototype.forEach.call(svg.querySelectorAll('.gen-node[data-node]'), function (el) {
        nodeEls[el.getAttribute('data-node')] = el;
    });
    var edgeEls = Array.prototype.slice.call(svg.querySelectorAll('[data-from][data-to]'));

    var meta = panel.querySelector('.gen-panel-meta');
    var title = panel.querySelector('.gen-panel-title');
    var note = panel.querySelector('.gen-panel-note');
    var entry = panel.querySelector('.gen-panel-entry');
    var groups = {
        from: panel.querySelector('.gen-panel-group[data-dir="from"]'),
        to: panel.querySelector('.gen-panel-group[data-dir="to"]'),
    };
    var selected = null;

    function edgeKey(from, to) { return from + '\u0000' + to; }

    // Walk flow lines in one direction from the node, collecting the nodes
    // reached and the lines walked.
    function walk(start, edgesOf, nextOf, onNodes, onEdges) {
        var queue = [start];
        while (queue.length) {
            var id = queue.shift();
            (edgesOf[id] || []).forEach(function (edge) {
                if (!FLOW[edge.type]) return;
                onEdges[edgeKey(edge.from, edge.to)] = true;
                var next = nextOf(edge);
                if (!onNodes[next]) {
                    onNodes[next] = true;
                    queue.push(next);
                }
            });
        }
    }

    function highlight(id) {
        var onNodes = {};
        var onEdges = {};
        onNodes[id] = true;
        walk(id, incoming, function (edge) { return edge.from; }, onNodes, onEdges);
        walk(id, outgoing, function (edge) { return edge.to; }, onNodes, onEdges);
        (incoming[id] || []).concat(outgoing[id] || []).forEach(function (edge) {
            if (FLOW[edge.type]) return;
            onEdges[edgeKey(edge.from, edge.to)] = true;
            onNodes[edge.from] = true;
            onNodes[edge.to] = true;
        });
        svg.classList.add('has-selection');
        Object.keys(nodeEls).forEach(function (key) {
            nodeEls[key].classList.toggle('is-on', !!onNodes[key]);
            nodeEls[key].classList.toggle('is-selected', key === id);
        });
        edgeEls.forEach(function (el) {
            var on = !!onEdges[edgeKey(el.getAttribute('data-from'), el.getAttribute('data-to'))];
            el.classList.toggle('is-on', on);
        });
    }

    function clearHighlight() {
        svg.classList.remove('has-selection');
        Object.keys(nodeEls).forEach(function (key) {
            nodeEls[key].classList.remove('is-on', 'is-selected');
        });
        edgeEls.forEach(function (el) { el.classList.remove('is-on'); });
    }

    function row(edge, otherId, markText) {
        var other = nodes[otherId];
        var li = document.createElement('li');
        var button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('data-node', otherId);
        var mark = document.createElement('span');
        mark.className = 'gen-panel-mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = markText;
        var text = document.createElement('span');
        text.className = 'gen-panel-row-text';
        var name = document.createElement('strong');
        name.textContent = other.label;
        var rel = document.createElement('span');
        rel.className = 'gen-panel-rel';
        rel.textContent = edge.label || data.text.rel[edge.type] || '';
        text.appendChild(name);
        text.appendChild(rel);
        var period = document.createElement('span');
        period.className = 'gen-panel-period';
        period.textContent = other.period;
        button.appendChild(mark);
        button.appendChild(text);
        button.appendChild(period);
        li.appendChild(button);
        return li;
    }

    function fillGroup(group, edges, otherOf) {
        var list = group.querySelector('ul');
        list.textContent = '';
        edges.forEach(function (edge) {
            var otherId = otherOf(edge);
            if (nodes[otherId]) list.appendChild(row(edge, otherId, group.getAttribute('data-mark') || ''));
        });
        group.hidden = !list.children.length;
    }

    function fillPanel(node) {
        meta.textContent = node.column + ' · ' + node.period;
        title.textContent = node.label;
        note.textContent = node.note;
        note.hidden = !node.note;
        if (node.href) {
            entry.href = node.href;
            entry.textContent = data.text.open[node.refType] || data.text.open.term;
            entry.hidden = false;
        } else {
            entry.hidden = true;
        }
        fillGroup(groups.from, incoming[node.id] || [], function (edge) { return edge.from; });
        fillGroup(groups.to, outgoing[node.id] || [], function (edge) { return edge.to; });
        panel.hidden = false;
    }

    function setHash(id) {
        var url = location.pathname + location.search + (id ? '#' + encodeURIComponent(id) : '');
        try { history.replaceState(null, '', url); } catch (err) { /* sandboxed frames */ }
    }

    function reveal(id) {
        var el = nodeEls[id];
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    }

    function select(id, options) {
        var node = nodes[id];
        if (!node) return;
        selected = id;
        highlight(id);
        fillPanel(node);
        setHash(id);
        if (options && options.reveal) reveal(id);
    }

    function clear() {
        if (!selected) return;
        selected = null;
        clearHighlight();
        panel.hidden = true;
        setHash('');
    }

    // A plain click selects; a modified click (new tab, new window) still
    // follows the node's link.
    svg.addEventListener('click', function (event) {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        var nodeEl = event.target.closest('.gen-node[data-node]');
        if (!nodeEl) {
            clear();
            return;
        }
        event.preventDefault();
        select(nodeEl.getAttribute('data-node'));
    });

    panel.addEventListener('click', function (event) {
        var button = event.target.closest('button');
        if (!button) return;
        if (button.classList.contains('gen-panel-close')) {
            clear();
            return;
        }
        var id = button.getAttribute('data-node');
        if (id) select(id, { reveal: true });
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') clear();
    });

    function fromHash() {
        var id = '';
        try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { id = ''; }
        if (id && nodes[id]) select(id, { reveal: true });
        else if (!id) clear();
    }
    window.addEventListener('hashchange', fromHash);
    fromHash();

    // The pinned header row sits under the CommuLingo crumb bar, which is
    // itself pinned to the top of the window.
    var cols = document.querySelector('.gen-cols');
    var crumb = document.querySelector('.commu-crumb');
    function placeHeader() {
        if (cols && crumb) cols.style.top = crumb.getBoundingClientRect().height + 'px';
    }
    placeHeader();
    window.addEventListener('resize', placeHeader);

    // Zoom and pan. The chart opens fitted to the box (all lanes at a
    // glance), where a phone leaves its labels a few pixels tall. The + − ↺
    // buttons, the same as the world map's, redraw it wider; the box then
    // scrolls sideways and the pinned header row is carried along (--gen-x).
    // With a mouse the chart is also dragged (data-drag-scroll, common.js):
    // sideways inside the box, up and down with the page, so nobody has to
    // reach the scrollbar at the bottom of a tall chart.
    var figure = document.querySelector('.gen-figure');
    var controls = document.querySelector('[data-gen-zoom-ctl]');
    var scroller = document.querySelector('.gen-scroll');
    var drawing = scroller && scroller.querySelector('.gen-svg');
    if (figure && controls && drawing) {
        var drawnWidth = Number(drawing.getAttribute('width')) || 0;
        var STEP = 1.4;
        var MAX_SCALE = 1.6;
        var width = 0; // 0 = fitted
        var fitWidth = function() { return Math.min(scroller.clientWidth, drawnWidth); };
        var maxWidth = function() { return Math.max(fitWidth(), drawnWidth * MAX_SCALE); };
        var zoomButtons = figure.querySelectorAll('[data-gen-zoom]');
        var setDisabled = function(action, disabled) {
            Array.prototype.forEach.call(zoomButtons, function(button) {
                if (button.getAttribute('data-gen-zoom') === action) button.disabled = disabled;
            });
        };
        var followScroll = function() { figure.style.setProperty('--gen-x', scroller.scrollLeft + 'px'); };
        var placeControls = function() {
            var top = (crumb ? crumb.getBoundingClientRect().height : 0) + (cols ? cols.getBoundingClientRect().height : 0);
            controls.style.top = top + 'px';
        };
        // (cx, cy) is the point of the window that stays put: the pinch centre
        // or the pointer, the middle for the buttons.
        var setWidth = function(next, cx, cy) {
            var fit = fitWidth();
            var before = drawing.getBoundingClientRect();
            var ax = cx === undefined ? scroller.clientWidth / 2 : cx - scroller.getBoundingClientRect().left;
            var ay = cy === undefined ? window.innerHeight / 2 : cy;
            var fx = before.width ? (scroller.scrollLeft + ax) / before.width : 0.5;
            var fy = before.height ? (ay - before.top) / before.height : 0;
            var inView = before.top < window.innerHeight && before.bottom > 0;
            next = Math.max(fit, Math.min(maxWidth(), next));
            width = next > fit + 1 ? next : 0;
            figure.classList.toggle('is-zoomed', Boolean(width));
            if (width) figure.style.setProperty('--gen-w', Math.round(width) + 'px');
            var after = drawing.getBoundingClientRect();
            scroller.scrollLeft = width ? fx * after.width - ax : 0;
            if (inView && fy > 0 && fy < 1) window.scrollBy(0, (after.top + fy * after.height) - ay);
            followScroll();
            setDisabled('in', (width || fit) >= maxWidth() - 1);
            setDisabled('out', !width);
            setDisabled('reset', !width);
            placeControls();
        };
        figure.addEventListener('click', function(event) {
            var button = event.target.closest('[data-gen-zoom]');
            if (!button) return;
            var action = button.getAttribute('data-gen-zoom');
            var current = width || fitWidth();
            if (action === 'in') setWidth(current * STEP);
            else if (action === 'out') setWidth(current / STEP);
            else setWidth(0);
        });
        // Two fingers on the chart enlarge the chart, not the page (the
        // panel and everything else keep their size); so does Ctrl/⌘ + wheel,
        // which is also what a trackpad pinch sends. One finger still scrolls.
        var pinch = null;
        var apart = function(touches) {
            return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
        };
        scroller.addEventListener('touchstart', function(event) {
            pinch = event.touches.length === 2 ? { apart: apart(event.touches), width: width || fitWidth() } : null;
        }, { passive: true });
        scroller.addEventListener('touchmove', function(event) {
            if (!pinch || event.touches.length !== 2 || !pinch.apart) return;
            event.preventDefault();
            setWidth(pinch.width * apart(event.touches) / pinch.apart,
                (event.touches[0].clientX + event.touches[1].clientX) / 2,
                (event.touches[0].clientY + event.touches[1].clientY) / 2);
        }, { passive: false });
        scroller.addEventListener('touchend', function() { pinch = null; });
        scroller.addEventListener('touchcancel', function() { pinch = null; });
        // Safari's own pinch events would still zoom the page.
        ['gesturestart', 'gesturechange'].forEach(function(type) {
            scroller.addEventListener(type, function(event) { event.preventDefault(); });
        });
        scroller.addEventListener('wheel', function(event) {
            if (!event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            setWidth((width || fitWidth()) * Math.exp(-event.deltaY / 300), event.clientX, event.clientY);
        }, { passive: false });
        scroller.addEventListener('scroll', followScroll, { passive: true });
        window.addEventListener('resize', function() { setWidth(width); });

        controls.hidden = false;
        Array.prototype.forEach.call(zoomButtons, function(button) { button.hidden = false; });
        setWidth(0);
    }
})();
