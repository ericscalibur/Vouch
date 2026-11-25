// Frozen vectors: fixed throwaway keys and the exact words every Vouch release
// (v0.1 to v0.2.11) produces for them. If a change makes these fail, phones on
// the old and new versions would show different words to each other. Don't
// update these values to make the test pass; fix the change instead.
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

const ALICE = { pub: 'BNzLWbyOD7cAgofFuIyZt-ltXkYMYR2ZtpnGkv_xThGbKMflwKxOFfVbQ56zhVxQUJWvDuEWBMSrFYalasOXgas', priv: {"key_ops":["deriveBits"],"ext":true,"kty":"EC","x":"3MtZvI4PtwCCh8W4jJm36W1eRgxhHZm2mcaS__FOEZs","y":"KMflwKxOFfVbQ56zhVxQUJWvDuEWBMSrFYalasOXgas","crv":"P-256","d":"YflUvauttMP4qo1toJrIu6VzzRFzZBJrzOA6cKc9kUg"} };
const BOB = { pub: 'BGgQl5hE6fwq32mrzwVU_aXuTDw-6NuMt7EAE5yhuLEdPh2fR7z_SiZD_nSvePyzyDWXEzausTcXjZ_3MACjyaM', priv: {"key_ops":["deriveBits"],"ext":true,"kty":"EC","x":"aBCXmETp_CrfaavPBVT9pe5MPD7o24y3sQATnKG4sR0","y":"Ph2fR7z_SiZD_nSvePyzyDWXEzausTcXjZ_3MACjyaM","crv":"P-256","d":"QsfihVqW_Cl96W8VMa2q23E8n-l18HeEf9gh7ulVfAQ"} };

const EXPECTED = {
  seed: 'ldDY8Cu4MNMruXvjNXSCguOW7d2TEmkSMdC-WV-MFdg',
  roleAlice: 'B',
  aliceKeyWords: 'boil risk upon slight staff',
  bobKeyWords: 'pistol black album spoon clinic',
  // 'kind/role/counter': words
  codes: {
    "code/A/0": "avoid list nurse",
    "duress/A/0": "panther fever evil",
    "code/B/0": "say dutch paper",
    "duress/B/0": "senior coconut anxiety",
    "code/A/1": "drastic damage cancel",
    "duress/A/1": "daring still will",
    "code/B/1": "industry friend large",
    "duress/B/1": "crash valid teach",
    "code/A/10000000": "acoustic dial ignore",
    "duress/A/10000000": "object earn recycle",
    "code/B/10000000": "taxi sadness spray",
    "duress/B/10000000": "alpha link cost"
  },
};

const a = C.unb64u(ALICE.pub), b = C.unb64u(BOB.pub);
const seed = await C.deriveSeed(ALICE.priv, a, b);
assert.equal(C.b64u(seed), EXPECTED.seed, 'seed derivation changed');
assert.equal(C.b64u(await C.deriveSeed(BOB.priv, b, a)), EXPECTED.seed, 'seed differs between sides');
assert.equal(C.roleFor(a, b), EXPECTED.roleAlice, 'role assignment changed');
assert.equal((await C.keyWords(a)).join(' '), EXPECTED.aliceKeyWords, 'pairing words changed');
assert.equal((await C.keyWords(b)).join(' '), EXPECTED.bobKeyWords, 'pairing words changed');
for (const [k, words] of Object.entries(EXPECTED.codes)) {
  const [kind, role, n] = k.split('/');
  assert.equal((await C.codeWords(seed, role, Number(n), kind)).join(' '), words, `code words changed: ${k}`);
}
// The counter for a known moment: 2027-01-01T00:00:00Z.
assert.equal(C.counterAt(Date.UTC(2027, 0, 1)), 9993120, 'time window changed');
// And an invite round-trips to the same key.
assert.deepEqual(C.parseInvite(C.encodeInvite(a)), a);

console.log('frozen vectors passed');
