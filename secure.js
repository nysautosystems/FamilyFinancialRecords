/* secure.js : encryption helpers for the portal (Web Crypto, AES-256-GCM). Holds no data and no state.
   PIN            -> PBKDF2-SHA256 -> unlocks the random key that encrypts the book on this device.
   Emergency code -> SHA-256 (the code itself has 120 random bits) -> unlocks the same key, and every backup file. */
(function (w) {
  'use strict';
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', ITER = 600000, te = new TextEncoder();
  function rand(n) { return crypto.getRandomValues(new Uint8Array(n)); }
  function b64(u) { var s = '', i; for (i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  function u8(s) { var b = atob(s), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function join(parts) { var n = 0, o; parts.forEach(function (p) { n += p.length; }); o = new Uint8Array(n); n = 0; parts.forEach(function (p) { o.set(p, n); n += p.length; }); return o; }
  function key(raw) { return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); }
  function alg(iv, aad) { var a = { name: 'AES-GCM', iv: iv }; if (aad) a.additionalData = aad; return a; }
  /* seal: returns 12-byte IV + ciphertext. open: the reverse, rejects if the key is wrong or the data was changed. */
  function seal(data, k, aad) { var iv = rand(12); return crypto.subtle.encrypt(alg(iv, aad), k, data).then(function (c) { return join([iv, new Uint8Array(c)]); }); }
  function open(data, k, aad) { return crypto.subtle.decrypt(alg(data.slice(0, 12), aad), k, data.slice(12)).then(function (p) { return new Uint8Array(p); }); }
  function pinKey(pin, salt, iter) {
    return crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter || ITER }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function newCode() { return Array.prototype.map.call(rand(24), function (b, i) { return (i && i % 4 == 0 ? '-' : '') + ALPHA.charAt(b % 32); }).join(''); }
  function validCode(c) { return /^[A-HJ-NP-Z2-9]{24}$/.test(normCode(c)); }
  function codeKey(c) { return crypto.subtle.digest('SHA-256', te.encode('ffr-emergency:' + normCode(c))).then(function (h) { return key(new Uint8Array(h)); }); }
  w.FFRSec = { ok: !!(w.crypto && crypto.subtle), ITER: ITER, rand: rand, b64: b64, u8: u8, join: join, key: key, seal: seal, open: open, pinKey: pinKey, newCode: newCode, validCode: validCode, codeKey: codeKey };
})(window);
