/* Role-based Login & Access Control — static, zero-cost */
// AUTH_KEY is declared in store.js (loaded first).

const ROLES = {
  citizen: { label: 'Citizen', badge: '👤 Citizen', color: '#10b981' },
  official: { label: 'Field Official', badge: '🔧 Field Official', color: '#38bdf8', username: 'official', pin: 'umred2026' },
  commissioner: { label: 'Higher Official', badge: '🏛️ Commissioner', color: '#f59e0b', username: 'commissioner', pin: 'council2026' },
  admin: { label: 'Main Developer', badge: '🛠️ Admin', color: '#a78bfa', username: 'admin', pin: 'dev@2026' }
};

const PERMISSIONS = {
  citizen: ['citizen-portal'],
  official: ['map-view', 'portal-view', 'field-dashboard'],
  commissioner: ['analytics-view', 'report-view', 'map-readonly', 'commissioner-dashboard'],
  admin: ['map-view', 'portal-view', 'analytics-view', 'report-view', 'admin-tools', 'led-board', 'state-inspector', 'audit-log']
};

function getSession() { try { return JSON.parse(localStorage.getItem(AUTH_KEY)); } catch(e){ return null; } }
function setSession(s) { localStorage.setItem(AUTH_KEY, JSON.stringify(s)); sessionStorage.setItem(AUTH_KEY, JSON.stringify(s)); }
function clearSession() { localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY); }

function hasPerm(perm) {
  const s = getSession();
  if (!s) return false;
  return (PERMISSIONS[s.role] || []).includes(perm);
}

function auditLog(action, detail) {
  const s = getSession();
  const log = JSON.parse(localStorage.getItem('umred_audit_log') || '[]');
  log.unshift({ when: new Date().toISOString(), who: s ? s.role : 'anonymous', action, detail });
  if (log.length > 200) log.length = 200;
  localStorage.setItem('umred_audit_log', JSON.stringify(log));
}

function doStaffLogin() {
  const u = document.getElementById('login-username').value.trim();
  const p = document.getElementById('login-pin').value;
  if (!loginStaff(u, p)) {
    const e = document.getElementById('login-error');
    if (e) { e.style.display = 'block'; setTimeout(() => e.style.display = 'none', 2500); }
    const box = document.getElementById('staff-login-box');
    if (box) { box.style.borderColor = '#FB7185'; setTimeout(() => box.style.borderColor = '', 800); }
  } else {
    const e = document.getElementById('login-error');
    if (e) e.style.display = 'none';
    const box = document.getElementById('staff-login-box');
    if (box) box.style.borderColor = '#2DD4BF';
  }
}
function toggleStaffLogin() {
  const box = document.getElementById('staff-login-box');
  const btn = document.getElementById('staff-toggle-btn');
  if (!box) return;
  if (box.classList.contains('collapsed')) {
    box.style.display = 'block';
    requestAnimationFrame(() => { box.classList.remove('collapsed'); });
    const inp = document.getElementById('login-username');
    if (inp) setTimeout(() => inp.focus(), 50);
    if (btn) btn.textContent = 'Close Staff Login';
  } else {
    box.classList.add('collapsed');
    setTimeout(() => { box.style.display = 'none'; }, 300);
    if (btn) btn.textContent = 'Sign In (Staff / Officials)';
    const e = document.getElementById('login-error');
    if (e) e.style.display = 'none';
  }
}
function collapseStaffLogin() {
  const box = document.getElementById('staff-login-box');
  const btn = document.getElementById('staff-toggle-btn');
  if (!box || box.classList.contains('collapsed')) return;
  box.classList.add('collapsed');
  setTimeout(() => { box.style.display = 'none'; }, 300);
  if (btn) btn.textContent = 'Sign In (Staff / Officials)';
}
async function loginCitizen() {
  try {
    if (window.UMRED_API) {
      const data = await window.UMRED_API.login('citizen', 'citizen');
      if (data && data.token && window.UMRED_API.setToken) window.UMRED_API.setToken(data.token);
    }
  } catch (e) { console.warn('citizen backend login failed, continuing locally', e); }
  playLoginTransition();
  setSession({ role: 'citizen', name: 'Citizen', at: new Date().toISOString() });
  auditLog('login', 'Citizen (no password)');
  setTimeout(() => applyRoleUI(), 1400);
}

async function loginStaff(username, pin) {
  const map = { official: 'field', commissioner: 'commissioner', admin: 'developer' };
  const backendUser = map[username] || username;
  try {
    if (window.UMRED_API) {
      const data = await window.UMRED_API.login(backendUser, pin);
      if (data && data.token) {
        window.UMRED_API.setToken(data.token);
        const roleMap = { field: 'official', higher: 'commissioner', developer: 'admin' };
        const role = roleMap[data.role] || data.role;
        playLoginTransition();
        setSession({ role, name: data.name || username, at: new Date().toISOString(), token: data.token });
        auditLog('login', role);
        setTimeout(() => applyRoleUI(), 1400);
        return true;
      }
    }
  } catch (e) { console.warn('backend login failed, trying local fallback', e); }
  for (const [role, info] of Object.entries(ROLES)) {
    if (info.username && info.username === username && info.pin === pin) {
      playLoginTransition();
      setSession({ role, name: username, at: new Date().toISOString() });
      auditLog('login', role);
      setTimeout(() => applyRoleUI(), 1400);
      return true;
    }
  }
  return false;
}

function playLoginTransition() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anims = [
    () => sceneFortGateway(),
    () => sceneHoloCity(),
    () => sceneSanctuary(),
    () => scenePortalWave(),
    () => sceneConstellation(),
    () => sceneShutter()
  ];
  // Pick a different animation than last
  let idx = Math.floor(Math.random() * anims.length);
  const last = parseInt(localStorage.getItem('lastLoginAnimIndex') || '-1', 10);
  if (idx === last) idx = (idx + 1) % anims.length;
  localStorage.setItem('lastLoginAnimIndex', String(idx));

  const overlay = document.createElement('div');
  overlay.className = 'login-transition';
  overlay.id = 'login-transition';
  const scene = document.createElement('div');
  scene.className = 'scene';
  overlay.appendChild(scene);
  document.body.appendChild(overlay);

  requestAnimationFrame(() => overlay.classList.add('active'));

  if (reduce) {
    scene.style.opacity = 0;
    setTimeout(() => overlay.remove(), 600);
    return;
  }

  anims[idx](scene);

  setTimeout(() => {
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 600);
  }, 1400);
}

function sceneFortGateway() {
  const scene = document.querySelector('.login-transition .scene');
  if (!scene) return;
  scene.innerHTML = `<div class="fort-gateway"><div class="fort-sky"></div><div class="fort-arches"><div class="fort-arch open"><div class="fort-light glow"></div></div><div class="fort-arch open"><div class="fort-light glow"></div></div><div class="fort-arch open"><div class="fort-light glow"></div></div></div><div class="fort-dust"></div></div>`;
}

function sceneHoloCity() {
  const scene = document.querySelector('.login-transition .scene');
  if (!scene) return;
  scene.innerHTML = `<div class="holo-grid"><div class="holo-canvas"><div class="holo-layer"></div><div class="holo-layer"></div><div class="holo-layer"></div><div class="holo-beacon"></div></div></div>`;
}

function sceneSanctuary() {
  const scene = document.querySelector('.login-transition .scene');
  if (!scene) return;
  scene.innerHTML = `<div class="sanctuary-scene"><div class="sanctuary-sun"></div><div class="sanctuary-layers"><div class="sanctuary-layer"></div><div class="sanctuary-layer"></div><div class="sanctuary-layer"></div></div><div class="sanctuary-firefly" style="top:60%;left:30%;animation:firefly-dance 2s ease-in-out infinite;"></div><div class="sanctuary-firefly" style="top:45%;left:65%;animation:firefly-dance 2.4s ease-in-out 0.3s infinite;"></div></div>`;
}

function scenePortalWave() {
  const scene = document.querySelector('.login-transition .scene');
  if (!scene) return;
  scene.innerHTML = `<div class="portal-wave-scene"><div class="portal-ripple"></div><div class="portal-ripple"></div><div class="portal-ripple"></div><div class="portal-sweep"></div></div>`;
}

function sceneConstellation() {
  const scene = document.querySelector('.login-transition .scene');
  if (!scene) return;
  let html = '<div class="constellation-scene">';
  const nodes = [
    {top: '30%', left: '20%'}, {top: '50%', left: '40%'}, {top: '40%', left: '70%'},
    {top: '70%', left: '30%'}, {top: '60%', left: '60%'}, {top: '25%', left: '55%'}
  ];
  nodes.forEach((n,i) => {
    html += `<div class="constellation-node" style="top:${n.top};left:${n.left};animation:node-blink ${1.5+i*0.2}s ease-in-out infinite;"></div>`;
  });
  // connecting lines (approximate)
  html += `<div class="constellation-line" style="top:30%;left:20%;width:200px;transform:rotate(30deg);"></div>`;
  html += `<div class="constellation-line" style="top:50%;left:40%;width:250px;transform:rotate(10deg);"></div>`;
  html += `<div class="constellation-line" style="top:40%;left:70%;width:180px;transform:rotate(160deg);"></div>`;
  html += '</div>';
  scene.innerHTML = html;
}

function sceneShutter() {
  const scene = document.querySelector('.login-transition .scene');
  if (!scene) return;
  scene.innerHTML = `<div class="shutter-scene"><div class="shutter-facet"></div><div class="shutter-facet"></div><div class="shutter-facet"></div><div class="shutter-facet"></div><div class="shutter-facet"></div><div class="shutter-glint"></div></div>`;
}
// duplicate removed
function logout() {
  const s = getSession();
  if (s) auditLog('logout', s.role);
  clearSession();
  applyRoleUI();
  collapseStaffLogin();
}

function applyRoleUI() {
  const s = getSession();
  const loginScreen = document.getElementById('login-screen');
  const appShell = document.getElementById('app-shell');
  if (!s) {
    if (loginScreen) loginScreen.style.display = 'flex';
    if (appShell) appShell.style.display = 'none';
    return;
  }
  if (loginScreen) loginScreen.style.display = 'none';
  if (appShell) appShell.style.display = 'block';

  // Role badge + logout
  const badge = document.getElementById('role-badge');
  if (badge) {
    const info = ROLES[s.role];
    badge.textContent = info.badge;
    badge.style.background = info.color;
    badge.style.color = '#0f172a';
  }
  // Sync sidebar role pill with active role
  const sidebarRolePill = document.getElementById('sidebar-role-pill');
  if (sidebarRolePill) {
    sidebarRolePill.textContent = ROLES[s.role].label;
  }

  // Mode handling: citizen role -> citizen mode only
  const modeToggle = document.querySelector('.mode-toggle-pill');
  if (modeToggle) modeToggle.style.display = s.role === 'citizen' ? 'none' : 'flex';

  // Show/hide tabs by permission
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const view = btn.getAttribute('data-view');
    let allowed = false;
    if (view === 'map') allowed = hasPerm('map-view') || hasPerm('map-readonly');
    if (view === 'portal') allowed = hasPerm('portal-view') || hasPerm('citizen-portal');
    if (view === 'field') allowed = hasPerm('field-dashboard');
    if (view === 'commissioner') allowed = hasPerm('commissioner-dashboard');
    if (view === 'analytics') allowed = hasPerm('analytics-view');
    if (view === 'report') allowed = hasPerm('report-view');
    btn.style.display = allowed ? '' : 'none';
  });

  // Admin-only controls
  document.querySelectorAll('.admin-only').forEach(el => {
    el.style.display = hasPerm('admin-tools') ? '' : 'none';
  });
  // Dev sim controls in map
  document.querySelectorAll('.dev-sim').forEach(el => {
    el.style.display = hasPerm('admin-tools') ? '' : 'none';
  });
  // Field official can see map but not sim buttons -> handled via classes

  // Reset button
  const resetBtn = document.querySelector('button[onclick="resetDemoData()"]');
  if (resetBtn) resetBtn.style.display = hasPerm('admin-tools') ? '' : 'none';

  // LED board button
  document.querySelectorAll('.led-board-btn').forEach(el => {
    el.style.display = hasPerm('led-board') || hasPerm('admin-tools') ? '' : 'none';
  });

  // Citizen mode for citizen role
  if (s.role === 'citizen') {
    setAppMode('citizen');
  } else {
    setAppMode('command');
    // default first visible tab
    const firstTab = document.querySelector('.tab-btn[style=""]') || document.querySelector('.tab-btn:not([style*="none"])');
    if (firstTab) firstTab.click();
  }
}

function renderDemoCreds() {
  const box = document.getElementById('demo-creds');
  if (!box) return;
  box.innerHTML = `
    <details style="margin-top:0.75rem;">
      <summary style="cursor:pointer; font-size:var(--fs-1); color:var(--text-muted);">Demo Credentials</summary>
      <div style="display:flex; flex-direction:column; gap:0.4rem; margin-top:0.5rem;">
        <button class="btn btn-secondary btn-sm" onclick="fillCreds('official','umred2026')">Field Official</button>
        <button class="btn btn-secondary btn-sm" onclick="fillCreds('commissioner','council2026')">Higher Official</button>
        <button class="btn btn-secondary btn-sm" onclick="fillCreds('admin','dev@2026')">Main Developer</button>
      </div>
    </details>
  `;
}

function fillCreds(u, p) {
  document.getElementById('login-username').value = u;
  document.getElementById('login-pin').value = p;
}

document.addEventListener('DOMContentLoaded', () => {
  renderDemoCreds();
  applyRoleUI();
});
