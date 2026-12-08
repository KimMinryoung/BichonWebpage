// Helpers shared by the CommuLingo page scripts (book, decision, graph, drill,
// course list, shorts). Load it before them; they read window.__commuCommon.
window.__commuCommon = (function() {
    'use strict';

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // A localized field ({ ko, en } or a plain string) in the page language.
    function textIn(lang) {
        return function text(value) {
            if (!value) return '';
            if (typeof value === 'string') return value;
            return value[lang] || value.ko || value.en || '';
        };
    }

    // "{name}" placeholders; a missing or null value becomes ''.
    function fill(template, values) {
        return String(template || '').replace(/\{(\w+)\}/g, function(_, key) {
            return values[key] == null ? '' : String(values[key]);
        });
    }

    // Lesson progress kept in this browser: { [lessonId]: { completed, score, totalQuestions, updatedAt } }.
    var PROGRESS_KEY = 'commulingo-progress-v1';

    function loadProgress() {
        try {
            var parsed = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (err) {
            return {};
        }
    }

    // Blocked or full storage must not stop a lesson from finishing; the
    // progress then lives in the page (and the account, when signed in).
    function saveProgress(progress) {
        try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (err) {}
    }

    // One lesson's record: the better of the two on every count.
    function mergeOne(existing, incoming) {
        existing = existing || {};
        return {
            completed: Boolean(existing.completed || incoming.completed),
            score: Math.max(Number(existing.score) || 0, Number(incoming.score) || 0),
            totalQuestions: Math.max(Number(existing.totalQuestions) || 0, Number(incoming.totalQuestions) || 0),
            updatedAt: incoming.updatedAt || existing.updatedAt || new Date().toISOString()
        };
    }

    // Merge the account's rows into `progress` in place and save when
    // anything changed; returns whether it did.
    function mergeProgressRows(progress, rows) {
        var changed = false;
        (rows || []).forEach(function(item) {
            var merged = mergeOne(progress[item.lessonId], {
                completed: item.completed,
                score: item.score,
                totalQuestions: item.totalQuestions,
                updatedAt: item.updatedAt
            });
            if (JSON.stringify(merged) !== JSON.stringify(progress[item.lessonId])) changed = true;
            progress[item.lessonId] = merged;
        });
        if (changed) saveProgress(progress);
        return changed;
    }

    return {
        escapeHtml: escapeHtml,
        textIn: textIn,
        fill: fill,
        loadProgress: loadProgress,
        saveProgress: saveProgress,
        mergeOne: mergeOne,
        mergeProgressRows: mergeProgressRows
    };
})();
