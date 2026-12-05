/* Pages seen before logging in: landing, login and sign-up. */

const roleCard = (role, iconName, color, eyebrow, title, text) =>
  `<button class="role" data-act="register" data-role="${role}">${tile(iconName, color)}<span><span class="eyebrow">${eyebrow}</span><h2>${title}</h2><span class="muted">${text}</span><span class="link">Create ${role} account ${icon('arrow')}</span></span></button>`;

const landingPage = () => `<div class="landing">
  <header class="landing-top">${logo('<i style="color:inherit">.</i>')}<nav><a href="#/login">Log in</a><a class="btn" href="#/register">Find your space ${icon('arrow')}</a></nav></header>
  <section class="hero">
    <div>
      <span class="pill">✦ A little less hassle. A little more home.</span>
      <h1>Find a space,<br><em>make it yours</em>.</h1>
      <p>Stardorm brings tenants and landlords together in one place. Track bills, share expenses, and manage your place with ease, so you can spend less time on hassle and more time feeling at home.</p>
    </div>
    <div class="hero-art">${BUILDING}
      <div class="float-card one">${tile('heart')}<div><b>A place to belong.</b><small>More than just a room.</small></div></div>
      <div class="float-card two">${tile('check', 'green')}<div><b>Rent? All taken care of.</b><small>A little peace of mind.</small></div></div>
    </div>
  </section>
  <section class="roles">
    ${roleCard('dormer', 'bed', '', 'For the ones making memories', 'I’m a Tenant', 'Keep track of bills, share the little expenses, and make the most of your stay.')}
    ${roleCard('landlord', 'building', 'gold', 'For the ones making it home', 'I’m an Owner', 'Care for your community, manage your property, and let the little things fall into place.')}
  </section>
  <div class="landing-strip">${icon('heart')} More connection. Less complication.</div>
</div>`;

const passwordField = (label, name, placeholder) =>
  `<label class="required" for="f_${name}">${label}</label><div class="password"><input id="f_${name}" name="${name}" type="password" placeholder="${placeholder}"><button type="button" class="icon-btn" data-act="eye" aria-label="Show password">${icon('eye')}</button></div>`;

function registerFields(isLandlord) {
  const shared =
    field('Full name', 'name', { placeholder: 'Your full name' }) +
    field('Email address', 'email', { type: 'email', placeholder: 'you@gmail.com' }) +
    field(isLandlord ? 'Contact number' : 'Phone number', 'phone', { type: 'tel', placeholder: '+63 9XX XXX XXXX' });
  const extra = isLandlord
    ? field('Dormitory name', 'dormName', { placeholder: 'Your dormitory’s name' }) +
      selectField('Accommodation type', 'type', options(['Student dormitory', 'Apartment', 'Boarding house'])) +
      field('Address', 'address', { placeholder: 'Street, barangay, city' }) +
      `<div class="row-2">${field('Available rooms', 'rooms', { type: 'number', placeholder: '16', extra: 'min="1" max="200"' })}${field('Room capacity', 'capacity', { type: 'number', placeholder: '3', extra: 'min="1" max="20"' })}</div>` +
      field('Monthly rent per tenant (₱)', 'rent', { type: 'number', placeholder: '4500', extra: 'min="1"' })
    : field('School, university, or workplace', 'org', { placeholder: 'Where you learn or work' });
  return (
    shared +
    extra +
    passwordField('Password', 'password', 'At least 6 characters') +
    passwordField('Confirm password', 'confirm', 'One more time, just to be sure') +
    `<label class="check"><input type="checkbox" name="terms"> I agree to the Terms and Conditions</label>
     <label class="check"><input type="checkbox" name="privacy"> I have read the Privacy Policy</label>`
  );
}

function authPage(mode) {
  const isRegister = mode === 'register';
  const isLandlord = chosenRole === 'landlord';
  const roleButton = (role, iconName, label) =>
    `<button type="button" data-act="chooseRole" data-role="${role}" class="${chosenRole === role ? 'active' : ''}">${icon(iconName)} ${label}</button>`;

  return `<div class="auth">
    <aside>
      ${logo('<small>.com</small>')}
      <div class="intro"><span class="eyebrow">Welcome to your next chapter</span><h2>A little less hassle.<br>A little more home.</h2><p class="muted">Thoughtful tools for happier and closer communities.</p></div>
      ${BUILDING}
      <small class="muted">♡ Made for a better stay.</small>
    </aside>
    <main>
      <a class="link" href="#/">${icon('back')} Back to home</a>
      <form data-form="${mode}" novalidate>
        <span class="eyebrow">${isRegister ? 'Make yourself at home' : 'Good to have you back'}</span>
        <h1>${isRegister ? 'Your new chapter starts here.' : 'Welcome home.'}</h1>
        <p class="muted">${isRegister ? 'A few little details, and you’re on your way.' : 'Log in to your little corner of Stardorm.'}</p>
        <div class="segmented">${roleButton('dormer', 'bed', 'I’m a Tenant')}${roleButton('landlord', 'building', isRegister ? 'I’m an Owner' : 'I’m a Landlord')}</div>
        ${isRegister ? registerFields(isLandlord) : field('Email address', 'email', { type: 'email', placeholder: 'you@gmail.com' }) + passwordField('Password', 'password', 'At least 6 characters')}
        <div class="error" role="alert"></div>
        <button class="btn primary block">${isRegister ? 'Create account' : 'Log in'} ${icon('arrow')}</button>
        <p class="auth-switch">${isRegister ? 'Already part of the community? <a href="#/login">Log in</a>' : 'New to the neighborhood? <a href="#/register">Create an account</a>'}</p>
      </form>
    </main>
  </div>`;
}

async function submitAuth(form) {
  const data = Object.fromEntries(new FormData(form));
  const error = $('.error', form);
  const isRegister = form.dataset.form === 'register';
  data.role = chosenRole;
  if (isRegister) {
    if (!data.terms || !data.privacy) return (error.textContent = 'Please accept the Terms and read the Privacy Policy to continue.');
    if (data.password !== data.confirm) return (error.textContent = 'Passwords do not match.');
  }
  try {
    const result = await api(isRegister ? '/register' : '/login', 'POST', data);
    token = result.token;
    me = result.user;
    localStorage.setItem('sd_tok', token);
    location.hash = '#/dashboard';
    route();
  } catch (err) {
    error.textContent = err.message;
  }
}
