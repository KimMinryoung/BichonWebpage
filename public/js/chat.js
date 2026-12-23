(function () {
    var API_URL = document.querySelector('meta[name="api-url"]').content;

    // views/public/chat.ejs writes strings.chat (config/strings.js) here in
    // the page language.
    var STRINGS = {};
    try {
        STRINGS = JSON.parse(document.getElementById('chatStrings').textContent) || {};
    } catch (e) {}
    function fill(template, values) {
        return String(template || '').replace(/\{(\w+)\}/g, function (m, key) {
            return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : m;
        });
    }

    var chatBox = document.getElementById('chatBox');
    var chatForm = document.getElementById('chatForm');
    var chatInput = document.getElementById('chatInput');
    var chatSend = document.getElementById('chatSend');
    var chatJump = document.getElementById('chatJump');

    // Follow the newest message only while the reader is at the bottom: one
    // who scrolls up to reread stays put while an answer streams in, and gets
    // a button back down. Scripted scrolls only ever move down, so a move up
    // is the reader's own; content that shrinks clamps the box to its bottom,
    // which counts as being there.
    var followLatest = true;
    var lastScrollTop = 0;
    function atBottom() {
        return chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 48;
    }
    function updateJump() {
        if (chatJump) chatJump.hidden = followLatest || inHistoryMode || !chatBox.firstChild;
    }
    // force: the reader just acted (sent a message, opened a conversation).
    function scrollToLatest(force) {
        if (force) followLatest = true;
        if (followLatest) chatBox.scrollTop = chatBox.scrollHeight;
        updateJump();
    }
    chatBox.addEventListener('scroll', function () {
        if (atBottom()) followLatest = true;
        else if (chatBox.scrollTop < lastScrollTop) followLatest = false;
        lastScrollTop = chatBox.scrollTop;
        updateJump();
    }, { passive: true });
    // The box itself shrinks under a following reader too: the feedback bar
    // appearing after an answer, a taller input, the mobile keyboard.
    if (window.ResizeObserver) {
        new ResizeObserver(function () {
            if (followLatest) chatBox.scrollTop = chatBox.scrollHeight;
        }).observe(chatBox);
    }
    if (chatJump) {
        chatJump.addEventListener('click', function () {
            followLatest = true;
            var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: still ? 'auto' : 'smooth' });
            updateJump();
        });
    }
    var chatInputCount = document.getElementById('chatInputCount');
    // The API rejects longer messages (422); the textarea's maxlength stops
    // typing and truncates pastes at the same limit.
    var INPUT_MAX = 8000;
    var INPUT_COUNT_FROM = 5000;
    var feedbackBar = document.getElementById('chatFeedbackBar');
    var feedbackToggle = document.getElementById('feedbackToggle');
    var feedbackTone = document.getElementById('feedbackTone');
    var feedbackNote = document.getElementById('feedbackNote');
    var feedbackSave = document.getElementById('feedbackSave');
    var feedbackRegenerate = document.getElementById('feedbackRegenerate');
    var feedbackStatus = document.getElementById('feedbackStatus');
    var activeFeedbackTarget = null; // { messageId, sourceMessage, aiDiv }
    var busy = false;
    var activeStop = null; // AbortController of the answer streaming now
    var originalTitle = document.title;
    var hiddenDuringRequest = false;
    var streamDied = false;
    var recovering = false;
    var recoveryContext = null; // { message, errorDiv } — set in catch, read by visibilitychange

    // Web storage can throw, even on property access (blocked site data,
    // private mode, quota). Chat must keep working then, only without
    // remembering anything past this page.
    function storageArea(name) {
        try { return window[name] || null; } catch (e) { return null; }
    }
    var localStore = storageArea('localStorage');
    var tabStore = storageArea('sessionStorage');
    function storedValue(store, key) {
        try { return store ? store.getItem(key) : null; } catch (e) { return null; }
    }
    function storeValue(store, key, value) {
        try {
            if (!store) return;
            if (value === null) store.removeItem(key);
            else store.setItem(key, value);
        } catch (e) {}
    }

    // 탭별 고유 세션 ID — 새로고침해도 유지되지만, 마지막 메시지 후
    // 6시간이 지난 탭 세션은 새 세션으로 시작한다. 모바일 브라우저는 탭을
    // 며칠씩 복원하므로, 이 컷오프가 없으면 옛 대화 하나에 계속 이어붙는다.
    var SESSION_STALE_MS = 6 * 60 * 60 * 1000;
    var sessionId = storedValue(tabStore, 'chatSessionId');
    var lastMsgAt = parseInt(storedValue(tabStore, 'chatLastMsgAt') || '0', 10);
    if (sessionId && lastMsgAt && (Date.now() - lastMsgAt) > SESSION_STALE_MS) {
        sessionId = null;
    }
    if (!sessionId) {
        sessionId = 'tab-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
        storeValue(tabStore, 'chatSessionId', sessionId);
        storeValue(tabStore, 'chatLastMsgAt', null);
    }
    function touchSessionActivity() {
        storeValue(tabStore, 'chatLastMsgAt', String(Date.now()));
    }

    // UUID 생성 — crypto.randomUUID()는 secure context(https/localhost)에서만
    // 존재한다. http로 접속하는 개발 인스턴스에서도 동작하도록 폴백을 둔다.
    function randomUuid() {
        if (window.crypto && typeof crypto.randomUUID === 'function') {
            return crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            var r = (Math.random() * 16) | 0;
            var v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
    }

    // 고유 사용자 ID — localStorage에 영구 저장 (서버 재시작 후에도 유지, 탭 간 공유).
    // 저장할 수 없으면 이번 방문에만 쓰는 ID가 된다.
    function getUserId() {
        var stored = storedValue(localStore, 'cl_user_id');
        if (stored) return stored;
        var uid = randomUuid();
        storeValue(localStore, 'cl_user_id', uid);
        return uid;
    }
    var userId = getUserId();

    // 선택된 대화 상대(페르소나) — localStorage에 영구 저장. 서버 /personas가
    // 카탈로그를 제공하며, 선택지가 2개 이상일 때만 셀렉터를 노출한다.
    var DEFAULT_PERSONA = 'cyber-lenin';
    var selectedPersona = storedValue(localStore, 'cl_persona') || DEFAULT_PERSONA;
    var personaSelector = document.getElementById('personaSelector');
    var pageLang = (document.documentElement.getAttribute('lang') || 'ko').toLowerCase();
    var PERSONA_LABELS_EN = {
        'cyber-lenin': 'Cyber-Lenin',
        'gramsci': 'Antonio Gramsci',
        'yezhov': 'Nikolai Yezhov',
        'bichon': 'Bichon',
        'default': 'Cyber-Lenin'
    };
    var PERSONA_DISPLAY_LABELS_EN = {
        '사이버-레닌': 'Cyber-Lenin',
        '안토니오 그람시': 'Antonio Gramsci',
        '니콜라이 예조프': 'Nikolai Yezhov',
        '비숑': 'Bichon'
    };

    // The empty-state hint names whoever the reader picked, so it has to be
    // rendered here rather than baked into the template: the choice lives in
    // localStorage and the server never sees it.
    var personaCatalog = {};

    // 과/와 follows the final consonant of the name: 레닌 ends in ㄴ so it is
    // 사이버-레닌과, while 시 and 프 end in a vowel, giving 안토니오 그람시와 and
    // 니콜라이 예조프와. A name ending in a Latin letter or digit takes 과, which
    // is how Korean reads them. Mirrors withPersona in config/strings.js.
    function objectParticle(name) {
        var last = String(name || '').trim().slice(-1);
        var code = last.charCodeAt(0);
        if (code >= 0xac00 && code <= 0xd7a3) {
            return ((code - 0xac00) % 28) === 0 ? '와' : '과';
        }
        return '과';
    }

    function renderEmptyHint() {
        if (!chatBox) return;
        var template = chatBox.getAttribute('data-empty-hint-template');
        if (!template) return;
        var name = personaLabel(personaCatalog[selectedPersona]) || personaLabel(personaCatalog[DEFAULT_PERSONA]);
        if (!name) return;
        chatBox.setAttribute(
            'data-empty-hint',
            template.replace(/\{name\}/g, name).replace(/\{과\}/g, objectParticle(name))
        );
    }

    function personaLabel(persona) {
        var id = persona && persona.id;
        if (pageLang.indexOf('en') === 0 && id && PERSONA_LABELS_EN[id]) {
            return PERSONA_LABELS_EN[id];
        }
        if (pageLang.indexOf('en') === 0 && persona && PERSONA_DISPLAY_LABELS_EN[persona.display_name]) {
            return PERSONA_DISPLAY_LABELS_EN[persona.display_name];
        }
        return (persona && persona.display_name) || id || '';
    }

    // 관리자 전용 페르소나는 별도의 키 입력 없이, Passkey로 로그인한 관리자 세션을
    // 프론트 프록시가 서버사이드에서 인증해 잠금 해제한다(브라우저에 키 노출 없음).

    async function initPersonas() {
        if (!personaSelector) return;
        try {
            var res = await fetch(API_URL + '/personas');
            if (!res.ok) return;
            var data = await res.json();
            var personas = (data && data.personas) || [];
            personas.forEach(function (p) { personaCatalog[p.id] = p; });
            // The hint names the chosen persona whether or not the selector is
            // shown, so this runs before the single-persona early return.
            renderEmptyHint();
            if (personas.length < 2) return; // 선택지가 하나면 숨김 유지
            var ids = personas.map(function (p) { return p.id; });
            // 저장된 선택이 더 이상 유효하지 않으면 서버 기본값으로 보정
            if (ids.indexOf(selectedPersona) === -1) {
                selectedPersona = (data.default && ids.indexOf(data.default) !== -1) ? data.default : ids[0];
                storeValue(localStore, 'cl_persona', selectedPersona);
            }
            personaSelector.innerHTML = '';
            personas.forEach(function (p) {
                var opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = personaLabel(p);
                if (p.description) opt.title = p.description;
                if (p.id === selectedPersona) opt.selected = true;
                personaSelector.appendChild(opt);
            });
            personaSelector.hidden = false;
            personaSelector.addEventListener('change', function () {
                // 응답 처리 중에는 전환 금지 — 선택을 되돌린다.
                if (busy) { personaSelector.value = selectedPersona; return; }
                if (personaSelector.value === selectedPersona) return;
                selectedPersona = personaSelector.value;
                storeValue(localStore, 'cl_persona', selectedPersona);
                renderEmptyHint();
                // 페르소나별 히스토리는 분리되므로 새 세션으로 시작한다.
                startNewSession();
            });
        } catch (err) {
            console.error('persona load error:', err);
        }
    }
    initPersonas();

    // Render a connection-drop error in `errDiv` with an inline "다시 보내기" button.
    // Clicking the button re-fires the form submission with the lost message,
    // preserving any draft the user has typed since the failure.
    function showRetryError(errDiv, mainText, retryMessage) {
        errDiv.innerHTML = '';
        errDiv.classList.add('chat-message-error');

        var span = document.createElement('span');
        span.textContent = mainText + ' ';
        errDiv.appendChild(span);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-small chat-retry-btn';
        btn.style.marginLeft = '8px';
        btn.textContent = STRINGS.retry;
        btn.addEventListener('click', function () {
            if (busy) return;
            var draft = chatInput.value;
            chatInput.value = retryMessage;
            resizeChatInput();
            // requestSubmit dispatches the submit event synchronously; the handler
            // reads chatInput.value and clears it before awaiting, so we can safely
            // restore the user's draft right after.
            chatForm.requestSubmit();
            if (draft) {
                chatInput.value = draft;
                resizeChatInput();
                updateInputCount();
            }
        });
        errDiv.appendChild(btn);
    }

    // Recovery: poll /history after a background connection drop to find the completed answer
    async function tryRecoverFromHistory(msg, errDiv, logDiv, startedAt) {
        if (recovering) return;
        recovering = true;
        errDiv.textContent = STRINGS.recovering;

        // The API owns generation after an SSE drop, so allow enough time for
        // multi-round tool work (notably vector searches) to finish and save.
        var delays = [2000, 4000, 8000, 15000, 30000, 45000, 60000];
        for (var i = 0; i < delays.length; i++) {
            await new Promise(function (resolve) { setTimeout(resolve, delays[i]); });
            try {
                var res = await fetch(
                    API_URL + '/history?fingerprint=' + encodeURIComponent(userId) +
                    '&session_id=' + encodeURIComponent(sessionId) +
                    '&persona=' + encodeURIComponent(selectedPersona) +
                    '&limit=10'
                );
                if (!res.ok) continue;
                var data = await res.json();
                var history = data.history || [];
                for (var j = 0; j < history.length; j++) {
                    var savedAt = Date.parse(history[j].created_at || '') || 0;
                    if (history[j].user_query === msg && (!startedAt || savedAt >= startedAt - 5000)) {
                        errDiv.remove();
                        if (logDiv) logDiv.remove();
                        var recoveredAi = appendMessage(history[j].bot_answer, 'chat-message-ai');
                        decorateCopyable(recoveredAi, history[j].bot_answer);
                        linkCommuLingoMentions(aiBody(recoveredAi));
                        decorateDeletableMessage(recoveredAi, history[j].message_id, 'assistant');
                        var pendingUsers = chatBox.querySelectorAll('.chat-message-user:not(.chat-message-deletable)');
                        if (pendingUsers.length) {
                            decorateDeletableMessage(pendingUsers[pendingUsers.length - 1], history[j].message_id, 'user');
                        }
                        scrollToLatest();
                        if (document.visibilityState === 'hidden') {
                            document.title = fill(STRINGS.answerArrived, { title: originalTitle });
                        }
                        streamDied = false;
                        recoveryContext = null;
                        recovering = false;
                        return;
                    }
                }
            } catch (e) { /* network error during poll — try again */ }
        }

        // All attempts failed — the answer was never saved (server died mid-generation
        // before _log_chat ran). Surface that truthfully and offer a one-click resend.
        showRetryError(errDiv, STRINGS.notSaved, msg);
        recoveryContext = null;
        recovering = false;
    }

    // Page Visibility API: notify via title when answer arrives while hidden; scroll on return
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') {
            if (busy) hiddenDuringRequest = true;
        } else {
            document.title = originalTitle;
            scrollToLatest();
            // If stream died while we were away, try to recover the answer from history
            if (streamDied && hiddenDuringRequest && recoveryContext) {
                tryRecoverFromHistory(
                    recoveryContext.message,
                    recoveryContext.errorDiv,
                    recoveryContext.logDiv,
                    recoveryContext.startedAt
                );
            }
        }
    });

    var inHistoryMode = false;
    // 기록 목록을 여는 동안 치워 둔, 보고 있던 대화의 노드들.
    var heldTurns = null;
    var originalPlaceholder = chatInput.placeholder;

    function resizeChatInput() {
        if (!chatInput) return;
        var viewport = window.visualViewport || window;
        var viewportHeight = viewport.height || window.innerHeight || 0;
        var isSmallScreen = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
        var computed = window.getComputedStyle(chatInput);
        var minHeight = parseFloat(computed.minHeight) || 44;
        var cssMaxHeight = parseFloat(computed.maxHeight) || 160;
        var viewportMax = viewportHeight ? Math.floor(viewportHeight * (isSmallScreen ? 0.24 : 0.32)) : cssMaxHeight;
        var maxHeight = Math.max(minHeight, Math.min(cssMaxHeight, viewportMax));

        chatInput.style.height = 'auto';
        var nextHeight = Math.max(minHeight, Math.min(chatInput.scrollHeight, maxHeight));
        chatInput.style.height = nextHeight + 'px';
        chatInput.style.overflowY = chatInput.scrollHeight > maxHeight ? 'auto' : 'hidden';
    }

    function updateInputCount() {
        if (!chatInputCount) return;
        var length = chatInput.value.length;
        if (length < INPUT_COUNT_FROM) {
            chatInputCount.hidden = true;
            return;
        }
        var atLimit = length >= INPUT_MAX;
        chatInputCount.hidden = false;
        chatInputCount.classList.toggle('at-limit', atLimit);
        chatInputCount.textContent = length.toLocaleString() + ' / ' + INPUT_MAX.toLocaleString()
            + (atLimit ? ' · ' + STRINGS.inputLimit.replace('{max}', INPUT_MAX.toLocaleString()) : '');
    }

    var pageLocale = pageLang.indexOf('en') === 0 ? 'en-US' : 'ko-KR';
    var relativeTime = window.Intl && Intl.RelativeTimeFormat
        ? new Intl.RelativeTimeFormat(pageLocale, { numeric: 'auto' }) : null;

    function formatRelative(iso) {
        if (!iso) return '';
        try {
            var d = new Date(iso);
            var diff = (Date.now() - d.getTime()) / 1000;
            if (diff < 60) return STRINGS.justNow;
            var units = [[3600, 60, 'minute'], [86400, 3600, 'hour'], [604800, 86400, 'day']];
            for (var i = 0; i < units.length; i++) {
                if (diff < units[i][0]) {
                    var n = Math.floor(diff / units[i][1]);
                    return relativeTime ? relativeTime.format(-n, units[i][2]) : d.toLocaleDateString(pageLocale);
                }
            }
            return d.toLocaleDateString(pageLocale);
        } catch { return ''; }
    }

    function renderSessionTurns(turns) {
        clearFeedbackTarget();
        heldTurns = null;
        chatBox.innerHTML = '';
        for (var i = 0; i < turns.length; i++) {
            var item = turns[i];
            if (item.user_query_active !== false && item.user_query) {
                var userMsg = appendMessage(item.user_query, 'chat-message-user');
                decorateDeletableMessage(userMsg, item.message_id, 'user');
            }
            if (item.bot_answer_active !== false && item.bot_answer) {
                var aiMsg = appendMessage(item.bot_answer, 'chat-message-ai');
                decorateCopyable(aiMsg, item.bot_answer);
                linkCommuLingoMentions(aiBody(aiMsg));
                decorateDeletableMessage(aiMsg, item.message_id, 'assistant');
            }
        }
        scrollToLatest(true);
    }

    async function resumeSession(sid) {
        try {
            var res = await fetch(API_URL + '/history?session_id=' + encodeURIComponent(sid) + '&fingerprint=' + encodeURIComponent(userId) + '&persona=' + encodeURIComponent(selectedPersona) + '&limit=200');
            if (!res.ok) throw new Error('서버 응답 오류');
            var data = await res.json();
            renderSessionTurns(data.history || []);
            sessionId = sid;
            storeValue(tabStore, 'chatSessionId', sid);
            touchSessionActivity();
            exitHistoryMode();
            return true;
        } catch (err) {
            console.error('resume error:', err);
            return false;
        }
    }

    function startNewSession() {
        clearFeedbackTarget();
        sessionId = 'tab-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
        storeValue(tabStore, 'chatSessionId', sessionId);
        storeValue(tabStore, 'chatLastMsgAt', null);
        heldTurns = null;
        chatBox.innerHTML = '';
        exitHistoryMode();
    }

    async function loadSessions() {
        try {
            var res = await fetch(API_URL + '/sessions?fingerprint=' + encodeURIComponent(userId) + '&persona=' + encodeURIComponent(selectedPersona) + '&limit=50');
            if (!res.ok) throw new Error('서버 응답 오류');
            var data = await res.json();
            var sessions = data.sessions || [];

            clearFeedbackTarget();
            // The conversation on screen is set aside, not thrown away:
            // closing the list without picking a session puts it back.
            heldTurns = document.createDocumentFragment();
            while (chatBox.firstChild) heldTurns.appendChild(chatBox.firstChild);
            var container = document.createElement('div');
            container.id = 'historyContainer';
            container.className = 'session-list';

            var sep = document.createElement('div');
            sep.className = 'chat-history-separator';
            sep.textContent = sessions.length > 0 ? STRINGS.historyHeading : STRINGS.historyEmpty;
            container.appendChild(sep);

            for (var i = 0; i < sessions.length; i++) {
                var s = sessions[i];
                var card = document.createElement('button');
                card.type = 'button';
                card.className = 'session-card';
                card.setAttribute('data-session-id', s.session_id);

                var q = document.createElement('div');
                q.className = 'session-card-query';
                q.textContent = s.first_query || STRINGS.historyQuestionDeleted;
                card.appendChild(q);

                var meta = document.createElement('div');
                meta.className = 'session-card-meta';
                meta.textContent = formatRelative(s.last_at) + ' · ' + fill(STRINGS.historyMessages, { n: (s.message_count || 0).toLocaleString(pageLocale) });
                card.appendChild(meta);

                card.addEventListener('click', function (sid) {
                    return function () {
                        resumeSession(sid).then(function (ok) { if (!ok) showHistoryLoadError(); });
                    };
                }(s.session_id));

                container.appendChild(card);
            }

            chatBox.appendChild(container);
            chatBox.scrollTop = 0;
            return true;
        } catch (err) {
            console.error('Sessions load error:', err);
            showHistoryLoadError();
            return false;
        }
    }

    function showHistoryLoadError() {
        var errorNote = document.createElement('div');
        errorNote.className = 'chat-message chat-message-log chat-message-error';
        errorNote.style.textAlign = 'center';
        errorNote.textContent = '⚠️ ' + STRINGS.historyLoadError;
        chatBox.appendChild(errorNote);
        setTimeout(() => errorNote.remove(), 3000);
    }

    function exitHistoryMode() {
        if (!inHistoryMode) return;
        var container = document.getElementById('historyContainer');
        if (container) container.remove();
        if (heldTurns) {
            chatBox.appendChild(heldTurns);
            heldTurns = null;
        }
        setLoading(false);
        scrollToLatest(true);
        historyBtn.classList.remove('btn-primary');
        historyBtn.textContent = historyLabel;
        chatInput.placeholder = originalPlaceholder;
        inHistoryMode = false;
    }

    var newChatBtn = document.getElementById('newChatBtn');
    if (newChatBtn) {
        newChatBtn.addEventListener('click', function () {
            // 응답 처리 중에는 세션 교체 금지. 기록 목록이 떠 있는 동안의 busy는
            // 입력을 잠근 것일 뿐이므로(목록은 응답 중에는 열리지 않는다) 새 채팅은 받는다.
            if (busy && !inHistoryMode) return;
            startNewSession();
            chatInput.focus();
        });
    }

    var historyBtn = document.getElementById('historyBtn');
    var historyLabel = historyBtn ? historyBtn.textContent.trim() : '';
    if (historyBtn) {
        historyBtn.addEventListener('click', async function () {
            if (busy && !inHistoryMode) return; // 응답 처리 중에는 목록을 열지 않는다
            historyBtn.disabled = true;
            if (!inHistoryMode) {
                setLoading(true);
                var success = await loadSessions();
                if (success) {
                    historyBtn.classList.add('btn-primary');
                    historyBtn.textContent = STRINGS.historyClose;
                    chatInput.placeholder = STRINGS.historyPlaceholder;
                    inHistoryMode = true;
                } else {
                    setLoading(false);
                }
            } else {
                exitHistoryMode();
            }
            historyBtn.disabled = false;
        });
    }

    function renderMarkdownInto(container, text) {
        // marked and DOMPurify are separate files (public/js/vendor/); a visitor whose network or
        // blocker drops them still gets the answer, as plain text.
        if (typeof window.marked === 'undefined' || typeof window.DOMPurify === 'undefined') {
            container.textContent = text || '';
            return;
        }
        var dirtyHTML = marked.parse(text || '');
        var cleanHTML = DOMPurify.sanitize(dirtyHTML, {ADD_ATTR: ['target']});
        container.innerHTML = cleanHTML;
        var links = container.querySelectorAll('a');
        links.forEach(function(link) {
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
        });
    }

    // Finished answers get CommuLingo entries linked on first mention. The
    // server applies the site-wide linking policy to the already-sanitized
    // HTML; a body re-rendered since the request (regeneration) keeps its
    // newer content.
    var commuLinkQueue = [];
    var commuLinkScheduled = false;

    function linkCommuLingoMentions(body) {
        if (!body || !window.fetch) return;
        commuLinkQueue.push({ body: body, html: body.innerHTML });
        if (commuLinkScheduled) return;
        commuLinkScheduled = true;
        setTimeout(flushCommuLingoLinks, 0);
    }

    function flushCommuLingoLinks() {
        commuLinkScheduled = false;
        var batch = [];
        var size = 0;
        while (commuLinkQueue.length && batch.length < 40) {
            var next = commuLinkQueue[0];
            if (!next.html || next.html.length > 40000) { commuLinkQueue.shift(); continue; }
            if (batch.length && size + next.html.length > 80000) break;
            size += next.html.length;
            batch.push(commuLinkQueue.shift());
        }
        if (!batch.length) return;
        fetch('/commulingo/chat-links', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-commulingo-chat-links': '1' },
            body: JSON.stringify({
                lang: document.documentElement.lang === 'en' ? 'en' : 'ko',
                items: batch.map(function(item) { return item.html; })
            })
        }).then(function(res) {
            return res.ok ? res.json() : null;
        }).then(function(data) {
            var items = data && data.items;
            if (!Array.isArray(items) || typeof window.DOMPurify === 'undefined') return;
            batch.forEach(function(item, index) {
                if (typeof items[index] !== 'string' || item.body.innerHTML !== item.html) return;
                item.body.innerHTML = DOMPurify.sanitize(items[index], {ADD_ATTR: ['target']});
                item.body.querySelectorAll('a').forEach(function(link) {
                    link.setAttribute('target', '_blank');
                    link.setAttribute('rel', 'noopener noreferrer');
                });
            });
        }).catch(function() {}).then(function() {
            if (commuLinkQueue.length) flushCommuLingoLinks();
        });
    }

    function appendMessage(text, className) {
        var div = document.createElement('div');
        div.className = 'chat-message ' + className;
        var body = document.createElement('div');
        body.className = 'chat-message-body';
        if (className === 'chat-message-ai') {
            renderMarkdownInto(body, text);
        } else {
            body.textContent = text;
        }
        div.appendChild(body);
        chatBox.appendChild(div);
        // The reader's own message brings them back to the bottom.
        scrollToLatest(className === 'chat-message-user');
        return div;
    }

    async function deactivateMessage(messageId, part, div) {
        if (!messageId || busy) return;
        var prompt = part === 'user' ? STRINGS.deleteConfirmUser : STRINGS.deleteConfirmAssistant;
        if (!window.confirm(prompt)) return;
        var button = div.querySelector('.chat-message-delete');
        if (button) button.disabled = true;
        try {
            var res = await fetch(API_URL + '/chat/messages/' + encodeURIComponent(messageId) + '/deactivate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    part: part,
                    fingerprint: userId,
                    session_id: sessionId,
                    persona: selectedPersona
                })
            });
            if (!res.ok) throw new Error(res.statusText);
            if (activeFeedbackTarget && String(activeFeedbackTarget.messageId) === String(messageId)) {
                clearFeedbackTarget();
            }
            div.remove();
        } catch (err) {
            console.error('message delete error:', err);
            if (button) button.disabled = false;
            window.alert(STRINGS.deleteError);
        }
    }

    function decorateDeletableMessage(div, messageId, part) {
        if (!div || !messageId || div.querySelector('.chat-message-delete')) return;
        div.dataset.messageId = String(messageId);
        div.classList.add('chat-message-deletable');
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'chat-message-delete';
        button.textContent = '×';
        button.title = STRINGS.deleteLabel;
        button.setAttribute('aria-label', STRINGS.deleteLabel);
        button.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            deactivateMessage(messageId, part, div);
        });
        div.appendChild(button);
    }

    // A finished answer gets a copy button for its markdown source.
    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
        return new Promise(function (resolve, reject) {
            var area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.className = 'visually-hidden';
            document.body.appendChild(area);
            area.select();
            var ok = false;
            try { ok = document.execCommand('copy'); } catch (e) {}
            area.remove();
            if (ok) resolve(); else reject(new Error('copy failed'));
        });
    }

    function decorateCopyable(aiDiv, text) {
        if (!aiDiv || !text || aiDiv.classList.contains('chat-message-error')) return;
        var button = aiDiv.querySelector('.chat-message-copy');
        if (!button) {
            button = document.createElement('button');
            button.type = 'button';
            button.className = 'chat-message-copy';
            button.textContent = STRINGS.copy;
            button.setAttribute('aria-label', STRINGS.copyLabel);
            button.addEventListener('click', function () {
                var reset = function () { button.textContent = STRINGS.copy; };
                copyText(button._copyText).then(function () {
                    button.textContent = STRINGS.copied;
                }, function () {
                    button.textContent = STRINGS.copyError;
                }).then(function () { setTimeout(reset, 1500); });
            });
            aiDiv.appendChild(button);
        }
        button._copyText = text;
    }

    function aiBody(aiDiv) {
        if (!aiDiv) return null;
        var body = aiDiv.querySelector('.chat-message-body');
        if (!body) {
            body = document.createElement('div');
            body.className = 'chat-message-body';
            while (aiDiv.firstChild) body.appendChild(aiDiv.firstChild);
            aiDiv.appendChild(body);
        }
        return body;
    }

    function createToolStatusMessage() {
        var div = document.createElement('div');
        div.className = 'chat-message chat-message-tool';

        var dot = document.createElement('span');
        dot.className = 'chat-tool-dot';
        dot.setAttribute('aria-hidden', 'true');
        div.appendChild(dot);

        var text = document.createElement('span');
        text.className = 'chat-tool-text';
        div.appendChild(text);

        chatBox.appendChild(div);
        scrollToLatest();
        return div;
    }

    function setToolStatusText(div, text, done) {
        if (!div) return;
        var label = div.querySelector('.chat-tool-text');
        if (label) label.textContent = text;
        div.classList.toggle('chat-message-tool-done', !!done);
        scrollToLatest();
    }

    // While an answer streams the send button stops it. Stopping closes the
    // connection (the proxy then drops its upstream request) and keeps what
    // has arrived; it never starts the dropped-connection recovery.
    var sendLabel = chatSend.textContent.trim();
    function setStoppable(controller) {
        activeStop = controller || null;
        var stopping = Boolean(activeStop);
        chatSend.textContent = stopping ? STRINGS.stop : sendLabel;
        if (stopping) chatSend.setAttribute('aria-label', STRINGS.stopLabel);
        else chatSend.removeAttribute('aria-label');
        chatSend.classList.toggle('btn-primary', !stopping);
        chatSend.classList.toggle('chat-send-stop', stopping);
        chatSend.disabled = stopping ? false : busy;
    }

    function setLoading(on) {
        busy = on;
        // The log region waits while busy, so a screen reader reads the
        // finished answer once instead of every streamed chunk.
        chatBox.setAttribute('aria-busy', on ? 'true' : 'false');
        chatSend.disabled = on;
        chatInput.disabled = on;
        if (personaSelector) personaSelector.disabled = on;
        if (feedbackTone) feedbackTone.disabled = on;
        if (feedbackNote) feedbackNote.disabled = on;
        if (feedbackSave) feedbackSave.disabled = on;
        if (feedbackRegenerate) feedbackRegenerate.disabled = on;
    }

    var TONES = STRINGS.tones || {};
    var TONE_OPTIONS = [['', STRINGS.toneLabel]].concat(Object.keys(TONES).map(function (key) {
        return [key, TONES[key]];
    }));

    async function postFeedback(messageId, toneFeedback, note, statusEl) {
        if (!messageId) return false;
        if (!toneFeedback && !note) {
            if (statusEl) statusEl.textContent = STRINGS.feedbackNote;
            return false;
        }
        if (statusEl) statusEl.textContent = '';
        try {
            var res = await fetch(API_URL + '/chat/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message_id: messageId,
                    session_id: sessionId,
                    fingerprint: userId,
                    persona: selectedPersona,
                    tone_feedback: toneFeedback || null,
                    note: note || ''
                })
            });
            if (!res.ok) throw new Error(res.statusText);
            if (statusEl) statusEl.textContent = STRINGS.feedbackSaved;
            return true;
        } catch (err) {
            console.error('feedback error:', err);
            if (statusEl) statusEl.textContent = STRINGS.feedbackError;
            return false;
        }
    }

    // 피드백 컨트롤은 기본적으로 접혀 있고, 토글 버튼을 눌러야 펼쳐진다.
    function collapseFeedback() {
        if (!feedbackBar) return;
        feedbackBar.classList.add('collapsed');
        if (feedbackToggle) feedbackToggle.setAttribute('aria-expanded', 'false');
    }

    function clearFeedbackTarget() {
        activeFeedbackTarget = null;
        if (feedbackBar) feedbackBar.hidden = true;
        collapseFeedback();
        if (feedbackStatus) feedbackStatus.textContent = '';
        if (feedbackTone) feedbackTone.value = '';
        if (feedbackNote) feedbackNote.value = '';
    }

    function setFeedbackTarget(messageId, sourceMessage, aiDiv) {
        if (!messageId || !feedbackBar) return;
        activeFeedbackTarget = {
            messageId: messageId,
            sourceMessage: sourceMessage || '',
            aiDiv: aiDiv || null
        };
        feedbackBar.hidden = false;
        collapseFeedback();
        if (feedbackStatus) feedbackStatus.textContent = '';
        if (feedbackTone) feedbackTone.value = '';
        if (feedbackNote) feedbackNote.value = '';
    }

    function currentFeedbackTone() {
        return feedbackTone ? (feedbackTone.value || '') : '';
    }

    function currentFeedbackNote() {
        return feedbackNote ? feedbackNote.value.trim() : '';
    }

    if (feedbackTone) {
        TONE_OPTIONS.forEach(function (entry) {
            var opt = document.createElement('option');
            opt.value = entry[0];
            opt.textContent = entry[1];
            feedbackTone.appendChild(opt);
        });
    }

    if (feedbackNote) {
        feedbackNote.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                if (busy || !activeFeedbackTarget) return;
                postFeedback(activeFeedbackTarget.messageId, currentFeedbackTone(), currentFeedbackNote(), feedbackStatus);
            }
        });
    }

    // 모바일: 상단 로고/메뉴 줄을 얇은 바로 접었다 폈다 한다.
    var chatNavToggle = document.getElementById('chatNavToggle');
    var chatPageEl = document.querySelector('.chat-page');
    if (chatNavToggle && chatPageEl) {
        chatNavToggle.addEventListener('click', function () {
            var collapsed = chatPageEl.classList.toggle('nav-collapsed');
            chatNavToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        });
    }

    if (feedbackToggle) {
        feedbackToggle.addEventListener('click', function () {
            var willExpand = feedbackBar.classList.contains('collapsed');
            feedbackBar.classList.toggle('collapsed');
            feedbackToggle.setAttribute('aria-expanded', willExpand ? 'true' : 'false');
            if (willExpand && feedbackNote) feedbackNote.focus();
        });
    }

    if (feedbackSave) {
        feedbackSave.addEventListener('click', function () {
            if (busy || !activeFeedbackTarget) return;
            postFeedback(activeFeedbackTarget.messageId, currentFeedbackTone(), currentFeedbackNote(), feedbackStatus);
        });
    }

    if (feedbackRegenerate) {
        feedbackRegenerate.addEventListener('click', function () {
            if (busy || !activeFeedbackTarget) return;
            var target = activeFeedbackTarget;
            if (target.aiDiv && target.aiDiv.parentNode) {
                target.aiDiv.remove();
            }
            sendChat(target.sourceMessage || STRINGS.regenerate, {
                suppressUserMessage: true,
                regenerateFromId: target.messageId,
                toneFeedback: currentFeedbackTone(),
                feedbackNote: currentFeedbackNote()
            });
        });
    }

    async function sendChat(message, options) {
        options = options || {};
        message = (message || '').trim().slice(0, INPUT_MAX);
        if (!message || busy) return;

        var userDiv = null;
        if (!options.suppressUserMessage) userDiv = appendMessage(message, 'chat-message-user');
        if (options.regenerateFromId) clearFeedbackTarget();
        chatInput.value = '';
        resizeChatInput();
        updateInputCount();
        hiddenDuringRequest = false;
        streamDied = false;
        recovering = false;
        recoveryContext = null;
        setLoading(true);
        var controller = window.AbortController ? new AbortController() : null;
        setStoppable(controller);
        var requestStartedAt = Date.now();

        var logDiv = appendMessage(options.regenerateFromId ? STRINGS.regenerating : STRINGS.thinking, 'chat-message-log');
        var aiDiv = null;
        var streamedText = '';
        var terminalEventReceived = false;
        var serverRunStarted = false;
        var activeRequestId = '';
        var renderScheduled = false;
        var renderTimer = null;
        var toolStatusDiv = null;
        var toolStatusRemoveTimer = null;
        var activeTools = {};

        function clearToolStatus() {
            activeTools = {};
            if (toolStatusRemoveTimer) {
                clearTimeout(toolStatusRemoveTimer);
                toolStatusRemoveTimer = null;
            }
            if (toolStatusDiv) {
                toolStatusDiv.remove();
                toolStatusDiv = null;
            }
        }

        function updateToolStatus(data, done) {
            var key = data.tool_name || data.label || 'tool';
            if (toolStatusRemoveTimer) {
                clearTimeout(toolStatusRemoveTimer);
                toolStatusRemoveTimer = null;
            }
            if (!toolStatusDiv || !toolStatusDiv.parentNode) {
                toolStatusDiv = createToolStatusMessage();
            }

            if (done) {
                delete activeTools[key];
            } else {
                activeTools[key] = data.content || fill(STRINGS.toolActive, { label: data.label || STRINGS.toolDefault });
            }

            var active = Object.keys(activeTools).map(function (name) { return activeTools[name]; });
            if (active.length > 0) {
                setToolStatusText(toolStatusDiv, active.join(' · '), false);
            } else {
                setToolStatusText(toolStatusDiv, data.content || fill(STRINGS.toolDone, { label: data.label || STRINGS.toolDefault }), true);
                toolStatusRemoveTimer = setTimeout(function () {
                    if (Object.keys(activeTools).length === 0 && toolStatusDiv) {
                        toolStatusDiv.remove();
                        toolStatusDiv = null;
                    }
                    toolStatusRemoveTimer = null;
                }, 900);
            }
        }

        // Also called directly for the last render of an answer: whatever was
        // still scheduled is dropped, so it cannot redraw the finished answer
        // after its links and buttons are in place.
        function renderAiMarkdown() {
            if (renderTimer) { clearTimeout(renderTimer); renderTimer = null; }
            renderScheduled = false;
            if (!aiDiv) return;
            renderMarkdownInto(aiBody(aiDiv), streamedText);
        }

        function scheduleRender() {
            if (renderScheduled) return;
            renderScheduled = true;
            // Each render parses and sanitizes the whole answer so far: some
            // eight a second, not one per frame, keeps a long answer smooth.
            renderTimer = setTimeout(function () {
                renderTimer = null;
                requestAnimationFrame(function () {
                    if (!renderScheduled) return;
                    renderAiMarkdown();
                    scrollToLatest();
                });
            }, 120);
        }

        try {
            touchSessionActivity();
            var payload = {
                message: message,
                session_id: sessionId,
                fingerprint: userId,
                persona: selectedPersona
            };
            if (options.regenerateFromId) payload.regenerate_from_id = options.regenerateFromId;
            if (options.toneFeedback) payload.tone_feedback = options.toneFeedback;
            if (options.feedbackNote) payload.feedback_note = options.feedbackNote;

            var res = await fetch(API_URL + '/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller ? controller.signal : undefined
            });

            if (!res.ok) throw new Error(res.statusText);

            var reader = res.body.getReader();
            var decoder = new TextDecoder();
            var buffer = '';
            var accumulatedLog = '';

            while (true) {
                var result = await reader.read();
                if (result.done) break;

                buffer += decoder.decode(result.value, { stream: true });
                var lines = buffer.split('\n');
                buffer = lines.pop();

                for (var i = 0; i < lines.length; i++) {
                    var line = lines[i].trim();
                    if (!line.startsWith('data:')) continue;
                    var jsonStr = line.slice(5).trim();
                    if (!jsonStr) continue;

                    try {
                        var data = JSON.parse(jsonStr);

                        if (data.type === 'run_started') {
                            serverRunStarted = true;
                            activeRequestId = data.request_id || '';
                        } else if (data.type === 'log') {
                            if (data.node === 'tool') continue;
                            accumulatedLog += data.content + '\n\n';
                            if (logDiv && logDiv.parentNode) logDiv.textContent = accumulatedLog;
                            scrollToLatest();
                        } else if (data.type === 'status' || data.type === 'warning') {
                            var prefix = data.type === 'warning' ? STRINGS.warningPrefix : '';
                            accumulatedLog += prefix + data.content + '\n\n';
                            if (logDiv && logDiv.parentNode) {
                                logDiv.textContent = accumulatedLog;
                            } else if (!aiDiv) {
                                logDiv = appendMessage(accumulatedLog, 'chat-message-log');
                            } else {
                                var note = appendMessage(prefix + data.content, 'chat-message-log');
                                if (data.type === 'warning') note.classList.add('chat-message-warning');
                            }
                            scrollToLatest();
                        } else if (data.type === 'tool_start') {
                            updateToolStatus(data, false);
                        } else if (data.type === 'tool_done') {
                            updateToolStatus(data, true);
                        } else if (data.type === 'chunk') {
                            if (!aiDiv) {
                                accumulatedLog = '';
                                if (logDiv) { logDiv.remove(); logDiv = null; }
                                clearToolStatus();
                                aiDiv = document.createElement('div');
                                aiDiv.className = 'chat-message chat-message-ai';
                                var body = document.createElement('div');
                                body.className = 'chat-message-body';
                                aiDiv.appendChild(body);
                                chatBox.appendChild(aiDiv);
                            }
                            streamedText += data.content;
                            scheduleRender();
                        } else if (data.type === 'chunk_reset') {
                            // The server starts a fresh generation (tool call,
                            // retry or failover); drop the superseded text.
                            // The next chunk opens a new bubble.
                            streamedText = '';
                            if (aiDiv) { aiDiv.remove(); aiDiv = null; }
                        } else if (data.type === 'answer') {
                            terminalEventReceived = true;
                            setStoppable(null);
                            accumulatedLog = '';
                            if (logDiv) { logDiv.remove(); logDiv = null; }
                            clearToolStatus();
                            if (!aiDiv) {
                                aiDiv = appendMessage(data.content, 'chat-message-ai');
                            } else {
                                streamedText = data.content;
                                renderAiMarkdown();
                                scrollToLatest();
                            }
                            linkCommuLingoMentions(aiBody(aiDiv));
                            decorateCopyable(aiDiv, data.content);
                            if (data.message_id) {
                                decorateDeletableMessage(aiDiv, data.message_id, 'assistant');
                                if (userDiv) decorateDeletableMessage(userDiv, data.message_id, 'user');
                                setFeedbackTarget(data.message_id, message, aiDiv);
                            }
                            if (document.visibilityState === 'hidden') {
                                document.title = fill(STRINGS.answerArrived, { title: originalTitle });
                            }
                            if (data.truncated) {
                                var warn = appendMessage(STRINGS.truncated, 'chat-message-log');
                                warn.classList.add('chat-message-warning');
                            }
                        } else if (data.type === 'error') {
                            terminalEventReceived = true;
                            setStoppable(null);
                            if (logDiv) logDiv.remove();
                            clearToolStatus();
                            var errMsg = appendMessage(data.content, 'chat-message-ai');
                            errMsg.classList.add('chat-message-error');
                            scrollToLatest();
                        }
                    } catch (err) {
                        throw new Error(STRINGS.error);
                    }
                }
            }
            if (!terminalEventReceived) {
                throw new Error('chat stream ended before a terminal event');
            }
        } catch (err) {
            setStoppable(null);
            if (controller && controller.signal.aborted) {
                // Stopped by the reader: keep the partial answer as it stands.
                clearToolStatus();
                if (logDiv) { logDiv.remove(); logDiv = null; }
                if (aiDiv) {
                    renderAiMarkdown();
                    decorateCopyable(aiDiv, streamedText);
                }
                appendMessage(STRINGS.stopped, 'chat-message-log').classList.add('chat-message-stopped');
                setLoading(false);
                chatInput.focus();
                return;
            }
            console.error('Chat Error:', activeRequestId || 'no-request-id', err);
            streamDied = true;
            clearToolStatus();
            var errDiv = aiDiv ? aiDiv : appendMessage('', 'chat-message-ai');

            if (!options.regenerateFromId && serverRunStarted) {
                recoveryContext = {
                    message: message,
                    errorDiv: errDiv,
                    logDiv: logDiv,
                    startedAt: requestStartedAt
                };
                if (document.visibilityState !== 'visible') {
                    errDiv.textContent = STRINGS.recoverOnReturn;
                }
                await tryRecoverFromHistory(message, errDiv, logDiv, requestStartedAt);
            } else {
                showRetryError(errDiv, STRINGS.error, message);
            }
            scrollToLatest();
        }

        setStoppable(null);
        setLoading(false);
        chatInput.focus();
    }

    // Starter questions under an empty box send themselves.
    document.querySelectorAll('#chatStarters .chat-starter').forEach(function (button) {
        button.addEventListener('click', function () {
            if (busy) return;
            sendChat(button.textContent);
        });
    });

    chatForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (activeStop) {
            activeStop.abort();
            return;
        }
        sendChat(chatInput.value);
    });

    chatInput.addEventListener('input', function () {
        resizeChatInput();
        updateInputCount();
    });
    (window.visualViewport || window).addEventListener('resize', resizeChatInput);
    chatInput.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter') return;
        if (event.isComposing || event.keyCode === 229) return;
        if (!event.ctrlKey && !event.metaKey) return;

        event.preventDefault();
        if (busy || !chatInput.value.trim()) return;
        chatForm.requestSubmit();
    });
    resizeChatInput();
})();
