/**
 * ProTrack — Protein Tracker Frontend Logic
 * ==========================================
 * Handles: dark mode, animated counters, Chart.js graphs,
 * add/delete entries, filters, search, modals, CSV export, settings.
 */

/* ── DOM Refs ────────────────────────────────────────────────────────── */
const addEntryBtn     = document.getElementById('addEntryBtn');
const entryDate       = document.getElementById('entryDate');
const proteinAmount   = document.getElementById('proteinAmount');
const entryNotes      = document.getElementById('entryNotes');
const formAlert       = document.getElementById('formAlert');
const entriesBody     = document.getElementById('entriesBody');
const themeToggle     = document.getElementById('themeToggle');
const themeIcon       = document.getElementById('themeIcon');
const exportBtn       = document.getElementById('exportBtn');
const settingsBtn     = document.getElementById('settingsBtn');
const reminderBtn     = document.getElementById('reminderBtn');
const toast           = document.getElementById('toast');
const toastMsg        = document.getElementById('toastMsg');
const toastIcon       = document.getElementById('toastIcon');
const deleteModal     = document.getElementById('deleteModal');
const settingsModal   = document.getElementById('settingsModal');
const reminderModal   = document.getElementById('reminderModal');
const searchDate      = document.getElementById('searchDate');
const clearSearch     = document.getElementById('clearSearch');

// Charts (initialized after DOM load)
let dailyChart  = null;
let weeklyChart = null;
let pieChart    = null;

// Track which entry is pending deletion
let pendingDeleteId = null;

/* ── Dark Mode ──────────────────────────────────────────────────────── */
const savedTheme = localStorage.getItem('pt_theme') || 'dark';
document.documentElement.setAttribute('data-theme', savedTheme);
updateThemeIcon(savedTheme);

function updateThemeIcon(theme) {
    themeIcon.className = theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
}

themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next    = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('pt_theme', next);
    updateThemeIcon(next);
    // Re-draw charts with updated colors after brief delay
    setTimeout(() => { initCharts(); }, 150);
});

/* ── Animated Counters ──────────────────────────────────────────────── */
/**
 * Animate a number counter from 0 to target value.
 * Uses requestAnimationFrame for smooth 60fps animation.
 */
function animateCounter(el, target, duration = 1200) {
    const start = performance.now();
    const from = 0;
    function tick(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        // Ease out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(from + (target - from) * eased);
        if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

// Trigger counters for all elements with data-target attribute
document.querySelectorAll('.counter[data-target]').forEach(el => {
    const target = parseInt(el.dataset.target, 10) || 0;
    animateCounter(el, target);
});

/* ── Chart Initialization ────────────────────────────────────────────── */
/**
 * Fetch stats from API and render all three charts.
 */
async function initCharts() {
    try {
        const res  = await fetch('/api/stats');
        const data = await res.json();
        renderPieChart(data.stats.reached_days, data.stats.missed_days);
        renderDailyChart(data.daily_chart, data.target);
        renderWeeklyChart(data.weekly_chart, data.target);
    } catch (e) {
        console.error('Chart load error:', e);
        // Fall back to SERVER_DATA for pie chart if available
        renderPieChart(SERVER_DATA.reachedDays, SERVER_DATA.missedDays);
    }
}

const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
const getGridColor = () => isDark() ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
const getTextColor = () => isDark() ? '#8b90b8' : '#4a5080';

/** Shared Chart.js default config */
const baseChartDefaults = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: { display: false },
        tooltip: {
            backgroundColor: isDark() ? '#1a1d35' : '#fff',
            titleColor: isDark() ? '#f0f2ff' : '#1a1c2e',
            bodyColor: isDark() ? '#8b90b8' : '#4a5080',
            borderColor: 'rgba(0,212,170,0.3)',
            borderWidth: 1,
            cornerRadius: 10,
            padding: 12,
        }
    },
    scales: {
        x: {
            grid: { color: getGridColor() },
            ticks: { color: getTextColor(), font: { family: 'DM Sans', size: 11 } }
        },
        y: {
            grid: { color: getGridColor() },
            ticks: { color: getTextColor(), font: { family: 'DM Sans', size: 11 } }
        }
    }
};

function renderPieChart(reached, missed) {
    const ctx = document.getElementById('pieChart').getContext('2d');
    if (pieChart) pieChart.destroy();

    pieChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Target Reached', 'Target Missed'],
            datasets: [{
                data: reached + missed === 0 ? [1, 0] : [reached, missed],
                backgroundColor: ['rgba(34,197,94,0.85)', 'rgba(244,63,94,0.85)'],
                borderColor:     ['#22c55e', '#f43f5e'],
                borderWidth: 2,
                hoverOffset: 8,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '68%',
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: isDark() ? '#1a1d35' : '#fff',
                    titleColor: isDark() ? '#f0f2ff' : '#1a1c2e',
                    bodyColor: isDark() ? '#8b90b8' : '#4a5080',
                    borderColor: 'rgba(0,212,170,0.3)',
                    borderWidth: 1,
                    cornerRadius: 10,
                    padding: 12,
                    callbacks: {
                        label: ctx => ` ${ctx.raw} day${ctx.raw !== 1 ? 's' : ''}`
                    }
                }
            }
        }
    });
}

function renderDailyChart(dailyData, target) {
    const ctx = document.getElementById('dailyChart').getContext('2d');
    if (dailyChart) dailyChart.destroy();

    const labels   = dailyData.map(d => d.label);
    const proteins = dailyData.map(d => d.protein);
    const colors   = dailyData.map(d => d.protein >= target ? 'rgba(34,197,94,0.8)' : 'rgba(244,63,94,0.75)');
    const borders  = dailyData.map(d => d.protein >= target ? '#22c55e' : '#f43f5e');

    dailyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Protein (g)',
                    data: proteins,
                    backgroundColor: colors,
                    borderColor: borders,
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false,
                },
                {
                    // Target reference line
                    type: 'line',
                    label: 'Target',
                    data: new Array(dailyData.length).fill(target),
                    borderColor: 'rgba(0,212,170,0.7)',
                    borderWidth: 2,
                    borderDash: [6, 4],
                    pointRadius: 0,
                    fill: false,
                }
            ]
        },
        options: {
            ...baseChartDefaults,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                ...baseChartDefaults.plugins,
                legend: { display: false },
                tooltip: {
                    ...baseChartDefaults.plugins.tooltip,
                    callbacks: {
                        label: ctx => ` ${ctx.dataset.label}: ${ctx.raw}g`
                    }
                }
            },
            scales: {
                x: {
                    ...baseChartDefaults.scales.x,
                    ticks: {
                        ...baseChartDefaults.scales.x.ticks,
                        maxTicksLimit: 10,
                        maxRotation: 45,
                    }
                },
                y: {
                    ...baseChartDefaults.scales.y,
                    beginAtZero: true,
                    ticks: {
                        ...baseChartDefaults.scales.y.ticks,
                        callback: val => val + 'g'
                    }
                }
            }
        }
    });
}

function renderWeeklyChart(weeklyData, target) {
    const ctx = document.getElementById('weeklyChart').getContext('2d');
    if (weeklyChart) weeklyChart.destroy();

    const labels   = weeklyData.map(w => w.week);
    const averages = weeklyData.map(w => w.average);
    const colors   = weeklyData.map(w => w.average >= target ? 'rgba(34,197,94,0.75)' : 'rgba(56,189,248,0.75)');

    weeklyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Avg Protein (g)',
                    data: averages,
                    backgroundColor: colors,
                    borderColor: weeklyData.map(w => w.average >= target ? '#22c55e' : '#38bdf8'),
                    borderWidth: 2,
                    borderRadius: 8,
                    borderSkipped: false,
                },
                {
                    type: 'line',
                    label: 'Target',
                    data: new Array(weeklyData.length).fill(target),
                    borderColor: 'rgba(0,212,170,0.7)',
                    borderWidth: 2,
                    borderDash: [6, 4],
                    pointRadius: 0,
                    fill: false,
                }
            ]
        },
        options: {
            ...baseChartDefaults,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                ...baseChartDefaults.plugins,
                legend: { display: false },
            },
            scales: {
                ...baseChartDefaults.scales,
                y: {
                    ...baseChartDefaults.scales.y,
                    beginAtZero: true,
                    ticks: {
                        ...baseChartDefaults.scales.y.ticks,
                        callback: val => val + 'g'
                    }
                }
            }
        }
    });
}

// Init charts on load
initCharts();

/* ── Add Entry ──────────────────────────────────────────────────────── */
addEntryBtn.addEventListener('click', async () => {
    const date   = entryDate.value.trim();
    const amount = proteinAmount.value.trim();
    const notes  = entryNotes.value.trim();

    // Client-side validation
    if (!date)   return showFormAlert('Please select a date.', 'error');
    if (!amount) return showFormAlert('Please enter a protein amount.', 'error');
    if (parseFloat(amount) < 0) return showFormAlert('Protein cannot be negative.', 'error');

    addEntryBtn.disabled = true;
    addEntryBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

    try {
        const res  = await fetch('/api/entries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date, protein_amount: parseFloat(amount), notes })
        });
        const data = await res.json();

        if (!res.ok) {
            showFormAlert(data.error || 'Something went wrong.', 'error');
        } else {
            showFormAlert(data.message, 'success');
            proteinAmount.value = '';
            entryNotes.value    = '';
            showToast(data.message, false);
            // Reload page to refresh all stats, charts, and table
            setTimeout(() => location.reload(), 800);
        }
    } catch (e) {
        showFormAlert('Network error. Please try again.', 'error');
    }

    addEntryBtn.disabled = false;
    addEntryBtn.innerHTML = '<i class="fas fa-bolt"></i> Log Intake';
});

// Allow Enter key in number input to submit
proteinAmount.addEventListener('keydown', e => {
    if (e.key === 'Enter') addEntryBtn.click();
});

function showFormAlert(msg, type) {
    formAlert.className = `form-alert ${type}`;
    formAlert.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-triangle'}"></i> ${msg}`;
    formAlert.classList.remove('hidden');
    if (type === 'success') {
        setTimeout(() => formAlert.classList.add('hidden'), 4000);
    }
}

/* ── Delete Entry ───────────────────────────────────────────────────── */
function confirmDelete(id, dateStr) {
    pendingDeleteId = id;
    document.getElementById('deleteDesc').textContent =
        `Delete entry for ${dateStr}? This action cannot be undone.`;
    deleteModal.classList.remove('hidden');
}

document.getElementById('cancelDelete').addEventListener('click', () => {
    deleteModal.classList.add('hidden');
    pendingDeleteId = null;
});

document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
    if (!pendingDeleteId) return;

    try {
        const res = await fetch(`/api/entries/${pendingDeleteId}`, { method: 'DELETE' });
        const data = await res.json();

        deleteModal.classList.add('hidden');
        pendingDeleteId = null;

        if (res.ok) {
            showToast(data.message, false);
            setTimeout(() => location.reload(), 600);
        } else {
            showToast(data.error || 'Delete failed.', true);
        }
    } catch (e) {
        showToast('Network error.', true);
    }
});

/* ── Filter Tabs ────────────────────────────────────────────────────── */
document.querySelectorAll('.filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
        // Update active tab styling
        document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const filter = btn.dataset.filter;
        filterTable(filter, searchDate.value);
    });
});

/* ── Search by Date ─────────────────────────────────────────────────── */
searchDate.addEventListener('change', () => {
    const activeFilter = document.querySelector('.filter-tab.active')?.dataset.filter || 'all';
    filterTable(activeFilter, searchDate.value);
});

clearSearch.addEventListener('click', () => {
    searchDate.value = '';
    const activeFilter = document.querySelector('.filter-tab.active')?.dataset.filter || 'all';
    filterTable(activeFilter, '');
});

/**
 * Filter table rows by reached/missed status and optional date.
 */
function filterTable(filter, date) {
    const rows = document.querySelectorAll('.entry-row');
    let visibleCount = 0;

    rows.forEach(row => {
        const reached  = row.dataset.reached === 'true';
        const rowDate  = row.dataset.date;
        let show = true;

        if (filter === 'reached' && !reached)  show = false;
        if (filter === 'missed'  && reached)   show = false;
        if (date && rowDate !== date)           show = false;

        row.classList.toggle('hidden', !show);
        if (show) visibleCount++;
    });

    // Show/hide empty state
    let emptyRow = document.getElementById('emptyRow');
    if (visibleCount === 0) {
        if (!emptyRow) {
            emptyRow = document.createElement('tr');
            emptyRow.id = 'emptyRow';
            emptyRow.innerHTML = `
                <td colspan="6" class="empty-state">
                    <i class="fas fa-search"></i>
                    <p>No entries match your filter.</p>
                </td>`;
            entriesBody.appendChild(emptyRow);
        } else {
            emptyRow.classList.remove('hidden');
        }
    } else if (emptyRow) {
        emptyRow.classList.add('hidden');
    }
}

/* ── Settings Modal ─────────────────────────────────────────────────── */
settingsBtn.addEventListener('click', () => settingsModal.classList.remove('hidden'));

document.getElementById('closeSettings').addEventListener('click', () => {
    settingsModal.classList.add('hidden');
});

document.getElementById('saveSettings').addEventListener('click', async () => {
    const target = parseFloat(document.getElementById('targetInput').value);
    if (!target || target <= 0 || target > 1000) {
        document.getElementById('settingsAlert').className = 'form-alert error';
        document.getElementById('settingsAlert').innerHTML =
            '<i class="fas fa-exclamation-triangle"></i> Target must be 1–1000g';
        document.getElementById('settingsAlert').classList.remove('hidden');
        return;
    }

    const res  = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ protein_target: target })
    });
    const data = await res.json();

    if (res.ok) {
        settingsModal.classList.add('hidden');
        showToast(`Target updated to ${target}g`, false);
        setTimeout(() => location.reload(), 800);
    } else {
        document.getElementById('settingsAlert').innerHTML =
            `<i class="fas fa-exclamation-triangle"></i> ${data.error}`;
    }
});

/* ── Reminder Modal ─────────────────────────────────────────────────── */
reminderBtn.addEventListener('click', () => reminderModal.classList.remove('hidden'));

document.getElementById('closeReminder').addEventListener('click', () => {
    reminderModal.classList.add('hidden');
});

document.getElementById('saveReminder').addEventListener('click', async () => {
    const enabled = document.getElementById('remindersEnabled').checked;
    const time    = document.getElementById('reminderTime').value;

    const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reminders_enabled: enabled, reminder_time: time })
    });

    reminderModal.classList.add('hidden');
    showToast(enabled ? `Reminder set for ${time}` : 'Reminders disabled', false);
});

/* ── Export CSV ─────────────────────────────────────────────────────── */
exportBtn.addEventListener('click', () => {
    window.location.href = '/api/export/csv';
    showToast('Downloading CSV...', false);
});

/* ── Close modals on overlay click ─────────────────────────────────── */
[deleteModal, settingsModal, reminderModal].forEach(modal => {
    modal.addEventListener('click', e => {
        if (e.target === modal) modal.classList.add('hidden');
    });
});

/* ── Toast Helper ────────────────────────────────────────────────────── */
let toastTimer = null;

function showToast(message, isError = false) {
    if (toastTimer) clearTimeout(toastTimer);

    toastMsg.textContent = message;
    toastIcon.className = isError ? 'fas fa-exclamation-circle' : 'fas fa-check-circle';
    toast.className = isError ? 'toast error-toast' : 'toast';
    toast.classList.remove('hidden');

    // Re-trigger animation
    toast.style.animation = 'none';
    toast.offsetHeight; // reflow
    toast.style.animation = '';

    toastTimer = setTimeout(() => toast.classList.add('hidden'), 3500);
}

/* ── Keyboard Shortcuts ─────────────────────────────────────────────── */
document.addEventListener('keydown', e => {
    // Escape closes modals
    if (e.key === 'Escape') {
        deleteModal.classList.add('hidden');
        settingsModal.classList.add('hidden');
        reminderModal.classList.add('hidden');
    }
    // Ctrl/Cmd + E = Export
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        exportBtn.click();
    }
});

/* ── SVG Ring Gradient ──────────────────────────────────────────────── */
// Inject gradient into the SVG for the hero ring
(function injectSVGGradient() {
    const svg = document.querySelector('.progress-ring');
    if (!svg) return;
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = `
        <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%"   stop-color="#00d4aa"/>
            <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>`;
    svg.prepend(defs);

    const ring = document.getElementById('todayRing');
    if (ring) ring.setAttribute('stroke', 'url(#ringGrad)');
})();

/* ── Auto-highlight today's date in filter ──────────────────────────── */
// If today's entry exists in the table, ensure it stays visible by default
document.querySelectorAll('.row-today').forEach(row => {
    row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
