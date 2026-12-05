/* Shared helpers: state, API calls, formatting, UI building blocks and modal. */

let token = localStorage.getItem('sd_tok');
let me = null;
let myDorm = null;
let chosenRole = 'dormer';
let actions = {}; 
const activeTab = {};
const VIEWS = { landlord: {}, dormer: {} };

const $ = (selector, root = document) => root.querySelector(selector);

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- formatting ---------- */
const peso = (n) =>
  (n < 0 ? '-₱' : '₱') + Math.abs(Number(n || 0)).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const toDate = (iso) => new Date(iso + 'T00:00:00');
const formatDate = (iso, options = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  iso ? toDate(iso).toLocaleDateString('en-US', options) : '–';
const monthName = (ym) => formatDate(ym + '-01', { month: 'short' });
const todayIso = () => new Date().toISOString().slice(0, 10);
const daysFromNow = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const thisMonth = () => todayIso().slice(0, 7);
const monthLabel = () => formatDate(todayIso(), { month: 'long', year: 'numeric' });
const avatar = (u, cls = '') => `<span class="avatar ${cls}">${u && u.photo ? `<img src="${esc(u.photo)}" alt="">` : initials(u && u.name)}</span>`;
const firstName = () => esc(me.name.split(' ')[0]);
const initials = (name) => esc(String(name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase());
const total = (list, key = 'amount') => list.reduce((sum, item) => sum + item[key], 0);
const spacedCode = (code) => `${esc(code.slice(0, 3))} ${esc(code.slice(3))}`;

/* ---------- server ---------- */
async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) logout(true);
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
}

const readFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

/* ---------- UI building blocks ---------- */
const STATUS_LABELS = { paid: 'Paid', unpaid: 'Unpaid', overdue: 'Overdue', pending: 'Pending Approval', rejected: 'Rejected' };

const badge = (status) =>
  `<span class="badge status ${esc(status.toLowerCase().replace(' ', '-'))}">${esc(STATUS_LABELS[status] || status)}</span>`;

const arrowLink = (label, href) => `<a class="link" href="${href}">${label} ${icon('arrow')}</a>`;

const tile = (name, color = '') => `<span class="tile ${color}">${icon(name)}</span>`;

const pageHead = (eyebrow, title, subtitle, buttons = '') =>
  `<div class="page-head"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${subtitle}</p></div><div class="actions">${buttons}</div></div>`;

const cardHead = (title, subtitle, extra = '') =>
  `<div class="card-head"><div><h3>${title}</h3>${subtitle ? `<p>${subtitle}</p>` : ''}</div>${extra}</div>`;

const statCard = ({ label, value, note = '', iconName, color = '', warm = false }) =>
  `<div class="card stat ${warm ? 'warm' : ''}"><span class="label">${label}</span>${iconName ? tile(iconName, color) : '<span></span>'}<span class="value">${value}</span><small>${note}</small></div>`;

const table = (columns, rows, emptyText) =>
  rows.length
    ? `<div class="table-wrap"><table><thead><tr>${columns.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : `<div class="empty">${emptyText}</div>`;

const currentTab = (key, list) => activeTab[key] || list[0];

const tabs = (key, list) =>
  `<div class="tabs">${list.map((t) => `<button class="${currentTab(key, list) === t ? 'active' : ''}" data-act="tab" data-key="${key}" data-value="${t}">${t}</button>`).join('')}</div>`;

const options = (list, selected) =>
  list.map((o) => `<option ${o === selected ? 'selected' : ''}>${esc(o)}</option>`).join('');

const detail = (label, value) => `<div class="detail"><span>${label}</span>${esc(value)}</div>`;

/* bar chart with gridlines. items: [{ label, value }] */
function barChart(items) {
  const step = Math.pow(10, Math.floor(Math.log10(Math.max(...items.map((i) => i.value), 1000))));
  const max = Math.ceil(Math.max(...items.map((i) => i.value), 1000) / step) * step;
  const short = (v) => '₱' + +(v / 1000).toFixed(2) + 'k';
  return `<div class="chart" role="img" aria-label="${esc(items.map((i) => i.label + ' ' + peso(i.value)).join(', '))}">
    <div class="axis">${[4, 3, 2, 1, 0].map((n) => `<span>${short((max * n) / 4)}</span>`).join('')}</div>
    <div class="plot">${items.map((i, n) => `<div class="column ${n === items.length - 1 ? 'current' : ''}" title="${peso(i.value)}"><div class="track"><div class="bar" style="height:${(i.value / max) * 100}%"></div></div><small>${i.label}</small></div>`).join('')}</div>
  </div>`;
}

/* ---------- modal ---------- */
/* buttons: [{ label, style, run }]. A button without `run` just closes the window. */
function modal(title, body, buttons = [{ label: 'All good' }]) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header><div><span class="eyebrow">The little things, taken care of</span><h2>${esc(title)}</h2></div><button class="icon-btn" data-close aria-label="Close">${icon('close')}</button></header>
    <div class="content">${body}<div class="error" role="alert"></div></div>
    <footer>${buttons.map((b, i) => `<button class="btn ${b.style || ''}" data-i="${i}">${b.label}</button>`).join('')}</footer>
  </div>`;

  const onKey = (e) => e.key === 'Escape' && close();
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  document.addEventListener('keydown', onKey);
  overlay.close = close;

  overlay.addEventListener('click', async (e) => {
    if (e.target === overlay || e.target.closest('[data-close]')) return close();
    const button = e.target.closest('[data-i]');
    if (!button) return;
    const { run } = buttons[button.dataset.i];
    if (!run) return close();
    button.disabled = true;
    try {
      await run(overlay);
      close();
    } catch (err) {
      $('.error', overlay).textContent = err.message;
      button.disabled = false;
    }
  });

  overlay.addEventListener('change', (e) => {
    if (e.target.name === 'split') overlay.firstElementChild.classList.toggle('custom', e.target.value === 'custom');
  });

  document.body.append(overlay);
  $('input, select, textarea, button', $('.content', overlay))?.focus();
  return overlay;
}

/* Values of every named field inside a modal */
function formValues(root) {
  const data = {};
  root.querySelectorAll('[name]').forEach((field) => {
    if (field.type !== 'checkbox' && field.type !== 'file') data[field.name] = field.value;
  });
  return data;
}

/* Run a save, show a message, then redraw the page */
const saveThen = (save, message) => async (overlay) => {
  await save(overlay);
  if (message) toast(message);
  route();
};

const field = (label, name, { type = 'text', placeholder = '', value = '', extra = '' } = {}) =>
  `<div><label class="required" for="f_${name}">${label}</label><input id="f_${name}" name="${name}" type="${type}" placeholder="${placeholder}" value="${esc(value)}" ${extra}></div>`;

const selectField = (label, name, optionsHtml) =>
  `<div><label class="required" for="f_${name}">${label}</label><select id="f_${name}" name="${name}">${optionsHtml}</select></div>`;
