/* Landlord pages. */

const LANDLORD_EYEBROW = 'A beautifully managed place';

/* Send a payment reminder to one tenant (used on the dashboard and the tenants page) */
const notifyTenant = async (button) => {
  try {
    await api(`/tenants/${button.dataset.id}/remind`, 'POST');
    toast('Reminder sent');
  } catch (err) {
    toast(err.message);
  }
};

VIEWS.landlord.dashboard = async (el) => {
  const [d, { dorm }] = await Promise.all([api('/dashboard'), api('/dorm')]);
  const occupancy = d.capacity ? Math.round((d.occupied / d.capacity) * 100) : 0;
  const { paid, unpaid, overdue } = d.donut;
  const count = paid + unpaid + overdue;
  const paidEnd = count ? (paid / count) * 100 : 0;
  const unpaidEnd = count ? paidEnd + (unpaid / count) * 100 : 0;
  const topCategory = Math.max(...Object.values(d.cats), 1);
  actions.notifyTenant = notifyTenant;
  const legend = (color, label, value) => `<div><i style="background:${color}"></i>${label}<b>${value}</b></div>`;
  const attention = (iconName, title, text, label, href) =>
    `<div class="list-row">${tile(iconName)}<div><b>${title}</b><p>${text}</p></div><a class="btn" href="${href}">${label}</a></div>`;

  el.innerHTML = `${pageHead(LANDLORD_EYEBROW, `Welcome back, ${firstName()}`, 'Here’s what’s happening at your place today.')}
  <div class="stack">
    <div class="cols-wide" style="grid-template-columns:2.35fr 1fr">
      <div class="banner"><div class="text"><span class="eyebrow">✦ A little less hassle, a little more home</span><h2>Happy tenants.<br>Happy little community.</h2><p>You take care of your people. We’ll help with the rest.</p>${arrowLink('View my dormitory', '#/dorm')}</div>${BUILDING}</div>
      <div class="card community"><div class="top">${tile('building')}<span class="eyebrow">Your community</span></div><h3>${esc(dorm.name)}</h3><span class="pin">${icon('pin')}${esc(dorm.address)}</span>
        <div><span class="big">${d.occupied}</span> <span class="small muted">/ ${d.capacity} beds occupied · ${occupancy}%</span></div><div class="progress"><i style="width:${occupancy}%"></i></div><span class="small muted">A warm home for ${d.tenants} tenants</span></div>
    </div>
    <div class="stats">
      ${statCard({ label: 'Total tenants', value: d.tenants, note: 'In your dormitory', iconName: 'users' })}
      ${statCard({ label: 'Collected rent', value: peso(d.collected), note: monthLabel() + ' billing period', iconName: 'wallet', color: 'green' })}
      ${statCard({ label: 'Outstanding balance', value: peso(d.outstanding), note: 'Includes all unpaid bills', iconName: 'clock', color: 'gold', warm: true })}
      ${statCard({ label: 'Maintenance requests', value: String(d.open).padStart(2, '0'), note: 'A little care goes a long way', iconName: 'wrench' })}
    </div>
    <div class="cols-wide">
      <div class="card">${cardHead('Your attention, in a little overview', 'As of ' + formatDate(todayIso()))}
        ${attention('calendar', `${d.dueSoon} ${d.dueSoon === 1 ? 'payment' : 'payments'} due within 3 days`, 'Upcoming bills need a friendly nudge.', 'Review bills', '#/bills')}
        ${attention('clock', `${d.overdueAccounts} overdue ${d.overdueAccounts === 1 ? 'account' : 'accounts'}`, 'Outstanding balances past their due date.', 'Follow up', '#/tenants')}
      </div>
      <div class="card">${cardHead('Maintenance analytics', 'Live from your maintenance request history', arrowLink('View requests', '#/maint'))}
        <div class="counts">${[['Pending', 'Pending'], ['In Progress', 'In Progress'], ['Resolved', 'Done']].map(([k, label]) => `<div><b>${d.maint[k]}</b>${label}</div>`).join('')}</div>
        ${Object.entries(d.cats).map(([name, n]) => `<div class="category"><span>${esc(name)}</span><div class="progress"><i style="width:${(n / topCategory) * 100}%"></i></div><b>${n}</b></div>`).join('')}
        <div class="resolution">${d.avgDays == null ? 'No resolved requests yet' : `<b>${d.avgDays} days</b> average resolution time`}</div>
      </div>
    </div>
    <div class="card">${cardHead('Top late payers', 'Ranked by overdue balance, then late payments')}
      ${table(['Tenant', 'Late payments', 'Overdue', ''], d.late.map((l) => `<tr><td><b>${esc(l.name)}</b><small>${esc(l.room || 'No room')}</small></td><td>${l.count}</td><td>${peso(l.amount)}</td><td><button class="btn" data-act="notifyTenant" data-id="${l.id}">${icon('bell')} Notify</button></td></tr>`), 'No overdue payments. Everyone is on time.')}
    </div>
    <div class="cols-wide">
      <div class="card">${cardHead('Rental income overview', 'Collected payments by billing month.', '<span class="small muted">Last 6 months</span>')}
        <p class="chart-total"><b>${peso(total(d.income, 'collected'))}</b><span class="small muted">last 6 months</span></p>
        ${barChart(d.income.map((i) => ({ label: monthName(i.m), value: i.collected })))}
      </div>
      <div class="card">${cardHead('Rent collection', 'This month’s bills', arrowLink('View bills', '#/bills'))}
        <div class="donut-row"><div class="donut" style="background:${count ? `conic-gradient(#9d7cc1 0 ${paidEnd}%, #f2da83 ${paidEnd}% ${unpaidEnd}%, #d9a5b0 ${unpaidEnd}% 100%)` : 'var(--line)'}"><div><b>${Math.round(paidEnd)}%</b><small class="muted">collected</small></div></div>
          <div class="legend">${legend('#9d7cc1', 'Paid', paid)}${legend('#f2da83', 'Unpaid', unpaid)}${legend('#d9a5b0', 'Overdue', overdue)}</div></div>
        <p class="small" style="margin-top:18px"><b>Collection rate by billing month</b></p>
        <div class="mini-chart">${d.income.map((i) => `<div class="column"><div class="track"><em>${i.rate}%</em><div class="bar" style="height:${i.rate * 0.7}%"></div></div><small>${monthName(i.m)}</small></div>`).join('')}</div>
      </div>
    </div>
  </div>`;
};

/* ---------- my dormitory ---------- */
VIEWS.landlord.dorm = async (el) => {
  const [{ dorm: d, rooms }, branches] = await Promise.all([api('/dorm'), api('/branches')]);
  const dormers = rooms.reduce((n, r) => n + r.tenants.length, 0);
  const available = rooms.filter((r) => r.tenants.length < d.capacity).length;

  el.innerHTML = `${pageHead(LANDLORD_EYEBROW, 'Your home, at a glance', 'All the little details that make your dormitory feel like home.', `<button class="btn" data-act="editDorm">${icon('edit')} Edit information</button><button class="btn primary" data-act="addBranch">${icon('plus')} Add New Dorm / Branch</button>`)}
  <div class="stack">
    <div class="card">${cardHead('Your dorms &amp; branches', 'Select a branch to view only its rooms, tenants, and payments.', `<span class="badge branch-count">${branches.length} ${branches.length === 1 ? 'branch' : 'branches'}</span>`)}
      <div class="branch-grid">${branches.map((b) => `<div class="branch ${b.active ? 'active' : ''}" ${b.active ? '' : `data-act="pickBranch" data-id="${esc(b.id)}" role="button" tabindex="0"`}>${icon('building')}<div><b>${esc(b.name)}</b><br><span class="muted">${b.branch ? esc(b.branch) + '<br>' : ''}${esc(b.address)}<br>${b.rooms} rooms · ${b.dormers} tenants · ${peso(b.paid)} paid</span></div><span class="branch-end">${b.active ? icon('check') : icon('chevron')}<button class="icon-btn danger" data-act="deleteBranch" data-id="${esc(b.id)}" data-name="${esc(b.name)}" aria-label="Delete ${esc(b.name)}">${icon('trash')}</button></span></div>`).join('')}</div></div>
    <div class="cols-wide" style="align-items:start">
      <div class="card property">
        <div class="cover">${d.photo ? `<img src="${esc(d.photo)}" alt="Photo of ${esc(d.name)}">` : BUILDING}<label class="btn" style="position:absolute;right:14px;bottom:14px;margin:0">${icon('upload')} Update photo<input type="file" id="photo" accept="image/png,image/jpeg" hidden></label></div>
        <div class="body"><span class="eyebrow">Welcome home</span><h2>${esc(d.name)}</h2>${d.branch ? `<small class="muted">${esc(d.branch)}</small>` : ''}<span class="pin">${icon('pin')}${esc(d.address)}</span>
          <div class="features"><span>${icon('bed')} ${rooms.length} rooms</span><span>${icon('users')} ${rooms.length * d.capacity}-bed capacity</span></div></div>
      </div>
      <div class="stack">
        <div class="card">${cardHead('Dormitory information')}
          ${detail('Accommodation type', d.type)}${detail('Available rooms', available + ' available rooms')}${detail('Room capacity', d.capacity + ' tenants per room')}${detail('Monthly rent', peso(d.rent) + ' / tenant')}${detail('Landlord', d.landlord)}${detail('Contact number', d.contact)}</div>
        <div class="soft-panel">${tile('users')}<h3>Good company starts here.</h3><p>Share your joining code and welcome new tenants to your community.</p>
          <div class="code-box"><b>${spacedCode(d.code)}</b><button class="icon-btn" data-act="copyCode" aria-label="Copy joining code">${icon('copy')}</button></div>${arrowLink('Manage your community', '#/tenants')}</div>
      </div>
    </div>
    <div class="card">${cardHead('Rooms in ' + esc(d.name), 'Beds filled in each room.', `<button class="btn" data-act="addRoom">${icon('plus')} Add room</button>`)}
      <div class="rooms">${rooms.map((r) => `<div class="room">${icon('bed')}<b>${esc(r.name)}</b><small>${d.capacity} beds · ${r.tenants.length} tenants</small><button class="link" data-act="viewRoom" data-room="${esc(r.name)}">View tenants ${icon('arrow')}</button></div>`).join('')}</div></div>
  </div>`;

  $('#photo').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5e6) return toast('Photo is too large (max 5 MB)');
    try {
      await api('/dorm/photo', 'PUT', { photo: await readFile(file) });
      toast('Photo updated');
      route();
    } catch (err) {
      toast(err.message);
    }
  };

  actions.copyCode = () => navigator.clipboard.writeText(d.code).then(() => toast('Code copied'));

  actions.viewRoom = (button) => {
    const room = rooms.find((r) => r.name === button.dataset.room);
    modal(room.name, room.tenants.map((n) => `<p class="with-icon"><span class="avatar">${initials(n)}</span>${esc(n)}</p>`).join('') || '<p>No tenants in this room yet.</p>');
  };

  actions.pickBranch = async (el) => {
    try {
      await api('/branches/' + el.dataset.id + '/switch', 'PUT');
      me = await api('/me');
      route();
    } catch (err) {
      toast(err.message);
    }
  };

  actions.addBranch = () =>
    modal(
      'Add New Dorm / Branch',
      field('place name', 'name', { placeholder: 'e.g. My Dorm' }) +
        field('Branch name', 'branch', { placeholder: 'e.g. Batangas Branch' }) +
        field('Address', 'address', { placeholder: 'Street, barangay, city' }) +
        field('Contact number', 'contact', { placeholder: '+63 9XX XXX XXXX' }) +
        '<div><label for="f_photo">Dorm photo (optional · up to 5 MB)</label><input id="f_photo" type="file" accept="image/png,image/jpeg"></div>' +
        `<div class="soft-panel" style="margin-top:14px">${icon('building')} This adds a separate branch with its own rooms, tenants, joining code, and bills. Existing branches are kept.</div>`,
      [
        { label: 'Maybe later' },
        {
          label: 'Add branch',
          style: 'primary',
          run: saveThen(async (o) => {
            const file = $('#f_photo', o).files[0];
            if (file && file.size > 5e6) throw new Error('Photo is too large (max 5 MB)');
            await api('/branches', 'POST', { ...formValues(o), photo: await readFile(file) });
            me = await api('/me');
          }, 'Branch added'),
        },
      ],
    );

  actions.deleteBranch = (el) =>
    modal(
      'Delete this branch?',
      `<p>You’re about to delete <b>${esc(el.dataset.name)}</b>. Its rooms, bills, payments and maintenance requests will be removed for good, and its tenants will be taken out of the dorm. This can’t be undone.</p>` +
        field('Confirm your password', 'password', { type: 'password', placeholder: 'Enter your password' }),
      [
        { label: 'Keep it' },
        {
          label: 'Delete branch',
          style: 'primary',
          run: saveThen(async (o) => {
            await api('/branches/' + el.dataset.id, 'DELETE', { password: formValues(o).password });
            me = await api('/me');
          }, 'Branch deleted'),
        },
      ],
    );

  actions.addRoom = () =>
    modal('Add a room', field('Room name', 'room', { placeholder: 'e.g. Room 301' }), [
      { label: 'Maybe later' },
      { label: 'Add room', style: 'primary', run: saveThen((o) => api('/dorm/rooms', 'POST', formValues(o)), 'Room added') },
    ]);

  actions.editDorm = () =>
    modal(
      'Make your details feel like home',
      field('Dormitory name', 'name', { value: d.name }) +
        field('Address', 'address', { value: d.address }) +
        field('Contact number', 'contact', { value: d.contact }) +
        selectField('Accommodation type', 'type', options(['Student dormitory', 'Apartment', 'Boarding house'], d.type)) +
        `<div class="row-2">${field('Monthly rent (₱)', 'rent', { type: 'number', value: d.rent, extra: 'min="1"' })}${field('Room capacity', 'capacity', { type: 'number', value: d.capacity, extra: 'min="1"' })}</div>`,
      [{ label: 'Maybe later' }, { label: 'Save changes', style: 'primary', run: saveThen((o) => api('/dorm', 'PUT', formValues(o)), 'Dormitory updated') }],
    );
};

/* ---------- tenants ---------- */
VIEWS.landlord.tenants = async (el) => {
  const [{ tenants, rooms, code }, { dorm }] = await Promise.all([api('/tenants'), api('/dorm')]);
  let query = '';
  let status = '';

  const draw = () => {
    const shown = tenants.filter((t) => (t.name + (t.room || '')).toLowerCase().includes(query) && (!status || t.status === status));
    $('#tenant-list').innerHTML =
      table(
        ['Tenant name', 'Room', 'Payment status', 'Date joined', 'Actions'],
        shown.map((t) => `<tr><td><div class="with-icon">${avatar(t, `tone-${tenants.indexOf(t) % 5}`)}<div><b>${esc(t.name)}</b><small>${esc(t.email)}</small></div></div></td>
          <td><select class="select-sm" data-act="setRoom" data-id="${t.id}" aria-label="Room for ${esc(t.name)}"><option value="">Unassigned</option>${options(rooms, t.room)}</select></td>
          <td>${badge(t.status)}</td><td>${formatDate(t.joined)}</td>
          <td><div class="row-actions">${['unpaid', 'overdue'].includes(t.status) ? `<button class="icon-btn" data-act="notifyTenant" data-id="${t.id}" title="Send a payment reminder" aria-label="Notify ${esc(t.name)}">${icon('bell')}</button>` : ''}<button class="icon-btn danger" data-act="removeTenant" data-id="${t.id}" aria-label="Remove ${esc(t.name)}">${icon('trash')}</button></div></td></tr>`),
        'No tenants match. Share your joining code to invite more.',
      ) + `<div class="table-foot"><span>Showing ${shown.length} of ${tenants.length} tenants</span><span>One community. Many stories.</span></div>`;
  };

  el.innerHTML = `${pageHead(LANDLORD_EYEBROW, 'Your community', 'Get to know the people who call your dormitory home.', `<button class="btn" data-act="notifyAll">${icon('bell')} Notify unpaid &amp; overdue</button><button class="btn primary" data-act="inviteTenants">${icon('users')} Invite tenants</button>`)}
  <div class="stack">
    <div class="soft-panel invite">${tile('users')}<div class="text"><span class="eyebrow">There’s always room for good company</span><h3>A simple code. A warm welcome.</h3><p>Share your unique joining code to connect new tenants to ${esc(dorm.name)}.</p></div>
      <div class="side"><div class="code-box"><b>${spacedCode(code)}</b><button class="icon-btn" data-act="copyCode" aria-label="Copy joining code">${icon('copy')}</button></div><button class="link" data-act="newCode">Regenerate code</button></div></div>
    <div class="card">${cardHead(`Your tenants <span class="badge">${tenants.length}</span>`, 'A little community with a lot of personality.', `<div class="actions"><div class="search">${icon('search')}<input id="search" placeholder="Search by name or room…" aria-label="Search tenants"></div><select id="status" class="select-sm" aria-label="Filter by status"><option value="">All statuses</option><option value="paid">Paid</option><option value="unpaid">Unpaid</option><option value="overdue">Overdue</option><option value="pending">Pending approval</option></select></div>`)}<div id="tenant-list"></div></div>
  </div>`;
  draw();

  $('#search').oninput = (e) => {
    query = e.target.value.toLowerCase();
    draw();
  };
  $('#status').onchange = (e) => {
    status = e.target.value;
    draw();
  };

  actions.notifyTenant = notifyTenant;
  actions.notifyAll = () =>
    modal('Send payment reminders?', '<p>Every tenant with an unpaid or overdue bill will get a reminder in their notifications.</p>', [
      { label: 'Not now' },
      {
        label: 'Send reminders',
        style: 'primary',
        run: async () => {
          const { sent, skipped } = await api('/tenants/remind-all', 'POST');
          toast(sent ? `Reminders sent to ${sent} tenant${sent === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped)` : ''}` : 'Nobody to remind right now');
        },
      },
    ]);
  actions.copyCode = () => navigator.clipboard.writeText(code).then(() => toast('Code copied'));
  actions.inviteTenants = () =>
    modal('Make room for good company', `<p>Good company is just one code away. Share this with new tenants so they can find their home at ${esc(dorm.name)}.</p><div class="code-box large"><b>${spacedCode(code)}</b><button class="icon-btn" data-act="copyCode" aria-label="Copy joining code">${icon('copy')}</button></div><p class="small muted">Your joining code stays active until you regenerate it.</p>`);
  actions.newCode = () =>
    modal('Regenerate code?', '<p>The old code will stop working. Tenants who already joined stay connected.</p>', [
      { label: 'Maybe later' },
      { label: 'Regenerate', style: 'primary', run: saveThen(() => api('/dorm/regen', 'POST'), 'New code ready') },
    ]);
  actions.removeTenant = (button) =>
    modal('Remove this tenant?', '<p>They will lose access to your dormitory. Their payment records stay in your history.</p>', [
      { label: 'Maybe later' },
      { label: 'Remove', style: 'primary', run: saveThen(() => api('/tenants/' + button.dataset.id, 'DELETE'), 'Tenant removed') },
    ]);
  actions.setRoom = async (select) => {
    try {
      await api('/tenants/' + select.dataset.id, 'PUT', { room: select.value });
      toast('Room updated');
    } catch (err) {
      toast(err.message);
    }
    route();
  };
};

/* ---------- rent and bills ---------- */
VIEWS.landlord.bills = async (el) => {
  const [bills, approvals, { tenants }] = await Promise.all([api('/bills'), api('/approvals'), api('/tenants')]);
  const tab = currentTab('bills', BILL_TYPES);
  const monthly = bills.filter((b) => b.due.startsWith(thisMonth()));
  const billed = monthly.reduce((s, b) => s + b.amount * b.total, 0);
  const collected = monthly.reduce((s, b) => s + b.amount * b.paid, 0);
  const week = daysFromNow(7);
  const dueSoon = bills.filter((b) => b.due >= todayIso() && b.due <= week && b.status !== 'paid').length;
  const shortDay = { month: 'short', day: 'numeric' };

  el.innerHTML = `${pageHead(LANDLORD_EYEBROW, 'The little things, all accounted for', 'Less chasing payments. More peace of mind.', `<button class="btn primary" data-act="newBill">${icon('plus')} Create new bill</button>`)}
  <div class="stack">
    <div class="card">${cardHead('Payment approvals', 'Review proof of payment before confirming a tenant’s bill.')}
      ${table(['Tenant / room', 'Bill', 'Amount', 'Status', 'Action'], approvals.map((p) => `<tr><td>${esc(p.tenant)}<small>${esc(p.room || 'No room')}</small></td><td>${esc(p.bill)}</td><td>${peso(p.amount)}</td><td>${badge('pending')}</td><td><button class="link" data-act="review" data-id="${p.id}">Review details ${icon('arrow')}</button></td></tr>`), 'No payments waiting for approval.')}</div>
    <div class="stats">
      ${statCard({ label: 'Total bills this month', value: peso(billed), note: monthLabel() + ' billing period', iconName: 'receipt' })}
      ${statCard({ label: 'Collected payments', value: peso(collected), note: 'A little progress, every payment', iconName: 'wallet', color: 'green' })}
      ${statCard({ label: 'Unpaid balances', value: peso(billed - collected), note: 'A friendly reminder helps', iconName: 'clock', color: 'gold', warm: true })}
      ${statCard({ label: 'Due this week', value: dueSoon + ' bills', note: `${formatDate(todayIso(), shortDay)} – ${formatDate(week, shortDay)}`, iconName: 'calendar' })}
    </div>
    <div class="card">${cardHead('Your billing overview', 'All the essentials that keep your community running.')}${tabs('bills', BILL_TYPES)}
      ${table(['Bill details', 'Amount / tenant', 'Due date', 'Status', 'Paid by'], bills.filter((b) => tab === 'All' || b.category === tab).map((b) => `<tr><td>${billName(b)}</td><td>${peso(b.amount)}</td><td>${formatDate(b.due)}</td><td>${badge(b.status)}</td><td><button class="link" data-act="viewPaidBy" data-id="${b.id}" title="See who paid and who didn’t">${b.paid} of ${b.total} tenants ${icon('arrow')}</button></td></tr>`), 'No bills here yet.')}</div>
    <div class="card">${cardHead('Room payment overview', 'A quick check-in on each little corner of your dormitory.', arrowLink('View dormers', '#/tenants'))}
      <div class="rooms">${tenants.map((t) => `<div class="room">${icon('bed')}<b>${esc(t.room || 'No room')}</b><small>${esc(t.name)}</small>${badge(t.status)}</div>`).join('') || '<p class="muted">No tenants yet.</p>'}</div></div>
  </div>`;

  /* Click "x of y tenants" to see who paid, and notify those who haven't */
  actions.viewPaidBy = async (button) => {
    const bill = bills.find((b) => b.id === button.dataset.id);
    const draw = (list) => {
      const unpaid = list.filter((t) => ['unpaid', 'overdue'].includes(t.status));
      return `<p class="small muted">${list.length - unpaid.length} of ${list.length} tenants are settled for this bill · ${peso(bill.amount)} each · due ${formatDate(bill.due)}</p>
        ${table(['Tenant / room', 'Status', 'Action'], list.map((t) => `<tr><td>${esc(t.name)}<small>${esc(t.room || 'No room')}</small></td><td>${badge(t.status)}</td><td>${['unpaid', 'overdue'].includes(t.status) ? `<button class="link" data-act="notifyBillTenant" data-id="${t.id}">${icon('bell')} Notify</button>` : '<span class="muted">–</span>'}</td></tr>`), 'No tenants have joined yet.')}`;
    };
    let list;
    try {
      list = await api(`/bills/${bill.id}/tenants`);
    } catch (err) {
      return toast(err.message);
    }
    modal(bill.name + ' · who paid?', `<div id="paidby-body">${draw(list)}</div>`, [
      { label: 'Close' },
      {
        label: 'Notify all unpaid',
        style: 'primary',
        run: async () => {
          const { sent, skipped } = await api(`/bills/${bill.id}/remind-all`, 'POST');
          toast(sent ? `Reminder sent to ${sent} tenant${sent === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped)` : ''}` : skipped ? 'Everyone was already reminded recently' : 'Nobody to remind right now');
        },
      },
    ]);
    actions.notifyBillTenant = async (btn) => {
      try {
        await api(`/bills/${bill.id}/remind/${btn.dataset.id}`, 'POST');
        toast('Reminder sent');
      } catch (err) {
        toast(err.message);
      }
    };
  };

  actions.newBill = () =>
    modal(
      'A new bill, neatly organized',
      `<div class="row-2">${field('Bill name', 'name', { placeholder: 'e.g. July monthly rent' })}${selectField('Category', 'category', options(BILL_TYPES.slice(1)))}
        ${field('Amount per tenant (₱)', 'amount', { type: 'number', placeholder: '4500.00', extra: 'min="1" step="0.01"' })}${selectField('Billing frequency', 'frequency', options(['Monthly', 'One-time']))}</div>
       ${field('Due date', 'due', { type: 'date', value: todayIso() })}<p class="small muted">${icon('bell')} This bill is sent to all current tenants.</p>`,
      [{ label: 'Maybe later' }, { label: 'Create bill', style: 'primary', run: saveThen((o) => api('/bills', 'POST', formValues(o)), 'Bill created') }],
    );

  actions.review = (button) => {
    const p = approvals.find((x) => x.id === button.dataset.id);
    const receipt = p.receipt.startsWith('data:image')
      ? `<img src="${esc(p.receipt)}" alt="Receipt" style="max-width:100%;border-radius:9px">`
      : `<a href="${esc(p.receipt)}" download="receipt.pdf" class="btn">Download PDF receipt</a>`;
    const decide = (approve, message) => saveThen(() => api('/approvals/' + p.id, 'POST', { approve }), message);
    modal('Review payment', `<div class="amount-box">${esc(p.tenant)} · ${esc(p.bill)}<strong>${peso(p.amount)}</strong><span class="small muted">${esc(p.method)}</span></div><p>${receipt}</p>`, [
      { label: 'Reject', style: 'danger', run: decide(false, 'Payment rejected') },
      { label: 'Approve payment', style: 'primary', run: decide(true, 'Payment approved') },
    ]);
  };
};
