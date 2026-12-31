/* Umred Smart Zone — Spatial Redesign UI (pillars 4, 5, 6, 7) */
/* Kinetic typography reveals, scrollytelling parallax, intent-adaptive next-step/toast,
   oversized-scroll-type, keyboard (⌘K/Ctrl+K) navigation. All transform/opacity only. */

(function () {
  'use strict';

  /* ---------- Scroll progress CSS custom property ---------- */
  let lastScrollY = 0;
  let ticking = false;
  function updateScrollProgress() {
    const doc = document.documentElement;
    const body = document.body;
    const scrollTop = window.pageYOffset || doc.scrollTop || body.scrollTop || 0;
    const scrollHeight = doc.scrollHeight - window.innerHeight;
    const progress = scrollHeight > 0 ? Math.min(Math.max(scrollTop / scrollHeight, 0), 1) : 0;
    doc.style.setProperty('--scroll-progress', progress);
    body.style.setProperty('--scroll-progress', progress);
    lastScrollY = scrollTop;
    ticking = false;
  }
  function requestTick() {
    if (!ticking) {
      window.requestAnimationFrame(() => { updateScrollProgress(); ticking = false; });
      ticking = true;
    }
  }
  window.addEventListener('scroll', requestTick, { passive: true });
  document.addEventListener('DOMContentLoaded', updateScrollProgress);

  /* ---------- IntersectionObserver scroll reveals ---------- */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.10, rootMargin: '0px 0px -8% 0px' });

  function initScrollReveals() {
    document.querySelectorAll('.scroll-reveal').forEach(el => revealObserver.observe(el));
  }
  /* Re-run whenever a view mounts new DOM */
  window.UMRED_UI = window.UMRED_UI || {};
  window.UMRED_UI.initScrollReveals = initScrollReveals;

  /* ---------- Kinetic reveals for page titles / headers ---------- */
  function initKinetic() {
    document.querySelectorAll('.kinetic-reveal .kinetic-inner').forEach(el => {
      const text = el.textContent;
      el.innerHTML = '<span class="kinetic-char">' + text.split('').map(c => (c === ' ' ? ' ' : '<span class="kinetic-char-inner">'+c+'</span>')).join('') + '</span>';
    });
  }

  /* ---------- Intent-adaptive contextual next-step bar ---------- */
  let nextStepEl = null;
  function ensureNextStep() {
    if (nextStepEl) return nextStepEl;
    const div = document.createElement('div');
    div.className = 'next-step-bar';
    div.setAttribute('aria-live', 'polite');
    div.innerHTML = '<span id="ns-label"></span><button id="ns-btn" type="button"></button>';
    document.body.appendChild(div);
    nextStepEl = div;
    return div;
  }
  function showNextStep(label, action, handler) {
    const bar = ensureNextStep();
    document.getElementById('ns-label').textContent = label;
    const btn = document.getElementById('ns-btn');
    btn.textContent = action;
    btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); hideNextStep(); if (handler) handler(); };
    bar.classList.add('show');
    setTimeout(hideNextStep, 7000);
  }
  function hideNextStep() {
    if (nextStepEl) nextStepEl.classList.remove('show');
  }

  /* ---------- Non-blocking toast preview ---------- */
  let toastEl = null;
  let toastTimer = null;
  function ensureToast() {
    if (toastEl) return toastEl;
    const div = document.createElement('div');
    div.className = 'toast-preview';
    div.setAttribute('aria-live', 'polite');
    div.innerHTML = '<div class="tp-title" id="tp-title"></div><div id="tp-body"></div>';
    document.body.appendChild(div);
    toastEl = div;
    return div;
  }
  function showToast(title, body, ms = 4000) {
    const t = ensureToast();
    document.getElementById('tp-title').textContent = title;
    document.getElementById('tp-body').textContent = body;
    t.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('show'); }, ms);
  }

  /* ---------- SSE notice hook: pulse Bell + toast ---------- */
  const origRefreshNotices = window.refreshNotices;
  window.refreshNotices = function () {
    if (typeof origRefreshNotices === 'function') origRefreshNotices();
    // Called on SSE notice_created → pulse bell + toast
    if (typeof playBellChime === 'function') playBellChime();
    showToast('New Notice', 'A live notice just arrived — check the Bell drawer.', 5000);
  };

  /* ---------- Keyboard: ⌘K / Ctrl+K quick jump (palette) ---------- */
  let paletteOpen = false;
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      togglePalette();
    }
    if (e.key === 'Escape') closePalette();
  });

  function togglePalette() {
    if (paletteOpen) return closePalette();
    paletteOpen = true;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.display = 'flex';
    overlay.id = 'cmd-palette';
    overlay.innerHTML = `
      <div style="background:var(--glass-bg-strong);border:1px solid var(--glass-border);backdrop-filter:var(--glass-blur-strong);-webkit-backdrop-filter:var(--glass-blur-strong);border-radius:24px;max-width:520px;width:92%;max-height:80vh;overflow:auto;position:relative;">
        <div style="padding:1rem 1.25rem;border-bottom:1px solid var(--glass-border);display:flex;justify-content:space-between;align-items:center;">
          <strong style="color:#F8FAFC;">⌘K Command Palette</strong>
          <button onclick="closePalette()" style="background:none;border:none;color:rgba(248,250,252,0.7);cursor:pointer;font-size:var(--fs-3);">✕</button>
        </div>
        <input id="cmd-input" class="form-input" placeholder="Jump to view, ticket, or notice…" style="margin:1rem 1.25rem;font-size:var(--fs-2);">
        <div id="cmd-results" style="padding:0 1.25rem 1rem;"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.body.classList.add('modal-open');
    const input = document.getElementById('cmd-input');
    input.focus();
    input.addEventListener('input', () => renderPaletteResults(input.value));
    renderPaletteResults('');
  }
  function closePalette() {
    paletteOpen = false;
    const el = document.getElementById('cmd-palette');
    if (el) { el.remove(); document.body.classList.remove('modal-open'); }
  }

  const PALETTE_ITEMS = [
    { label: 'Home / Live Dashboard', view: 'map', icon: '🗺️' },
    { label: 'Zone Map', view: 'map', icon: '🗺️' },
    { label: 'Citizen Portal', view: 'portal', icon: '💬' },
    { label: 'Report Issue', action: 'report', icon: '📝' },
    { label: 'Track Ticket', action: 'track', icon: '🔍' },
    { label: 'Live Van ETA', action: 'van', icon: '🚛' },
    { label: 'Area AQI', action: 'aqi', icon: '🌬️' },
    { label: 'Important Notices', action: 'notices', icon: '🔔' },
    { label: 'Executive Analytics', view: 'analytics', icon: '📊' },
    { label: 'Field Official Dashboard', view: 'field', icon: '🛠️' },
    { label: 'Commissioner Dashboard', view: 'commissioner', icon: '🏛️' },
    { label: 'Printable Report', view: 'report', icon: '🖨️' },
  ];

  function renderPaletteResults(q) {
    const results = document.getElementById('cmd-results');
    const term = (q || '').toLowerCase().trim();
    const matches = term ? PALETTE_ITEMS.filter(i => i.label.toLowerCase().includes(term)) : PALETTE_ITEMS.slice(0, 8);
    results.innerHTML = matches.map(i => `
      <button class="cmd-item" type="button" data-view="${i.view || ''}" data-action="${i.action || ''}" style="display:flex;align-items:center;gap:10px;padding:0.75rem 1rem;width:100%;background:transparent;border:none;border-bottom:1px solid rgba(255,255,255,0.06);color:#F8FAFC;font-size:var(--fs-2);text-align:left;cursor:pointer;" onclick="handlePalettePick(this)">
        <span style="font-size:var(--fs-3);width:28px;">${i.icon}</span>
        <span style="flex:1;">${i.label}</span>
      </button>
    `).join('');
  }
  window.handlePalettePick = function (btn) {
    const view = btn.getAttribute('data-view');
    const action = btn.getAttribute('data-action');
    closePalette();
    if (view) { if (typeof openView === 'function') openView(view); else if (typeof switchView === 'function') switchView(view); }
    else if (action === 'notices') { if (typeof openNotifDrawer === 'function') openNotifDrawer(); }
    else if (action === 'report') { if (typeof citizenQuickAction === 'function') citizenQuickAction('report'); }
    else if (action === 'track') { if (typeof citizenQuickAction === 'function') citizenQuickAction('track'); }
    else if (action === 'van') { if (typeof citizenQuickAction === 'function') citizenQuickAction('van'); }
    else if (action === 'aqi') { if (typeof citizenQuickAction === 'function') citizenQuickAction('aqi'); }
  };

  /* Expose helpers */
  window.showNextStep = showNextStep;
  window.hideNextStep = hideNextStep;
  window.showToast = showToast;

  /* Init on load */
  document.addEventListener('DOMContentLoaded', () => {
    initScrollReveals();
    initKinetic();
  });
})();
