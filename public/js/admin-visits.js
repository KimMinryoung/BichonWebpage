// /admin/visits: pressing or pointing at a day's bar writes that day and its
// count under the chart, so the numbers can be read on a phone.
(function () {
    'use strict';
    document.querySelectorAll('.visit-chart').forEach(function (chart) {
        var readout = chart.nextElementSibling;
        if (!readout || !readout.classList.contains('visit-readout')) return;
        function pick(event) {
            var bar = event.target.closest('[data-day]');
            if (!bar) return;
            readout.textContent = bar.getAttribute('data-day') + ' · ' + bar.getAttribute('data-value');
            chart.querySelectorAll('.is-picked').forEach(function (el) { el.classList.remove('is-picked'); });
            var hit = bar.classList.contains('visit-hit') ? bar : bar.previousElementSibling;
            if (hit) hit.classList.add('is-picked');
        }
        chart.addEventListener('click', pick);
        chart.addEventListener('pointerover', pick);
    });
})();
