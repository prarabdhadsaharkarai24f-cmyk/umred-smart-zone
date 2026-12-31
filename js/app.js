/* Umred Smart Zone v2.0 - Main Controller & State Management */
// STORAGE_VERSION is declared in store.js (loaded first).
let appData = null;
let currentMode = localStorage.getItem('umred_mode') || 'command';

async function loadData() {
  // 1. Try localStorage hydration
  try {
    const version = localStorage.getItem('umred_storage_version');
    const local = localStorage.getItem('umred_smart_zone_data');
    if (version === STORAGE_VERSION && local) {
      const parsed = JSON.parse(local);
      if (parsed && typeof parsed === 'object') { appData = parsed; return; }
    }
  } catch (e) {
    console.error('localStorage hydration failed, resetting', e);
    localStorage.removeItem('umred_smart_zone_data');
    localStorage.removeItem('umred_storage_version');
  }
  // 2. Try fetch seed
  try {
    const response = await fetch('./data/pilot-seed.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    appData = await response.json();
    localStorage.setItem('umred_storage_version', STORAGE_VERSION);
    saveData();
    return;
  } catch (err) {
    console.error('Failed to load pilot seed data:', err);
  }
  // 3. Inline fallback seed
  try {
    appData = JSON.parse(window.__FALLBACK_SEED__ || '{}');
  } catch (e) { appData = { metrics: { zoneHealthScore: 94.2, activeFaults: 3, energySavedTodayKwh: 412.5, grievanceResolutionRatePct: 91.6 }, nodes: { streetlights: [], sensors: [], aqiBoard: { id: 'AQI-UMR-01', location: 'Umred', aqi: 142, category: 'Moderate', pm25: 52.4, temperatureC: 26.5, humidityPct: 58 }, garbageVans: [] }, tickets: [], notices: [], dailyAlerts: [] };
  }
  if (!appData || !appData.metrics) {
    appData = { metrics: { zoneHealthScore: 94.2, activeFaults: 3, energySavedTodayKwh: 412.5, grievanceResolutionRatePct: 91.6 }, nodes: { streetlights: [], sensors: [], aqiBoard: { id: 'AQI-UMR-01', location: 'Umred', aqi: 142, category: 'Moderate', pm25: 52.4, temperatureC: 26.5, humidityPct: 58 }, garbageVans: [] }, tickets: [], notices: [], dailyAlerts: [] };
  }
}

function resetDemoData() {
  if (confirm('Reset all demo data back to seed state?')) {
    localStorage.removeItem('umred_smart_zone_data');
    localStorage.removeItem('umred_storage_version');
    localStorage.removeItem('umred_points');
    localStorage.removeItem('umred_badges');
    localStorage.removeItem('umred_wa_optin');
    localStorage.removeItem('umred_audit_log');
    location.reload();
  }
}
function saveData() { if (appData) localStorage.setItem('umred_smart_zone_data', JSON.stringify(appData)); }

function setAppMode(mode) {
  currentMode = mode;
  localStorage.setItem('umred_mode', mode);
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.mode-btn[data-mode="${mode}"]`)?.classList.add('active');
  const citizenEl = document.getElementById('citizen-mode');
  const commandEl = document.getElementById('command-mode');
  const tabs = document.getElementById('command-tabs');
  if (mode === 'citizen') { citizenEl.style.display = 'block'; commandEl.style.display = 'none'; tabs.style.display = 'none'; renderCitizenMode(); }
  else { citizenEl.style.display = 'none'; commandEl.style.display = 'block'; tabs.style.display = 'flex'; const activeTab = document.querySelector('.tab-btn.active'); if (activeTab) renderCurrentView(activeTab.getAttribute('data-view')); }
}

function getPoints() { return parseInt(localStorage.getItem('umred_points')||'0',10); }
function getBadges() { return JSON.parse(localStorage.getItem('umred_badges')||'[]'); }
function awardPoints(n, badge) {
  localStorage.setItem('umred_points', String(getPoints()+n));
  if (badge) { const b=getBadges(); if (!b.includes(badge)) { b.push(badge); localStorage.setItem('umred_badges', JSON.stringify(b)); } }
}
function timeOfDayInfo() {
  const h=new Date().getHours();
  if (h<12) return {label:'Good Morning', grad:'linear-gradient(135deg,#f59e0b,#f97316)'};
  if (h<17) return {label:'Good Afternoon', grad:'linear-gradient(135deg,#0ea5e9,#2563eb)'};
  if (h<21) return {label:'Good Evening', grad:'linear-gradient(135deg,#8b5cf6,#ec4899)'};
  return {label:'Good Night', grad:'linear-gradient(135deg,#1e293b,#334155)'};
}
function getTownPulse() {
  const faults=appData.metrics.activeFaults; const aqi=appData.nodes.aqiBoard.aqi;
  if (faults===0 && aqi<100) return {status:'Thriving', color:'#10b981'};
  if (faults<=2 || aqi<150) return {status:'Attention Needed', color:'#f59e0b'};
  return {status:'Alert', color:'#f43f5e'};
}

function renderCitizenMode() {
  const area = document.getElementById('citizen-action-area');
  if (!area) return;
  if (!appData) {
    area.innerHTML = `<div class="glass-panel" style="padding:1rem;text-align:center;color:rgba(248,250,252,0.7);">Loading Umred Smart Grid…</div>`;
    return;
  }
  const alerts = appData.dailyAlerts || [];
  const unread = alerts.length;
  const sector = localStorage.getItem('umred_sector') || 'Balaji Town';
  const timing = (appData.serviceTimings || {})[sector] || {};
  const tod = timeOfDayInfo();
  const pulse = getTownPulse();
  const stories = ['Water','Power','Van Live','AQI','Events','Local Deals'];
  const activeAds = (appData.ads || []).filter(a => a.active);

  const tColor = tod.label.includes('Morning') ? '#FBBF24' : tod.label.includes('Afternoon') ? '#38bdf8' : tod.label.includes('Evening') ? '#E5C07B' : '#2DD4BF';
  area.innerHTML = `
    <div class="glass-panel" style="padding:1rem 1rem 0.75rem; margin-bottom:0.75rem; display:flex; flex-direction:column; gap:0.6rem;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="font-size:var(--fs-2); font-weight:700; color:#F8FAFC;">${tod.label}, Umred</div>
        <div class="citizen-utility-bar" style="display:flex; align-items:center; gap:8px;">
          <button class="citizen-bell-btn" id="citizen-bell-btn-rendered" onclick="ringBell()" aria-label="Notifications">
            🔔
            <span class="citizen-bell-badge" id="citizen-bell-badge"></span>
            <div class="citizen-bell-radar" id="citizen-bell-radar"></div>
          </button>
        </div>
      </div>
      <div style="font-size:var(--fs-1); color:rgba(248,250,252,0.6); font-weight:600; letter-spacing:0.04em; text-transform:uppercase;">Umred Model Smart Zone • Live Command</div>
    </div>

    <div style="display:flex; gap:8px; overflow-x:auto; padding:0 0.5rem; margin-bottom:0.75rem; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch;">
      ${stories.map(s=>`<button onclick="openStory('${s}')" style="flex:0 0 auto; width:72px; height:72px; border-radius:50%; border:1px solid rgba(255,255,255,0.14); background:rgba(255,255,255,0.06); color:#F8FAFC; font-size:var(--fs-1); font-weight:700; cursor:pointer; scroll-snap-align: start; display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px; position:relative; overflow:hidden; box-shadow:0 4px 16px rgba(0,0,0,0.35); backdrop-filter:blur(8px);"><div style="font-size:var(--fs-3);">${s==='Water'?'💧':s==='Power'?'⚡':s==='Van Live'?'🚛':s==='AQI'?'🌬️':s==='Events'?'📅':'🏷️'}</div><span style="font-size:var(--fs-1); letter-spacing:0.02em;">${s}</span></button>`).join('')}
    </div>


    <div class="glass-panel" style="padding:0.85rem 1rem; margin-bottom:0.75rem;">
      <div style="font-size:var(--fs-1); font-weight:700; letter-spacing:0.08em; color:rgba(248,250,252,0.7); text-transform:uppercase; margin-bottom:0.5rem;">Today at a Glance</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.10);border-radius:14px;padding:0.75rem;">
          <div style="font-size:var(--fs-1);color:#2DD4BF;font-weight:700;">Water Timing</div>
          <div style="font-size:var(--fs-2);font-weight:700;color:#F8FAFC;margin-top:2px;">${timing.water||'—'}</div>
          <div style="font-size:var(--fs-1);color:rgba(248,250,252,0.6);margin-top:2px;">Sector: ${sector}</div>
        </div>
        <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.10);border-radius:14px;padding:0.75rem;">
          <div style="font-size:var(--fs-1);color:#E5C07B;font-weight:700;">Power / Maintenance</div>
          <div style="font-size:var(--fs-2);font-weight:700;color:#F8FAFC;margin-top:2px;">Stable</div>
          <div style="font-size:var(--fs-1);color:rgba(248,250,252,0.6);margin-top:2px;">No outages today</div>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
        <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.10);border-radius:14px;padding:0.75rem;">
          <div style="font-size:var(--fs-1);color:#2DD4BF;font-weight:700;">Office Hours</div>
          <div style="font-size:var(--fs-2);font-weight:700;color:#F8FAFC;margin-top:2px;">Open till 2:00 PM</div>
          <div style="font-size:var(--fs-1);color:rgba(248,250,252,0.6);margin-top:2px;">Nagar Parishad</div>
        </div>
        <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.10);border-radius:14px;padding:0.75rem;">
          <div style="font-size:var(--fs-1);color:#E5C07B;font-weight:700;">Live AQI</div>
          <div style="font-size:var(--fs-2);font-weight:700;color:#FBBF24;font-variant-numeric:tabular-nums;margin-top:2px;">${appData.nodes.aqiBoard.aqi}</div>
          <div style="font-size:var(--fs-1);color:rgba(248,250,252,0.6);margin-top:2px;">${appData.nodes.aqiBoard.category}</div>
        </div>
      </div>
    </div>

    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:0.75rem;">
      <button class="btn btn-staff-luxury" onclick="openHelplineDrawer()" style="background:rgba(45,212,191,0.12);border:1px solid rgba(45,212,191,0.35);color:#2DD4BF;font-weight:600;padding:0.55rem 0.9rem;min-height:44px;border-radius:12px;font-size:var(--fs-2);">📞 Helplines</button>
      <button class="btn btn-staff-luxury" onclick="openServicesModal()" style="background:rgba(229,192,123,0.12);border:1px solid rgba(229,192,123,0.35);color:#E5C07B;font-weight:600;padding:0.55rem 0.9rem;min-height:44px;border-radius:12px;font-size:var(--fs-2);">📄 Quick Services</button>
      <button class="btn btn-staff-luxury" onclick="openWhatsAppOptIn()" style="background:linear-gradient(135deg,#E5C07B,#D9AE62);color:#070C14;font-weight:700;padding:0.55rem 0.9rem;min-height:44px;border-radius:12px;font-size:var(--fs-2);">💬 WhatsApp Alerts</button>
      <button class="btn btn-staff-luxury" onclick="openCitizenCard()" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#F8FAFC;font-weight:600;padding:0.55rem 0.9rem;min-height:44px;border-radius:12px;font-size:var(--fs-2);">🪪 Citizen Card</button>
    </div>

    <div style="margin:0.75rem 0 0.4rem;">
      <h4 style="font-size:var(--fs-1);font-weight:700;color:rgba(248,250,252,0.85);">Sector Leaderboard</h4>
      ${['Nagpur Road / Bypass','Balaji Town','Giradkar Layout'].map(sec => {
        const secTickets = (appData.tickets||[]).filter(t=> (t.location||'').includes(sec.split(' ')[0]));
        const resolved = secTickets.filter(t=>t.status==='Resolved').length;
        const pct = secTickets.length ? Math.round(resolved/secTickets.length*100) : 100;
        return `<div style="margin-bottom:0.5rem;"><div style="display:flex;justify-content:space-between;font-size:var(--fs-1);color:#F8FAFC;"><span>${sec}</span><span style="font-variant-numeric:tabular-nums;color:#E5C07B;font-weight:700;">${pct}%</span></div><div style="background:rgba(255,255,255,0.08);border-radius:6px;height:6px;overflow:hidden;"><div style="background:linear-gradient(90deg,#E5C07B,#D9AE62);width:${pct}%;height:100%;"></div></div></div>`;
      }).join('')}
    </div>

    <div style="margin-top:0.75rem;">
      <h4 style="font-size:var(--fs-1);font-weight:700;color:rgba(248,250,252,0.85);margin-bottom:0.5rem;">Before vs After Smart Umred</h4>
      <div id="ba-citizen"></div>
    </div>

    <div style="margin-top:0.75rem;">
      <h4 style="font-size:var(--fs-1);font-weight:700;color:rgba(248,250,252,0.85);margin-bottom:0.75rem;">Umred Spotlight — Sponsored</h4>
      <div style="display:flex; gap:10px; overflow-x:auto; padding:0 0.5rem; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; scrollbar-width: none;">
        ${activeAds.map(a=>`
          <div style="flex:0 0 auto; width:250px; scroll-snap-align: start; background:linear-gradient(135deg,#0a1324,#050911);border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:0.6rem;overflow:hidden;position:relative;">
            <div style="position:absolute;top:8px;left:8px;font-size:var(--fs-1);font-weight:800;letter-spacing:0.1em;color:#070C14;background:linear-gradient(135deg,#F3D99B,#D9AE62);padding:2px 8px;border-radius:6px;">SPONSORED</div>
            <div style="height:90px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);margin-bottom:0.6rem;display:flex;align-items:center;justify-content:center;font-size:var(--fs-3);">${a.type==='video'?'🎬':'📄'}</div>
            <div style="font-weight:700;color:#F8FAFC;font-size:var(--fs-2);line-height:1.15;">${a.title}</div>
            <div style="font-size:var(--fs-1);color:rgba(248,250,252,0.65);margin-top:3px;line-height:1.3;">${a.offer}</div>
            <div style="font-size:var(--fs-1);color:#2DD4BF;font-weight:700;margin-top:4px;">${a.location}</div>
            <div style="margin-top:0.6rem;display:flex;gap:6px;">
              <a href="tel:${a.call}" class="btn btn-staff-luxury" style="flex:1;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);color:#F8FAFC;font-size:var(--fs-1);padding:6px 8px;border-radius:8px;text-align:center;">Call Now</a>
              <a href="https://wa.me/${a.whatsapp}" class="btn btn-staff-luxury" style="flex:1;background:rgba(45,212,191,0.12);border:1px solid rgba(45,212,191,0.35);color:#2DD4BF;font-size:var(--fs-1);padding:6px 8px;border-radius:8px;text-align:center;">WhatsApp</a>
            </div>
          </div>`).join('')}
      </div>
    </div>
  `;
  renderBeforeAfter('ba-citizen');
  applyTranslations();
}
function renderBeforeAfter(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = `<div style="position:relative;height:140px;border-radius:10px;overflow:hidden;border:1px solid var(--card-border);">
    <div style="position:absolute;inset:0;background:#334155;color:#cbd5e1;display:flex;align-items:center;justify-content:center;font-weight:700;">Manual Town Management</div>
    <div id="${id}-after" style="position:absolute;inset:0;background:linear-gradient(135deg,#10b981,#0ea5e9);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;clip-path:inset(0 50% 0 0);">Umred Model Smart Zone</div>
    <input type="range" min="0" max="100" value="50" oninput="document.getElementById('${id}-after').style.clipPath='inset(0 '+(100-this.value)+'% 0 0)'" style="position:absolute;left:0;right:0;bottom:0;width:100%;margin:0;">
  </div>`;
}
let storySlides=[]; let storyIdx=0;
function openStory(key) {
  if (key==='Water') storySlides=[{title:'Water Supply',text:(appData.serviceTimings||{})[localStorage.getItem('umred_sector')||'Balaji Town']?.water||'Timings available'}];
  else if (key==='Power') storySlides=(appData.dailyAlerts||[]).filter(a=>/power|maintenance/i.test(a.title+a.message)).map(a=>({title:a.title,text:a.message}));
  else if (key==='Van Live') storySlides=(appData.nodes.garbageVans||[]).map(v=>({title:v.vehicleNumber,text:`${v.driverName} • ${v.location} • ETA ~${Math.floor(Math.random()*10)+3} min`}));
  else if (key==='AQI') storySlides=[{title:'Air Quality',text:`AQI ${appData.nodes.aqiBoard.aqi} (${appData.nodes.aqiBoard.category})`}];
  else if (key==='Events') storySlides=(appData.events||[]).map(e=>({title:e.title,text:`${e.date} ${e.time} @ ${e.venue}`}));
  else storySlides=(appData.ads||[]).filter(a=>a.active).map(a=>({title:a.sponsor,text:`${a.title} — ${a.offer}`}));
  if (!storySlides.length) storySlides=[{title:key,text:'No updates yet'}];
  storyIdx=0;
  const overlay=document.createElement('div');
  overlay.className='modal-overlay';
  overlay.id='story-overlay';
  overlay.style.display='flex';
  overlay.innerHTML=`<div style="padding:1rem;color:#fff;display:flex;justify-content:space-between;align-items:flex-start;"><button onclick="closeStory()" style="background:none;border:none;color:#fff;font-size:var(--fs-3);cursor:pointer;">✕</button><a id="story-share" class="btn btn-sm" target="_blank" style="font-size:var(--fs-1);padding:4px 8px;">Share</a></div><div style="flex:1;display:flex;align-items:center;justify-content:center;padding:1rem;"><div id="story-card" style="background:linear-gradient(135deg,#E5C07B,#D9AE62);color:#070C14;border-radius:18px;padding:1.5rem;max-width:340px;width:100%;text-align:center;min-height:240px;display:flex;flex-direction:column;justify-content:center;font-weight:600;"></div></div><div style="padding:1rem;display:flex;gap:0.6rem;justify-content:center;"><button class="btn btn-secondary btn-sm" onclick="prevStory()" style="background:rgba(255,255,255,0.08);color:#fff;border-color:rgba(255,255,255,0.2);">Prev</button><button class="btn btn-secondary btn-sm" onclick="nextStory()" style="background:rgba(255,255,255,0.08);color:#fff;border-color:rgba(255,255,255,0.2);">Next</button></div>`;
  document.body.appendChild(overlay);
  document.body.classList.add('modal-open');
  renderStory();
}
function renderStory() {
  const s=storySlides[storyIdx];
  const card=document.getElementById('story-card');
  if (card) card.innerHTML=`<div style="font-size:var(--fs-3);font-weight:700;margin-bottom:0.5rem;">${s.title}</div><div style="font-size:var(--fs-2);opacity:0.95;">${s.text}</div>`;
  const share=document.getElementById('story-share');
  if (share) share.href=`https://wa.me/?text=${encodeURIComponent(s.title+': '+s.text)}`;
}
function nextStory(){ if(storyIdx<storySlides.length-1){storyIdx++;renderStory();} else closeStory(); }
function prevStory(){ if(storyIdx>0){storyIdx--;renderStory();} }
function closeStory(){ closeAllOverlays(); }
function openCitizenCard() {
  const name=prompt('Enter your name')||'Umred Citizen';
  const sector=prompt('Sector (Nagpur Road / Bypass, Balaji Town, Giradkar Layout)','Balaji Town')||'Balaji Town';
  const pts=getPoints(); const badge=(getBadges()[0]||'New Resident');
  const div=document.createElement('div');
  div.className='modal-overlay';
  div.style.display='flex';
  div.innerHTML=`<div style="background:var(--glass-bg-strong);border:1px solid var(--glass-border);border-radius:22px;padding:1.25rem;max-width:340px;width:92%;text-align:center;backdrop-filter:blur(24px);"><h3 style="color:#F8FAFC;margin-bottom:0.75rem;">Umred Smart Citizen Card</h3><canvas id="citizen-card-canvas" width="320" height="180" style="margin:0.75rem auto;display:block;border-radius:12px;border:1px solid rgba(255,255,255,0.12);"></canvas><div style="display:flex;gap:0.5rem;justify-content:center;flex-wrap:wrap;margin-top:0.75rem;"><button class="btn" onclick="downloadCitizenCard()" style="background:linear-gradient(135deg,#E5C07B,#D9AE62);color:#070C14;">Download</button><a class="btn btn-secondary" href="https://wa.me/?text=${encodeURIComponent('My Umred Smart Citizen Card: '+name+' '+sector+' '+pts+' pts')}" target="_blank">Share on WhatsApp</a><button class="btn btn-secondary" onclick="closeAllOverlays()">Close</button></div></div>`;
  document.body.appendChild(div);
  document.body.classList.add('modal-open');
  const c=document.getElementById('citizen-card-canvas');
  if(c){ const ctx=c.getContext('2d'); const g=ctx.createLinearGradient(0,0,320,180); g.addColorStop(0,'#2DD4BF'); g.addColorStop(1,'#050911'); ctx.fillStyle=g; ctx.fillRect(0,0,320,180); ctx.fillStyle='#fff'; ctx.font='bold 16px sans-serif'; ctx.fillText('UMRED SMART CITIZEN',16,28); ctx.font='14px sans-serif'; ctx.fillText(name,16,60); ctx.fillText(sector,16,82); ctx.fillText('Points: '+pts,16,104); ctx.fillText('Badge: '+badge,16,126); ctx.fillStyle='rgba(255,255,255,0.85)'; ctx.fillRect(230,40,70,70); ctx.fillStyle='#0f172a'; for(let r=0;r<7;r++) for(let col=0;col<7;col++){ if((r*7+col+name.length)%3===0) ctx.fillRect(230+col*10,40+r*10,8,8); } }
}
function downloadCitizenCard() {
  const c=document.getElementById('citizen-card-canvas');
  if(!c) return;
  const a=document.createElement('a'); a.href=c.toDataURL('image/png'); a.download='umred-citizen-card.png'; a.click();
}
function ringBell() {
  playBellChime();
  const btn = document.getElementById('citizen-bell-btn-rendered') || document.querySelector('.citizen-bell-btn');
  if (btn) {
    btn.classList.add('ringing');
    setTimeout(() => btn.classList.remove('ringing'), 600);
  }
  openNotifDrawer();
}

let _bellCtx = null;
function playBellChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!_bellCtx) _bellCtx = new Ctx();
    if (_bellCtx.state === 'suspended') _bellCtx.resume();
    const now = _bellCtx.currentTime;
    const dur = 0.9;

    const osc1 = _bellCtx.createOscillator();
    const osc2 = _bellCtx.createOscillator();
    const gain = _bellCtx.createGain();

    osc1.frequency.setValueAtTime(880, now);
    osc1.frequency.exponentialRampToValueAtTime(440, now + dur);
    osc2.frequency.setValueAtTime(1760, now);
    osc2.frequency.exponentialRampToValueAtTime(880, now + dur);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(_bellCtx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur);
    osc2.stop(now + dur);
  } catch (e) {
    // Silent-mode or restricted browser — never throw
  }
}

function openNotifDrawer() {
  const alerts = appData.dailyAlerts || [];
  const notices = appData.notices || [];
  const unreadCount = alerts.filter(a => a.priority === 'Urgent' || a.priority === 'High').length + notices.filter(n => n.urgent).length;
  const badge = document.getElementById('citizen-bell-badge');
  const radar = document.getElementById('citizen-bell-radar');
  if (badge) { badge.textContent = unreadCount || ''; badge.style.display = unreadCount ? 'flex' : 'none'; }
  if (radar) { radar.style.display = unreadCount ? 'block' : 'none'; if (unreadCount) radar.classList.add('radar-active'); }
  const alertHtml = alerts.map(a => {
    const ts = new Date(a.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const prioColor = a.priority === 'Urgent' ? '#FB7185' : a.priority === 'Notice' ? '#38BDF8' : '#E5C07B';
    return `<div style="padding:0.9rem; border-bottom:1px solid var(--card-border); background:rgba(255,255,255,0.03);"><div style="display:flex; justify-content:space-between; align-items:flex-start;"><strong style="color:#F8FAFC; font-size:var(--fs-2);">${a.title}</strong><span style="font-size:var(--fs-1); padding:2px 8px; border-radius:6px; border:1px solid rgba(255,255,255,0.2); color:${prioColor}; text-transform:uppercase; font-weight:700; letter-spacing:0.03em;">${a.priority}</span></div><span style="font-size:var(--fs-1); color:rgba(255,255,255,0.55); margin-top:3px; display:block;">${ts}</span><span style="font-size:var(--fs-2); color:#F8FAFC; margin-top:5px; display:block; line-height:1.4;">${a.message}</span></div>`;
  }).join('');
  const noticeHtml = notices.map(n => {
    const prioColor = n.urgent ? '#FB7185' : '#38BDF8';
    return `<div style="padding:0.9rem; border-bottom:1px solid var(--card-border); background:rgba(255,255,255,0.02);"><div style="display:flex; justify-content:space-between; align-items:flex-start;"><strong style="color:#F8FAFC; font-size:var(--fs-2);">${n.title}</strong><span style="font-size:var(--fs-1); padding:2px 8px; border-radius:6px; border:1px solid rgba(255,255,255,0.2); color:${prioColor}; text-transform:uppercase; font-weight:700; letter-spacing:0.03em;">${n.urgent ? 'Urgent' : 'Notice'}</span></div><span style="font-size:var(--fs-1); color:rgba(255,255,255,0.55); margin-top:3px; display:block;">${n.date}</span><span style="font-size:var(--fs-2); color:#F8FAFC; margin-top:5px; display:block; line-height:1.4;">${n.tag ? n.tag + ': ' : ''}${n.title}</span></div>`;
  }).join('');
  const div = document.createElement('div');
  div.className='modal-overlay';
  div.style.display='flex';
  div.innerHTML = `<div style="background:var(--glass-bg-strong);border:1px solid var(--glass-border);border-radius:22px;max-width:420px;width:92%;max-height:80vh;overflow:auto;-webkit-overflow-scrolling:touch;"><div style="padding:1rem 1.25rem;border-bottom:1px solid var(--glass-border);display:flex;justify-content:space-between;align-items:center;"><strong style="color:#F8FAFC;">Important Notices &amp; Alerts</strong><span style="width:8px;height:8px;background:#FBBF24;border-radius:50%;box-shadow:0 0 10px #FBBF24;"></span><button onclick="closeAllOverlays()" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:var(--fs-3);">✕</button></div>${alertHtml}${noticeHtml}<div style="padding:1rem 1.25rem;"><button class="btn btn-secondary btn-sm" onclick="closeAllOverlays()" style="background:rgba(255,255,255,0.08);color:#2DD4BF;border-color:rgba(45,212,191,0.35);width:100%;min-height:44px;">Done</button></div></div>`;
  document.body.appendChild(div);
  document.body.classList.add('modal-open');
}
function openHelplineDrawer() {
  const list = (appData.helplines||[]).map(h => `<a href="tel:${h.phone}" style="display:block;padding:0.75rem; border-bottom:1px solid var(--glass-border); text-decoration:none; color:#F8FAFC; display:flex; justify-content:space-between; align-items:center;"><span><strong>${h.name}</strong></span><span style="color:#2DD4BF; font-weight:700; font-variant-numeric:tabular-nums;">${h.phone}</span></a>`).join('');
  const div = document.createElement('div');
  div.className='modal-overlay';
  div.style.display='flex';
  div.innerHTML = `<div style="background:var(--glass-bg-strong);border:1px solid var(--glass-border);border-radius:22px;max-width:420px;width:92%;"><div style="padding:1rem 1.25rem;border-bottom:1px solid var(--glass-border);display:flex;justify-content:space-between;align-items:center;"><strong style="color:#F8FAFC;">Emergency &amp; Civic Helplines</strong><button onclick="closeAllOverlays()" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:var(--fs-3);">✕</button></div>${list}</div>`;
  document.body.appendChild(div);
  document.body.classList.add('modal-open');
}
function openServicesModal() {
  const list = (appData.documentGuides||[]).map(g => `<div style="padding:0.75rem; border-bottom:1px solid var(--glass-border); background:rgba(255,255,255,0.03);"><strong style="color:#F8FAFC;">${g.title}</strong><br/><span style="font-size:var(--fs-1); color:rgba(248,250,252,0.75);">Docs: ${g.docs.join(', ')}</span><br/><span style="font-size:var(--fs-1); color:#E5C07B;">Fee: ${g.fee}</span> <span style="font-size:var(--fs-1); color:rgba(45,212,191,0.9);">${g.counter}</span></div>`).join('');
  const div = document.createElement('div');
  div.className='modal-overlay';
  div.style.display='flex';
  div.innerHTML = `<div style="background:var(--glass-bg-strong);border:1px solid var(--glass-border);border-radius:22px;max-width:420px;width:92%;"><div style="padding:1rem 1.25rem;border-bottom:1px solid var(--glass-border);display:flex;justify-content:space-between;align-items:center;"><strong style="color:#F8FAFC;">Quick Services &amp; Document Checklist</strong><button onclick="closeAllOverlays()" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:var(--fs-3);">✕</button></div>${list}</div>`;
  document.body.appendChild(div);
  document.body.classList.add('modal-open');
}
function openWhatsAppOptIn() {
  const div = document.createElement('div');
  div.className='modal-overlay';
  div.style.display='flex';
  div.innerHTML = `<div style="background:var(--glass-bg-strong);border:1px solid var(--glass-border);border-radius:22px;max-width:420px;width:92%;padding:1.25rem;"><h3 style="color:#F8FAFC;margin-bottom:0.75rem;">Get Daily Alerts on WhatsApp</h3><input id="wa-phone" class="form-input" placeholder="10-digit mobile" style="margin:0.5rem 0;"><div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem;"><label style="font-size:var(--fs-1);color:rgba(248,250,252,0.85);cursor:pointer;"><input type="checkbox" checked style="accent-color:#E5C07B;"> Power Cuts</label><label style="font-size:var(--fs-1);color:rgba(248,250,252,0.85);cursor:pointer;"><input type="checkbox" checked style="accent-color:#E5C07B;"> Water Timings</label><label style="font-size:var(--fs-1);color:rgba(248,250,252,0.85);cursor:pointer;"><input type="checkbox" style="accent-color:#E5C07B;"> Office Hours</label><label style="font-size:var(--fs-1);color:rgba(248,250,252,0.85);cursor:pointer;"><input type="checkbox" style="accent-color:#E5C07B;"> Events</label></div><button class="btn btn-staff-luxury" onclick="saveWaOptIn()" style="width:100%; background:linear-gradient(135deg,#E5C07B,#D9AE62);color:#070C14;font-weight:700;">Subscribe</button><div id="wa-confirm" style="display:none;margin-top:0.5rem;color:#2DD4BF;font-weight:600;">Subscribed for Daily Alerts ✅</div></div>`;
  document.body.appendChild(div);
  document.body.classList.add('modal-open');
}
function saveWaOptIn() {
  const phone = document.getElementById('wa-phone').value.trim();
  localStorage.setItem('umred_wa_optin', phone);
  if (typeof awardPoints === 'function') awardPoints(5, 'Alert Subscriber');
  const c = document.getElementById('wa-confirm');
  if (c) c.style.display = 'block';
  setTimeout(() => { const link = `https://wa.me/91${phone}?text=${encodeURIComponent('Subscribe me to Umred Daily Alerts')}`; window.open(link, '_blank'); }, 800);
}
function citizenQuickAction(action) {
  const area = document.getElementById('citizen-action-area');
  if (!area) return;
  const titles = {
    report: 'Report Issue',
    track: 'Track Ticket',
    van: 'Live Van ETA',
    aqi: 'Area AQI'
  };
  const navBar = `
    <div class="citizen-action-topbar">
      <button class="citizen-back-btn" onclick="closeAllOverlays(); scrollToCitizenHome();" aria-label="Home">
        ← <span data-i18n="homeBack">Home</span>
      </button>
      <div class="citizen-action-title">${titles[action]}</div>
      <button class="citizen-close-btn" onclick="closeAllOverlays(); scrollToCitizenHome();" aria-label="Close">×</button>
    </div>
  `;
  if (action === 'report') {
    area.innerHTML = navBar + `<p style="color:var(--text-muted); font-size:var(--fs-2);">Switch to <strong>Command Center → Citizen Portal</strong> tab to submit a detailed report with voice, photo, and instant auto-triage.</p>`;
  } else if (action === 'track') {
    const tickets = appData.tickets.slice(0, 5);
    area.innerHTML = navBar + `<h4 style="margin-bottom:0.75rem;">Recent Tickets</h4>` + tickets.map(t =>
      `<div style="padding:0.5rem; border-bottom:1px solid var(--card-border); font-size:var(--fs-2);"><strong>${t.id}</strong> — ${t.title} <span class="badge ${t.status==='Resolved'?'badge-resolved':t.status==='In Progress'?'badge-progress':'badge-open'}">${t.status}</span></div>`
    ).join('');
  } else if (action === 'van') {
    const vans = appData.nodes.garbageVans;
    area.innerHTML = navBar + `<h4 style="margin-bottom:0.75rem;">🚛 Live Garbage Van ETA</h4>` + vans.map(v =>
      `<div style="padding:0.5rem; border-bottom:1px solid var(--card-border); font-size:var(--fs-2);"><strong>${v.vehicleNumber}</strong> — ${v.driverName}<br/>📍 ${v.location} | Bin: ${v.binLoadPct}% | ETA: ~${Math.floor(Math.random()*12)+3} min</div>`
    ).join('');
  } else if (action === 'aqi') {
    const a = appData.nodes.aqiBoard;
    area.innerHTML = navBar + `<h4 style="margin-bottom:0.75rem;">🌬️ Area Air Quality</h4><div style="font-size:var(--fs-4); font-weight:700; color:var(--accent-amber);">${a.aqi}</div><div style="color:var(--text-muted);">${a.category} — ${a.location}</div><div style="font-size:var(--fs-2); margin-top:0.5rem;">PM2.5: ${a.pm25} µg/m³ | Temp: ${a.temperatureC}°C | Humidity: ${a.humidityPct}%</div>`;
  }
  applyTranslations();
}

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('#command-mode .view-section').forEach(sec => sec.classList.remove('active'));
      const activeSec = document.getElementById(`${btn.getAttribute('data-view')}-view`);
      if (activeSec) { activeSec.classList.add('active'); renderCurrentView(btn.getAttribute('data-view')); }
    });
  });
}
function renderCurrentView(viewName) {
  if (viewName === 'map') renderMapView();
  if (viewName === 'portal') renderPortalView();
  if (viewName === 'analytics') renderAnalyticsView();
  if (viewName === 'report') renderReportView();
  if (viewName === 'field') renderFieldOfficialView();
  if (viewName === 'commissioner') renderCommissionerView();
}
function updateHeaderMetrics() {
  if (!appData) return;
  document.getElementById('header-health').textContent = `${appData.metrics.zoneHealthScore}%`;
  document.getElementById('header-faults').textContent = appData.metrics.activeFaults;
  document.getElementById('header-energy').textContent = `${appData.metrics.energySavedTodayKwh} kWh`;
}

/* ===== Field Official Dashboard ===== */

function renderFieldOfficialView() {
  if (!appData) return;
  const section = document.getElementById('field-view');
  if (!section) return;

  const tickets = appData.tickets || [];
  const today = new Date().toISOString().slice(0, 10);

  const kpiAssigned = tickets.filter(t => t.status === 'In Progress').length;
  const kpiInProgress = kpiAssigned;
  const kpiSLADueSoon = tickets.filter(t => t.status === 'Open').length;
  const kpiResolvedToday = tickets.filter(t => t.status === 'Resolved' && (t.resolvedDate || t.date).slice(0, 10) === today).length;

  section.innerHTML = `
    <div class="card-header no-print">
      <h2 class="card-title" data-i18n="fieldDashboard">🛠️ Field Official Dashboard</h2>
      <span style="font-size:var(--fs-1); color:var(--text-muted);">Assigned tickets &amp; field actions</span>
    </div>

    <!-- KPI Strip: 2x2 mobile, 4-across desktop -->
    <div class="kpi-strip">
      <div class="kpi-card kpi-assigned">
        <kpi-value id="kpi-assigned">${kpiAssigned}</kpi-value>
        <kpi-label data-i18n="kpiAssigned">Assigned</kpi-label>
      </div>
      <div class="kpi-card kpi-in-progress">
        <kpi-value id="kpi-in-progress">${kpiInProgress}</kpi-value>
        <kpi-label data-i18n="kpiInProgress">In Progress</kpi-label>
      </div>
      <div class="kpi-card kpi-sla-due">
        <kpi-value id="kpi-sla-due">${kpiSLADueSoon}</kpi-value>
        <kpi-label data-i18n="kpiSlaDue">SLA Due Soon</kpi-label>
      </div>
      <div class="kpi-card kpi-resolved">
        <kpi-value id="kpi-resolved-today">${kpiResolvedToday}</kpi-value>
        <kpi-label data-i18n="kpiResolvedToday">Resolved Today</kpi-label>
      </div>
    </div>

    <!-- Filter Pills: scroll-snap on mobile -->
    <div class="filter-pills">
      <button class="filter-pill active" data-filter="all" data-i18n="filterAll">All</button>
      <button class="filter-pill" data-filter="Open" data-i18n="filterPending">Pending</button>
      <button class="filter-pill" data-filter="In Progress" data-i18n="filterInProgress">In Progress</button>
      <button class="filter-pill" data-filter="Resolved" data-i18n="filterResolved">Resolved</button>
    </div>

    <div id="field-task-list"></div>
  `;

  fieldFilter = 'all';
  renderFieldTaskCards(tickets);
}

let fieldFilter = 'all';

function renderFieldTaskCards(tickets) {
  const list = document.getElementById('field-task-list');
  if (!list) return;

  let filtered = tickets;
  if (fieldFilter !== 'all') {
    filtered = tickets.filter(t => t.status === fieldFilter);
  }

  if (!filtered.length) {
    list.innerHTML = `<div class="glass-panel" style="padding:1rem;text-align:center;color:var(--text-muted);">No tickets match "${fieldFilter}".</div>`;
    return;
  }

  list.innerHTML = filtered.map(t => {
    const priorityColor = t.priority === 'Critical' ? '#FB7185' : t.priority === 'High' ? '#FBBF24' : '#2DD4BF';
    const sectorTag = t.location || 'All Sectors';
    const slaBadge = t.status === 'Open' ? 'SLA Due' : t.slaWindow || '—';

    return `
      <div class="task-card">
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <strong style="color:var(--text-main); font-size:var(--fs-2);">${t.id}</strong>
            <span class="priority-badge" style="background:rgba(251,113,133,0.15); color:${priorityColor}; border:1px solid rgba(251,113,133,0.3);">${t.priority}</span>
            <span class="sla-badge">${slaBadge}</span>
            <span class="sector-tag">${sectorTag}</span>
          </div>
        </div>
        <div style="margin:0.6rem 0;">
          <div style="font-size:var(--fs-2); color:var(--text-main); line-height:1.4;">${t.title}</div>
          <div style="font-size:var(--fs-1); color:var(--text-muted); margin-top:2px;">📍 ${t.location}</div>
          <div style="font-size:var(--fs-1); color:var(--text-muted);">Reported by ${t.citizenName}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:0.5rem; margin-top:auto;">
          <button class="action-btn btn-start" onclick="startFieldTask('${t.id}')">
            ⚡ Start Work
          </button>
          <button class="action-btn btn-resolve" onclick="resolveFieldTask('${t.id}')">
            ✅ Mark Resolved
          </button>
          <button class="action-btn btn-note" onclick="addFieldNote('${t.id}')">
            📝 Add Field Note / Photo
          </button>
        </div>
      </div>
    `;
  }).join('');

  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      fieldFilter = pill.getAttribute('data-filter');
      renderFieldTaskCards(tickets);
    });
  });
}

async function startFieldTask(ticketId) {
  try {
    if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
      await window.UMRED_API.api(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'In Progress' }),
      });
    }
  } catch (e) { console.error('startFieldTask failed', e); }
  const t = appData.tickets.find(t => t.id === ticketId);
  if (t && t.status === 'Open') { t.status = 'In Progress'; saveData(); }
  renderFieldOfficialView();
}

async function resolveFieldTask(ticketId) {
  try {
    if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
      await window.UMRED_API.api(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Resolved' }),
      });
    }
  } catch (e) { console.error('resolveFieldTask failed', e); }
  const t = appData.tickets.find(t => t.id === ticketId);
  if (t) {
    t.status = 'Resolved';
    t.resolvedDate = new Date().toISOString();
    saveData();
  }
  renderFieldOfficialView();
}

async function addFieldNote(ticketId) {
  const t = appData.tickets.find(t => t.id === ticketId);
  if (!t) return;

  const div = document.createElement('div');
  div.className = 'modal-overlay';
  div.style.display = 'flex';
  div.innerHTML = `
    <div style="background:var(--glass-bg-strong); border:1px solid var(--glass-border); border-radius:var(--radius); max-width:420px; width:92%; padding:1.25rem; display:flex; flex-direction:column; gap:0.75rem;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong style="color:var(--text-main);">Add Field Note / Photo</strong>
        <button onclick="closeAllOverlays()" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:var(--fs-3);">✕</button>
      </div>
      <div style="font-size:var(--fs-1);color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">Ticket ${ticketId}</div>
      <textarea id="field-note-text" class="form-input" rows="3" placeholder="Add a field note (work done, parts used, observations)..."></textarea>
      <div style="display:flex; gap:0.5rem; margin-bottom:0.5rem;">
        <input type="file" id="field-note-photo" accept="image/*" class="form-input" style="padding:0.4rem;">
      </div>
      <div style="display:flex; gap:0.5rem;">
        <button class="btn btn-secondary" onclick="saveFieldNote('${ticketId}')" style="flex:1;">Save Note</button>
        <button class="btn" onclick="closeAllOverlays()" style="flex:1;background:var(--glass-bg);border-color:var(--glass-border);color:var(--text-main);">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(div);
  document.body.classList.add('modal-open');
}

async function saveFieldNote(ticketId) {
  const text = document.getElementById('field-note-text')?.value.trim();
  if (!text) return;
  try {
    if (window.UMRED_API && window.UMRED_API.isLive && window.UMRED_API.isLive()) {
      await window.UMRED_API.api(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ field_notes: text }),
      });
    }
  } catch (e) { console.error('saveFieldNote failed', e); }
  const t = appData.tickets.find(t => t.id === ticketId);
  if (t) {
    if (!t.fieldNotes) t.fieldNotes = [];
    t.fieldNotes.push({ text, at: new Date().toISOString() });
    saveData();
  }
  closeAllOverlays();
  renderFieldOfficialView();
}

/* ===== Commissioner Dashboard ===== */

function renderCommissionerView() {
  if (!appData) return;
  const section = document.getElementById('commissioner-view');
  if (!section) return;

  const tickets = appData.tickets || [];
  const total = tickets.length;
  const resolved = tickets.filter(t => t.status === 'Resolved').length;
  const resolutionRate = total ? Math.round((resolved / total) * 100) : 100;
  const open = tickets.filter(t => t.status !== 'Resolved').length;
  const fieldStaff = 4;

  // Department breakdown
  const depts = ['Electrical', 'Water/Drainage', 'Sanitation', 'Roads & Civil'];

  // SLA watch list (open/high-priority tickets)
  const watchList = tickets.filter(t => t.status !== 'Resolved').slice(0, 6);

  section.innerHTML = `
    <div class="card-header no-print">
      <h2 class="card-title" data-i18n="commissionerDashboard">🏛️ Commissioner Dashboard</h2>
      <span style="font-size:var(--fs-1); color:var(--text-muted);">Executive oversight — Umred Pilot Zone</span>
    </div>

    <!-- Executive KPI Cards -->
    <div style="display:grid; grid-template-columns:repeat(2,1fr); gap:1rem; margin-bottom:1.5rem;">
      <div class="exec-kpi-card kpi-total">
        <div class="kpi-value">${total}</div>
        <div class="kpi-label" data-i18n="kpiTotal">Total Tickets</div>
      </div>
      <div class="exec-kpi-card kpi-resolution">
        <div class="kpi-value">${resolutionRate}%</div>
        <div class="kpi-label" data-i18n="kpiResolution">Resolution Rate</div>
      </div>
      <div class="exec-kpi-card kpi-response">
        <div class="kpi-value">~24h</div>
        <div class="kpi-label" data-i18n="kpiAvgResponse">Avg Response Time</div>
      </div>
      <div class="exec-kpi-card kpi-staff">
        <div class="kpi-value">${fieldStaff}</div>
        <div class="kpi-label" data-i18n="kpiFieldStaff">Active Field Staff</div>
      </div>
    </div>

    <!-- Dept Breakdown -->
    <div style="display:flex; flex-direction:column; gap:0.75rem; margin-bottom:1.5rem;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong style="color:var(--text-main); font-size:var(--fs-2);" data-i18n="deptBreakdown">Department Breakdown</strong>
        <span style="font-size:var(--fs-1); color:var(--text-muted);">SLA watch</span>
      </div>
      ${depts.map(dept => {
        const deptTickets = tickets.filter(t => t.department === dept);
        const deptResolved = deptTickets.filter(t => t.status === 'Resolved').length;
        const pct = deptTickets.length ? Math.round((deptResolved / deptTickets.length) * 100) : 100;
        return `
          <div class="dept-card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div class="dept-name">${dept} <span style="color:var(--text-muted); font-weight:500;">(${deptTickets.length})</span></div>
              <span style="font-weight:700; color:var(--accent-blue);">${pct}%</span>
            </div>
            <div class="sla-bar"><div class="sla-bar-fill" style="width:${pct}%;"></div></div>
            <div style="font-size:var(--fs-1); color:var(--text-muted); margin-top:0.25rem;">${pct === 100 ? 'All resolved' : deptResolved + ' resolved'}</div>
          </div>
        `;
      }).join('')}
    </div>

    <!-- SLA Watch List -->
    <div class="sla-watch-list">
      <strong style="color:var(--text-main); font-size:var(--fs-2);" data-i18n="slaWatchList">SLA Watch List — Escalations</strong>
      ${watchList.length ? watchList.map(t => {
        const prioClass = t.priority === 'Critical' ? 'critical' : t.priority === 'High' ? 'high' : t.priority === 'Medium' ? 'medium' : 'low';
        return `
          <div class="sla-watch-item ${prioClass}">
            <div style="flex:1;">
              <div class="item-title">${t.id}</div>
              <div class="item-sla">${t.slaWindow || 'Standard'}</div>
              <div class="item-status" style="color:var(--text-muted);">${t.status} • ${t.department}</div>
            </div>
            <div style="font-size:var(--fs-1); color:var(--text-muted); white-space:nowrap;">${t.location}</div>
          </div>
        `;
      }).join('') : `<div class="glass-panel" style="padding:1rem; text-align:center; color:var(--text-muted);">No escalation items pending.</div>`}
    </div>
  `;

  applyTranslations();
}
let kioskInterval = null;
function toggleKioskMode() {
  document.body.classList.toggle('kiosk-mode');
  if (document.body.classList.contains('kiosk-mode')) {
    kioskInterval = setInterval(() => {
      const tabs = ['map','analytics'];
      const current = document.querySelector('.tab-btn.active')?.getAttribute('data-view') || 'map';
      const next = tabs[(tabs.indexOf(current)+1) % tabs.length];
      document.querySelector(`.tab-btn[data-view="${next}"]`)?.click();
    }, 8000);
  } else { clearInterval(kioskInterval); }
}
document.addEventListener('DOMContentLoaded', async () => {
  try {
    await loadData();
  } catch (e) {
    console.error('loadData failed, falling back to seed', e);
    localStorage.removeItem('umred_smart_zone_data');
    localStorage.removeItem('umred_storage_version');
  }
  try { initTabs(); } catch (e) { console.error('initTabs', e); }
  try { updateHeaderMetrics(); } catch (e) { console.error('updateHeaderMetrics', e); }
  try { initMapView(); } catch (e) { console.error('initMapView', e); }
  try { initPortalView(); } catch (e) { console.error('initPortalView', e); }
  try { initAnalyticsView(); } catch (e) { console.error('initAnalyticsView', e); }
  try { initReportView(); } catch (e) { console.error('initReportView', e); }
  try { setAppMode(currentMode); } catch (e) { console.error('setAppMode', e); }
  if (currentMode === 'command') { try { renderMapView(); } catch (e) { console.error('renderMapView', e); } }
  const savedLang = localStorage.getItem('umred_lang') || 'en';
  if (typeof setLanguage === 'function') { try { setLanguage(savedLang); } catch (e) { console.error('setLanguage', e); } }
});
// Splash screen controller — bulletproof failsafe
(function() {
  const splash = document.getElementById('splash-screen');
  if (!splash) return;
  if (sessionStorage.getItem('umred_splash_seen') === '1') { splash.remove(); return; }
  sessionStorage.setItem('umred_splash_seen', '1');
  const bar = document.getElementById('splash-bar');
  const status = document.getElementById('splash-status');
  const msgs = ['Connecting to Umred Smart Grid…','Loading Live Zone Telemetry…','Ready'];
  let i = 0;
  const msgTimer = setInterval(() => { if (status) status.textContent = msgs[Math.min(i, msgs.length-1)]; i++; }, 700);
  setTimeout(() => { if (bar) bar.style.width = '100%'; }, 1000);
  function closeSplash() {
    clearInterval(msgTimer);
    splash.style.opacity = '0';
    splash.style.transform = 'scale(1.04)';
    splash.style.pointerEvents = 'none';
    splash.style.visibility = 'hidden';
    splash.style.display = 'none';
    setTimeout(() => { try { splash.remove(); } catch (e) {} }, 420);
  }
  setTimeout(closeSplash, 1800); // guaranteed failsafe
  splash.addEventListener('click', closeSplash);
})();

// Centralized Overlay & Touch-Freeze Fixer
let _scrollY = 0;
// Static modals defined in index.html must never be removed from the DOM.
// Only dynamically-created overlays are eligible for removal.
const STATIC_MODAL_IDS = new Set(['led-modal', 'ticket-confirm-modal']);

function closeAllOverlays() {
  document.querySelectorAll('.modal-overlay, #story-overlay').forEach(el => {
    // Hide immediately
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    el.style.visibility = 'hidden';
    // Restore display for static modals so they can be reopened later
    if (STATIC_MODAL_IDS.has(el.id)) {
      el.style.display = 'none';
    } else {
      setTimeout(() => { el.remove(); }, 320);
    }
  });
  document.body.classList.remove('modal-open');
  document.body.style.overflow = '';
  document.body.style.position = '';
  document.body.style.width = '';
  document.body.style.top = '';
  if (_scrollY) { window.scrollTo(0, _scrollY); _scrollY = 0; }
}
function scrollToCitizenHome() {
  closeAllOverlays();
  window.scrollTo(0, 0);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllOverlays(); });
// Track scroll when modal opens
(function() {
  const origAdd = document.body.classList.add.bind(document.body.classList);
  const obs = new MutationObserver(() => {
    if (document.body.classList.contains('modal-open')) { _scrollY = window.scrollY; }
  });
  obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();

/* ===== 2027 Bento Dashboard Helpers ===== */

function openView(viewId) {
  if (!viewId) return;
  try { closeAllOverlays(); } catch (e) {}
  // Hide every .app-view / .view-section container
  document.querySelectorAll('.app-view, .view-section').forEach((sec) => { sec.style.display = 'none'; sec.classList.remove('active', 'view-enter'); });
  // Reveal only #view-${viewId}
  const target = document.getElementById(`view-${viewId}`) || document.getElementById(`${viewId}-view`);
  if (!target) return;
  target.style.display = 'block';
  target.classList.add('active');
  // GPU entrance
  requestAnimationFrame(() => {
    target.classList.add('view-enter');
  });
  // Reset scroll
  window.scrollTo(0, 0);
  try { document.getElementById('main-content').scrollTop = 0; } catch (e) {}
  try { document.querySelector('.app-container').scrollTop = 0; } catch (e) {}
  // Sync active state across desktop sidebar + bottom nav
  document.querySelectorAll('.nav-item, .bottom-nav-item, .tab-btn').forEach((n) => n.classList.remove('active'));
  document.querySelectorAll(`[data-view="${viewId}"]`).forEach((n) => n.classList.add('active'));
  try { renderCurrentView(viewId); } catch (e) { console.error('renderCurrentView', e); }
}

function switchView(viewName) { openView(viewName); }

// Event delegation: every [data-view] button opens its view
document.addEventListener('click', (e) => {
  const btn = e.target && e.target.closest ? e.target.closest('[data-view]') : null;
  if (!btn) return;
  const v = btn.getAttribute('data-view');
  if (!v) return;
  e.preventDefault();
  openView(v);
});

function toggleDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const overlay = document.getElementById('drawer-overlay');
  if (drawer) drawer.classList.toggle('open');
  if (overlay) overlay.classList.toggle('open');
}

function animateCountUp(el, target, duration = 1200, suffix = '') {
  if (!el) return;
  const start = 0;
  const startTime = performance.now();
  const isFloat = String(target).includes('.');
  function tick(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = start + (target - start) * eased;
    el.textContent = (isFloat ? value.toFixed(1) : Math.round(value)) + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
