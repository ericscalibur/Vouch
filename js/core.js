// Vouch crypto core. Pure functions over WebCrypto; runs in browsers and Node 20+.
import { WORDS } from './wordlist.js';

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();

export const WINDOW_SECONDS = 180;   // one code per 3 minutes
export const CODE_WORDS = 3;         // 33 bits per spoken code
export const KEY_WORDS = 5;          // 55 bits per key fingerprint
const INVITE_PREFIX = 'vouch1.';

// ---------- encoding ----------
export function b64u(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64u(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function compare(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}

// Read the first n*11 bits of `bytes` as n BIP39 words.
export function bytesToWords(bytes, n) {
  const words = [];
  let acc = 0, bits = 0, i = 0;
  while (words.length < n) {
    acc = (acc << 8) | bytes[i++]; bits += 8;
    if (bits >= 11) {
      bits -= 11;
      words.push(WORDS[(acc >> bits) & 0x7ff]);
      acc &= (1 << bits) - 1;
    }
  }
  return words;
}

// ---------- keys & invites ----------
// P-256 ECDH: supported by WebCrypto on every iOS and Android browser.
export async function generateKeyPair() {
  const kp = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await subtle.exportKey('raw', kp.publicKey));
  const privJwk = await subtle.exportKey('jwk', kp.privateKey);
  return { pub, privJwk };
}

export function encodeInvite(pub) {
  return INVITE_PREFIX + b64u(pub);
}

// Accepts a bare invite or any text containing one (e.g. a pasted WhatsApp message).
export function parseInvite(text) {
  const m = String(text).match(/vouch1\.([A-Za-z0-9_-]{80,100})/);
  if (!m) throw new Error('No Vouch invite found in that text.');
  const pub = unb64u(m[1]);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('That invite looks damaged. Ask them to send it again.');
  return pub;
}

// Each person reads the words for THEIR OWN key; the other checks them.
// Comparing per-key (not a combined hash) means an attacker needs a second
// preimage (~2^55 work) rather than a birthday collision.
export async function keyWords(pub) {
  const h = new Uint8Array(await subtle.digest('SHA-256', concat(enc.encode('vouch/key/v1'), pub)));
  return bytesToWords(h, KEY_WORDS);
}

export function roleFor(myPub, theirPub) {
  const c = compare(myPub, theirPub);
  if (c === 0) throw new Error('That is your own invite. Scan or paste theirs instead.');
  return c < 0 ? 'A' : 'B';
}
export const otherRole = r => (r === 'A' ? 'B' : 'A');

// Shared 32-byte seed. `extra` is reserved for the optional two-channel split secret.
export async function deriveSeed(privJwk, myPub, theirPub, extra = new Uint8Array(0)) {
  const priv = await subtle.importKey('jwk', privJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const pubKey = await subtle.importKey('raw', theirPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: pubKey }, priv, 256));
  const [lo, hi] = compare(myPub, theirPub) < 0 ? [myPub, theirPub] : [theirPub, myPub];
  const salt = new Uint8Array(await subtle.digest('SHA-256', concat(lo, hi)));
  const ikm = await subtle.importKey('raw', concat(shared, extra), 'HKDF', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode('vouch/seed/v1') }, ikm, 256);
  return new Uint8Array(bits);
}

// ---------- rotating codes ----------
export function counterAt(ms = Date.now()) {
  return Math.floor(ms / 1000 / WINDOW_SECONDS);
}
export function secondsLeft(ms = Date.now()) {
  return WINDOW_SECONDS - Math.floor(ms / 1000) % WINDOW_SECONDS;
}

const hmacCache = new Map();
async function hmacKey(seed) {
  const id = b64u(seed);
  if (!hmacCache.has(id)) {
    hmacCache.set(id, await subtle.importKey('raw', seed, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  }
  return hmacCache.get(id);
}
// Called on lock: the cache is keyed by seed, so it must not outlive the unlocked session.
export function forgetKeys() {
  hmacCache.clear();
}

// kind: 'code' (normal) or 'duress'. role: whose code it is ('A' or 'B').
export async function codeWords(seed, role, counter, kind = 'code') {
  const key = await hmacKey(seed);
  const mac = new Uint8Array(await subtle.sign('HMAC', key, enc.encode(`vouch/${kind}/v1/${role}/${counter}`)));
  return bytesToWords(mac, CODE_WORDS);
}

// Normalise what someone typed: BIP39 words are unique by their first 4 letters.
export function normalizeWords(text) {
  return String(text).toLowerCase().split(/[^a-z]+/).filter(Boolean).map(w => w.slice(0, 4));
}

// Check words the OTHER person said. Accepts the previous/next window for clock drift.
export async function classify(seed, theirRole, text, ms = Date.now()) {
  const said = normalizeWords(text);
  if (said.length !== CODE_WORDS) return 'incomplete';
  const same = ws => ws.every((w, i) => w.slice(0, 4) === said[i]);
  const c = counterAt(ms);
  for (const n of [c, c - 1, c + 1]) {
    if (same(await codeWords(seed, theirRole, n, 'code'))) return 'ok';
    if (same(await codeWords(seed, theirRole, n, 'duress'))) return 'duress';
  }
  return 'none';
}

// ---------- moving to a new phone ----------
// The new phone shows a one-time key (RECV). The old phone scans it, encrypts
// its paired contacts to that key and shows them as a loop of QR frames (MOVE).
// Both phones then show the same three check words before anything is imported
// or erased. Nothing is ever written to a file or sent through another app.
const RECV_PREFIX = 'vouchrecv1.';
const MOVE_PREFIX = 'vouchmove1.';
export const MOVE_CHUNK = 280;     // base64 chars per QR frame: small enough to scan quickly
const CHECK_WORDS = 3;

export function encodeMoveKey(pub) {
  return RECV_PREFIX + b64u(pub);
}
export function parseMoveKey(text) {
  const m = String(text).match(/vouchrecv1\.([A-Za-z0-9_-]{80,100})/);
  if (!m) throw new Error('That isn’t a Vouch “new phone” code.');
  const pub = unb64u(m[1]);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('That code looks damaged. Try again.');
  return pub;
}

// Binary layout keeps the QR loop short: about 180 bytes per contact.
// v1: [1][count u16] then per contact:
//     role u8 (0=A,1=B), paired ms (u32 hi, u32 lo), seed 32, myPub 65, theirPub 65, nameLen u8, name utf8
export function packContacts(list) {
  const names = list.map(c => enc.encode(String(c.name).slice(0, 40)));
  const size = 3 + list.reduce((n, c, i) => n + 1 + 8 + 32 + 65 + 65 + 1 + names[i].length, 0);
  const out = new Uint8Array(size), dv = new DataView(out.buffer);
  out[0] = 1; dv.setUint16(1, list.length);
  let o = 3;
  list.forEach((c, i) => {
    const seed = unb64u(c.seed), mine = unb64u(c.myPub), theirs = unb64u(c.theirPub);
    if (seed.length !== 32 || mine.length !== 65 || theirs.length !== 65) throw new Error('Damaged contact');
    out[o++] = c.role === 'B' ? 1 : 0;
    const t = Math.max(0, Math.floor(c.paired || 0));
    dv.setUint32(o, Math.floor(t / 2 ** 32)); dv.setUint32(o + 4, t % 2 ** 32); o += 8;
    out.set(seed, o); o += 32;
    out.set(mine, o); o += 65;
    out.set(theirs, o); o += 65;
    out[o++] = names[i].length;
    out.set(names[i], o); o += names[i].length;
  });
  return out;
}

export function unpackContacts(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] !== 1) throw new Error('Unsupported transfer version');
  const count = dv.getUint16(1);
  const dec = new TextDecoder('utf-8', { fatal: true });
  const list = [];
  let o = 3;
  const take = n => {
    if (o + n > bytes.length) throw new Error('Transfer is incomplete');
    const s = bytes.subarray(o, o + n); o += n; return s;
  };
  for (let i = 0; i < count; i++) {
    const role = take(1)[0] ? 'B' : 'A';
    take(8);
    const paired = dv.getUint32(o - 8) * 2 ** 32 + dv.getUint32(o - 4);
    const seed = take(32), myPub = take(65), theirPub = take(65);
    const name = dec.decode(take(take(1)[0]));
    list.push({ name, role, paired, seed: b64u(seed), myPub: b64u(myPub), theirPub: b64u(theirPub) });
  }
  if (o !== bytes.length) throw new Error('Transfer has extra data');
  return list;
}

async function moveKey(privJwk, myPub, theirPub) {
  const bits = await deriveSeed(privJwk, myPub, theirPub);
  const ikm = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('vouch/move/v1') },
    ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Both phones compute these over everything that crossed: if they match, the
// new phone got exactly what this old phone sent, from this old phone.
async function moveCheck(senderPub, recvPub, payload) {
  const h = new Uint8Array(await subtle.digest('SHA-256', concat(enc.encode('vouch/move/check/v1'), senderPub, recvPub, payload)));
  return bytesToWords(h, CHECK_WORDS);
}

// Old phone: returns the QR frames to show and the check words.
export async function sealMove(contacts, recvPub) {
  const { pub, privJwk } = await generateKeyPair();
  const key = await moveKey(privJwk, pub, recvPub);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: concat(pub, recvPub) }, key, packContacts(contacts)));
  const payload = concat(pub, iv, ct);
  return { frames: toFrames(payload), words: await moveCheck(pub, recvPub, payload) };
}

// New phone: decrypts what was scanned. Throws if anything was altered.
export async function openMove(privJwk, recvPub, payload) {
  if (payload.length < 65 + 12 + 16) throw new Error('Transfer is incomplete');
  const senderPub = payload.subarray(0, 65), iv = payload.subarray(65, 77), ct = payload.subarray(77);
  const key = await moveKey(privJwk, recvPub, senderPub);
  const pt = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv, additionalData: concat(senderPub, recvPub) }, key, ct));
  return { contacts: unpackContacts(pt), words: await moveCheck(senderPub, recvPub, payload) };
}

// Frame: vouchmove1.<transfer id>.<index>.<total>.<base64 chunk>
export function toFrames(payload, chunk = MOVE_CHUNK) {
  const data = b64u(payload);
  const id = b64u(crypto.getRandomValues(new Uint8Array(6)));
  const n = Math.max(1, Math.ceil(data.length / chunk));
  return Array.from({ length: n }, (_, i) => `${MOVE_PREFIX}${id}.${i + 1}.${n}.${data.slice(i * chunk, (i + 1) * chunk)}`);
}

// Collects frames in any order. add() returns true if the frame was new.
export function frameCollector() {
  let id = null, total = 0;
  const parts = new Map();
  return {
    add(text) {
      const m = String(text).match(/vouchmove1\.([A-Za-z0-9_-]{8})\.(\d{1,4})\.(\d{1,4})\.([A-Za-z0-9_-]+)/);
      if (!m) return false;
      const fid = m[1], i = +m[2], n = +m[3];
      if (!(n >= 1 && i >= 1 && i <= n)) return false;
      if (id !== fid) { id = fid; total = n; parts.clear(); }   // a new transfer started: start over
      if (n !== total || parts.has(i)) return false;
      parts.set(i, m[4]);
      return true;
    },
    get received() { return parts.size; },
    get total() { return total; },
    get done() { return total > 0 && parts.size === total; },
    payload() {
      return unb64u(Array.from({ length: total }, (_, k) => parts.get(k + 1)).join(''));
    },
  };
}
