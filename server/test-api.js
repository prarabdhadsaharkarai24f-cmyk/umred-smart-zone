// server/test-api.js — Commercial Stress Test for Umred Smart Zone backend
// Usage: node server/test-api.js [baseUrl]  (defaults to http://localhost:3000)
const BASE = process.env.TEST_BASE || 'http://localhost:3000';
const JWT_SECRET = process.env.JWT_SECRET || 'umred-super-secret-change-in-prod';
const jwt = require('jsonwebtoken');

let pass = 0, fail = 0;
const results = [];
function check(name, cond, detail = '') {
  if (cond) { pass++; results.push(`  PASS  ${name}`); }
  else { fail++; results.push(`  FAIL  ${name}  ${detail}`); }
}
async function req(method, path, opts = {}) {
  const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
  if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
  const body = opts.body ? (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body)) : undefined;
  const res = await fetch(BASE + path, { method, headers, body });
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  return { status: res.status, data };
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function main() {
  console.log('\n=== Umred Smart Zone Commercial Stress Test ===');
  console.log('Base:', BASE);
  console.log('\n--- 1. Health ---');
  const h = await req('GET', '/api/health');
  check('GET /api/health returns 200', h.status === 200, `status=${h.status}`);
  check('health ok:true', h.data && h.data.ok === true);
  check('health db:connected', h.data && h.data.db === 'connected');
  check('health uptimeSec number', h.data && typeof h.data.uptimeSec === 'number');
  check('health memoryMb number', h.data && typeof h.data.memoryMb === 'number');
  check('health activeStreams number', h.data && typeof h.data.activeStreams === 'number');
  check('health ticketCount number', h.data && typeof h.data.ticketCount === 'number');

  console.log('\n--- 2. Auth / Error handling ---');
  const badLogin = await req('POST', '/api/auth/login', { body: { username: 'admin', password: 'wrong' } });
  check('invalid login returns 401', badLogin.status === 401, `status=${badLogin.status}`);
  const noBody = await req('POST', '/api/auth/login', { body: {} });
  check('empty login returns 400', noBody.status === 400, `status=${noBody.status}`);

  console.log('\n--- 3. Auth tokens for roles ---');
  const fieldLogin = await req('POST', '/api/auth/login', { body: { username: 'field', password: 'field123' } });
  const commLogin = await req('POST', '/api/auth/login', { body: { username: 'commissioner', password: 'admin123' } });
  const devLogin = await req('POST', '/api/auth/login', { body: { username: 'developer', password: 'dev123' } });
  check('field login works', fieldLogin.status === 200 && fieldLogin.data && fieldLogin.data.token);
  check('commissioner login works', commLogin.status === 200 && commLogin.data && commLogin.data.token);
  check('developer login works', devLogin.status === 200 && devLogin.data && devLogin.data.token);
  const fieldT = fieldLogin.data && fieldLogin.data.token;
  const commT = commLogin.data && commLogin.data.token;
  const devT = devLogin.data && devLogin.data.token;

  console.log('\n--- 4. Full CRUD lifecycle ---');
  // 4a. Citizen creates ticket
  const citizenLogin = await req('POST', '/api/auth/login', { body: { username: 'citizen', password: 'citizen' } });
  const citizenT = citizenLogin.data && citizenLogin.data.token;
  const newTicket = await req('POST', '/api/tickets', {
    token: citizenT,
    body: { category: 'Streetlight', sector: 'Nagpur Road / Bypass', description: 'Stress test ticket', reporter_name: 'Test Citizen', priority: 'High' },
  });
  check('citizen creates ticket (201)', newTicket.status === 201, `status=${newTicket.status} ${JSON.stringify(newTicket.data).slice(0,200)}`);
  const ticketId = newTicket.data && newTicket.data.id;
  check('ticket has code', newTicket.data && /UMR-2026-\d+/.test(newTicket.data.ticketCode));
  check('ticket status Submitted', newTicket.data && newTicket.data.status === 'Submitted');

  // 4b. Field updates status + adds note
  const fieldPatch = await req('PATCH', `/api/tickets/${ticketId}`, {
    token: fieldT,
    body: { status: 'In Progress', field_notes: 'Stress test field note' },
  });
  check('field updates ticket (200)', fieldPatch.status === 200, `status=${fieldPatch.status}`);
  check('status updated to In Progress', fieldPatch.data && fieldPatch.data.status === 'In Progress');
  check('field note added', fieldPatch.data && fieldPatch.data.fieldNotes && fieldPatch.data.fieldNotes.length > 0);

  // 4c. Field can't delete (only developer/higher)
  const fieldDelete = await req('DELETE', `/api/tickets/${ticketId}`, { token: fieldT });
  check('field delete forbidden (403)', fieldDelete.status === 403, `status=${fieldDelete.status}`);

  // 4d. Commissioner views analytics
  const analytics = await req('GET', '/api/analytics/summary');
  check('analytics 200', analytics.status === 200);
  check('analytics ticketCount > 0', analytics.data && analytics.data.activeTickets >= 1, JSON.stringify(analytics.data).slice(0,200));

  // 4e. Commissioner views audit logs
  const auditLogs = await req('GET', '/api/audit-logs', { token: commT });
  check('commissioner GET /api/audit-logs (200)', auditLogs.status === 200, `status=${auditLogs.status}`);
  check('audit logs has entries', auditLogs.data && Array.isArray(auditLogs.data) && auditLogs.data.length > 0);
  check('audit log has ticket_create', auditLogs.data && auditLogs.data.some(a => a.action === 'ticket_create'));
  check('audit log has ticket_update', auditLogs.data && auditLogs.data.some(a => a.action === 'ticket_update'));

  // 4f. Citizen CANNOT update ticket (403)
  const citizenPatch = await req('PATCH', `/api/tickets/${ticketId}`, { token: citizenT, body: { status: 'Resolved' } });
  check('citizen patch forbidden (403)', citizenPatch.status === 403, `status=${citizenPatch.status}`);

  // 4g. Commissioner resolves ticket
  const commResolve = await req('PATCH', `/api/tickets/${ticketId}`, { token: commT, body: { status: 'Resolved', priority: 'Critical' } });
  check('commissioner resolves (200)', commResolve.status === 200, `status=${commResolve.status}`);
  check('status Resolved', commResolve.data && commResolve.data.status === 'Resolved');

  // 4h. Notice publish (commissioner)
  const notice = await req('POST', '/api/notices', { token: commT, body: { title: 'Stress Test Notice', body: 'Test notice body', priority: 'Normal' } });
  check('commissioner publishes notice (201)', notice.status === 201, `status=${notice.status}`);
  check('notice has id', notice.data && notice.data.id);

  // 4i. Asset toggle (field)
  const assets = await req('GET', '/api/assets');
  check('GET /api/assets works', assets.status === 200 && assets.data && assets.data.length > 0);
  const assetId = assets.data && assets.data[0] && assets.data[0].id;
  const assetPatch = await req('PATCH', `/api/assets/${assetId}`, { token: fieldT, body: { status: 'fault', health_pct: 60 } });
  check('field toggles asset (200)', assetPatch.status === 200, `status=${assetPatch.status}`);
  check('asset status fault', assetPatch.data && assetPatch.data.status === 'fault');
  check('asset health_pct 60', assetPatch.data && assetPatch.data.healthPct === 60);

  console.log('\n--- 5. Validation (400, no crash) ---');
  const badTicket = await req('POST', '/api/tickets', {
    token: citizenT,
    body: { category: 'INVALID_CAT', sector: 'Nowhere', description: 'x', reporter_name: 'x' },
  });
  check('malformed ticket category -> 400', badTicket.status === 400, `status=${badTicket.status}`);
  check('malformed ticket has error message', badTicket.data && badTicket.data.error);

  const badSector = await req('POST', '/api/tickets', {
    token: citizenT,
    body: { category: 'Streetlight', sector: 'Invalid Sector', description: 'x', reporter_name: 'x' },
  });
  check('malformed sector -> 400', badSector.status === 400, `status=${badSector.status}`);

  const missingFields = await req('POST', '/api/tickets', {
    token: citizenT,
    body: { category: 'Streetlight' },
  });
  check('missing fields -> 400', missingFields.status === 400, `status=${missingFields.status}`);

  const badStatus = await req('PATCH', `/api/tickets/${ticketId}`, { token: fieldT, body: { status: 'InvalidStatus' } });
  check('invalid status patch -> 400', badStatus.status === 400, `status=${badStatus.status}`);

  const badHealth = await req('PATCH', `/api/assets/${assetId}`, { token: fieldT, body: { health_pct: 999 } });
  check('invalid health_pct -> 400', badHealth.status === 400, `status=${badHealth.status}`);

  console.log('\n--- 6. Malformed JSON body (400, no crash) ---');
  const malformedJson = await fetch(BASE + '/api/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + citizenT },
    body: '{"broken": ',
  });
  check('malformed JSON -> 400 (not 500)', malformedJson.status === 400, `status=${malformedJson.status}`);

  console.log('\n--- 7. Oversized payload (413, no crash) ---');
  const bigBody = await req('POST', '/api/tickets', {
    token: citizenT,
    body: { category: 'Streetlight', sector: 'Nagpur Road / Bypass', description: 'x'.repeat(2 * 1024 * 1024), reporter_name: 'x' },
  });
  check('oversized body -> 413', bigBody.status === 413, `status=${bigBody.status}`);

  console.log('\n--- 8. Server still alive after all abuse ---');
  const after = await req('GET', '/api/health');
  check('server alive after 400/413/500 tests', after.status === 200 && after.data.ok === true);
  check('DB not corrupted after abuse', after.data && after.data.db === 'connected');

  console.log('\n--- 9. SSE connectivity ---');
  try {
    const es = new (require('events').EventSource ? require('events').EventSource : (() => { throw new Error('no EventSource in node'); }))('');
  } catch (e) { /* node doesn't have EventSource; skip gracefully */ }
  // Use raw fetch to test SSE endpoint
  const sseResp = await fetch(BASE + '/api/stream');
  check('SSE endpoint returns 200', sseResp.status === 200, `status=${sseResp.status}`);
  check('SSE content-type text/event-stream', (sseResp.headers.get('content-type') || '').includes('text/event-stream'));
  await new Promise(resolve => {
    const reader = sseResp.body.getReader();
    reader.read().then(({ value }) => {
      const text = new TextDecoder().decode(value || new Uint8Array());
      check('SSE has : connected ping', text.includes(': connected'));
      resolve();
    }).catch(() => resolve());
  });
  sseResp.body.cancel().catch(() => {});

  console.log('\n=== RESULTS ===');
  results.forEach(r => console.log(r));
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail === 0) console.log('✅ ALL TESTS PASSED');
  else console.log('❌ SOME TESTS FAILED');
  process.exit(fail === 0 ? 0 : 1);
}

main().catch(e => {
  console.error('Test harness error:', e);
  process.exit(1);
});