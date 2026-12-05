import * as C from './core.js';
import * as V from './vault.js';

const APP_VERSION = '0.2.14';
const RELEASES_URL = 'https://github.com/ericscalibur/Vouch/releases';
const GITHUB_URL = 'https://github.com/ericscalibur/Vouch';
const TBHS_URL = 'https://tbhs.sv';
const OFFICIAL_URL = 'https://ericscalibur.github.io/Vouch/';
const CONTACT_EMAIL = 'ericscalibur@protonmail.com';
const LIGHTNING_ADDRESS = 'ericscalibur@blink.sv';
const PIN_LENGTH = 6;
const AUTO_LOCK_MS = 60_000;
const HOLD_FOR_DURESS_MS = 1500;

const $app = document.getElementById('app');
let cleanups = [];

// ---------- helpers ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = sel => $app.querySelector(sel);
const contacts = () => V.get().contacts;
const findContact = id => contacts().find(c => c.id === id);
const initial = name => esc((name.trim()[0] || '?').toUpperCase());
const wordList = (words, cls = '') =>
  `<ol class="words ${cls}">${words.map((w, i) => `<li data-n="${i + 1}">${esc(w)}</li>`).join('')}</ol>`;
// crypto.randomUUID needs iOS 15.4+; fall back for older iPhones.
const newId = () => crypto.randomUUID?.() ?? C.b64u(crypto.getRandomValues(new Uint8Array(16)));
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const icon = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
  kebab: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  paste: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1"/></svg>',
};

const mark = `<svg class="hero-mark" viewBox="0 0 96 96" fill="none">
  <rect width="96" height="96" rx="28" fill="#16181d"/>
  <path d="M26 34l22 34 22-34" stroke="#7ce0b5" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="26" cy="34" r="3" fill="#7ce0b5"/><circle cx="70" cy="34" r="3" fill="#7ce0b5"/>
</svg>`;

let backHandler = null;   // what the phone's Back button does on the current screen
let scannerCancel = null;

function render(html) {
  cleanups.forEach(fn => fn());
  cleanups = [];
  backHandler = null;
  closeSheet();
  $app.innerHTML = `<main class="screen">${html}</main>`;
  window.scrollTo(0, 0);
}

function bar({ title = '', back = null, right = '' }) {
  return `<header class="bar">
    ${back ? `<button class="icon-btn" data-back aria-label="Back">${icon.back}</button>` : ''}
    <h1 ${back ? '' : 'class="brand"'}>${esc(title)}</h1>${right}
  </header>`;
}
function wireBack(fn) {
  backHandler = fn;
  const b = $('[data-back]');
  if (b) b.onclick = fn;
}

function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

function sheet(html) {
  closeSheet();
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="sheet" role="dialog">${html}</div>`;
  o.addEventListener('click', e => { if (e.target === o) closeSheet(); });
  document.body.appendChild(o);
  return o.querySelector('.sheet');
}
function closeSheet() {
  document.querySelector('.overlay')?.remove();
}

async function persist() {
  await V.save();
}

// Ask the browser to treat Vouch's storage as important, so it's never cleared
// to free up space. There's no backup (only an in-person move), so losing it would mean re-pairing everyone.
async function keepStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* not supported: nothing to do */ }
}

// ---------- PIN pad ----------
function pinScreen({ title, subtitle = '', back = null, hero = false, onPin }) {
  let pin = '';
  render(`
    ${back ? bar({ title: '', back: true }) : ''}
    <div class="pin">
      <div>
        ${hero ? `<div style="margin-bottom:16px">${mark}</div>` : ''}
        <p class="title" style="font-size:24px">${esc(title)}</p>
        ${subtitle ? `<p class="lead" style="margin-top:8px">${esc(subtitle)}</p>` : ''}
      </div>
      <div class="pin-dots">${'<i></i>'.repeat(PIN_LENGTH)}</div>
      <div class="pin-msg" aria-live="polite"></div>
      <div class="keypad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="key" data-k="${n}">${n}</button>`).join('')}
        <button class="key blank" aria-hidden="true"></button>
        <button class="key" data-k="0">0</button>
        <button class="key fn" data-k="del" aria-label="Delete">Delete</button>
      </div>
    </div>`);
  if (back) wireBack(back);
  const dots = $('.pin-dots'), msg = $('.pin-msg');
  let busy = false;
  const draw = () => dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const fail = text => {
    msg.textContent = text;
    dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
    navigator.vibrate?.(80);
    pin = ''; draw();
  };
  const press = async k => {
    if (busy) return;
    if (k === 'del') { pin = pin.slice(0, -1); draw(); return; }
    if (pin.length >= PIN_LENGTH) return;
    pin += k; draw(); msg.textContent = '';
    if (pin.length === PIN_LENGTH) {
      busy = true;
      const err = await onPin(pin);
      busy = false;
      if (err) fail(err);
    }
  };
  $('.keypad').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) press(k); };
  const onKey = e => {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
  };
  document.addEventListener('keydown', onKey);
  cleanups.push(() => document.removeEventListener('keydown', onKey));
}

// ---------- onboarding & lock ----------
// Chrome and Edge on Android offer their own install dialog. Vouch never opens
// it by itself: only when someone taps an "Add to Home Screen" button, and the
// browser then asks them to confirm.
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  drawInstallBanner();
});
window.addEventListener('appinstalled', () => { installPrompt = null; drawInstallBanner(); toast('Vouch is on your Home Screen'); });

async function askToInstall() {
  const p = installPrompt;
  if (!p) return false;
  installPrompt = null; // each prompt can only be shown once
  await p.prompt();
  return (await p.userChoice).outcome === 'accepted';
}

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const chip = svg => `<span class="chip">${svg}</span>`;

// Where "Add to Home Screen" lives depends on the phone and browser.
const iosSteps = [
  `Tap Share ${chip(icon.share)}. In Safari it's at the bottom (on newer iPhones, tap ${chip(icon.more)} first). In Chrome it's at the top.`,
  `Scroll down and tap <strong>Add to Home Screen</strong>.`,
  `Tap <strong>Add</strong>, then open Vouch from your home screen.`,
];
const iosNote = `On iPhone, the home screen app keeps its own storage. Finish setting up there, not in the browser. Don't see the option? Open this page in Safari.`;
const androidSteps = [
  `In Chrome, tap the menu ${chip(icon.kebab)} in the top right.`,
  `Tap <strong>Add to Home screen</strong> (it may say <strong>Install app</strong>).`,
  `If it asks, pick <strong>Install</strong>, not <strong>Create shortcut</strong>. Then confirm.`,
];

function installSteps() {
  const ua = navigator.userAgent;
  if (isIOS()) return { groups: [{ steps: iosSteps }], note: iosNote };
  if (/Android/.test(ua)) {
    if (/SamsungBrowser/.test(ua)) return { groups: [{ steps: [
      `Tap the menu ${chip(icon.menu)} at the bottom of the screen.`,
      `Tap <strong>Add page to</strong>, then <strong>Home screen</strong>.`,
      `Tap <strong>Add</strong>.`,
    ] }] };
    if (/Firefox/.test(ua)) return { groups: [{ steps: [
      `Tap the menu ${chip(icon.kebab)}.`,
      `Tap <strong>Install</strong> or <strong>Add to Home screen</strong>.`,
      `Tap <strong>Add</strong> to confirm.`,
    ] }] };
    return { groups: [{ steps: androidSteps }] };
  }
  // On a computer: Vouch belongs on a phone, so hand it over with a QR code.
  return { desktop: true, groups: [{ label: 'Android', steps: androidSteps }, { label: 'iPhone', steps: iosSteps }], note: iosNote };
}

// The how-to shared by the tour, the home screen banner and Settings.
function installGuide({ note = true } = {}) {
  const how = installSteps();
  const list = steps => `<ol class="howto">${steps.map(s => `<li><span>${s}</span></li>`).join('')}</ol>`;
  if (how.desktop) return `
    <p class="lead">Scan this with your phone's camera to open Vouch there. Then add it to your home screen.</p>
    ${pageQR()}
    ${how.groups.map(g => `<p class="label">${g.label}</p>${list(g.steps)}`).join('')}
    <p class="small">${how.note}</p>`;
  return `
    ${installPrompt ? `<button class="btn primary" data-install>${icon.plus} Add to Home Screen</button>
      <p class="small">Your browser will ask you to confirm. Or do it yourself from the menu:</p>` : ''}
    ${list(how.groups[0].steps)}
    ${note && how.note ? `<p class="small">${how.note}</p>` : ''}`;
}

const installWhy = () => isIOS()
  ? `On iPhone, Safari can erase Vouch's contacts if you don't open it for a while. The Home Screen app keeps them. It starts with its own fresh copy, so anyone you've paired with here, you'll pair with again there, once.`
  : `Then Vouch opens from its own icon like any app, and your contacts are always in the same place.`;

function installSheet() {
  const s = sheet(`
    <h2>Add Vouch to your Home Screen</h2>
    <p class="small">${installWhy()}</p>
    ${installGuide({ note: false })}
    <button class="btn ghost" id="install-close">Close</button>`);
  s.querySelector('[data-install]')?.addEventListener('click', () => { closeSheet(); askToInstall(); });
  s.querySelector('#install-close').onclick = closeSheet;
}

// Home screen nudge while Vouch runs in a browser tab. "Not now" hides it for
// good; Settings still has "Add to Home Screen".
const BANNER_HIDDEN = 'vouch.installBannerHidden';
function drawInstallBanner() {
  const slot = $('#install-banner');
  if (!slot) return;
  let hidden = false;
  try { hidden = localStorage.getItem(BANNER_HIDDEN) === '1'; } catch {}
  slot.innerHTML = installed() || hidden ? '' : `
    <section class="card accent">
      <p class="label">Add Vouch to your Home Screen</p>
      <p class="small">${isIOS() ? `On iPhone, Safari can erase your contacts if you don't open Vouch for a while. The Home Screen app keeps them.` : `Open Vouch from its own icon, like any app.`}</p>
      <div class="row">
        <button class="btn ghost" id="install-later">Not now</button>
        <button class="btn primary" id="install-go">${installPrompt ? 'Add to Home Screen' : 'Show me how'}</button>
      </div>
    </section>`;
  slot.querySelector('#install-go')?.addEventListener('click', () => (installPrompt ? askToInstall() : installSheet()));
  slot.querySelector('#install-later')?.addEventListener('click', () => {
    try { localStorage.setItem(BANNER_HIDDEN, '1'); } catch {}
    drawInstallBanner();
    toast('You can add it any time in Settings');
  });
}

function pageQR(text = location.origin + location.pathname, level = 'M', cls = '') {
  try {
    const qr = window.qrcode(0, level);
    qr.addData(text);
    qr.make();
    return `<div class="qr ${cls}">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>`;
  } catch { return ''; }
}

const demoWords = { mine: ['orbit', 'maple', 'garden'], theirs: ['rocket', 'tunnel', 'cherry'], duress: ['velvet', 'harbor', 'pencil'] };

// replay: opened from Settings, so it ends back there instead of at the PIN.
const tourSlides = (replay = false) => [
  {
    body: () => `
      ${mark}
      <h1 class="title">Authenticate your closest contacts.</h1>
      <p class="lead">Pair your phones once. From then on, you can Vouch.</p>
      <p class="small">In a world of deepfakes and voice cloning, Vouch gives you a means to authenticate your closest peers.</p>`,
  },
  ...(installed() ? [] : [{
    body: () => installSteps().desktop
      ? `<h1 class="title">Vouch lives on your phone</h1>${installGuide()}`
      : `<h1 class="title">First, put Vouch on your home screen</h1>
        <p class="lead">It then opens like an app, works offline, and is ready the moment a suspicious call comes in.</p>
        ${installGuide()}`,
    wire: (next, again) => {
      $('[data-install]')?.addEventListener('click', async () => ((await askToInstall()) ? next() : again()));
    },
  }]),
  {
    body: () => `
      <h1 class="title">Pair once with each person you trust</h1>
      <p class="lead">There are two ways to do it.</p>
      <section class="card accent">
        <div class="way"><h2>Physical proximity</h2><span class="badge">Best</span></div>
        <p class="small">Meet face-to-face with your contact and scan each other's QR codes. That's it, you're paired.</p>
        <div class="mock" aria-hidden="true">
          <div class="step"><b>1</b><h2>Give Alex your invite</h2></div>
          ${pageQR('Example only: open Vouch to get your own code.')}
          <div class="step done"><b>✓</b><h2>Got Alex's invite</h2></div>
          <span class="btn primary">We’ve both scanned</span>
        </div>
      </section>
      <section class="card">
        <div class="way"><h2>Far apart</h2></div>
        <p class="small">Send your invite on any app. Then compare pairing words somewhere you already know it's them: their usual phone number, their usual email. A video call if there's nothing better.</p>
      </section>`,
  },
  {
    body: () => `
      <h1 class="title">On any future calls, swap three words</h1>
      <p class="lead">Open their name. You each say your words. If theirs match the screen, it's really them. The words change every 3 minutes.</p>
      <div class="demo" aria-hidden="true">
        <section class="card"><p class="label">You say</p>${wordList(demoWords.mine, 'compact')}</section>
        <section class="card accent"><p class="label">Alex should say</p>${wordList(demoWords.theirs, 'compact')}</section>
        <div class="timer"><div class="track"><div class="fill" style="width:62%"></div></div><span>1:52</span></div>
      </div>
      <p class="small">Words don't match? Tap <strong>They said something different</strong> and type theirs. It allows for words that just changed. Still no match? Hang up and call them back on their usual number.</p>`,
  },
  {
    body: () => `
      <h1 class="title">If someone is forcing you</h1>
      <p class="lead">Press and hold your words. They switch to duress words that look completely normal. On the other phone they won't match, and Vouch quietly warns them.</p>
      <section class="card say" id="demo-say">
        <p class="label">You say<span class="dot" id="demo-dot"></span></p>
        <div id="demo-words">${wordList(demoWords.mine, 'compact')}</div>
      </section>
      <p class="small" style="text-align:center">Try it: press and hold the card.</p>`,
    wire: () => {
      const say = $('#demo-say');
      let duress = false, hold = null;
      const start = () => {
        hold = setTimeout(() => {
          duress = !duress;
          navigator.vibrate?.(15);
          $('#demo-words').innerHTML = wordList(duress ? demoWords.duress : demoWords.mine, 'compact');
          $('#demo-dot').classList.toggle('on', duress);
        }, HOLD_FOR_DURESS_MS);
      };
      const cancel = () => clearTimeout(hold);
      say.addEventListener('pointerdown', start);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => say.addEventListener(ev, cancel));
      say.addEventListener('contextmenu', e => e.preventDefault());
      cleanups.push(cancel);
    },
  },
  {
    body: () => `
      ${mark}
      <h1 class="title">Everything stays on this phone</h1>
      ${replay
        ? `<p class="lead">No account, no server. Your contacts never leave this phone.</p>`
        : `<p class="lead">No account, no server. Last step: choose a PIN. It locks Vouch and encrypts your contacts.</p>`}
      ${!replay && isIOS() && !installed() ? `<p class="result warn">You're setting up in the browser. On iPhone, the Home Screen app keeps its own copy of Vouch, and Safari can erase your contacts if you don't open it for a while. Best to add Vouch to your Home Screen and set up there.</p>` : ''}`,
    last: true,
  },
];

// A short tour before the PIN. After the intro it shows how to install, unless
// Vouch is already running from the home screen. at < 0 counts from the end.
// replay: opened from Settings; Skip, Done and Back on the first slide return there.
function welcome(at = 0, replay = false) {
  const slides = tourSlides(replay);
  const i = Math.max(0, Math.min(slides.length - 1, at < 0 ? slides.length + at : at));
  const s = slides[i];
  const go = n => welcome(n, replay);
  // iPhone in Safari: offer the Home Screen first, but setting up here stays a choice.
  const iosChoice = s.last && !replay && isIOS() && !installed();
  render(`
    <header class="bar tour-bar">
      <div class="tour-dots">${slides.map((_, n) => `<i class="${n === i ? 'on' : ''}"></i>`).join('')}</div>
      ${s.last ? '' : '<button class="btn ghost tour-skip" id="skip">Skip</button>'}
    </header>
    <div class="tour">${s.body()}</div>
    <div class="spacer"></div>
    <div class="row">
      ${i > 0 ? '<button class="btn" id="prev">Back</button>' : ''}
      <button class="btn primary" id="next">${iosChoice ? 'Show me how' : s.last ? (replay ? 'Done' : 'Create your PIN') : 'Next'}</button>
    </div>
    ${iosChoice ? '<button class="btn ghost" id="here">Set up here anyway</button>' : ''}`);
  const next = () => (!s.last ? go(i + 1) : replay ? settings() : setupPin());
  const prev = i > 0 ? () => go(i - 1) : replay ? settings : null;
  wireBack(prev);
  $('#next').onclick = iosChoice ? installSheet : next;
  $('#here')?.addEventListener('click', setupPin);
  $('#prev')?.addEventListener('click', prev);
  $('#skip')?.addEventListener('click', () => (replay ? settings() : go(-1)));
  s.wire?.(next, () => go(i));

  // Swipe between slides.
  let x0 = null;
  const down = e => { x0 = e.touches[0].clientX; };
  const up = e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (dx < -60 && !iosChoice) next();
    else if (dx > 60 && prev) prev();
  };
  $app.addEventListener('touchstart', down, { passive: true });
  $app.addEventListener('touchend', up);
  cleanups.push(() => { $app.removeEventListener('touchstart', down); $app.removeEventListener('touchend', up); });
}

function setupPin() {
  pinScreen({
    title: 'Choose a 6-digit PIN',
    subtitle: 'It locks Vouch and encrypts your contacts on this phone.',
    back: exists() ? null : () => welcome(-1),
    onPin: async first => {
      pinScreen({
        title: 'Enter it again',
        back: setupPin,
        onPin: async second => {
          if (second !== first) { setTimeout(setupPin, 700); return 'PINs didn’t match. Try again.'; }
          await V.create(first);
          keepStorage();
          home();
        },
      });
    },
  });
}
const exists = () => V.exists();

// Wrong-PIN lockout. It's kept in storage, so closing and reopening Vouch
// doesn't reset it. The wait grows with each wrong PIN after the first four.
const LOCKOUT_KEY = 'vouch.lockout';
const FREE_TRIES = 4;
const LOCKOUT_STEPS = [30, 60, 120, 300, 900, 3600]; // seconds
function readLockout() {
  try {
    const v = JSON.parse(localStorage.getItem(LOCKOUT_KEY));
    if (Number.isFinite(v?.failures) && Number.isFinite(v?.until)) return v;
  } catch {}
  return { failures: 0, until: 0 };
}
function writeLockout(v) {
  try { v.failures ? localStorage.setItem(LOCKOUT_KEY, JSON.stringify(v)) : localStorage.removeItem(LOCKOUT_KEY); } catch {}
}
const waitText = ms => {
  const s = Math.ceil(ms / 1000);
  return `Too many tries. Wait ${s < 90 ? `${s} seconds` : `${Math.ceil(s / 60)} minutes`}.`;
};
// Returns a message if PIN entry is currently locked out, else null.
function lockoutMessage() {
  // Capped, so a phone clock set backwards can't stretch the wait forever.
  const ms = Math.min(readLockout().until - Date.now(), LOCKOUT_STEPS[LOCKOUT_STEPS.length - 1] * 1000);
  return ms > 0 ? waitText(ms) : null;
}
function pinFailed() {
  const l = readLockout();
  l.failures++;
  if (l.failures > FREE_TRIES) {
    const s = LOCKOUT_STEPS[Math.min(l.failures - FREE_TRIES - 1, LOCKOUT_STEPS.length - 1)];
    l.until = Date.now() + s * 1000;
    writeLockout(l);
    return waitText(s * 1000);
  }
  writeLockout(l);
  return 'Wrong PIN';
}
const pinSucceeded = () => writeLockout({ failures: 0, until: 0 });

function lockScreen() {
  pinScreen({
    title: 'Vouch is locked',
    subtitle: 'Enter your PIN to open it.',
    hero: true,
    onPin: async pin => {
      const wait = lockoutMessage();
      if (wait) return wait;
      if (await V.unlock(pin)) {
        pinSucceeded(); home(); keepStorage();
        let from = null;
        try { from = sessionStorage.getItem('vouch.updatedFrom'); sessionStorage.removeItem('vouch.updatedFrom'); } catch {}
        if (from && from !== APP_VERSION) toast(`Updated to version ${APP_VERSION}`);
        return;
      }
      return pinFailed();
    },
  });
}

// ---------- home ----------
function home() {
  const list = [...contacts()].sort((a, b) => a.name.localeCompare(b.name));
  render(`
    ${bar({ title: 'Vouch', right: `<button class="icon-btn" id="settings" aria-label="Settings">${icon.gear}</button>` })}
    <div id="update-banner"></div>
    <div id="install-banner"></div>
    ${list.length ? `
      <div class="list">
        ${list.map(c => `
          <button class="contact" data-id="${c.id}">
            <span class="avatar ${c.status === 'paired' ? '' : 'pending'}">${initial(c.name)}</span>
            <span>
              <div class="name">${esc(c.name)}</div>
              <div class="meta">${c.status === 'paired' ? 'Tap to verify a call' : c.theirPubPending ? (c.theirPubScanned ? 'Ready to finish pairing' : 'Ready to compare words') : 'Pairing not finished'}</div>
            </span>
            <span class="chev">${icon.chev}</span>
          </button>`).join('')}
      </div>
      <div class="spacer"></div>
      <div class="dock"><button class="btn primary" id="add">${icon.plus} Add someone</button></div>`
    : `
      <div class="empty">
        ${mark}
        <h2 class="title" style="font-size:24px">Add someone you trust</h2>
        <p class="lead">Start with the people whose voice a scammer would most likely fake: family first.</p>
        <button class="btn ghost" id="move-in">Moving from another phone?</button>
      </div>
      <div class="spacer"></div>
      <div class="dock"><button class="btn primary" id="add">${icon.plus} Add someone</button></div>`}
  `);
  $('#settings').onclick = settings;
  drawUpdateBanner();
  drawInstallBanner();
  $('#add').onclick = addContact;
  $('#move-in')?.addEventListener('click', () => receiveMove(home));
  $app.querySelectorAll('.contact').forEach(el => {
    el.onclick = () => {
      const c = findContact(el.dataset.id);
      c.status === 'paired' ? verify(c.id) : pairing(c.id);
    };
  });
}

// ---------- add & pair ----------
function addContact() {
  render(`
    ${bar({ title: 'Add someone', back: true })}
    <h2 class="title">Who are you pairing with?</h2>
    <p class="lead">Just a name for your own list. It's never shared.</p>
    <input class="field" id="name" maxlength="40" placeholder="e.g. Dad" autocomplete="off" enterkeyhint="next">
    <div class="spacer"></div>
    <button class="btn primary" id="next" disabled>Continue</button>`);
  wireBack(home);
  const input = $('#name'), next = $('#next');
  input.oninput = () => { next.disabled = !input.value.trim(); };
  input.onkeydown = e => { if (e.key === 'Enter' && input.value.trim()) next.click(); };
  setTimeout(() => input.focus(), 50);
  next.onclick = async () => {
    next.disabled = true;
    const { pub, privJwk } = await C.generateKeyPair();
    const c = { id: newId(), name: input.value.trim(), status: 'pending', myPub: C.b64u(pub), privJwk, created: Date.now() };
    contacts().push(c);
    await persist();
    pairing(c.id);
  };
}

function inviteMessage(invite) {
  const appUrl = location.origin + location.pathname.replace(/index\.html$/, '');
  return `Let's pair on Vouch so we can always prove it's really us on calls.\n\n` +
    `1. Get Vouch: ${appUrl}\n` +
    `   (iPhone: open in Safari > Share > Add to Home Screen)\n` +
    `   (Android: open in Chrome > ⋮ menu > Add to Home screen > Install)\n` +
    `2. Open it, tap "Add someone", and paste this whole message.\n\n` +
    `My invite:\n${invite}`;
}

function pairing(id) {
  const c = findContact(id);
  const invite = C.encodeInvite(C.unb64u(c.myPub));
  let qrSvg = '';
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(invite);
    qr.make();
    qrSvg = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch { /* QR lib missing: paste flow still works */ }

  render(`
    ${bar({ title: `Pair with ${c.name}`, back: true, right: `<button class="icon-btn" id="more" aria-label="Options">${icon.more}</button>` })}
    <section class="card">
      <div class="step"><b>1</b><h2>Give ${esc(c.name)} your invite</h2></div>
      <p class="small">Together? Let them scan this. Far apart? Send it on any app: WhatsApp, email, text. It's safe if someone else sees it.</p>
      ${qrSvg ? `<div class="qr">${qrSvg}</div>` : ''}
      <div class="row">
        ${navigator.share ? `<button class="btn" id="share">${icon.share} Send</button>` : ''}
        <button class="btn" id="copy">${icon.copy} Copy</button>
      </div>
    </section>
    ${c.theirPubPending ? `
    <section class="card accent">
      <div class="step done"><b>✓</b><h2>Got ${esc(c.name)}'s invite</h2></div>
      <p class="small">${c.theirPubScanned
        ? `Now let ${esc(c.name)} scan your code above. Once you've both scanned, you're done.`
        : `Make sure ${esc(c.name)} has yours too: let them scan the code above, or send it.`}</p>
      <button class="btn ghost" id="replace" style="min-height:40px;font-size:15px">Wrong code? Replace it</button>
    </section>
    <div class="spacer"></div>
    <button class="btn primary" id="compare">${c.theirPubScanned ? 'We’ve both scanned' : 'Next: compare words'}</button>` : `
    <section class="card">
      <div class="step"><b>2</b><h2>Add their invite</h2></div>
      <p class="small">They tap “Add someone” in their Vouch too, then send you theirs.</p>
      <button class="btn" id="scan">${icon.scan} Scan their code</button>
      <textarea class="field" id="paste" placeholder="Got their invite as a message? Copy the whole message and paste it here." autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      <p class="small" id="paste-msg" style="color:var(--danger)"></p>
    </section>`}`);
  wireBack(home);

  $('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText(inviteMessage(invite)); toast('Invite copied'); }
    catch { toast('Couldn’t copy. Long-press to select instead.'); }
  };
  $('#share')?.addEventListener('click', () => navigator.share({ text: inviteMessage(invite) }).catch(() => {}));
  $('#more').onclick = () => manageSheet(c);

  // Keep their invite and stay on this screen, so your own code stays visible
  // for them to scan (in person) or send (remote).
  // A code scanned off their own screen, in person, can't have been swapped on
  // the way, so that path skips reading out the pairing words.
  const accept = async (text, scanned = false) => {
    try {
      const theirPub = C.parseInvite(text);
      C.roleFor(C.unb64u(c.myPub), theirPub);
      c.theirPubPending = C.b64u(theirPub);
      if (scanned) c.theirPubScanned = true; else delete c.theirPubScanned;
      await persist();
      navigator.vibrate?.(30);
      toast(`Got ${c.name}'s invite`);
      pairing(id);
    } catch (e) {
      const msg = $('#paste-msg');
      if (msg) msg.textContent = e.message; else toast(e.message);
    }
  };
  if (c.theirPubPending) {
    const theirPub = C.unb64u(c.theirPubPending);
    $('#compare').onclick = () => c.theirPubScanned ? confirmInPerson(id, theirPub) : confirmPair(id, theirPub);
    $('#replace').onclick = async () => { delete c.theirPubPending; delete c.theirPubScanned; await persist(); pairing(id); };
    return;
  }
  $('#paste').oninput = e => { if (e.target.value.trim()) accept(e.target.value); };
  $('#scan').onclick = async () => {
    const text = await scanQR();
    if (text) accept(text, true);
  };
}

// Scanned in person: no need to read out words. But a QR can also arrive as a
// screenshot, so check it really came off their phone before trusting it.
function confirmInPerson(id, theirPub) {
  const c = findContact(id);
  const s = sheet(`
    <h2>Finish pairing?</h2>
    <p class="small">Only if both are true:</p>
    <ol class="howto">
      <li><span>You scanned ${esc(c.name)}'s code off <strong>their own phone</strong>, in person. Not a screenshot or a photo.</span></li>
      <li><span>${esc(c.name)} has scanned yours too.</span></li>
    </ol>
    <button class="btn primary" id="finish">Yes, finish pairing</button>
    <button class="btn ghost" id="words">No, compare words instead</button>`);
  s.querySelector('#finish').onclick = () => finishPair(id, theirPub);
  s.querySelector('#words').onclick = () => confirmPair(id, theirPub);
}

async function finishPair(id, theirPub) {
  const c = findContact(id);
  const myPub = C.unb64u(c.myPub);
  const seed = await C.deriveSeed(c.privJwk, myPub, theirPub);
  Object.assign(c, { status: 'paired', seed: C.b64u(seed), role: C.roleFor(myPub, theirPub), theirPub: C.b64u(theirPub), paired: Date.now() });
  delete c.privJwk; // only the shared seed is needed from now on
  delete c.theirPubPending;
  delete c.theirPubScanned;
  await persist();
  toast(`Paired with ${c.name}`);
  verify(id);
}

async function confirmPair(id, theirPub) {
  const c = findContact(id);
  const mine = await C.keyWords(C.unb64u(c.myPub));
  const theirs = await C.keyWords(theirPub);
  render(`
    ${bar({ title: `Pair with ${c.name}`, back: true })}
    <h2 class="title">Make sure it's really ${esc(c.name)}</h2>
    <p class="small">Compare these somewhere you already know it's really ${esc(c.name)}: their usual number, their usual email, an account you've used together for years. Use a video call only if there's nothing better, and not the app you sent the invite on.</p>
    <section class="card">
      <p class="label">Your words</p>
      ${wordList(mine, 'compact flow')}
    </section>
    <section class="card accent">
      <p class="label">${esc(c.name)}'s words should be</p>
      ${wordList(theirs, 'compact flow')}
    </section>
    <p class="small">On a call? Also ask something only the real ${esc(c.name)} would know.</p>
    <div class="spacer"></div>
    <div class="actions">
      <button class="btn primary" id="yes">All words match</button>
      <button class="btn danger" id="no">They don't match</button>
    </div>`);
  wireBack(() => pairing(id));

  $('#yes').onclick = () => finishPair(id, theirPub);
  $('#no').onclick = () => {
    const s = sheet(`
      <h2>Don't pair yet</h2>
      <p class="result bad">If the words differ, the invite may have been swapped on the way. Someone could be pretending to be ${esc(c.name)}.</p>
      <p class="small">Throw this invite away. Send invites again, then compare the words over a channel you already trust with ${esc(c.name)}, like their usual phone number.</p>
      <button class="btn primary" id="retry">Start over</button>`);
    s.querySelector('#retry').onclick = async () => {
      const { pub, privJwk } = await C.generateKeyPair();
      Object.assign(c, { myPub: C.b64u(pub), privJwk });
      delete c.theirPubPending;
      delete c.theirPubScanned;
      await persist();
      pairing(id);
    };
  };
}

// ---------- scanner ----------
// Resolves with the first matching code. With onCode, keeps scanning (e.g. a
// loop of frames) until onCode returns true, then resolves true.
function scanQR({ match = t => t.includes('vouch1.'), prompt = 'Point at their Vouch code', fallback = 'Paste their invite instead.', onCode = null } = {}) {
  return new Promise(async resolve => {
    if (!navigator.mediaDevices?.getUserMedia || !window.jsQR) {
      toast(`Camera not available. ${fallback}`);
      return resolve(null);
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch {
      toast(`Camera access was blocked. ${fallback}`);
      return resolve(null);
    }
    const el = document.createElement('div');
    el.className = 'scanner';
    el.innerHTML = `<video playsinline muted autoplay></video><div class="frame"></div>
      <div class="scan-ui"><p class="lead" style="color:#fff">${esc(prompt)}</p>
      <p class="lead" id="scan-status" style="color:#fff" aria-live="polite"></p>
      <button class="btn" id="scan-cancel">Cancel</button></div>`;
    document.body.appendChild(el);
    const video = el.querySelector('video');
    video.srcObject = stream;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let done = false;
    const finish = result => {
      if (done) return;
      done = true;
      scannerCancel = null;
      stream.getTracks().forEach(t => t.stop());
      el.remove();
      resolve(result);
    };
    scannerCancel = () => finish(null);
    el.querySelector('#scan-cancel').onclick = scannerCancel;
    cleanups.push(scannerCancel);
    const tick = () => {
      if (done) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const scale = Math.min(1, 720 / video.videoWidth);
        canvas.width = video.videoWidth * scale;
        canvas.height = video.videoHeight * scale;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code?.data && match(code.data)) {
          if (!onCode) { navigator.vibrate?.(40); return finish(code.data); }
          if (onCode(code.data, t => { el.querySelector('#scan-status').textContent = t; })) { navigator.vibrate?.(40); return finish(true); }
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// ---------- verify ----------
function verify(id) {
  const c = findContact(id);
  const seed = C.unb64u(c.seed);
  const theirRole = C.otherRole(c.role);
  let duress = false, counter = null, shown = [];

  render(`
    ${bar({ title: c.name, back: true, right: `<button class="icon-btn" id="more" aria-label="Options">${icon.more}</button>` })}
    <section class="card say" id="say">
      <p class="label">You say<span class="dot" id="dot"></span></p>
      <button class="copy-words" id="copy-mine" aria-label="Copy your words">${icon.copy}</button>
      <div id="mine"></div>
    </section>
    <section class="card accent">
      <p class="label">${esc(c.name)} should say</p>
      <div id="theirs"></div>
    </section>
    <div class="timer"><div class="track"><div class="fill" id="fill"></div></div><span id="left"></span></div>
    <p class="small">Either of you can go first. Just ask: “What are your Vouch words?”</p>
    <div class="spacer"></div>
    <button class="btn" id="check">They said something different</button>`);
  wireBack(home);
  $('#more').onclick = () => manageSheet(c);
  $('#check').onclick = () => checkSheet(c, seed, theirRole);

  const draw = async () => {
    const n = C.counterAt();
    const [mine, theirs] = await Promise.all([
      C.codeWords(seed, c.role, n, duress ? 'duress' : 'code'),
      C.codeWords(seed, theirRole, n, 'code'),
    ]);
    if (!$('#mine')) return;
    $('#mine').innerHTML = wordList(mine);
    shown = mine;
    $('#theirs').innerHTML = wordList(theirs);
    $('#dot').classList.toggle('on', duress);
    counter = n;
  };
  const tick = () => {
    const left = C.secondsLeft();
    $('#fill').style.width = `${(left / C.WINDOW_SECONDS) * 100}%`;
    $('#left').textContent = fmt(left);
    if (C.counterAt() !== counter) { duress = false; draw(); }
  };
  draw(); tick();
  const iv = setInterval(tick, 1000);
  cleanups.push(() => clearInterval(iv));

  // Press and hold your words to swap in duress words. Looks identical to anyone watching.
  const say = $('#say');
  let hold = null;
  const start = () => { hold = setTimeout(() => { duress = !duress; navigator.vibrate?.(15); draw(); }, HOLD_FOR_DURESS_MS); };
  const cancel = () => clearTimeout(hold);
  say.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => say.addEventListener(ev, cancel));
  say.addEventListener('contextmenu', e => e.preventDefault());
  cleanups.push(cancel);

  // Copy whatever words are showing (duress ones too, if switched), without starting a hold.
  const copyBtn = $('#copy-mine');
  copyBtn.addEventListener('pointerdown', e => e.stopPropagation());
  copyBtn.onclick = async () => {
    try { await navigator.clipboard.writeText(shown.join(' ')); toast('Words copied'); }
    catch { toast('Couldn’t copy'); }
  };
}

function checkSheet(c, seed, theirRole) {
  const s = sheet(`
    <h2>What did ${esc(c.name)} say?</h2>
    <p class="small">Type the three words. The first few letters of each is enough.</p>
    <input class="field" id="said" placeholder="word word word" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done">
    <div id="out"></div>
    <button class="btn primary" id="go">Check</button>`);
  const input = s.querySelector('#said'), out = s.querySelector('#out');
  setTimeout(() => input.focus(), 50);
  const run = async () => {
    const r = await C.classify(seed, theirRole, input.value);
    out.innerHTML = {
      ok: `<p class="result ok">✓ That's a valid code from ${esc(c.name)}. Their clock may be a minute or two off from yours, which is fine.</p>`,
      duress: `<p class="result bad"><strong>${esc(c.name)} used their duress words.</strong> They may be under pressure, or someone may be with them. Stay calm and don't react on the call. Get help, or reach them another way you trust.</p>`,
      none: `<p class="result bad">✗ Those words don't match. Treat this caller as unverified. Hang up and call ${esc(c.name)} back on a number you already know.</p>`,
      incomplete: `<p class="result warn">Enter all three words.</p>`,
    }[r];
    // Once there's a verdict, the button just closes the panel. Editing the words re-arms Check.
    if (r !== 'incomplete') { input.blur(); setButton('Done', closeSheet); }
  };
  const btn = s.querySelector('#go');
  const setButton = (label, fn) => { btn.textContent = label; btn.onclick = fn; };
  setButton('Check', run);
  input.oninput = () => { out.innerHTML = ''; setButton('Check', run); };
  input.onkeydown = e => { if (e.key === 'Enter') btn.click(); };
}

function manageSheet(c) {
  const s = sheet(`
    <h2>${esc(c.name)}</h2>
    <button class="btn" id="rename">Rename</button>
    ${c.status === 'paired' ? '<button class="btn" id="keys">Show pairing words</button>' : ''}
    <button class="btn danger" id="del">Remove ${esc(c.name)}</button>`);
  s.querySelector('#rename').onclick = () => {
    const r = sheet(`<h2>Rename</h2><input class="field" id="nn" maxlength="40" value="${esc(c.name)}"><button class="btn primary" id="ok">Save</button>`);
    r.querySelector('#ok').onclick = async () => {
      const v = r.querySelector('#nn').value.trim();
      if (!v) return;
      c.name = v; await persist();
      c.status === 'paired' ? verify(c.id) : pairing(c.id);
    };
  };
  s.querySelector('#keys')?.addEventListener('click', async () => {
    const mine = await C.keyWords(C.unb64u(c.myPub));
    const theirs = await C.keyWords(C.unb64u(c.theirPub));
    sheet(`<h2>Pairing words</h2>
      <p class="small">Use these to re-check your pairing in person, or over a channel you already trust with them.</p>
      <p class="label">Yours</p>${wordList(mine, 'compact flow')}
      <p class="label">${esc(c.name)}'s</p>${wordList(theirs, 'compact flow')}`);
  });
  s.querySelector('#del').onclick = () => {
    const d = sheet(`<h2>Remove ${esc(c.name)}?</h2>
      <p class="small">You'll need to pair again to verify calls with them.</p>
      <button class="btn primary" id="yes" style="background:var(--danger);color:#fff">Remove</button>
      <button class="btn ghost" id="cancel">Cancel</button>`);
    d.querySelector('#cancel').onclick = closeSheet;
    d.querySelector('#yes').onclick = async () => {
      V.get().contacts = contacts().filter(x => x.id !== c.id);
      await persist();
      home();
    };
  };
}

// ---------- move to a new phone ----------
// In person only: the new phone shows a one-time key, the old phone scans it
// and plays its paired contacts back as a loop of encrypted QR frames. Both
// phones then show three check words. The new phone adds the contacts and the
// old phone erases them only once the user confirms the words match.
// No file, no clipboard, no share sheet: nothing that can be sent to someone else.
const FRAME_MS = 300;
const MOVE_WARNING = `Only do this between two phones in your own hands. Vouch will never ask you to do this for someone else, and nobody legitimate will either. Whoever gets your contacts can pass as you.`;

function moveSheet() {
  const s = sheet(`
    <h2>Move to a new phone</h2>
    <p class="small">Have both phones with you. Which one is this?</p>
    <button class="btn primary" id="old">This is my old phone</button>
    <button class="btn" id="new">This is my new phone</button>
    <button class="btn ghost" id="cancel">Cancel</button>`);
  s.querySelector('#old').onclick = sendMove;
  s.querySelector('#new').onclick = () => receiveMove(settings);
  s.querySelector('#cancel').onclick = closeSheet;
}

// Keep the screen on while the QR loop plays.
async function keepAwake() {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    if (lock) cleanups.push(() => lock.release().catch(() => {}));
  } catch { /* not supported or refused: the user can tap the screen */ }
}

// ----- old phone -----
function sendMove() {
  const moving = contacts().filter(c => c.status === 'paired');
  const staying = contacts().length - moving.length;
  render(`
    ${bar({ title: 'Move to a new phone', back: true })}
    <h2 class="title">Send your contacts to your new phone</h2>
    <p class="lead">They go from this screen straight to the new phone's camera. Once you confirm they arrived, you can erase them from this phone (best) or keep a copy here.</p>
    <p class="result warn">${MOVE_WARNING}</p>
    <ol class="howto">
      <li><span>On the new phone, set up Vouch, then tap <strong>Moving from another phone?</strong> (or <strong>Settings › Move to a new phone › This is my new phone</strong>).</span></li>
      <li><span>Scan the code it shows with this phone.</span></li>
      <li><span>Hold the new phone's camera over this screen until it has everything.</span></li>
      <li><span>Check both phones show the same three words.</span></li>
    </ol>
    <p class="small">${moving.length
      ? `${moving.length} ${moving.length === 1 ? 'contact' : 'contacts'} will move.`
      : `You have no paired contacts to move yet.`}
      ${staying ? ` ${staying} unfinished ${staying === 1 ? 'pairing stays' : 'pairings stay'} here. Start ${staying === 1 ? 'it' : 'those'} again on the new phone.` : ''}</p>
    <div class="spacer"></div>
    <button class="btn primary" id="go" ${moving.length ? '' : 'disabled'}>Continue</button>`);
  wireBack(settings);
  $('#go').onclick = () => pinScreen({
    title: 'Enter your PIN',
    subtitle: 'To send your contacts to your new phone.',
    back: sendMove,
    onPin: async pin => {
      const wait = lockoutMessage();
      if (wait) return wait;
      if (!(await V.checkPin(pin))) return pinFailed();
      pinSucceeded();
      scanNewPhone(moving.map(c => c.id));
    },
  });
}

async function scanNewPhone(ids) {
  const text = await scanQR({
    match: t => t.includes('vouchrecv1.'),
    prompt: 'Point at the code on your new phone',
    fallback: 'Moving needs the camera.',
  });
  if (!text) return sendMove();
  let sent;
  try {
    const recvPub = C.parseMoveKey(text);
    sent = await C.sealMove(ids.map(findContact), recvPub);
  } catch (e) {
    toast(e.message || 'Couldn’t read that code');
    return sendMove();
  }
  playFrames(ids, sent);
}

function playFrames(ids, { frames, words }) {
  const svgs = frames.map(f => pageQR(f, 'L', 'big'));
  render(`
    ${bar({ title: 'Move to a new phone', back: true })}
    <h2 class="title">Hold your new phone over this</h2>
    <p class="small">The code keeps changing. Keep the new phone's camera on it until it says it has everything.</p>
    <div id="frame">${svgs[0]}</div>
    <p class="small" style="text-align:center" id="part"></p>
    <div class="spacer"></div>
    <button class="btn primary" id="done">The new phone has everything</button>
    <button class="btn ghost" id="stop">Cancel</button>`);
  const cancel = () => { toast('Nothing was moved'); settings(); };
  wireBack(cancel);
  $('#stop').onclick = cancel;
  let i = 0;
  const show = () => {
    $('#frame').innerHTML = svgs[i];
    $('#part').textContent = frames.length > 1 ? `Part ${i + 1} of ${frames.length}` : '';
    i = (i + 1) % frames.length;
  };
  show();
  const iv = setInterval(show, FRAME_MS);
  cleanups.push(() => clearInterval(iv));
  keepAwake();
  $('#done').onclick = () => confirmSent(ids, words);
}

function confirmSent(ids, words) {
  render(`
    ${bar({ title: 'Move to a new phone', back: true })}
    <h2 class="title">Do the words match?</h2>
    <p class="lead">Your new phone shows three words now. They should be exactly these:</p>
    <section class="card accent">${wordList(words)}</section>
    <p class="small">If they match, your contacts arrived safely and only from this phone. Best to erase them here now, so only your new phone can vouch for you.</p>
    <div class="spacer"></div>
    <div class="actions">
      <button class="btn primary" id="yes">They match. Erase from this phone</button>
      <button class="btn" id="keep">They match. Keep them here too</button>
      <button class="btn danger" id="no">They don't match</button>
    </div>`);
  wireBack(settings);
  const finished = (title, text) => {
    render(`
      <div class="empty">
        ${mark}
        <h2 class="title" style="font-size:24px">${title}</h2>
        <p class="lead">${text} Your words stay the same, so nobody needs to pair again.</p>
      </div>
      <div class="spacer"></div>
      <button class="btn primary" id="ok">Done</button>`);
    wireBack(home);
    $('#ok').onclick = home;
  };
  $('#yes').onclick = async () => {
    const gone = new Set(ids);
    V.get().contacts = contacts().filter(c => !gone.has(c.id));
    await persist();
    finished('Moved', 'Your contacts are on your new phone and erased from this one.');
  };
  $('#keep').onclick = () => {
    const s = sheet(`
      <h2>Keep them on both phones?</h2>
      <p class="result warn">Both phones will be able to vouch as you. If either one is lost or stolen, its PIN is all that protects your contacts.</p>
      <p class="small">Fine for a backup phone you keep somewhere safe, with its own PIN. If you stop using one of them, erase Vouch from it (Settings › Erase everything).</p>
      <button class="btn primary" id="sure">Keep on both</button>
      <button class="btn ghost" id="cancel">Cancel</button>`);
    s.querySelector('#cancel').onclick = closeSheet;
    s.querySelector('#sure').onclick = () => finished('Copied', 'Your contacts are now on both phones.');
  };
  $('#no').onclick = () => {
    const s = sheet(`
      <h2>Stop here</h2>
      <p class="result bad">Your contacts stay on this phone. On the new phone, tap <strong>They don't match</strong> so nothing is added.</p>
      <p class="small">If you didn't scan your own new phone, someone may be trying to copy your contacts. Don't send them again.</p>
      <button class="btn primary" id="ok">OK</button>`);
    s.querySelector('#ok').onclick = home;
  };
}

// ----- new phone -----
async function receiveMove(back) {
  const { pub, privJwk } = await C.generateKeyPair();   // one-time, held only in memory
  render(`
    ${bar({ title: 'Receive from your old phone', back: true })}
    <section class="card">
      <div class="step"><b>1</b><h2>Let your old phone scan this</h2></div>
      <p class="small">On the old phone: <strong>Settings › Move to a new phone › This is my old phone</strong>.</p>
      ${pageQR(C.encodeMoveKey(pub))}
    </section>
    <section class="card">
      <div class="step"><b>2</b><h2>Scan your old phone</h2></div>
      <p class="small">It plays a changing code. Hold this phone's camera over it until it has everything.</p>
      <button class="btn primary" id="scan">${icon.scan} Scan the old phone</button>
    </section>
    <p class="result warn">Only receive from your own old phone. If someone asks you to scan their Vouch, don't: contacts from them would let them pass as people you trust.</p>`);
  wireBack(back);
  $('#scan').onclick = async () => {
    const col = C.frameCollector();
    const ok = await scanQR({
      match: t => t.includes('vouchmove1.'),
      prompt: 'Point at the code on your old phone',
      fallback: 'Moving needs the camera.',
      onCode: (text, status) => {
        if (col.add(text)) status(`Got ${col.received} of ${col.total}`);
        return col.done;
      },
    });
    if (!ok) return;
    let got;
    try {
      got = await C.openMove(privJwk, pub, col.payload());
    } catch {
      toast('That didn’t come through right. Start again.');
      return receiveMove(back);
    }
    confirmReceived(got, back);
  };
}

function confirmReceived({ contacts: incoming, words }, back) {
  const have = new Set(contacts().filter(c => c.seed).map(c => c.seed));
  const fresh = incoming.filter(c => !have.has(c.seed));
  const dupes = incoming.length - fresh.length;
  render(`
    ${bar({ title: 'Receive from your old phone', back: true })}
    <h2 class="title">Do the words match?</h2>
    <p class="lead">Your old phone shows three words now. Add these contacts only if they're exactly the same.</p>
    <section class="card accent">${wordList(words)}</section>
    <p class="label">${fresh.length} ${fresh.length === 1 ? 'contact' : 'contacts'} to add</p>
    <p class="small">${fresh.map(c => esc(c.name)).join(', ') || 'None'}${dupes ? `. ${dupes} already on this phone.` : ''}</p>
    <div class="spacer"></div>
    <div class="actions">
      <button class="btn primary" id="yes">${fresh.length ? `They match. Add ${fresh.length === 1 ? 'it' : 'them'}` : 'They match. Done'}</button>
      <button class="btn danger" id="no">They don't match</button>
    </div>`);
  const discard = () => { toast('Nothing was added'); back(); };
  wireBack(discard);
  $('#yes').onclick = async () => {
    const now = Date.now();
    for (const c of fresh) contacts().push({ id: newId(), status: 'paired', created: now, ...c });
    await persist();
    toast(fresh.length
      ? `Added ${fresh.length} ${fresh.length === 1 ? 'contact' : 'contacts'}. Now finish on the old phone.`
      : 'Already here. Now finish on the old phone.');
    home();
  };
  $('#no').onclick = () => {
    const s = sheet(`
      <h2>Nothing was added</h2>
      <p class="result bad">If the words differ, these contacts didn't come from your own old phone. Someone may be trying to slip fake contacts onto this phone.</p>
      <p class="small">On your old phone, tap <strong>They don't match</strong> too, so it keeps its contacts.</p>
      <button class="btn primary" id="ok">OK</button>`);
    s.querySelector('#ok').onclick = back;
  };
}

// ---------- settings & help ----------
function settings() {
  render(`
    ${bar({ title: 'Settings', back: true })}
    <div id="update-banner"></div>
    <div class="list">
      <button class="contact" id="help"><span class="name">How Vouch works</span><span class="chev">${icon.chev}</span></button>
      <button class="contact" id="tour"><span class="name">Take the tour</span><span class="chev">${icon.chev}</span></button>
      ${installed() ? '' : `<button class="contact" id="install"><span class="name">Add to Home Screen</span><span class="chev">${icon.chev}</span></button>`}
      <button class="contact" id="move"><span class="name">Move to a new phone</span><span class="chev">${icon.chev}</span></button>
      <button class="contact" id="pin"><span class="name">Change PIN</span><span class="chev">${icon.chev}</span></button>
      <button class="contact" id="lock"><span class="name">Lock now</span><span class="chev">${icon.chev}</span></button>
      <button class="contact" id="update"><span><div class="name">Check for updates</div><div class="meta" id="update-meta">You have version ${APP_VERSION} · ${installed() ? 'Home Screen app' : 'in the browser'}</div></span><span class="chev">${icon.chev}</span></button>
      <button class="contact" id="contact"><span class="name">Contact &amp; donate</span><span class="chev">${icon.chev}</span></button>
    </div>
    <div class="spacer"></div>
    <button class="btn danger" id="wipe">Erase everything</button>
    <p class="small" style="text-align:center">Vouch ${APP_VERSION} · works offline · nothing leaves this phone</p>`);
  wireBack(home);
  $('#help').onclick = help;
  $('#tour').onclick = () => welcome(0, true);
  $('#install')?.addEventListener('click', installSheet);
  drawUpdateBanner();
  $('#lock').onclick = relock;
  $('#update').onclick = checkForUpdate;
  $('#contact').onclick = contactScreen;
  $('#move').onclick = moveSheet;
  $('#pin').onclick = () => pinScreen({
    title: 'Enter your current PIN', back: settings,
    onPin: async current => {
      const wait = lockoutMessage();
      if (wait) return wait;
      if (!(await V.checkPin(current))) return pinFailed();
      pinSucceeded();
      newPin();
    },
  });
  const newPin = () => pinScreen({
    title: 'Choose a new 6-digit PIN', back: settings,
    onPin: async first => pinScreen({
      title: 'Enter it again', back: newPin,
      onPin: async second => {
        if (first !== second) { setTimeout(newPin, 700); return 'PINs didn’t match. Try again.'; }
        await V.changePin(first); toast('PIN changed'); settings();
      },
    }),
  });
  $('#wipe').onclick = () => {
    const d = sheet(`<h2>Erase everything?</h2>
      <p class="small">This deletes every pairing on this phone. You'll have to pair with everyone again. It can't be undone.</p>
      <button class="btn primary" id="yes" style="background:var(--danger);color:#fff">Erase</button>
      <button class="btn ghost" id="cancel">Cancel</button>`);
    d.querySelector('#cancel').onclick = closeSheet;
    d.querySelector('#yes').onclick = () => { V.wipe(); welcome(); };
  };
}

// ---------- updates (always user-approved) ----------
// The service worker keeps serving the version you approved. A newer published
// version waits until you review it and tap Update. See sw.js.
let updateAvailable = null;

async function askWorker(type) {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg?.active) return null;
  return new Promise(resolve => {
    const ch = new MessageChannel();
    ch.port1.onmessage = e => resolve(e.data);
    reg.active.postMessage({ type }, [ch.port2]);
    setTimeout(() => resolve(null), 3000);
  });
}

async function refreshUpdateStatus() {
  const status = await askWorker('status');
  updateAvailable = status?.available || null;
  drawUpdateBanner();
}

function drawUpdateBanner() {
  const slot = $('#update-banner');
  if (!slot) return;
  slot.innerHTML = updateAvailable && V.isUnlocked() ? `
    <section class="card accent">
      <p class="label">Update available</p>
      <p class="small">Version ${esc(updateAvailable)} is ready. Nothing changes until you choose to update.</p>
      <div class="row">
        <a class="btn" href="${RELEASES_URL}/tag/v${esc(updateAvailable)}" target="_blank" rel="noopener">What changed</a>
        <button class="btn primary" id="apply-update">Update</button>
      </div>
    </section>` : '';
  slot.querySelector('#apply-update')?.addEventListener('click', confirmUpdate);
}

function confirmUpdate() {
  const v = updateAvailable;
  const s = sheet(`
    <h2>Update to version ${esc(v)}?</h2>
    <p class="small">Only update if you trust the change. Read what changed first, or ask someone you trust who reads code.</p>
    <a class="btn" href="${RELEASES_URL}/tag/v${esc(v)}" target="_blank" rel="noopener">What changed in ${esc(v)}</a>
    <button class="btn primary" id="go-update">Update now</button>
    <button class="btn ghost" id="not-now">Not now</button>
    <p class="small" style="text-align:center">Vouch will restart and ask for your PIN. Your contacts stay as they are.</p>`);
  s.querySelector('#not-now').onclick = closeSheet;
  s.querySelector('#go-update').onclick = async () => {
    const r = await askWorker('approve');
    if (!r) { toast('Update failed. Try again.'); return; }
    try { sessionStorage.setItem('vouch.updatedFrom', APP_VERSION); } catch {}
    location.reload();
  };
}

// Settings > Check for updates: look for a newer published version. It's
// downloaded and kept ready for review, never applied automatically.
async function checkForUpdate() {
  const meta = $('#update-meta'), btn = $('#update');
  const say = t => { if (meta) meta.textContent = t; };
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg || !navigator.onLine) { say('You need to be online to check for updates'); return; }
  btn.disabled = true;
  say('Checking…');
  try {
    await reg.update();
    const incoming = reg.installing || reg.waiting;
    if (incoming) {
      await new Promise(resolve => {
        const done = () => ['activated', 'redundant'].includes(incoming.state) && resolve();
        incoming.addEventListener('statechange', done); done();
      });
    }
  } catch {
    btn.disabled = false;
    say('Couldn’t reach the update server. Try again later.');
    return;
  }
  await refreshUpdateStatus();
  btn.disabled = false;
  say(updateAvailable
    ? `Version ${updateAvailable} is ready to review above`
    : `You're up to date (version ${APP_VERSION})`);
}

function help() {
  render(`
    ${bar({ title: 'How Vouch works', back: true })}
    <div class="prose">
      <h2>Pairing</h2>
      <p><strong>Physical proximity (best):</strong> meet face-to-face and scan each other's QR codes. Scanning straight off their screen means nobody could have swapped the code, so you're done.</p>
      <p><strong>Far apart:</strong> send your invites over any app. Then compare your <strong>pairing words</strong> somewhere you already know it's really them: their usual phone number, their usual email, an account you've used together for years. If they match, nobody swapped the invites on the way. Use a live video call only if there's nothing better, since voices and faces can be faked.</p>
      <p>Either way, your phones now share a secret no one else has.</p>
      <h2>Verifying a call</h2>
      <p>Open their name. You'll see <strong>your three words</strong> and <strong>the three words they should say</strong>. The words change every 3 minutes. If they can't say the right words, hang up and call them back on a number you know.</p>
      <h2>Duress words</h2>
      <p>If someone is forcing you to vouch, <strong>press and hold your words</strong> for a moment. They switch to duress words that look completely normal. A tiny dot by “You say” is your only clue. On the other phone, these words won't match. When they type them into “They said something different”, Vouch warns them quietly.</p>
      <h2>Updates</h2>
      <p>Vouch never updates itself. When a new version is published, you'll see <strong>Update available</strong> with a link to what changed. Nothing changes until you tap Update.</p>
      <p>One honest limit: whoever hosts Vouch could publish a version that skips this step. If that worries you, run your own copy. The README explains how.</p>
      <h2>Where to get Vouch</h2>
      <p>Vouch isn't in any app store. The official address is <strong>${esc(OFFICIAL_URL.replace(/^https:\/\//, ''))}</strong>. If someone sends you a link to a different address, it might be a fake. Tell them to install from the official one.</p>
      <h2>Good to know</h2>
      <p>Your phone's clock must be roughly right; automatic time is best. Vouch can't stop a scammer who calls you both at the same moment and relays words between you live. If anything feels off, hang up and call back.</p>
      <h2>Getting a new phone</h2>
      <p>Go to <strong>Settings › Move to a new phone</strong> on both phones. Your contacts go straight from the old phone's screen to the new phone's camera. Then erase them from the old phone, or keep them there too if it's a backup phone you keep safe. Your words stay the same, so nobody has to pair again.</p>
      <p>Only ever do this between two phones in your own hands. Nobody legitimate will ask you to scan or show a Vouch move code.</p>
      <p>If you lose this phone or erase the app, pair again. There's no backup, by design.</p>
    </div>`);
  wireBack(settings);
}

function contactScreen() {
  render(`
    ${bar({ title: 'Contact & donate', back: true })}
    <div class="list">
      <button class="contact" id="copy-email"><span><div class="name">Email</div><div class="meta">${esc(CONTACT_EMAIL)}</div></span><span class="chev">${icon.chev}</span></button>
      <button class="contact" id="copy-lightning"><span><div class="name">Donate over Lightning</div><div class="meta">${esc(LIGHTNING_ADDRESS)}</div></span><span class="chev">${icon.chev}</span></button>
      <a class="contact" href="${GITHUB_URL}" target="_blank" rel="noopener"><span><div class="name">Source code</div><div class="meta">github.com/ericscalibur/Vouch</div></span><span class="chev">${icon.chev}</span></a>
      <a class="contact" href="${TBHS_URL}" target="_blank" rel="noopener"><span><div class="name">The Bitcoin Hardware Store</div><div class="meta">tbhs.sv</div></span><span class="chev">${icon.chev}</span></a>
    </div>
    <p class="small" style="text-align:center">Tap the email or Lightning address to copy it. Vouch is free and open source, and donations help keep it that way.</p>`);
  wireBack(settings);
  const copy = (id, text, label) => {
    $(id).onclick = async () => {
      try { await navigator.clipboard.writeText(text); toast(`${label} copied`); }
      catch { toast('Couldn’t copy. Long-press to select instead.'); }
    };
  };
  copy('#copy-email', CONTACT_EMAIL, 'Email');
  copy('#copy-lightning', LIGHTNING_ADDRESS, 'Lightning address');
}

// ---------- boot ----------
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (V.isUnlocked() && Date.now() - hiddenAt > AUTO_LOCK_MS) relock();
});

// Phone Back button: close the scanner or sheet, else go to the previous screen.
// On a top-level screen (home, lock) it leaves the app as usual.
history.replaceState({ vouch: 'base' }, '');
history.pushState({ vouch: 'top' }, '');
window.addEventListener('popstate', () => {
  if (scannerCancel) scannerCancel();
  else if (document.querySelector('.overlay')) closeSheet();
  else if (backHandler) backHandler();
  else { history.back(); return; }
  history.pushState({ vouch: 'top' }, '');
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // A newer version finished downloading: offer it. It is never applied without approval.
  navigator.serviceWorker.addEventListener('controllerchange', refreshUpdateStatus);
  navigator.serviceWorker.ready.then(refreshUpdateStatus);
}
const relock = () => { V.lock(); lockScreen(); };

// Also lock if Vouch is left open on screen, untouched, for a while.
const IDLE_LOCK_MS = 5 * 60_000;
let lastActive = Date.now();
['pointerdown', 'keydown'].forEach(ev =>
  document.addEventListener(ev, () => { lastActive = Date.now(); }, { capture: true, passive: true }));
setInterval(() => {
  if (V.isUnlocked() && !document.hidden && Date.now() - lastActive > IDLE_LOCK_MS) relock();
}, 10_000);

if (!window.isSecureContext || !crypto.subtle) {
  render(`<div class="spacer"></div><h1 class="title">Open Vouch over https</h1>
    <p class="lead">Your browser only allows Vouch's encryption on a secure (https) address.</p><div class="spacer"></div>`);
} else {
  exists() ? lockScreen() : welcome();
}
