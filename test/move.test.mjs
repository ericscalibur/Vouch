// Run: node test/move.test.mjs
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

// Build some paired contacts the way the app stores them.
const contacts = [];
for (const name of ['Mom', 'Dad', 'Ana María 👋', 'x'.repeat(40)]) {
  const a = await C.generateKeyPair(), b = await C.generateKeyPair();
  const seed = await C.deriveSeed(a.privJwk, a.pub, b.pub);
  contacts.push({ name, role: C.roleFor(a.pub, b.pub), paired: 1_764_000_000_000 + contacts.length,
    seed: C.b64u(seed), myPub: C.b64u(a.pub), theirPub: C.b64u(b.pub) });
}

// Packing round-trips exactly.
assert.deepEqual(C.unpackContacts(C.packContacts(contacts)), contacts);
assert.deepEqual(C.unpackContacts(C.packContacts([])), []);
assert.throws(() => C.unpackContacts(C.packContacts(contacts).slice(0, -1)));

// New phone shows its key; old phone scans it.
const recv = await C.generateKeyPair();
const shown = C.encodeMoveKey(recv.pub);
assert.deepEqual(C.parseMoveKey(shown), recv.pub);
assert.throws(() => C.parseMoveKey(C.encodeInvite(recv.pub)), 'an invite is not a move key');
assert.throws(() => C.parseInvite(shown), 'a move key is not an invite');

const sent = await C.sealMove(contacts, C.parseMoveKey(shown));
assert.ok(sent.frames.length > 1, 'several frames');
assert.ok(sent.frames.every(f => f.length < 340), 'frames stay small');
assert.ok(sent.frames.every(f => !f.includes('vouch1.')), 'frames never look like invites');

// Frames arrive out of order, with repeats, plus noise.
const col = C.frameCollector();
const order = [...sent.frames].reverse();
assert.equal(col.add('vouch1.junk'), false);
for (const f of order) col.add(f);
assert.equal(col.add(order[0]), false, 'repeat ignored');
assert.ok(col.done);
const got = await C.openMove(recv.privJwk, recv.pub, col.payload());
assert.deepEqual(got.contacts, contacts);
assert.deepEqual(got.words, sent.words, 'both phones show the same check words');
assert.equal(got.words.length, 3);

// A different transfer restarts the collector.
const other = await C.sealMove(contacts.slice(0, 1), recv.pub);
const col2 = C.frameCollector();
col2.add(sent.frames[0]);
col2.add(other.frames[0]);
assert.equal(col2.total, other.frames.length);
assert.equal(col2.received, 1);

// Only the new phone that showed the key can open it.
const stranger = await C.generateKeyPair();
await assert.rejects(C.openMove(stranger.privJwk, stranger.pub, col.payload()));
await assert.rejects(C.openMove(stranger.privJwk, recv.pub, col.payload()));

// Any tampering is caught.
const bad = col.payload(); bad[bad.length - 1] ^= 1;
await assert.rejects(C.openMove(recv.privJwk, recv.pub, bad));

console.log('all move tests passed:', contacts.length, 'contacts in', sent.frames.length, 'frames');
