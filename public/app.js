
const NAV = {
  landlord: [
    ['dashboard', 'Dashboard', 'grid'],
    ['dorm', 'My Place', 'building'],
    ['tenants', 'Manage Tenants', 'users'],
    ['bills', 'Rent & Bills', 'wallet'],
    ['maint', 'Maintenance Requests', 'wrench'],
  ],
  dormer: [
    ['dashboard', 'Dashboard', 'grid'],
    ['dorm', 'My Place', 'building'],
    ['bills', 'Rent & Bills', 'wallet'],
    ['shared', 'Shared Expenses', 'users'],
    ['allowance', 'Allowance Tracker', 'wallet'],
    ['maint', 'Maintenance Requests', 'wrench'],
  ],
};

/* Pages reached from the top bar or sidebar footer */
const EXTRA_PAGES = {
  notifications: ['Notifications', notificationsView],
  account: ['Account Information', accountView],
};

function shell(page, title, openRequests, hasUnread) {
  const isLandlord = me.role === 'landlord';
  const space = isLandlord ? 'Landlord space' : 'Tenant space';
  return `<div class="shell">
    <aside class="sidebar" id="sidebar">
      ${logo()}
      <div class="dorm-chip">${tile('building')}<div><b>${esc(myDorm?.name || space)}</b><small>${esc(myDorm ? (isLandlord ? (myDorm.branch || myDorm.address) : 'Your home away from home') : 'Not joined yet')}</small></div></div>
      ${isLandlord && myBranches.length ? `<span class="eyebrow">Active branch</span><select class="branch-select" data-act="switchBranch" aria-label="Active branch">${myBranches.map((b) => `<option value="${esc(b.id)}" ${b.active ? 'selected' : ''}>${esc(b.name)} · ${esc(b.branch || b.address)}</option>`).join('')}</select>` : ''}
      <span class="eyebrow">${isLandlord ? 'Manage your space' : 'Your little space'}</span>
      <nav class="nav">${NAV[me.role].map(([id, label, i]) => `<a href="#/${id}" class="${id === page ? 'active' : ''}">${icon(i)}<span>${label}</span>${isLandlord && id === 'maint' && openRequests ? `<span class="count">${openRequests}</span>` : ''}</a>`).join('')}</nav>
      <div class="spacer"></div>
      <div class="help-card">${icon('spark')}<b>A little help?</b><p>We’re here to make your stay a little easier.</p><button class="link" data-act="help">Visit the help center ${icon('arrow')}</button></div>
      <button class="link logout" data-act="logout">${icon('logout')} Log out</button>
      <a class="user" href="#/account">${avatar(me, 'me')}<span>${esc(me.name)}<small>${isLandlord ? 'Landlord' : 'Tenant'} account</small></span></a>
    </aside>
    <div>
      <div class="topbar">
        <button class="icon-btn menu" data-act="menu" aria-label="Open menu">${icon('menu')}</button>
        <div class="crumbs"><span>${space}</span><span>›</span><b>${title}</b></div>
        <div class="date">${icon('calendar')}${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>
        <a class="icon-btn ${hasUnread ? 'dot' : ''}" href="#/notifications" aria-label="Notifications">${icon('bell')}</a>
        <a class="avatar me" href="#/account" aria-label="Your account">${me.photo ? `<img src="${esc(me.photo)}" alt="">` : initials(me.name)}</a>
      </div>
      <main class="page"><div id="content"><p class="muted">Loading…</p></div>
        <div class="page-foot"><span>A little less hassle. A little more home.</span><span>Made with care by <span>stardorm.</span> ♡</span></div></main>
    </div>
  </div>`;
}

let myBranches = []; // branches owned by the landlord
let drawNumber = 0; // lets a newer page replace one that is still loading
let lastPage = '';

async function route() {
  const thisDraw = ++drawNumber;
  actions = { ...globalActions };
  const hash = (location.hash || '#/').slice(2);
  const app = $('#app');
  if (hash !== lastPage) {
    window.scrollTo(0, 0);
    lastPage = hash;
  }
  document.querySelectorAll('.overlay').forEach((o) => o.close());

  if (!me) {
    app.innerHTML = hash === 'login' || hash === 'register' ? authPage(hash) : landingPage();
    return;
  }

  const extra = EXTRA_PAGES[hash];
  const found = NAV[me.role].find((n) => n[0] === hash) || NAV[me.role][0];
  const page = extra ? hash : found[0];
  const title = extra ? extra[0] : found[1];

  let openRequests = 0;
  let hasUnread = false;
  myDorm = null;
  try {
    if (me.dormId) {
      const [{ dorm }, notes] = await Promise.all([api('/dorm'), loadNotifications()]);
      myDorm = dorm;
      if (me.role === 'landlord') myBranches = await api('/branches');
      openRequests = me.role === 'landlord' ? (await api('/maint')).filter((m) => m.status !== 'Resolved').length : 0;
      hasUnread = notes.some((n) => !readList().includes(n.id));
    }
  } catch (err) {
    toast(err.message);
  }
  if (thisDraw !== drawNumber || !me) return;

  const scroll = window.scrollY;
  app.innerHTML = shell(page, title, openRequests, hasUnread);
  const content = $('#content');
  try {
    const needsDorm = me.role === 'dormer' && !me.dormId && !['allowance', 'account', 'notifications'].includes(page);
    if (needsDorm) await joinView(content);
    else await (extra ? extra[1] : VIEWS[me.role][page])(content);
    window.scrollTo(0, scroll);
  } catch (err) {
    content.innerHTML = `<div class="card empty">${esc(err.message)}<br><br><button class="btn" data-act="retry">Try again</button></div>`;
  }
}

function logout(silent) {
  token = null;
  me = null;
  localStorage.removeItem('sd_tok');
  if (silent !== true) toast('See you around!');
  location.hash = '#/';
  route();
}

/* Click handlers available on every page */
const globalActions = {
  retry: () => route(),
  switchBranch: async (el) => {
    try {
      await api('/branches/' + el.value + '/switch', 'PUT');
      me = await api('/me');
      route();
    } catch (err) {
      toast(err.message);
    }
  },
  help: () => openHelp(),
  menu: () => $('#sidebar').classList.toggle('open'),
  tab: (el) => {
    activeTab[el.dataset.key] = el.dataset.value;
    route();
  },
  register: (el) => {
    chosenRole = el.dataset.role;
    location.hash = '#/register';
  },
  chooseRole: (el) => {
    chosenRole = el.dataset.role;
    route();
  },
  eye: (el) => {
    const input = el.previousElementSibling;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    el.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  },
  logout: () =>
    modal('See you around?', '<p>Taking a little break? You can come back and explore your space any time.</p>', [
      { label: 'Maybe later' },
      { label: 'Log out', style: 'primary', run: () => logout() },
    ]),
};

document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-act]');
  if (target && target.tagName !== 'SELECT' && actions[target.dataset.act]) {
    e.preventDefault();
    actions[target.dataset.act](target);
  } else if (e.target.closest('.nav a')) {
    $('#sidebar')?.classList.remove('open');
  }
});
document.addEventListener('change', (e) => {
  const target = e.target;
  if (target.tagName === 'SELECT' && actions[target.dataset.act]) actions[target.dataset.act](target);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.dataset.form) submitAuth(e.target);
});
window.addEventListener('hashchange', route);

(async () => {
  if (token) {
    try {
      me = await api('/me');
    } catch {
      token = null;
    }
  }
  if (me && ['', '#/', '#/login', '#/register'].includes(location.hash)) location.hash = '#/dashboard';
  else route();
})();
