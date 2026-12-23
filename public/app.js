/* Cursus — interface d'administration (JS pur, aucune dépendance) */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M17 3a2.83 2.83 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  spark: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.2-8.55"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el = document) => el.querySelector(sel);
const money = (n) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n) + ' Ar';const day = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');
const LABEL = { pending: 'En attente', active: 'Active', completed: 'Terminée', unpaid: 'Impayée', paid: 'Payée' };
const badge = (v) => `<span class="badge b-${v}">${LABEL[v] || v}</span>`;

let token = sessionStorage.getItem('cursus_token');
let route = 'dashboard';
const view = { page: 1, q: '', f1: '', f2: '', sort: '' };

/* ---------- API ---------- */
async function api(method, path, body) {
  const res = await fetch('/api/v1' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return { success: true };
  const json = await res.json().catch(() => ({ success: false, message: 'Réponse invalide.' }));
  if (res.status === 401 && token) { logout(); }
  json.status = res.status;
  return json;
}
function toast(msg, error = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (error ? ' error' : '');
  t.innerHTML = `${ic(error ? 'info' : 'check')}<span>${esc(msg)}</span>`;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 4200);
}

/* ---------- Modales ---------- */
function modal(html) {
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  o.addEventListener('mousedown', (e) => { if (e.target === o) o.remove(); });
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { o.remove(); document.removeEventListener('keydown', k); } });
  document.body.append(o);
  return o;
}
function formModal({ title, fields, values = {}, submit, onDone }) {
  const o = modal(`<h3>${esc(title)}</h3><form novalidate>
    ${fields.map((f) => `<div class="field" ${f.half ? '' : ''}><label for="f_${f.name}">${f.label}</label>
      ${f.options ? `<select id="f_${f.name}" name="${f.name}">${f.options.map((op) => `<option value="${op.v}" ${String(values[f.name]) === String(op.v) ? 'selected' : ''}>${esc(op.t)}</option>`).join('')}</select>`
        : `<input id="f_${f.name}" name="${f.name}" type="${f.type || 'text'}" ${f.step ? `step="${f.step}"` : ''} value="${esc(values[f.name] ?? '')}">`}
      <span class="err" data-err="${f.name}"></span></div>`).join('')}
    <div class="btns"><button type="button" class="btn btn-ghost" data-close>Annuler</button><button class="btn btn-primary">${ic('check')}Enregistrer</button></div></form>`);
  $('[data-close]', o).onclick = () => o.remove();
  $('input,select', o)?.focus();
  $('form', o).onsubmit = async (e) => {
    e.preventDefault();
    const body = {};
    fields.forEach((f) => { const v = new FormData(e.target).get(f.name); if (v !== '' && v !== null) body[f.name] = v; });
    const r = await submit(body);
    o.querySelectorAll('[data-err]').forEach((x) => (x.textContent = ''));
    if (r.success) { o.remove(); toast(r.message || 'Enregistré'); onDone(); }
    else if (r.errors) Object.entries(r.errors).forEach(([k, v]) => { const el = $(`[data-err="${k}"]`, o); if (el) el.textContent = v[0]; });
    else toast(r.message, true);
  };
}
function confirmModal(text, action, done) {
  const o = modal(`<h3>Confirmer la suppression</h3><p style="color:var(--muted);margin:0 0 18px">${esc(text)}</p>
    <div class="btns"><button class="btn btn-ghost" data-close>Annuler</button><button class="btn btn-primary" data-ok>${ic('trash')}Supprimer</button></div>`);
  $('[data-close]', o).onclick = () => o.remove();
  $('[data-ok]', o).onclick = async () => {
    const r = await action(); o.remove();
    if (r.success) { toast('Suppression effectuée'); done(); } else toast(r.message, true);
  };
}

/* ---------- Auth ---------- */
function logout() { token = null; sessionStorage.removeItem('cursus_token'); render(); }
function dialSvg() {
  let ticks = '';
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * Math.PI * 2, long = k % 10 === 0, r1 = long ? 360 : 368, r2 = 378;
    ticks += `<line x1="${400 + r1 * Math.cos(a)}" y1="${400 + r1 * Math.sin(a)}" x2="${400 + r2 * Math.cos(a)}" y2="${400 + r2 * Math.sin(a)}" stroke="rgba(243,220,184,${long ? .5 : .16})" stroke-width="${long ? 1.6 : 1}"/>`;
  }
  return `<svg class="dial" viewBox="0 0 800 800" aria-hidden="true"><defs>
    <linearGradient id="arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dcb8"/><stop offset="1" stop-color="#c4854a" stop-opacity=".1"/></linearGradient></defs>
    <g class="ticks">${ticks}</g>
    <circle cx="400" cy="400" r="340" fill="none" stroke="rgba(243,220,184,.14)"/>
    <circle cx="400" cy="400" r="340" fill="none" stroke="url(#arc)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="520 1700" transform="rotate(-70 400 400)"/>
    <circle cx="400" cy="400" r="285" fill="none" stroke="rgba(255,255,255,.07)" stroke-dasharray="2 9"/>
    <circle cx="400" cy="400" r="230" fill="none" stroke="rgba(168,40,61,.45)"/></svg>`;
}
function loginView() {
  $('#root').innerHTML = `<div class="login">
    ${dialSvg()}
    <span class="chip glass c1" aria-hidden="true">${ic('users')}Étudiants</span>
    <span class="chip glass c2" aria-hidden="true">${ic('book')}Cours</span>
    <span class="chip glass c3" aria-hidden="true">${ic('clip')}Inscriptions</span>
    <span class="chip glass c4" aria-hidden="true">${ic('spark')}Descriptions par IA</span>
    <form class="login-card glass" id="lf" novalidate>
      <div class="brand"><span class="mark">${ic('cap')}</span>Cursus</div>
      <h2>Bon retour</h2>
      <p class="lead">Connectez-vous pour piloter votre école.</p>
      <div class="field"><label for="em">Email</label><input id="em" type="email" value="admin@ecole.test" autocomplete="username"><span class="err" id="e1"></span></div>
      <div class="field"><label for="pw">Mot de passe</label><input id="pw" type="password" value="Admin@2027" autocomplete="current-password"><span class="err" id="e2"></span></div>
      <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:6px" id="lb">${ic('out')}Se connecter</button>
      <p class="hint" style="text-align:center">Compte de test : <code>admin@ecole.test</code> / <code>Admin@2027</code></p>
    </form>
    <div class="login-foot">API documentée sur <a href="/api/docs">/api/docs</a></div></div>`;
  $('#lf').onsubmit = async (e) => {
    e.preventDefault(); $('#e1').textContent = $('#e2').textContent = '';
    const r = await api('POST', '/auth/login', { email: $('#em').value, password: $('#pw').value });
    if (r.success) { token = r.data.token; sessionStorage.setItem('cursus_token', token); render(); }
    else if (r.errors) { $('#e1').textContent = r.errors.email?.[0] || ''; $('#e2').textContent = r.errors.password?.[0] || ''; }
    else $('#e2').textContent = r.message;
  };
}

/* ---------- Coque ---------- */
const NAV = [['dashboard', 'Tableau de bord', 'dashboard'], ['students', 'Étudiants', 'users'], ['courses', 'Cours', 'book'], ['instructors', 'Formateurs', 'cap'], ['enrollments', 'Inscriptions', 'clip']];
function shell() {
  $('#root').innerHTML = `<div class="app"><aside class="side">
    <div class="brand"><span class="mark">${ic('cap')}</span>Cursus</div>
    ${NAV.map(([k, t, i]) => `<button class="nav ${route === k ? 'on' : ''}" data-r="${k}">${ic(i)}<span>${t}</span></button>`).join('')}
    <div class="grow"></div>
    <a class="nav" href="/api/docs" target="_blank" rel="noopener">${ic('file')}<span>Documentation API</span></a>
    <button class="nav" id="lo">${ic('out')}<span>Déconnexion</span></button>
  </aside><main class="main" id="main"></main></div>`;
  document.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => go(b.dataset.r)));
  $('#lo').onclick = logout;
}
function go(r) { route = r; Object.assign(view, { page: 1, q: '', f1: '', f2: '', sort: '' }); render(); }
function render() {
  if (!token) return loginView();
  shell();
  ({ dashboard, students, courses, instructors, enrollments })[route]();
}
const header = (title, sub, tools = '') => `<div class="head"><div><h2>${title}</h2><div class="sub">${sub}</div></div><div class="tools">${tools}</div></div>`;
const pager = (meta) => `<div class="pager"><span>${meta.total} élément(s) — page ${meta.current_page} / ${meta.last_page}</span>
  <button class="icon-btn" data-pg="-1" ${meta.current_page <= 1 ? 'disabled' : ''} aria-label="Page précédente">${ic('left')}</button>
  <button class="icon-btn" data-pg="1" ${meta.current_page >= meta.last_page ? 'disabled' : ''} aria-label="Page suivante">${ic('right')}</button></div>`;
function bindPager(reload) { document.querySelectorAll('[data-pg]').forEach((b) => (b.onclick = () => { view.page += Number(b.dataset.pg); reload(); })); }
function bindSearch(reload) {
  const s = $('#q'); if (!s) return;
  let t; s.oninput = () => { clearTimeout(t); t = setTimeout(() => { view.q = s.value; view.page = 1; reload(); }, 300); };
}

/* ---------- Pages ---------- */
/* Mini-graphiques SVG (aucune dépendance) */
let vid = 0;
const spark = (vals) => {
  const id = 'g' + vid++, w = 124, h = 56, max = Math.max(...vals, 1), min = Math.min(...vals);
  const pts = vals.map((v, i) => [(i / Math.max(vals.length - 1, 1)) * w, h - 6 - ((v - min) / Math.max(max - min, 1)) * (h - 16)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const last = pts[pts.length - 1];
  return `<svg viewBox="0 0 ${w} ${h}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dcb8" stop-opacity=".35"/><stop offset="1" stop-color="#f3dcb8" stop-opacity="0"/></linearGradient></defs>
    <path d="${line} L${w} ${h} L0 ${h} Z" fill="url(#${id})"/><path d="${line}" class="s0" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="#f3dcb8"/><circle cx="${last[0]}" cy="${last[1]}" r="7" fill="#f3dcb8" opacity=".18"/></svg>`;
};
const bars = (vals) => {
  const max = Math.max(...vals, 1), n = vals.length, bw = 124 / (n * 1.6);
  return `<svg viewBox="0 0 124 56">${vals.map((v, i) => { const h = Math.max((v / max) * 50, 4), x = i * (124 / n) + (124 / n - bw) / 2;
    return `<rect x="${x.toFixed(1)}" y="${56 - h}" width="${bw.toFixed(1)}" height="${h}" rx="3" fill="${i === vals.indexOf(max) ? '#f3dcb8' : 'rgba(223,174,120,.38)'}"/>`; }).join('')}</svg>`;
};
const hbars = (vals) => {
  const max = Math.max(...vals, 1);
  return `<svg viewBox="0 0 124 56">${vals.slice(0, 4).map((v, i) => `<rect x="0" y="${i * 14 + 3}" width="124" height="7" rx="3.5" fill="rgba(255,255,255,.08)"/><rect x="0" y="${i * 14 + 3}" width="${Math.max((v / max) * 124, 8)}" height="7" rx="3.5" fill="${['#f3dcb8', '#dfae78', '#c4854a', '#a8283d'][i]}"/>`).join('')}</svg>`;
};
const arc = (parts, r = 20) => {
  const total = parts.reduce((a, p) => a + p.v, 0) || 1, C = 2 * Math.PI * r; let off = 0;
  return `<svg viewBox="0 0 64 64" style="width:64px;height:64px"><circle cx="32" cy="32" r="${r}" class="t" stroke-width="7"/>${parts.map((p) => {
    const len = (p.v / total) * C, el = p.v ? `<circle cx="32" cy="32" r="${r}" class="${p.c}" fill="none" stroke-width="7" stroke-dasharray="${Math.max(len - 2, 0.1)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 32 32)" stroke-linecap="round"/>` : '';
    off += len; return el; }).join('')}</svg>`;
};
const gauge = (pct) => {
  const r = 46, L = Math.PI * r, d = `M ${62 - r} 58 A ${r} ${r} 0 0 1 ${62 + r} 58`;
  return `<svg viewBox="0 0 124 64"><path d="${d}" class="t" stroke-width="9" stroke-linecap="round"/><path d="${d}" class="s1" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(pct / 100) * L} ${L}"/></svg><span class="pct" style="bottom:2px">${pct}%</span>`;
};
const ring = (pct) => `${arc([{ v: pct, c: 's0' }, { v: 100 - pct, c: 's3' }].map((p, i) => (i ? { v: p.v, c: 't' } : p)), 22)}<span class="pct">${pct}%</span>`;
const tile = (icon, label, value, note, viz) => `<div class="stat"><div><div class="lbl">${ic(icon)}${label}</div><b>${value}</b><div class="note">${note}</div></div><div class="viz">${viz}</div></div>`;

async function dashboard() {
  $('#main').innerHTML = header('Tableau de bord', "Vue d'ensemble de l'école") + `<div class="stats" id="st"></div><h3 class="panel-title">Dernières inscriptions</h3><div id="last"></div>`;
  const [s, c, i, e] = await Promise.all([api('GET', '/students?per_page=100'), api('GET', '/courses?per_page=100'), api('GET', '/instructors?per_page=100'), api('GET', '/enrollments?per_page=100')]);
  const st = s.data || [], co = c.data || [], ins = i.data || [], en = e.data || [];
  const n = (st) => en.filter((x) => x.status === st).length, tot = en.length || 1;
  const paid = en.filter((x) => x.payment_status === 'paid').length;
  const pctActive = Math.round((n('active') / tot) * 100), pctPaid = Math.round((paid / tot) * 100);
  // étudiants : cumul par date d'inscription
  const byDay = {}; st.forEach((x) => { const d = (x.enrolled_at || x.created_at || '').slice(0, 10); byDay[d] = (byDay[d] || 0) + 1; });
  let acc = 0; const cum = Object.keys(byDay).sort().map((d) => (acc += byDay[d]));
  if (cum.length < 2) cum.unshift(0);
  const perInstr = ins.map((x) => co.filter((k) => k.instructor_id === x.id).length);
  const mostLoaded = ins[perInstr.indexOf(Math.max(...perInstr, 0))];
  const avgPrice = co.length ? Math.round(co.reduce((a, k) => a + k.price, 0) / co.length) : 0;
  $('#st').innerHTML = [
    tile('users', 'Étudiants', s.meta?.total ?? 0, 'Croissance cumulée', spark(cum)),
    tile('book', 'Cours', c.meta?.total ?? 0, `Prix moyen ${money(avgPrice)}`, bars(co.map((k) => k.price))),
    tile('cap', 'Formateurs', i.meta?.total ?? 0, mostLoaded ? `Plus chargé : ${esc(mostLoaded.name.split(' ')[0])}` : 'Aucun cours', hbars(perInstr)),
    tile('clip', 'Inscriptions', e.meta?.total ?? 0, `<div class="legend"><span><i style="background:#f3dcb8"></i>${n('pending')} attente</span><span><i style="background:#c4854a"></i>${n('active')} actives</span><span><i style="background:#a8283d"></i>${n('completed')} finies</span></div>`,
      arc([{ v: n('pending'), c: 's0' }, { v: n('active'), c: 's1' }, { v: n('completed'), c: 's2' }])),
    tile('check', 'Inscriptions actives', n('active'), 'Part du total', ring(pctActive)),
    tile('spark', 'Paiements reçus', paid, `${en.length - paid} en attente de paiement`, gauge(pctPaid)),
  ].join('');
  $('#last').innerHTML = enrollTable(en.slice(0, 5));
  document.querySelectorAll('[data-c]').forEach((b) => (b.onclick = async () => { const x = await api('PATCH', `/enrollments/${b.dataset.c}/complete`); toast(x.message, !x.success); dashboard(); }));
}

async function students() {
  const load = async () => {
    const r = await api('GET', `/students?page=${view.page}&per_page=8&name=${encodeURIComponent(view.q)}`);
    $('#list').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Étudiant</th><th>Téléphone</th><th>Inscrit le</th><th></th></tr></thead><tbody>
      ${(r.data || []).map((s) => `<tr><td><b>${esc(s.name)}</b><div class="sub">${esc(s.email)}</div></td><td>${esc(s.phone || '—')}</td><td>${day(s.enrolled_at)}</td>
      <td class="actions"><button class="icon-btn" data-d="${s.id}" title="Détail">${ic('search')}</button><button class="icon-btn" data-e="${s.id}" title="Modifier">${ic('edit')}</button><button class="icon-btn" data-x="${s.id}" title="Supprimer">${ic('trash')}</button></td></tr>`).join('') || ''}
      </tbody></table>${r.data?.length ? '' : '<div class="empty">Aucun étudiant trouvé.</div>'}</div>` + (r.meta ? pager(r.meta) : '');
    bindPager(load);
    const byId = Object.fromEntries((r.data || []).map((s) => [s.id, s]));
    document.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => studentForm(byId[b.dataset.e], load)));
    document.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => confirmModal(`Supprimer ${byId[b.dataset.x].name} et ses inscriptions ?`, () => api('DELETE', '/students/' + b.dataset.x), load)));
    document.querySelectorAll('[data-d]').forEach((b) => (b.onclick = async () => {
      const d = (await api('GET', '/students/' + b.dataset.d)).data;
      const o = modal(`<h3>${esc(d.name)}</h3><p class="sub" style="color:var(--muted);margin:-10px 0 14px">${esc(d.email)}</p>
        ${d.enrollments.length ? d.enrollments.map((e) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--line)"><span>${esc(e.course_title)}</span><span>${badge(e.status)} ${badge(e.payment_status)}</span></div>`).join('') : '<div class="empty">Aucune inscription.</div>'}
        <div class="btns"><button class="btn btn-ghost" data-close>Fermer</button></div>`);
      $('[data-close]', o).onclick = () => o.remove();
    }));
  };
  $('#main').innerHTML = header('Étudiants', 'Gérez les étudiants inscrits', `<div class="search">${ic('search')}<input id="q" placeholder="Rechercher un nom" value="${esc(view.q)}"></div><button class="btn btn-primary" id="add">${ic('plus')}Nouvel étudiant</button>`) + '<div id="list"></div>';
  $('#add').onclick = () => studentForm(null, load);
  bindSearch(load); load();
}
function studentForm(s, done) {
  formModal({
    title: s ? "Modifier l'étudiant" : 'Nouvel étudiant', values: s || {},
    fields: [{ name: 'name', label: 'Nom complet' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Téléphone' }],
    submit: (b) => (s ? api('PUT', '/students/' + s.id, b) : api('POST', '/students', b)), onDone: done,
  });
}

async function courses() {
  const ins = (await api('GET', '/instructors?per_page=100')).data || [];
  const load = async () => {
    const q = `page=${view.page}&per_page=6&title=${encodeURIComponent(view.q)}${view.f1 ? '&instructor_id=' + view.f1 : ''}${view.sort ? '&sort=price&direction=' + view.sort : ''}`;
    const r = await api('GET', '/courses?' + q);
    $('#list').innerHTML = `<div class="grid">${(r.data || []).map((c) => `<article class="course">
      <div><h3>${esc(c.title)}</h3><div class="sub" style="color:var(--muted);font-size:13.5px">${esc(c.instructor_name)}</div></div>
      <div class="meta"><span>${ic('clock')}${c.duration_hours} h</span></div>
      <p class="desc ${c.description ? '' : 'none'}">${c.description ? esc(c.description) : "Pas encore de description."}</p>
      <div class="foot"><span class="price">${money(c.price)}</span><span>
        ${c.description ? '' : `<button class="btn btn-ghost btn-sm" data-g="${c.id}">${ic('spark')}Générer</button>`}
        <button class="icon-btn" data-e="${c.id}" title="Modifier">${ic('edit')}</button><button class="icon-btn" data-x="${c.id}" title="Supprimer">${ic('trash')}</button></span></div></article>`).join('')}</div>
      ${r.data?.length ? '' : '<div class="empty">Aucun cours trouvé.</div>'}` + (r.meta ? pager(r.meta) : '');
    bindPager(load);
    const byId = Object.fromEntries((r.data || []).map((c) => [c.id, c]));
    document.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => courseForm(byId[b.dataset.e], ins, load)));
    document.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => confirmModal(`Supprimer le cours « ${byId[b.dataset.x].title} » ?`, () => api('DELETE', '/courses/' + b.dataset.x), load)));
    document.querySelectorAll('[data-g]').forEach((b) => (b.onclick = async () => {
      b.disabled = true; b.innerHTML = `${ic('loader', 'spin')}Génération`;
      const r2 = await api('POST', `/courses/${b.dataset.g}/generate-description`);
      if (r2.success) { toast('Description générée'); load(); } else { toast(r2.message, true); load(); }
    }));
  };
  $('#main').innerHTML = header('Cours', 'Catalogue des formations', `<div class="search">${ic('search')}<input id="q" placeholder="Rechercher un titre" value="${esc(view.q)}"></div>
    <select id="fi" aria-label="Formateur"><option value="">Tous les formateurs</option>${ins.map((i) => `<option value="${i.id}" ${String(view.f1) === String(i.id) ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select>
    <select id="so" aria-label="Tri"><option value="">Tri par défaut</option><option value="asc" ${view.sort === 'asc' ? 'selected' : ''}>Prix croissant</option><option value="desc" ${view.sort === 'desc' ? 'selected' : ''}>Prix décroissant</option></select>
    <button class="btn btn-primary" id="add">${ic('plus')}Nouveau cours</button>`) + '<div id="list"></div>';
  $('#fi').onchange = (e) => { view.f1 = e.target.value; view.page = 1; load(); };
  $('#so').onchange = (e) => { view.sort = e.target.value; view.page = 1; load(); };
  $('#add').onclick = () => courseForm(null, ins, load);
  bindSearch(load); load();
}
function courseForm(c, ins, done) {
  formModal({
    title: c ? 'Modifier le cours' : 'Nouveau cours', values: c || {},
    fields: [{ name: 'title', label: 'Titre' }, { name: 'price', label: 'Prix (EUR)', type: 'number', step: '1' }, { name: 'duration_hours', label: 'Durée (heures)', type: 'number' },
      { name: 'instructor_id', label: 'Formateur', options: ins.map((i) => ({ v: i.id, t: `${i.name} — ${i.specialty}` })) }],
    submit: (b) => (c ? api('PUT', '/courses/' + c.id, b) : api('POST', '/courses', b)), onDone: done,
  });
}

async function instructors() {
  const load = async () => {
    const r = await api('GET', `/instructors?page=${view.page}&per_page=8`);
    $('#list').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Formateur</th><th>Spécialité</th><th>Ajouté le</th></tr></thead><tbody>
      ${(r.data || []).map((i) => `<tr><td><b>${esc(i.name)}</b><div class="sub">${esc(i.email)}</div></td><td>${esc(i.specialty)}</td><td>${day(i.created_at)}</td></tr>`).join('')}</tbody></table></div>` + (r.meta ? pager(r.meta) : '');
    bindPager(load);
  };
  $('#main').innerHTML = header('Formateurs', "L'équipe pédagogique", `<button class="btn btn-primary" id="add">${ic('plus')}Nouveau formateur</button>`) + '<div id="list"></div>';
  $('#add').onclick = () => formModal({ title: 'Nouveau formateur', fields: [{ name: 'name', label: 'Nom complet' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'specialty', label: 'Spécialité' }], submit: (b) => api('POST', '/instructors', b), onDone: load });
  load();
}

function enrollTable(rows) {
  if (!rows.length) return '<div class="table-wrap"><div class="empty">Aucune inscription.</div></div>';
  return `<div class="table-wrap"><table><thead><tr><th>Étudiant</th><th>Cours</th><th>Statut</th><th>Paiement</th><th></th></tr></thead><tbody>
    ${rows.map((e) => `<tr><td><b>${esc(e.student_name)}</b></td><td>${esc(e.course_title)}</td><td>${badge(e.status)}</td><td>${badge(e.payment_status)}</td>
    <td class="actions">${e.status !== 'completed' ? `<button class="btn btn-ghost btn-sm" data-c="${e.id}">${ic('check')}Terminer</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
async function enrollments() {
  const load = async () => {
    const q = `page=${view.page}&per_page=8${view.f1 ? '&status=' + view.f1 : ''}${view.f2 ? '&payment_status=' + view.f2 : ''}`;
    const r = await api('GET', '/enrollments?' + q);
    $('#list').innerHTML = enrollTable(r.data || []) + (r.meta ? pager(r.meta) : '');
    bindPager(load);
    document.querySelectorAll('[data-c]').forEach((b) => (b.onclick = async () => { const x = await api('PATCH', `/enrollments/${b.dataset.c}/complete`); toast(x.message, !x.success); load(); }));
  };
  const opt = (map, cur) => Object.entries(map).map(([v, t]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`).join('');
  $('#main').innerHTML = header('Inscriptions', 'Suivi des parcours et des paiements', `
    <select id="s1" aria-label="Statut"><option value="">Tous les statuts</option>${opt({ pending: 'En attente', active: 'Active', completed: 'Terminée' }, view.f1)}</select>
    <select id="s2" aria-label="Paiement"><option value="">Tous les paiements</option>${opt({ unpaid: 'Impayée', paid: 'Payée' }, view.f2)}</select>
    <button class="btn btn-primary" id="add">${ic('plus')}Inscrire</button>`) + '<div id="list"></div>';
  $('#s1').onchange = (e) => { view.f1 = e.target.value; view.page = 1; load(); };
  $('#s2').onchange = (e) => { view.f2 = e.target.value; view.page = 1; load(); };
  $('#add').onclick = async () => {
    const [st, co] = await Promise.all([api('GET', '/students?per_page=100'), api('GET', '/courses?per_page=100')]);
    formModal({ title: 'Inscrire un étudiant', fields: [
      { name: 'student_id', label: 'Étudiant', options: st.data.map((s) => ({ v: s.id, t: s.name })) },
      { name: 'course_id', label: 'Cours', options: co.data.map((c) => ({ v: c.id, t: c.title })) }],
      submit: (b) => api('POST', '/enrollments', b), onDone: load });
  };
  load();
}

render();
