// The site's loading placeholder (style.css .site-loading): long translucent
// bars where the content will land, with a hidden status line for screen
// readers. `count` bars; `options.head` makes the first a short heading bar,
// `options.compact` thin bars for small spaces like a search dropdown.
window.siteLoading = {
    bars: function(count, options) {
        options = options || {};
        var en = document.documentElement.lang === 'en';
        var box = document.createElement('div');
        box.className = 'site-loading' + (options.compact ? ' is-compact' : '') + (options.className ? ' ' + options.className : '');
        var status = document.createElement('p');
        status.className = 'visually-hidden';
        status.setAttribute('role', 'status');
        status.textContent = options.label || (en ? 'Loading…' : '불러오는 중…');
        for (var i = 0; i < (count || 5); i++) {
            var bar = document.createElement('span');
            bar.setAttribute('aria-hidden', 'true');
            if (i === 0 && options.head) bar.className = 'is-head';
            else if (i === (count || 5) - 1) bar.className = 'is-short';
            box.appendChild(bar);
        }
        box.appendChild(status);
        return box;
    }
};

// The server writes each date in Asia/Seoul (utils/local-date.js); this
// redraws it in the page language and the viewer's own zone, touching the
// text only when it differs. Rows a search draws later have no text yet
// (commulingo-dict-search.js calls this on them).
var documentLocale = document.documentElement.lang === 'en' ? 'en-US' : 'ko-KR';
window.formatLocalDates = function(root) {
    function put(el, text) { if (el.textContent !== text) el.textContent = text; }
    root.querySelectorAll('.local-date').forEach(function(el) {
        var d = new Date(el.getAttribute('datetime'));
        if (isNaN(d)) return;
        var suffix = el.getAttribute('data-suffix') || '';
        put(el, d.toLocaleDateString(documentLocale, { year: 'numeric', month: 'long', day: 'numeric' }) + suffix);
    });
    root.querySelectorAll('.local-date-short').forEach(function(el) {
        var d = new Date(el.getAttribute('datetime'));
        if (isNaN(d)) return;
        put(el, d.toLocaleDateString(documentLocale));
    });
};
window.formatLocalDates(document);

// Confirm dialog via data-confirm attribute on forms
document.addEventListener('submit', function(e) {
    var msg = e.target.getAttribute('data-confirm');
    if (msg && !confirm(msg)) {
        e.preventDefault();
    }
});

// Theme toggle
(function() {
    var btn = document.getElementById('themeToggle');
    if (!btn) return;
    var html = document.documentElement;
    var isEnglish = html.lang === 'en';
    // partials/theme-init sets the first theme (saved choice, else the
    // system's) and owns saving; a page without it falls back to the attribute.
    var theme = window.siteTheme || {
        current: function () { return html.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; },
        choose: function (t) {
            html.setAttribute('data-theme', t);
            try { localStorage.setItem('theme', t); } catch (e) {}
        }
    };

    function getTheme() {
        return theme.current();
    }

    function setIcon() {
        var theme = getTheme();
        var isLight = theme === 'light';
        btn.setAttribute('aria-pressed', String(isLight));
        btn.setAttribute('aria-label', isLight
            ? (isEnglish ? 'Switch to dark mode' : '다크 모드로 전환')
            : (isEnglish ? 'Switch to light mode' : '라이트 모드로 전환'));
    }
    setIcon();
    // The system setting can change the theme while no choice is saved.
    document.addEventListener('site-themechange', setIcon);

    btn.addEventListener('click', function() {
        theme.choose(getTheme() === 'dark' ? 'light' : 'dark');
        setIcon();
    });
})();

// Waiting on the next page. Between a click and the next page's first paint
// the browser keeps showing this one, so a slow page (a reference document
// read cold, an event page carrying its map) looked like a dead click. After
// 300 ms the content below the toolbar gives way to the loading bars. Only
// plain same-site page links count: script-handled clicks (defaultPrevented
// once the click has run its course), new tabs, downloads, files and links
// within this page do not. Back to this page from the cache, the bars go.
(function() {
    var FILE = /\.(?:pdf|png|jpe?g|gif|webp|svg|zip|gz|csv|json|txt|xml|mp3|mp4|webm|epub|docx?|xlsx?|pptx?)$/i;
    var timer = null, cover = null, giveUp = null;
    // The bars take the shape of the page being opened, so the swap reads as
    // that page filling in: the CommuLingo bar and the hero box of an entry,
    // the search box, facet buttons and cards of a list, the title box and
    // abstract of a reference document, the tabs and title of a hub post.
    // Lines pulse; frames are drawn like the page's own.
    var SHAPES = [
        [/^\/commulingo\/people\/?$/, ['bar', 'search', 'facets:6', 'tiles:6']],
        [/^\/commulingo\/terms\/?$/, ['bar', 'tabs:2', 'search', 'facets:2', 'chips:12', 'cards:4']],
        [/^\/commulingo\/(?:events|docs)\/?$/, ['bar', 'search', 'facets:1', 'cards:4']],
        [/^\/commulingo\/people\/[^/]+\/?$/, ['bar', 'hero:icon', 'section:3']],
        [/^\/commulingo\/events\/[^/]+\/?$/, ['bar', 'hero:8', 'rows:2', 'rows:4']],
        [/^\/commulingo\/terms\/[^/]+\/?$/, ['bar', 'hero:6', 'section:6']],
        [/^\/commulingo\/docs\/[^/]+(?:\/original)?\/?$/, ['bar', 'titlebox', 'byline', 'quote', 'text:6'], 'is-doc'],
        [/^\/commulingo\/?$/, ['hero:3', 'rows:4']],
        [/^\/commulingo\/search\/?$/, ['bar', 'search', 'text:4']],
        [/^\/commulingo\/learn\/?$/, ['bar', 'hero:1', 'rows:3', 'rows:3']],
        [/^\/commulingo\/book\/[^/]+\/?$/, ['bar', 'hero:1', 'rows:1', 'rows:5']],
        [/^\/commulingo\/lesson\/[^/]+/, ['bar', 'hero:2', 'text:6']],
        [/^\/commulingo\/genealogy\/?$/, ['bar', 'grid:6']],
        [/^\/commulingo\/genealogy\/[^/]+\/?$/, ['bar', 'panel']],
        [/^\/commulingo\/map\/?$/, ['bar', 'panel', 'search', 'rows:3']],
        [/^\/commulingo\/offices\/?$/, ['bar', 'section:1', 'rows:1', 'rows:6']],
        [/^\/commulingo\/drill\/?$/, ['bar', 'hero:1', 'rows:4', 'rows:5']],
        // Any other CommuLingo page: its bar, a head box and rows.
        [/^\/commulingo\//, ['bar', 'hero:2', 'rows:5']],
        [/^\/(?:hub|posts|reports|ai-diary)\/(?:search\/?)?$/, ['tabs:4', 'search', 'posts:3'], 'is-post'],
        [/^\/(?:hub|posts|reports|ai-diary|post|novels)\/[^/]+\/?$/, ['tabs:4', 'post'], 'is-post'],
        [/^\/reports\/research\/[^/]+\/?$/, ['tabs:4', 'post'], 'is-post'],
        [/^\/$/, ['homehero', 'search:plain', 'cards:4', 'rows:4'], 'is-home'],
        [/^\/chat\/?$/, ['chatbar', 'chatbox', 'chatinput'], 'is-chat'],
        [/^\/(?:auth\/(?:login|signup)|admin\/login)\/?$/, ['login'], 'is-auth'],
        [/^\/search\/?$/, ['search', 'text:4']],
        [/^\/games\/?$/, ['hero:2', 'grid:4'], 'is-wide'],
    ];
    function el(tag, className, parent) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (parent) parent.appendChild(node);
        return node;
    }
    function lines(parent, n, last) {
        for (var i = 0; i < n; i++) el('span', 'sk-line' + (i === n - 1 && last !== false ? ' is-short' : ''), parent);
    }
    var BLOCKS = {
        bar: function(root) { el('span', 'sk-line is-crumb', el('div', 'sk-bar', root)); },
        tabs: function(root, n) {
            var row = el('div', 'sk-tabs', root);
            row.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
            for (var i = 0; i < n; i++) el('span', 'sk-line is-crumb', el('div', '', row));
        },
        search: function(root, kind) { el('div', 'sk-search' + (kind === 'plain' ? ' sk-search-plain' : ''), root); },
        facets: function(root, n) { var row = el('div', 'sk-facets' + (n < 3 ? ' is-few' : ''), root); for (var i = 0; i < n; i++) el('div', 'sk-facet', row); },
        chips: function(root, n) { var row = el('div', 'sk-chips', root); for (var i = 0; i < n; i++) el('div', 'sk-chip', row); },
        rows: function(root, n) {
            var box = el('div', 'sk-box sk-rows', root);
            el('span', 'sk-line is-label', el('div', 'sk-row', box));
            for (var i = 0; i < n; i++) el('span', 'sk-line is-title', el('div', 'sk-row', box));
        },
        posts: function(root, n) {
            for (var i = 0; i < n; i++) {
                var item = el('div', 'sk-postcard', root);
                el('span', 'sk-line is-title', item);
                el('span', 'sk-line is-label', item);
                lines(item, 3);
                lines(el('div', 'sk-tags', item), 3, false);
            }
        },
        byline: function(root) { el('span', 'sk-line is-byline', root); },
        tiles: function(root, n) {
            var box = el('div', 'sk-box sk-tiles', root);
            el('span', 'sk-line is-head', box);
            var grid = el('div', 'sk-tile-grid', box);
            for (var i = 0; i < n; i++) lines(el('div', 'sk-tile', grid), 3);
        },
        cards: function(root, n) {
            var list = el('div', 'sk-cards', root);
            for (var i = 0; i < n; i++) {
                var card = el('div', 'sk-box sk-card', list);
                el('span', 'sk-line is-label', card);
                el('span', 'sk-line is-title', card);
                lines(card, 2);
            }
        },
        hero: function(root, arg) {
            var box = el('div', 'sk-box sk-hero', root);
            var head = el('div', 'sk-hero-head', box);
            if (arg === 'icon') el('div', 'sk-icon', head);
            var count = typeof arg === 'number' ? arg : 5;
            var names = el('div', 'sk-hero-names', head);
            el('span', 'sk-line is-label', names);
            el('span', 'sk-line is-big', names);
            el('span', 'sk-line is-sub', names);
            lines(box, count);
        },
        titlebox: function(root) {
            var box = el('div', 'sk-box sk-titlebox', root);
            el('span', 'sk-line is-big', el('div', 'sk-titlebox-head', box));
            lines(el('div', 'sk-titlebox-meta', box), 2);
        },
        quote: function(root) { lines(el('div', 'sk-quote', root), 5); },
        section: function(root, n) { var sec = el('div', 'sk-section', root); el('span', 'sk-line is-head', sec); lines(sec, n); },
        text: function(root, n) { lines(el('div', 'sk-text', root), n); },
        // 메인: 상자에 붙은 초상과 한 줄 문구.
        homehero: function(root) {
            var box = el('div', 'sk-box sk-homehero', root);
            el('div', 'sk-portrait', box);
            el('span', 'sk-line is-big', box);
        },
        // 두 칸 카드 격자(계보 목록, 게임).
        grid: function(root, n) {
            var grid = el('div', 'sk-grid', root);
            for (var i = 0; i < n; i++) {
                var card = el('div', 'sk-box', grid);
                el('span', 'sk-line is-label', card);
                el('span', 'sk-line is-title', card);
                lines(card, 3);
            }
        },
        // 지도·계보 그림처럼 화면을 크게 차지하는 상자 하나.
        panel: function(root) { el('div', 'sk-box sk-panel', root); },
        // 로그인·가입: 가운데 좁은 상자에 제목, 입력 칸 둘, 버튼 둘.
        login: function(root) {
            var box = el('div', 'sk-box sk-login', root);
            el('span', 'sk-line is-big', box);
            for (var i = 0; i < 4; i++) el('div', 'sk-field', box);
        },
        // 채팅: 오른쪽에 조작 단추가 있는 윗줄, 대화 상자, 입력 줄.
        chatbar: function(root) {
            var bar = el('div', 'sk-chatbar', root);
            for (var i = 0; i < 3; i++) el('div', 'sk-field', bar);
        },
        chatbox: function(root) { lines(el('div', 'sk-chatbox', root), 3); },
        chatinput: function(root) { el('div', 'sk-field sk-chatinput', root); },
        post: function(root) {
            var box = el('div', 'sk-box sk-post', root);
            el('span', 'sk-line is-big', box);
            el('span', 'sk-line is-label', box);
            el('span', 'sk-line is-head', box);
            lines(box, 6);
        },
    };
    function skeleton(url) {
        var path = url ? url.pathname.replace(/^\/en(?=\/)/, '') : '';
        var shape = null;
        for (var i = 0; i < SHAPES.length && !shape; i++) if (SHAPES[i][0].test(path)) shape = SHAPES[i];
        if (!shape) {
            var plain = window.siteLoading.bars(7, { head: true });
            plain.classList.add('sk-page');
            return plain;
        }
        var root = el('div', 'sk-page' + (shape[2] ? ' ' + shape[2] : ''));
        root.setAttribute('aria-hidden', 'true');
        shape[1].forEach(function(spec) {
            var parts = spec.split(':');
            BLOCKS[parts[0]](root, /^\d+$/.test(parts[1] || '') ? Number(parts[1]) : parts[1]);
        });
        return root;
    }

    function clear() {
        clearTimeout(timer); clearTimeout(giveUp);
        timer = giveUp = null;
        if (cover) { cover.remove(); cover = null; }
    }
    function show(url) {
        clear();
        // The next page opens at its top, under the site header. The cover
        // draws that header first (a still copy) so the frame lands where the
        // page will, without scrolling this page (Back returns to its place).
        cover = document.createElement('div');
        cover.className = 'site-nav-wait';
        document.querySelectorAll('.home-toolbar, .site-nav').forEach(function(part) {
            var copy = part.cloneNode(true);
            copy.removeAttribute('id');
            copy.querySelectorAll('[id]').forEach(function(node) { node.removeAttribute('id'); });
            copy.setAttribute('aria-hidden', 'true');
            copy.setAttribute('inert', '');
            copy.classList.add('is-copy');
            cover.appendChild(copy);
        });
        cover.appendChild(skeleton(url));
        var status = el('p', 'visually-hidden', cover);
        status.setAttribute('role', 'status');
        status.textContent = document.documentElement.lang === 'en' ? 'Loading the page…' : '페이지를 불러오는 중…';
        document.body.appendChild(cover);
        // A stopped or refused navigation leaves this page in place.
        giveUp = setTimeout(clear, 20000);
    }
    function pageLink(event) {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
        var link = event.target.closest && event.target.closest('a[href]');
        if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return false;
        var url = new URL(link.href, location.href);
        if (url.origin !== location.origin || FILE.test(url.pathname)) return false;
        // The same page with only a new #fragment scrolls; it does not load.
        if (url.pathname === location.pathname && url.search === location.search && url.hash) return false;
        return true;
    }
    document.addEventListener('click', function(event) {
        if (!pageLink(event)) return;
        var url = new URL(event.target.closest('a[href]').href, location.href);
        setTimeout(function() {
            if (event.defaultPrevented) return;
            clearTimeout(timer);
            timer = setTimeout(function() { show(url); }, 300);
        }, 0);
    });
    window.addEventListener('pageshow', clear);
    window.siteLoading.navigating = function(href) {
        var url = href ? new URL(href, location.href) : null;
        clearTimeout(timer);
        timer = setTimeout(function() { show(url); }, 300);
    };
})();

// People filter links with more than one condition (a card's affiliation
// badge, a person's activity rows): a Cloudflare rule challenges such URLs
// unless the people explorer's fetch marks them (X-Commu-Swap), so a click
// goes through that fetch — in place on the explorer, and from other pages
// by opening the explorer with a #filter= handoff it fetches on load.
(function() {
    var PEOPLE = /^(\/en)?\/commulingo\/people\/?$/;
    function filterUrl(event) {
        var link = event.target.closest && event.target.closest('a[href]');
        if (!link || link.target) return null;
        var url = new URL(link.href, location.href);
        if (url.origin !== location.origin || !PEOPLE.test(url.pathname) || url.search.indexOf('&') < 0 || url.hash) return null;
        return url;
    }
    function handoff(url) { return url.pathname + '#filter=' + encodeURIComponent(url.search.slice(1)); }
    document.addEventListener('click', function(event) {
        if (event.defaultPrevented || event.button !== 0 || event.altKey) return;
        var url = filterUrl(event);
        if (!url) return;
        var modified = event.metaKey || event.ctrlKey || event.shiftKey;
        // The explorer swaps its own facet and pager links; it takes the rest.
        if (!modified && window.__commuPeopleSwap) {
            if (window.__commuPeopleSwap(url.href, event.target.closest('a'))) event.preventDefault();
            return;
        }
        event.preventDefault();
        if (modified) window.open(handoff(url), '_blank', 'noopener');
        else {
            window.siteLoading.navigating(url.href);
            location.href = handoff(url);
        }
    }, true);
    document.addEventListener('auxclick', function(event) {
        var url = event.button === 1 && filterUrl(event);
        if (!url) return;
        event.preventDefault();
        window.open(handoff(url), '_blank', 'noopener');
    }, true);
})();

// Drag to scroll with a mouse: maps, the genealogy chart and the war boards.
// A touch screen pans these boxes natively; a mouse had only the scrollbars,
// which sit at the far edge of a tall drawing or are hidden altogether.
// `data-drag-scroll` marks a box that scrolls; the value "page-y" hands the
// vertical part of the drag to the page for a box that only scrolls sideways.
// The battle grid of the war games is rebuilt on every render, so it is named
// here by class instead. A press that moves less than 5px stays a click.
(function() {
    var SELECTOR = '[data-drag-scroll], .cw-grid-scroll';
    var drag = null;
    var suppressClick = false;
    function scrollsOn(box, axis) {
        var style = window.getComputedStyle(box);
        var mode = axis === 'x' ? style.overflowX : style.overflowY;
        if (mode !== 'auto' && mode !== 'scroll') return false;
        return axis === 'x' ? box.scrollWidth > box.clientWidth + 1 : box.scrollHeight > box.clientHeight + 1;
    }
    document.addEventListener('pointerdown', function(event) {
        suppressClick = false;
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        var target = event.target;
        if (!target || !target.closest || target.closest('input, textarea, select, [contenteditable]')) return;
        var box = target.closest(SELECTOR);
        if (!box) return;
        var pageY = box.getAttribute('data-drag-scroll') === 'page-y';
        var x = scrollsOn(box, 'x');
        var y = scrollsOn(box, 'y');
        if (!x && !y) return;
        drag = { box: box, x: event.clientX, y: event.clientY, moved: false, boxY: y, pageY: pageY && !y };
    }, true);
    window.addEventListener('pointermove', function(event) {
        if (!drag) return;
        var dx = event.clientX - drag.x;
        var dy = event.clientY - drag.y;
        if (!drag.moved) {
            if (Math.abs(dx) + Math.abs(dy) < 5) return;
            drag.moved = true;
            drag.box.classList.add('is-dragging');
            if (window.getSelection) { var selection = window.getSelection(); if (selection && selection.removeAllRanges) selection.removeAllRanges(); }
        }
        drag.box.scrollLeft -= dx;
        if (drag.boxY) drag.box.scrollTop -= dy;
        else if (drag.pageY) window.scrollBy(0, -dy);
        drag.x = event.clientX;
        drag.y = event.clientY;
        event.preventDefault();
    });
    function end() {
        if (!drag) return;
        suppressClick = drag.moved;
        drag.box.classList.remove('is-dragging');
        drag = null;
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // A link or image under the pointer would otherwise start a native drag.
    document.addEventListener('dragstart', function(event) {
        if (drag) event.preventDefault();
    });
    // The click that ends a drag must not act on what lies under it.
    document.addEventListener('click', function(event) {
        if (!suppressClick) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
    }, true);
})();

// The CommuLingo service worker keeps opened pages for offline reading
// (commulingo-sw.js, cache 'commulingo-pages-v1'), and a signed-in page shows
// the account's name. The kept pages go when the account changes: before a
// logout form is sent, and whenever a login or signup page opens.
(function() {
    function dropKeptPages() {
        try {
            if (!window.caches) return Promise.resolve();
            return window.caches.delete('commulingo-pages-v1').catch(function() {});
        } catch (_error) {
            return Promise.resolve();
        }
    }
    if (/^\/(?:en\/)?(?:auth|admin)\/(?:login|signup)\/?$/.test(window.location.pathname)) dropKeptPages();
    document.addEventListener('submit', function(event) {
        var form = event.target;
        if (!form || !form.getAttribute || !/\/logout$/.test(form.getAttribute('action') || '')) return;
        event.preventDefault();
        var sent = false;
        var send = function() {
            if (sent) return;
            sent = true;
            form.submit();
        };
        // Never hold the logout itself on the cache.
        setTimeout(send, 1000);
        dropKeptPages().then(send);
    });
})();

// [data-stop-click]: a link inside a clickable card or row that only opens its
// own address. The click does not reach the handlers on the document (the
// card's own, the link previews). It was an inline onclick, which the CSP
// refuses; one listener here also covers cards fetched later.
document.addEventListener('click', function(event) {
    if (event.target && event.target.closest && event.target.closest('[data-stop-click]')) event.stopPropagation();
}, true);
