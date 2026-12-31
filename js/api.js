/* Umred Smart Zone — API Client (single source of truth for all backend calls) */
(function () {
  const BASE = (window.UMRED_API_BASE || '').replace(/\/+$/, '');
  let liveServer = false;
  let token = localStorage.getItem('umred_token') || null;
  let es = null;

  async function health() {
    try {
      const res = await fetch(BASE + '/api/health', { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      return !!data && data.status === 'ok';
    } catch (e) { return false; }
  }

  async function init() {
    liveServer = await health();
    updateStatusPill();
    if (liveServer) connectSSE();
  }

  function updateStatusPill() {
    let pill = document.getElementById('umred-status-pill');
    if (!pill) {
      pill = document.createElement('span');
      pill.id = 'umred-status-pill';
      pill.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:100000;padding:6px 12px;border-radius:999px;font-size:var(--fs-1);font-weight:800;letter-spacing:0.06em;border:1px solid rgba(255,255,255,0.14);backdrop-filter:blur(12px);white-space:nowrap;';
      document.body.appendChild(pill);
    }
    pill.textContent = liveServer ? 'LIVE SERVER' : 'DEMO MODE';
    pill.style.background = liveServer ? 'rgba(45,212,191,0.18)' : 'rgba(251,191,36,0.18)';
    pill.style.color = liveServer ? '#2DD4BF' : '#FBBF24';
    pill.style.borderColor = liveServer ? 'rgba(45,212,191,0.4)' : 'rgba(251,191,36,0.4)';
    pill.title = liveServer
      ? 'Connected to Umred Smart Zone backend — real-time updates live.'
      : 'Backend not detected — running in offline demo mode (localStorage). Start `npm run dev` for live server.';
  }

  async function api(path, opts = {}) {
    const url = BASE + path;
    const headers = Object.assign({}, opts.headers || {});
    if (token) headers['Authorization'] = 'Bearer ' + token;
    if (opts.body && !(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const res = await fetch(url, Object.assign({}, opts, { headers }));
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!res.ok) {
      const err = new Error((data && data.error) || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  /* ---------- Auth ---------- */
  async function login(username, password) {
    const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    if (data && data.token) { token = data.token; localStorage.setItem('umred_token', token); }
    return data;
  }
  async function loginCitizen() {
    const data = await login('citizen', 'citizen');
    return data;
  }
  function logout() {
    token = null;
    localStorage.removeItem('umred_token');
    if (es) { es.close(); es = null; }
  }
  function setToken(t) { token = t; if (t) localStorage.setItem('umred_token', t); else localStorage.removeItem('umred_token'); }

  /* ---------- Tickets ---------- */
  async function getTickets(params = {}) {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.sector) qs.set('sector', params.sector);
    if (params.search) qs.set('search', params.search);
    return api('/api/tickets' + (qs.toString() ? '?' + qs.toString() : ''));
  }
  async function getTicket(code) { return api(`/api/tickets/${encodeURIComponent(code)}`); }
  async function createTicket(fd) { return api('/api/tickets', { method: 'POST', body: fd }); }
  async function updateTicket(id, patch) { return api(`/api/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }); }
  async function deleteTicket(id) { return api(`/api/tickets/${id}`, { method: 'DELETE' }); }

  /* ---------- Notices ---------- */
  async function getNotices() { return api('/api/notices'); }
  async function createNotice(body) { return api('/api/notices', { method: 'POST', body: JSON.stringify(body) }); }
  async function deleteNotice(id) { return api(`/api/notices/${id}`, { method: 'DELETE' }); }

  /* ---------- Assets ---------- */
  async function getAssets() { return api('/api/assets'); }
  async function updateAsset(id, patch) { return api(`/api/assets/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }); }

  /* ---------- Telemetry ---------- */
  async function getVans() { return api('/api/vans'); }
  async function getAqi() { return api('/api/aqi'); }

  /* ---------- Analytics ---------- */
  async function getAnalytics() { return api('/api/analytics/summary'); }

  /* ---------- SSE ---------- */
  function connectSSE() {
    if (!liveServer) return;
    try {
      es = new EventSource(BASE + '/api/stream');
      es.onmessage = (e) => {
        try { handleSSE(JSON.parse(e.data)); } catch (_) { /* ignore */ }
      };
      es.onerror = () => { /* EventSource auto-reconnects */ };
    } catch (e) { console.warn('[api] SSE connect failed', e); }
  }

  function handleSSE(evt) {
    if (!evt || !evt.type) return;
    if (evt.type === 'ticket_created' || evt.type === 'ticket_updated' || evt.type === 'ticket_deleted') {
      if (typeof window.refreshTickets === 'function') window.refreshTickets();
      if (typeof window.refreshAnalytics === 'function') window.refreshAnalytics();
    }
    if (evt.type === 'notice_created' || evt.type === 'notice_deleted') {
      if (typeof playBellChime === 'function') playBellChime();
      if (typeof window.refreshNotices === 'function') window.refreshNotices();
      if (typeof window.refreshAnalytics === 'function') window.refreshAnalytics();
    }
    if (evt.type === 'asset_updated') {
      if (typeof window.refreshAssets === 'function') window.refreshAssets();
      if (typeof window.refreshAnalytics === 'function') window.refreshAnalytics();
    }
  }

  window.UMRED_API = {
    health, init, api, login, loginCitizen, logout, setToken, isLive: () => liveServer,
    getTickets, getTicket, createTicket, updateTicket, deleteTicket,
    getNotices, createNotice, deleteNotice,
    getAssets, updateAsset,
    getVans, getAqi, getAnalytics,
    statusPill: updateStatusPill,
    get token() { return token; },
  };

  document.addEventListener('DOMContentLoaded', () => { init(); });
})();
