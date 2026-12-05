/* Pages and windows used by both landlords and tenants. */

const CATEGORIES = ['Plumbing', 'Electrical', 'Air conditioning', 'Furniture', 'General repairs'];
const BILL_TYPES = ['All', 'Rent', 'Electricity', 'Water', 'Internet'];
const BILL_ICONS = { Rent: ['building', ''], Electricity: ['bolt', 'gold'], Water: ['drop', 'blue'], Internet: ['wifi', 'green'] };

const billName = (b) =>
  `<div class="with-icon">${tile(...(BILL_ICONS[b.category] || ['receipt']))}<div><b>${esc(b.name)}</b><small>${esc(b.category)} · ${esc(b.frequency)}</small></div></div>`;

/* ---------- maintenance ---------- */
VIEWS.landlord.maint = VIEWS.dormer.maint = async (el) => {
  const isLandlord = me.role === 'landlord';
  const list = await api('/maint');
  const filters = ['All', 'Pending', 'In Progress', 'Resolved'];
  const tab = currentTab('maint', filters);
  let query = '';

  const statusCard = (status, iconName, color) =>
    `<button class="card status-card" data-act="tab" data-key="maint" data-value="${status}">${tile(iconName, color)}<span><span class="small muted">${status}</span><b>${String(list.filter((m) => m.status === status).length).padStart(2, '0')}</b></span>${icon('arrow')}</button>`;

  const draw = () => {
    const shown = list.filter((m) => (tab === 'All' || m.status === tab) && (m.title + m.room + m.by).toLowerCase().includes(query));
    $('#requests').innerHTML = table(
      ['Reported issue', 'Room', 'Reported by', 'Date', 'Status', ''],
      shown.map((m) => `<tr><td><b>${esc(m.title)}</b><small>${esc(m.no)} · ${esc(m.category)}</small></td><td><span class="badge outline">${esc(m.room)}</span></td><td>${esc(m.by)}</td><td>${formatDate(m.date)}</td><td>${badge(m.status)}</td><td><button class="link" data-act="viewRequest" data-id="${m.id}">View details ${icon('chevron')}</button></td></tr>`),
      'No requests here yet.',
    );
  };

  el.innerHTML = `${pageHead(isLandlord ? 'A beautifully managed place' : 'A space to call yours', 'A little care makes a happy home', isLandlord ? 'Keep your dormitory comfortable, one request at a time.' : 'Something needs fixing? We’re here to help.', isLandlord ? '' : `<button class="btn primary" data-act="newRequest">${icon('plus')} New request</button>`)}
  <div class="stack">
    <div class="stats three">${statusCard('Pending', 'clock', 'gold')}${statusCard('In Progress', 'wrench', '')}${statusCard('Resolved', 'check', 'green')}</div>
    <div class="card">${cardHead('Maintenance requests', 'A comfortable home is in the details.', `<div class="search">${icon('search')}<input id="search" placeholder="Search requests…" aria-label="Search requests"></div>`)}${tabs('maint', filters)}<div id="requests"></div></div>
  </div>
  <p class="care-note">${icon('heart')} A quick response can make someone’s day a little better.</p>`;
  draw();
  $('#search').oninput = (e) => {
    query = e.target.value.toLowerCase();
    draw();
  };

  actions.viewRequest = (button) => {
    const m = list.find((x) => x.id === button.dataset.id);
    modal(
      'A closer look',
      `<p class="card-head" style="margin:16px 0 0"><span class="muted">${esc(m.no)}</span>${badge(m.status)}</p>
       <h2>${esc(m.title)}</h2>
       <p class="muted">${esc(m.room)} · ${formatDate(m.date)} · ${esc(m.category)}</p>
       <p class="notice">${esc(m.description)}</p>
       <p class="with-icon"><span class="avatar">${initials(m.by)}</span><span><span class="small muted">Reported by</span><br><b>${esc(m.by)}</b></span></p>
       ${isLandlord ? `<label for="f_status">Update request status</label><select id="f_status" name="status">${options(filters.slice(1), m.status)}</select>` : ''}`,
      isLandlord
        ? [{ label: 'Maybe later' }, { label: 'Save status', style: 'primary', run: saveThen((o) => api('/maint/' + m.id, 'PUT', formValues(o)), 'Status updated') }]
        : undefined,
    );
  };

  actions.newRequest = () =>
    modal(
      'Let’s take care of it',
      selectField('Category', 'category', options(CATEGORIES)) +
        field('Issue title', 'title', { placeholder: 'e.g. Leaking bathroom faucet' }) +
        `<label class="required" for="f_description">Description</label><textarea id="f_description" name="description" rows="4" placeholder="Tell your landlord what needs attention…"></textarea>`,
      [{ label: 'Maybe later' }, { label: 'Submit request', style: 'primary', run: saveThen((o) => api('/maint', 'POST', formValues(o)), 'Request sent') }],
    );
};

/* ---------- notifications (built from your current bills and requests) ---------- */
const readKey = () => 'sd_read_' + me.id;
const readList = () => JSON.parse(localStorage.getItem(readKey()) || '[]');

async function loadNotifications() {
  if (!me.dormId) return [];
  const items = [];
  const add = (id, group, iconName, color, title, text, date, link) =>
    items.push({ id, group, iconName, color, title, text, date, link });
  const requests = await api('/maint');

  requests.forEach((m) =>
    add(`m-${m.id}-${m.status}`, 'Requests', m.status === 'Resolved' ? 'check' : 'wrench', '',
      m.status === 'Resolved' ? 'All fixed up' : me.role === 'landlord' ? `A little help in ${m.room}` : 'Maintenance request update',
      `${m.title} · ${m.status} · reported by ${m.by}`, m.resolvedAt || m.date, '#/maint'),
  );

  if (me.role === 'landlord') {
    const [approvals, { tenants }] = await Promise.all([api('/approvals'), api('/tenants')]);
    approvals.forEach((p) => add('p-' + p.id, 'Payments', 'wallet', 'green', 'A payment needs your review', `${p.tenant} submitted ${peso(p.amount)} for ${p.bill}.`, p.at, '#/bills'));
    tenants.forEach((t) => add('t-' + t.id, 'Tenants', 'users', 'gold', 'Welcome to the neighborhood', `${t.name} joined your dormitory.`, t.joined, '#/tenants'));
  } else {
    const [bills, reminders] = await Promise.all([api('/bills'), api('/reminders')]);
    reminders.forEach((r) =>
      add('r-' + r.id, 'Payments', 'bell', r.level === 'overdue' ? 'red' : 'gold',
        r.level === 'overdue' ? 'Reminder: you have overdue payments' : 'Reminder: you have unpaid bills',
        `${r.sender} sent a reminder for ${r.bills} (${peso(r.amount)} in total). Please settle it soon.`, r.at.slice(0, 10), '#/bills'),
    );
    bills.filter((b) => b.status !== 'paid').forEach((b) => add(`b-${b.id}-${b.status}`, 'Payments', 'clock', 'gold', `${b.name}: ${STATUS_LABELS[b.status]}`, `${peso(b.amount)} · due ${formatDate(b.due)}`, b.due, '#/bills'));
  }
  // reminders from the landlord always sit at the top, newest first
  return items.sort((a, b) => b.id.startsWith('r-') - a.id.startsWith('r-') || (a.date < b.date ? 1 : -1));
}

async function notificationsView(el) {
  const items = await loadNotifications();
  const filters = me.role === 'landlord' ? ['All', 'Requests', 'Payments', 'Tenants'] : ['All', 'Requests', 'Payments'];
  const tab = currentTab('notes', filters);
  const read = readList();
  const shown = items.filter((n) => tab === 'All' || n.group === tab);

  el.innerHTML = `${pageHead(me.role === 'landlord' ? 'A beautifully managed place' : 'A little space to call yours', 'A few little things to know', 'Your community updates, all in one quiet corner.', `<button class="btn" data-act="readAll">${icon('check')} Mark all as read</button>`)}
  <div class="card notification-list">${tabs('notes', filters)}
    ${shown.map((n) => `<button class="list-row ${read.includes(n.id) ? '' : 'unread'}" data-act="openNote" data-id="${n.id}">${tile(n.iconName, n.color)}<div><b>${esc(n.title)}</b><p>${esc(n.text)}</p><small class="muted">${formatDate(n.date)}</small></div>${icon('chevron')}</button>`).join('') || '<div class="empty">You’re all caught up.</div>'}
  </div>`;

  const markRead = (ids) => localStorage.setItem(readKey(), JSON.stringify([...new Set([...readList(), ...ids])]));
  actions.readAll = () => {
    markRead(items.map((n) => n.id));
    route();
  };
  actions.openNote = (button) => {
    const n = items.find((x) => x.id === button.dataset.id);
    markRead([n.id]);
    location.hash = n.link;
  };
}

/* ---------- account ---------- */
async function accountView(el) {
  const isLandlord = me.role === 'landlord';
  el.innerHTML = `${pageHead(isLandlord ? 'A managed place' : 'A little space to call yours', 'A little about you', 'Keep your details up to date, so we can stay connected.')}
  <div class="profile">
    <div class="card profile-card"><div class="art"></div>${avatar(me)}<h2>${esc(me.name)}</h2><span class="badge">${isLandlord ? 'Landlord' : 'Tenant'}</span>
      <p>Part of the Stardorm community since ${formatDate(me.joined, { month: 'long', year: 'numeric' })}</p><button class="btn" data-act="editProfile">${icon('edit')} Edit profile</button>
      <div class="photo-actions"><label class="btn">${icon('upload')} ${me.photo ? 'Change photo' : 'Add photo'}<input type="file" id="me_photo" accept="image/png,image/jpeg" hidden></label>${me.photo ? `<button class="link" data-act="removePhoto">Remove photo</button>` : ''}</div></div>
    <div>
      <div class="card">${cardHead('Personal information', 'The little details that help us know you.', `<button class="link" data-act="editProfile">Edit ${icon('edit')}</button>`)}
        <div class="row-2">${detail('Full name', me.name)}${detail('Email address', me.email)}${detail('Contact number', me.phone)}${detail('Account type', isLandlord ? 'Landlord · Property owner' : 'Tenant')}${isLandlord ? '' : detail('School or workplace', me.org || '–')}</div>
      </div>
      <button class="link" data-act="logout" style="margin-top:16px">${icon('logout')} Log out of your account</button>
    </div>
  </div>`;

  $('#me_photo').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2e6) return toast('Photo is too large (max 2 MB)');
    try {
      me = await api('/me/photo', 'PUT', { photo: await readFile(file) });
      toast('Profile photo updated');
      route();
    } catch (err) {
      toast(err.message);
    }
  };
  actions.removePhoto = async () => {
    try {
      me = await api('/me/photo', 'PUT', { photo: '' });
      toast('Profile photo removed');
      route();
    } catch (err) {
      toast(err.message);
    }
  };

  actions.editProfile = () =>
    modal('Edit your profile', field('Full name', 'name', { value: me.name }) + field('Contact number', 'phone', { type: 'tel', value: me.phone }), [
      { label: 'Maybe later' },
      { label: 'Save changes', style: 'primary', run: saveThen(async (o) => (me = await api('/me', 'PUT', formValues(o))), 'Profile updated') },
    ]);
}

/* ---------- help window ---------- */
const HELP = {
  landlord: [
    ['building', 'Settle your dormitory in', 'Open My Dormitory to update your property details and photo.'],
    ['users', 'Bring your community together', 'Share your 6-digit joining code from Manage Tenants.'],
    ['wallet', 'Keep the little things in order', 'Create bills and view payment statuses in Rent & Bills.'],
    ['wrench', 'Stay on top of repairs', 'Review requests in Maintenance Requests and update them to In Progress or Resolved.'],
    ['receipt', 'Confirm payments', 'In Rent & Bills, open a payment under Payment approvals to review the receipt.'],
  ],
  dormer: [
    ['building', 'Join your dormitory', 'Enter the 6-digit joining code from your landlord in My Dormitory.'],
    ['wallet', 'Pay your bills', 'Open Rent & Bills to record your payment and upload your receipt.'],
    ['users', 'Share the costs', 'Add roommate purchases in Shared Expenses.'],
    ['calendar', 'Watch your allowance', 'Set your monthly allowance and log expenses in Allowance Tracker.'],
    ['wrench', 'Report a problem', 'Send a request in Maintenance Requests and track its status.'],
  ],
};

const FAQ = [
  ['I forgot my password.', 'Password recovery isn’t available yet. Email support for help.'],
  ['How do I edit my profile?', 'Select your name at the bottom of the sidebar, then choose Edit profile.'],
  ['Where do I see updates?', 'Select the bell at the top of any page.'],
];

function openHelp() {
  modal(
    'A little help, right here',
    `<p>A little guidance to help you feel right at home.</p>
     ${HELP[me.role].map(([i, title, text]) => `<div class="help-item">${tile(i)}<div><small>${title}</small>${text}</div></div>`).join('')}
     <p class="eyebrow" style="margin-top:22px">Quick answers</p>
     ${FAQ.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}
     <p>Still stuck? Email us at <a href="mailto:StardormSupport@gmail.com">StardormSupport@gmail.com</a></p>`,
  );
}
