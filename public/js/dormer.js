/* Tenant pages. */

const DORMER_EYEBROW = 'A little space to call yours';

/* Shown until the tenant joins a dormitory */
async function joinView(el) {
  el.innerHTML = `${pageHead('Welcome', 'Join your dormitory', 'Enter the 6-digit code your landlord shared with you.')}
  <div class="card" style="max-width:420px"><label for="join-code">Joining code</label><input id="join-code" inputmode="numeric" maxlength="7" placeholder="482 916" style="font-size:22px;letter-spacing:.2em">
    <div class="error" id="join-error" role="alert"></div><button class="btn primary" data-act="join">Join dormitory</button></div>`;
  actions.join = async () => {
    try {
      me = await api('/join', 'POST', { code: $('#join-code').value });
      toast('Welcome home!');
      route();
    } catch (err) {
      $('#join-error').textContent = err.message;
    }
  };
}

const paymentHistory = (bills) =>
  `<div class="card">${cardHead('Payment history', 'Your past payment activity in one place')}
    ${table(['Payment / date', 'Amount', 'Status'], bills.filter((b) => b.status === 'paid' || b.status === 'pending').map((b) => `<tr><td><b>${esc(b.name)}</b><small>${b.paidOn ? formatDate(b.paidOn) : ''}</small></td><td>${peso(b.amount)}</td><td>${badge(b.status)}</td></tr>`), 'No payments yet.')}</div>`;

function forecast(allowance, spent) {
  if (!allowance) return '<h3 class="forecast">Set a monthly allowance to see your forecast.</h3>';
  const now = new Date();
  const day = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const left = allowance - spent;
  if (spent === 0) return '<h3 class="forecast">No expenses logged yet this month.</h3>';
  if (left <= 0) return '<h3 class="forecast">You’ve used your whole allowance.</h3>';
  const perDay = spent / day;
  const lastDay = day + Math.floor(left / perDay);
  const until = new Date(now.getFullYear(), now.getMonth(), lastDay).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  return `<h3 class="forecast">${lastDay >= daysInMonth ? 'At this pace your allowance lasts the whole month.' : `At this pace your allowance lasts until ${until}.`}</h3>
    <p>${peso(perDay)} per day so far · ${peso(left)} remaining.</p><p class="small muted" style="margin:14px 0">An estimate from this month’s spending. Future spending may differ.</p>`;
}

VIEWS.dormer.dashboard = async (el) => {
  const [d, bills, updates] = await Promise.all([api('/dashboard'), api('/bills'), loadNotifications()]);
  const next = d.next;
  const left = d.allowance - d.spent;

  el.innerHTML = `${pageHead(DORMER_EYEBROW, `Welcome back, ${firstName()}`, 'Home sweet dorm. Here’s how your month is looking.', `<button class="btn" data-act="goExpense">${icon('plus')} Add expense</button>`)}
  <div class="stack">
    <div class="cols-wide" style="grid-template-columns:2.35fr 1fr">
      <div class="banner"><div class="text"><span class="eyebrow">✦ A little less hassle, a little more home</span><h2>Your space to grow.<br>We’ll handle the little things.</h2><p>Bills, budgets, and a place to belong. All right here.</p>${arrowLink('View my dormitory', '#/dorm')}</div>${BUILDING}</div>
      <div class="card community"><div class="top">${tile('bed')}<span class="eyebrow">Your little corner</span></div><h3>${esc(myDorm.name)}</h3><span class="pin">${icon('pin')}${esc(myDorm.address)}</span>
        <div><span class="big">${esc((d.room || '–').replace('Room ', ''))}</span> <span class="small muted">${d.room ? 'Your room' : 'No room assigned yet'}</span></div><div class="progress"><i style="width:100%"></i></div><span class="small muted">A lovely place to call home</span></div>
    </div>
    <div class="stats">
      ${statCard({ label: 'Total paid this month', value: peso(d.paid), note: 'Approved bill payments', iconName: 'wallet' })}
      ${statCard({ label: 'Amount due', value: peso(d.due), note: 'All unpaid bills', iconName: 'receipt', color: 'gold', warm: true })}
      ${statCard({ label: 'Next payment due', value: next ? formatDate(next.due, { month: 'short', day: '2-digit' }) : 'All clear', note: next ? `${esc(next.name)} · ${peso(next.amount)}` : 'Nothing due', iconName: 'calendar', color: 'green' })}
      ${statCard({ label: 'Allowance remaining', value: peso(left), note: !d.allowance ? 'Set it in Allowance Tracker' : left >= 0 ? 'You’re staying on track' : 'You’re over your allowance', iconName: 'wallet' })}
    </div>
    <div class="cols-wide">
      <div class="card">${cardHead('Your spending overview', 'Good habits start with a little overview.', '<span class="small muted">Last 6 months</span>')}
        <p class="chart-total"><b>${peso(total(d.monthly, 'v'))}</b><span class="small muted">last 6 months</span></p>${barChart(d.monthly.map((m) => ({ label: monthName(m.m), value: m.v })))}</div>
      <div class="card next-bill">${cardHead('Coming up next', 'A little reminder goes a long way.')}
        ${next ? `${tile('calendar', 'gold')}<p>${esc(next.name)}</p><strong>${peso(next.amount)}</strong><p class="small muted">Due on ${formatDate(next.due)}</p>${badge(next.s)}<br><a class="btn primary" href="#/bills">${icon('wallet')} View payment options</a>` : `${tile('check', 'green')}<p>You’re all paid up.</p>`}</div>
    </div>
    <div class="cols-even">
      <div class="card">${cardHead('A little look ahead', 'Your allowance burn-rate forecast')}${tile('wallet')}${forecast(d.allowance, d.spent)}<div>${arrowLink('Open allowance tracker', '#/allowance')}</div></div>
      <div class="card">${cardHead('Your latest updates', '', '<a class="link" href="#/notifications">View all</a>')}
        ${updates.slice(0, 3).map((n) => `<a class="list-row" href="${n.link}">${tile(n.iconName, n.color)}<div><b>${esc(n.title)}</b><p>${esc(n.text)}</p></div>${icon('chevron')}</a>`).join('') || '<div class="empty">No updates yet.</div>'}</div>
    </div>
    ${paymentHistory(bills)}
    ${next ? `<div class="heads-up">${tile('calendar', 'gold')}<div><b>A friendly heads-up: ${esc(next.name)} ${next.s === 'overdue' ? 'is overdue.' : 'is coming up.'}</b><br>Due on ${formatDate(next.due)}. Plan ahead for a worry-free month.</div>${arrowLink('View my bills', '#/bills')}</div>` : ''}
  </div>`;

  actions.goExpense = () => {
    activeTab.openExpense = true;
    location.hash = '#/allowance';
  };
};

VIEWS.dormer.dorm = async (el) => {
  const { dorm: d, rooms } = await api('/dorm');
  el.innerHTML = `${pageHead(DORMER_EYEBROW, 'Your home away from home', 'Everything about your dormitory in one place.')}
  <div class="stack">
    <div class="cols-wide" style="align-items:start">
      <div class="card property"><div class="cover">${d.photo ? `<img src="${esc(d.photo)}" alt="Photo of ${esc(d.name)}">` : BUILDING}</div>
        <div class="body"><span class="eyebrow">Welcome home</span><h2>${esc(d.name)}</h2><span class="pin">${icon('pin')}${esc(d.address)}</span></div></div>
      <div class="card">${cardHead('Dormitory information')}${detail('Your room', me.room || 'Not assigned yet')}${detail('Accommodation type', d.type)}${detail('Monthly rent', peso(d.rent))}${detail('Landlord', d.landlord)}${detail('Contact number', d.contact)}</div>
    </div>
    <div class="card">${cardHead('Your neighbors', 'The people who share your home.')}
      <div class="rooms">${rooms.filter((r) => r.tenants.length).map((r) => `<div class="room">${icon('bed')}<b>${esc(r.name)}</b><small>${r.tenants.map(esc).join(', ')}</small></div>`).join('') || '<p class="muted">No rooms assigned yet.</p>'}</div></div>
  </div>`;
};

VIEWS.dormer.bills = async (el) => {
  const bills = await api('/bills');
  const tab = currentTab('bills', BILL_TYPES);
  const monthly = bills.filter((b) => b.due.startsWith(thisMonth()));
  const week = daysFromNow(7);
  const shortDay = { month: 'short', day: 'numeric' };
  const button = (b) =>
    b.status === 'unpaid' || b.status === 'overdue' ? `<button class="btn primary" data-act="pay" data-id="${b.id}">Pay bill</button>` : '';

  el.innerHTML = `${pageHead(DORMER_EYEBROW, 'A clear view of what’s due', 'Your bills, payment options, and receipts, together in one place.')}
  <div class="stack">
    <div class="stats">
      ${statCard({ label: 'Total bills this month', value: peso(total(monthly)), note: monthLabel() + ' billing period', iconName: 'receipt' })}
      ${statCard({ label: 'Paid this month', value: peso(total(monthly.filter((b) => b.status === 'paid'))), note: 'A little progress, every payment', iconName: 'wallet', color: 'green' })}
      ${statCard({ label: 'Unpaid balances', value: peso(total(bills.filter((b) => b.status !== 'paid'))), note: 'Includes earlier bills', iconName: 'clock', color: 'gold', warm: true })}
      ${statCard({ label: 'Due this week', value: bills.filter((b) => b.due >= todayIso() && b.due <= week && b.status === 'unpaid').length + ' bills', note: `${formatDate(todayIso(), shortDay)} – ${formatDate(week, shortDay)}`, iconName: 'calendar' })}
    </div>
    <div class="card">${cardHead('Your billing overview', 'A little planning for a worry-free month.')}${tabs('bills', BILL_TYPES)}
      ${table(['Bill details', 'Amount', 'Due date', 'Status', 'Action'], bills.filter((b) => tab === 'All' || b.category === tab).map((b) => `<tr><td>${billName(b)}</td><td>${peso(b.amount)}</td><td>${formatDate(b.due)}</td><td>${badge(b.status)}</td><td>${button(b)}</td></tr>`), 'No bills here yet.')}</div>
    ${paymentHistory(bills)}
  </div>`;

  actions.pay = (btn) => {
    const b = bills.find((x) => x.id === btn.dataset.id);
    const submit = async (o) => {
      const file = $('[name=file]', o).files[0];
      if (file && file.size > 4e6) throw Error('Receipt is too large (max 4 MB)');
      await api(`/bills/${b.id}/pay`, 'POST', { method: $('[name=method]', o).value, receipt: await readFile(file) });
    };
    modal(
      'One less thing to think about',
      `<div class="amount-box">${esc(b.name)}<strong>${peso(b.amount)}</strong><span class="small muted">For ${esc(myDorm.name)} · ${esc(me.room || 'No room yet')}</span></div>
       ${selectField('How would you like to pay?', 'method', options(['Online transfer / e-wallet', 'Bank deposit', 'Cash handed to landlord']))}
       <p class="small muted">Upload proof of a payment arranged directly with your landlord. This form records payment details; it does not transfer money.</p>
       <div class="upload">${icon('upload')}<br>Upload your e-receipt<br><span class="small muted">PNG, JPG, or PDF</span><input type="file" name="file" accept="image/png,image/jpeg,application/pdf" aria-label="Receipt file"></div>
       <p class="small muted">All payment submissions need landlord verification.</p>`,
      [{ label: 'Maybe later' }, { label: 'Submit for verification', style: 'primary', run: saveThen(submit, 'Sent for verification') }],
    );
  };
};

VIEWS.dormer.shared = async (el) => {
  const [list, mates] = await Promise.all([api('/shared'), api('/mates')]);
  const filters = ['All', 'Created by me', 'Unpaid', 'Pending Approval', 'Paid', 'Rejected'];
  const tab = currentTab('shared', filters);
  const mine = (s) => s.contribs.find((c) => c.userId === me.id);
  const created = list.filter((s) => s.creatorId === me.id);
  const matches = {
    All: () => true,
    'Created by me': (s) => s.creatorId === me.id,
    Unpaid: (s) => mine(s).status === 'unpaid',
    'Pending Approval': (s) => s.contribs.some((c) => c.status === 'pending'),
    Paid: (s) => s.contribs.every((c) => c.status === 'paid'),
    Rejected: (s) => s.contribs.some((c) => c.status === 'rejected'),
  };

  const action = (s, c) => {
    if (c.userId === me.id && ['unpaid', 'rejected'].includes(c.status)) return `<button class="btn" data-act="payShare" data-id="${s.id}">Mark share as paid</button>`;
    if (s.creatorId === me.id && c.status === 'pending')
      return `<div class="actions"><button class="btn primary" data-act="reviewShare" data-id="${s.id}" data-user="${c.userId}" data-approve="1">Approve</button><button class="btn danger" data-act="reviewShare" data-id="${s.id}" data-user="${c.userId}">Reject</button></div>`;
    return '';
  };

  const expenseCard = (s) => {
    const paid = s.contribs.filter((c) => c.status === 'paid').length;
    return `<div class="card">${cardHead(esc(s.title), `Created by ${esc(s.creator)} · Due ${formatDate(s.due)} · ${esc(s.split)}`, `<h3 style="color:var(--purple-text)">${peso(s.total)}</h3>`)}
      <p class="small muted">${paid} of ${s.contribs.length} contributors paid · Your share: ${peso(mine(s).share)}</p><div class="progress green" style="margin:8px 0 16px"><i style="width:${(paid / s.contribs.length) * 100}%"></i></div>
      ${table(['Contributor', 'Share', 'Status', 'Action'], s.contribs.map((c) => `<tr><td>${esc(c.name)}${c.userId === me.id ? ' (you)' : ''}</td><td>${peso(c.share)}</td><td>${badge(c.status)}</td><td>${action(s, c)}</td></tr>`), '')}</div>`;
  };

  el.innerHTML = `${pageHead('A fair share, a happier home', 'Shared expenses', 'Split the little things. Keep every contribution clear.', `<button class="btn primary" data-act="newShared">${icon('plus')} Add shared expense</button>`)}
  <div class="stack">
    <div class="stats three">
      ${statCard({ label: 'Your expenses', value: created.length, iconName: 'users' })}
      ${statCard({ label: 'Your unpaid shares', value: peso(list.reduce((sum, s) => sum + (['unpaid', 'rejected'].includes(mine(s).status) ? mine(s).share : 0), 0)), iconName: 'users' })}
      ${statCard({ label: 'Waiting for your approval', value: created.reduce((n, s) => n + s.contribs.filter((c) => c.status === 'pending').length, 0), iconName: 'users' })}
    </div>
    <div class="notice">${icon('shield')} Only the creator can approve or reject a contribution.</div>
    ${tabs('shared', filters)}
    ${list.filter(matches[tab]).map(expenseCard).join('') || '<div class="card empty">Nothing here yet. Add a shared expense to split costs with your roommates.</div>'}
  </div>`;

  const send = async (path, body, message) => {
    try {
      await api(path, 'POST', body);
      toast(message);
      route();
    } catch (err) {
      toast(err.message);
    }
  };
  actions.payShare = (b) => send(`/shared/${b.dataset.id}/pay`, undefined, 'Sent to the creator for approval');
  actions.reviewShare = (b) =>
    send(`/shared/${b.dataset.id}/${b.dataset.user}/review`, { approve: !!b.dataset.approve }, b.dataset.approve ? 'Contribution approved' : 'Contribution rejected');

  actions.newShared = () => {
    const contributor = (m, isMe) =>
      `<div class="contributor"><input type="checkbox" id="c-${m.id}" ${isMe ? 'checked disabled' : `data-mate="${m.id}"`}><label for="c-${m.id}">${esc(m.name)} · ${esc(m.room || 'No room')}${isMe ? ' (you)' : ''}</label><input class="share" type="number" min="0" step="0.01" data-share="${m.id}" placeholder="₱" aria-label="Share for ${esc(m.name)}"></div>`;
    const create = (o) => {
      const data = formValues(o);
      data.contributors = [...o.querySelectorAll('[data-mate]:checked')].map((c) => c.dataset.mate);
      data.shares = {};
      o.querySelectorAll('[data-share]').forEach((i) => (data.shares[i.dataset.share] = i.value));
      return api('/shared', 'POST', data);
    };
    modal(
      'Add shared expense',
      `${field('Title', 'title', { placeholder: 'e.g. Shared groceries' })}<div class="row-2">${field('Total (₱)', 'total', { type: 'number', extra: 'min="1" step="0.01"' })}${field('Due date', 'due', { type: 'date', value: todayIso() })}</div>
       ${selectField('Split method', 'split', '<option value="equal">Equally</option><option value="custom">Custom amounts</option>')}
       <p><b>Contributors from your dorm</b></p>${[...mates].sort((a) => (a.id === me.id ? -1 : 1)).map((m) => contributor(m, m.id === me.id)).join('')}`,
      [{ label: 'Cancel' }, { label: 'Create expense', style: 'primary', run: saveThen(create, 'Expense added') }],
    );
  };
};

VIEWS.dormer.allowance = async (el) => {
  const { allowance, expenses } = await api('/allowance');
  const spent = total(expenses.filter((e) => e.date.startsWith(thisMonth())));
  const used = allowance ? Math.round((spent / allowance) * 100) : 0;
  const headline = !allowance ? 'Set your monthly allowance first.' : used >= 100 ? 'You’ve used your whole allowance.' : used >= 80 ? 'Careful, your allowance is running low.' : `You’re doing great, ${firstName()}.`;

  el.innerHTML = `${pageHead(DORMER_EYEBROW, 'Make a little room in your budget', 'A mindful overview of what comes in and what goes out.', `<button class="btn primary" data-act="newExpense">${icon('plus')} Add expense</button>`)}
  <div class="stack">
    <div class="stats three">
      ${statCard({ label: 'Monthly allowance', value: peso(allowance), note: 'Your budget each month', iconName: 'wallet' })}
      ${statCard({ label: 'Total expenses', value: peso(spent), note: 'This month', iconName: 'receipt', color: 'gold', warm: true })}
      ${statCard({ label: 'Remaining balance', value: peso(allowance - spent), note: allowance ? `${Math.max(100 - used, 0)}% of your allowance remaining` : 'Set an allowance to start', iconName: 'heart', color: 'green' })}
    </div>
    <div class="soft-panel allowance"><div class="row"><div><span class="eyebrow">A little planning goes a long way</span><h3>${headline}</h3><p>${allowance ? `You’ve used ${used}% of your monthly allowance. Keep a little room for what matters.` : 'Then watch your budget take shape.'}</p></div><button class="btn" data-act="editAllowance">${icon('edit')} Edit allowance</button></div>
      <div class="progress"><i style="width:${Math.min(used, 100)}%"></i></div></div>
    <div class="card">${cardHead('Expense history', 'Every little expense tells a story.')}
      ${table(['Expense name', 'Category', 'Date', 'Amount', ''], expenses.map((e) => `<tr><td><div class="with-icon">${tile('receipt')}<b>${esc(e.name)}</b></div></td><td><span class="badge outline">${esc(e.category)}</span></td><td>${formatDate(e.date)}</td><td>${peso(e.amount)}</td><td><button class="icon-btn danger" data-act="deleteExpense" data-id="${e.id}" aria-label="Delete ${esc(e.name)}">${icon('trash')}</button></td></tr>`), 'No expenses yet. Log your first one to see your budget take shape.')}</div>
  </div>
  <p class="care-note">${icon('heart')} Small habits today. A little more freedom tomorrow.</p>`;

  actions.editAllowance = () =>
    modal('Edit your allowance', field('Monthly allowance (₱)', 'allowance', { type: 'number', value: allowance, extra: 'min="0"' }), [
      { label: 'Maybe later' },
      { label: 'Save allowance', style: 'primary', run: saveThen((o) => api('/allowance', 'PUT', formValues(o)), 'Allowance updated') },
    ]);
  actions.newExpense = () =>
    modal(
      'Account for a little expense',
      `${field('Expense name', 'name', { placeholder: 'e.g. Lunch & coffee' })}<div class="row-2">${field('Amount (₱)', 'amount', { type: 'number', placeholder: '0.00', extra: 'min="1" step="0.01"' })}${field('Date', 'date', { type: 'date', value: todayIso() })}</div>
       ${selectField('Category', 'category', options(['Groceries', 'Food & drinks', 'Transport', 'School', 'Personal', 'Other']))}`,
      [{ label: 'Maybe later' }, { label: 'Add expense', style: 'primary', run: saveThen((o) => api('/expenses', 'POST', formValues(o)), 'Expense added') }],
    );
  actions.deleteExpense = async (button) => {
    await api('/expenses/' + button.dataset.id, 'DELETE');
    toast('Expense deleted');
    route();
  };
  if (activeTab.openExpense) {
    activeTab.openExpense = false;
    actions.newExpense();
  }
};
