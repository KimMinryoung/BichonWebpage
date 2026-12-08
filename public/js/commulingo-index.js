(function() {
    function revealUpdates() {
        if (window.location.hash !== '#updates') return;
        var updates = document.getElementById('updates');
        if (updates) updates.open = true;
    }
    revealUpdates();
    window.addEventListener('hashchange', revealUpdates);

    // Also enforce one open category in browsers without details[name] support.
    var updateGroups = document.querySelectorAll('.commu-updates-group');
    updateGroups.forEach(function(group) {
        group.addEventListener('toggle', function() {
            if (!group.open) return;
            updateGroups.forEach(function(other) {
                if (other !== group) other.open = false;
            });
        });
    });

    var strings = window.COMMULINGO_STRINGS || {};
    var shell = document.querySelector('.commulingo-shell');
    var lang = shell ? shell.getAttribute('data-lang') : 'ko';
    var common = window.__commuCommon;
    var escapeHtml = common.escapeHtml;
    var text = common.textIn(lang);
    var raw = document.getElementById('commulingo-books');
    if (!raw) return;

    var data = JSON.parse(raw.textContent);
    var books = (data.collections || []).slice().sort(function(a, b) {
        return (a.volumeNumber || 0) - (b.volumeNumber || 0);
    });
    var lastKey = 'commulingo-last-v1';
    var progress = common.loadProgress();

    var els = {
        list: document.getElementById('commuBookList'),
        total: document.getElementById('commuProgressText'),
        totalBar: document.getElementById('commuProgressBar'),
        resume: document.getElementById('commuResume')
    };

    function loadLast() {
        try {
            return JSON.parse(localStorage.getItem(lastKey) || 'null');
        } catch (err) {
            return null;
        }
    }

    function syncServerProgress() {
        return fetch('/commulingo/progress', { credentials: 'same-origin' })
            .then(function(res) { return res.ok ? res.json() : null; })
            .then(function(payload) {
                if (!payload) return false;
                // Records of a previous account are removed by settleOwner
                // when another one signs in; repaint without them.
                var Schedule = window.CommuLingoSchedule;
                var dropped = Schedule && Schedule.settleOwner ? Schedule.settleOwner(payload) : false;
                if (dropped) progress = {};
                if (!payload.authenticated) return dropped;
                return common.mergeProgressRows(progress, payload.progress) || dropped;
            })
            .catch(function() { return false; });
    }

    function bookStats(book) {
        var ids = book.lessonIds || [];
        var completed = ids.filter(function(id) {
            return progress[id] && progress[id].completed;
        }).length;
        return {
            completed: completed,
            total: ids.length,
            percent: Math.round((completed / (ids.length || 1)) * 100)
        };
    }

    function render() {
        renderResume();
        var allIds = [];
        books.forEach(function(book) {
            (book.lessonIds || []).forEach(function(id) { allIds.push(id); });
        });
        var done = allIds.filter(function(id) { return progress[id] && progress[id].completed; }).length;
        var percent = Math.round((done / (allIds.length || 1)) * 100);
        if (els.total) els.total.textContent = percent + '%';
        if (els.totalBar) els.totalBar.value = percent;

        books.forEach(function(book) {
            if (book.format === 'decision-history' || book.format === 'concept-graph') return;
            var card = Array.from(els.list.querySelectorAll('[data-book-id]')).find(function(node) {
                return node.getAttribute('data-book-id') === book.id;
            });
            if (!card) return;
            var stats = bookStats(book);
            // The row shows progress only once the course is started.
            card.classList.toggle('is-started', stats.completed > 0);
            card.querySelector('.commu-book-progress-label').textContent = stats.completed ? ' · ' + stats.percent + '%' : '';
            card.setAttribute('aria-label', text(book.title) + (stats.completed
                ? ', ' + (strings.progress || '진도') + ' ' + stats.percent + '% (' + stats.completed + ' / ' + stats.total + ')'
                : ''));
            card.querySelector('.commu-book-progress-track > span').style.width = stats.percent + '%';
        });
    }

    function renderResume() {
        if (!els.resume) return;
        var last = loadLast();
        var book = last && books.filter(function(b) { return b.id === last.collectionId; })[0];
        if (!last || !book) {
            els.resume.classList.add('is-hidden');
            return;
        }
        var hash = last.lessonId ? '#lesson=' + encodeURIComponent(last.lessonId) : '';
        els.resume.setAttribute('href', '/commulingo/book/' + encodeURIComponent(last.collectionId) + hash);
        var chapter = last.chapterTitle ? text(book.title) + ' · ' + last.chapterTitle : text(book.title);
        els.resume.innerHTML = [
            '<span class="commu-resume-label">' + escapeHtml(strings.continueLearning || '이어서 학습하기') + '</span>',
            '<span class="commu-resume-target">' + escapeHtml(chapter) + '</span>'
        ].join('');
        els.resume.classList.remove('is-hidden');
    }

    // Enhance server-rendered cards with local progress, then merge server progress.
    render();
    syncServerProgress().then(function(changed) {
        if (changed) render();
    });
})();
