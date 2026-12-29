/* ============================================================
   Umred Smart Zone — Reactive Store (Single Source of Truth)
   Designed & Built by Prarabdha Saharkar — The Boy from Umred
   ============================================================ */
// STORAGE_VERSION — declared here (store loads first) so every module shares one value.
const STORAGE_VERSION = 'umred_v3_stable';
const AUTH_KEY = 'umred_session';

// ---------- In-memory reactive state ----------
const state = {
  role: null,
  activeTab: 'map',
  lang: localStorage.getItem('umred_lang') || 'en',
  tickets: [],
  sensors: [],
  vans: [],
  notices: [],
  aqiZones: [],
  energyStats: { saved: 412.5, health: 94.2, faults: 3, resolutionRate: 91.6 },
  unreadCount: 0,
  notifOpen: false,
};

// ---------- Event emitter ----------
const listeners = new Map();
function on(evt, fn) { if (!listeners.has(evt)) listeners.set(evt, new Set()); listeners.get(evt).add(fn); }
function off(evt, fn) { listeners.get(evt)?.delete(fn); }
function emit(evt, payload) { listeners.get(evt)?.forEach(fn => { try { fn(payload); } catch (e) { console.error(e); } }); }

// ---------- Persistence ----------
function saveState() {
  try {
    localStorage.setItem('umred_storage_version', STORAGE_VERSION);
    localStorage.setItem('umred_smart_zone_data', JSON.stringify({
      tickets: state.tickets,
      sensors: state.sensors,
      vans: state.vans,
      notices: state.notices,
      aqiZones: state.aqiZones,
      energyStats: state.energyStats,
    }));
  } catch (e) { console.error('saveState failed', e); }
}

async function loadState() {
  const version = localStorage.getItem('umred_storage_version');
  const local = localStorage.getItem('umred_smart_zone_data');
  if (version === STORAGE_VERSION && local) {
    try {
      const d = JSON.parse(local);
      Object.assign(state, d);
      recomputeUnread();
      return true;
    } catch (e) { console.error(e); }
  }
  // fall back to seed
  try {
    const res = await fetch('data/pilot-seed.json');
    const seed = await res.json();
    state.tickets = seed.tickets || [];
    state.sensors = seed.nodes?.sensors || [];
    state.vans = seed.nodes?.garbageVans || [];
    state.notices = seed.notices || [];
    state.aqiZones = [seed.nodes?.aqiBoard].filter(Boolean);
    state.energyStats = seed.metrics || state.energyStats;
    saveState();
    recomputeUnread();
    return true;
  } catch (err) {
    console.error('Failed to load pilot seed data:', err);
    return false;
  }
}

function recomputeUnread() {
  const urgent = state.tickets.filter(t => t.status === 'Open').length;
  const highNotices = state.notices.filter(n => n.urgent).length;
  state.unreadCount = urgent + highNotices;
  emit('unread', state.unreadCount);
}

// ---------- Public API ----------
window.Store = {
  state,
  on, off, emit,
  loadState, saveState,
  recomputeUnread,
  setRole(role) { state.role = role; localStorage.setItem(AUTH_KEY, JSON.stringify({ role, at: new Date().toISOString() })); emit('role', role); },
  getRole() { return state.role; },
  setTab(tab) { state.activeTab = tab; emit('tab', tab); },
  setLang(lang) { state.lang = lang; localStorage.setItem('umred_lang', lang); emit('lang', lang); },
  addTicket(ticket) {
    state.tickets.unshift(ticket);
    recomputeUnread();
    saveState();
    emit('tickets', state.tickets);
  },
  updateTicket(id, patch) {
    const t = state.tickets.find(x => x.id === id);
    if (t) { Object.assign(t, patch); saveState(); emit('tickets', state.tickets); }
  },
  getTickets() { return state.tickets; },
  getTicketById(id) { return state.tickets.find(t => t.id === id) || null; },
};
window.STORAGE_VERSION = STORAGE_VERSION;
window.AUTH_KEY = AUTH_KEY;
