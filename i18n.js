/* i18n.js : tiny language engine shared by the website and the portal. Text lives in languages.js. */
(function (w) {
  var D = w.I18N, K = 'ffr_lang', cur = D.default;
  try { var s = localStorage.getItem(K); if (s && D.langs[s]) cur = s; } catch (e) {}
  function t(k, fb) { var S = D.strings, v = (S[cur] || {})[k]; if (v == null) v = (S[D['default']] || {})[k]; return v == null ? (fb == null ? k : fb) : v; }
  function f(k, o, fb) { var s = t(k, fb); for (var n in o) s = s.split('{' + n + '}').join(o[n]); return s; }
  function fill(sel) {
    if (!sel.options.length) Object.keys(D.langs).forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = D.langs[c]; sel.appendChild(o); });
    sel.value = cur;
  }
  function apply(root) {
    root = root || document; document.documentElement.lang = cur;
    root.querySelectorAll('[data-i18n]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i18n'), e.textContent); });
    root.querySelectorAll('[data-i18n-html]').forEach(function (e) { e.innerHTML = t(e.getAttribute('data-i18n-html'), e.innerHTML); });
    root.querySelectorAll('[data-i18n-ph]').forEach(function (e) { e.placeholder = t(e.getAttribute('data-i18n-ph'), e.placeholder); });
    root.querySelectorAll('select.lang-sel').forEach(fill);
  }
  /* ---- Phrase table: translates English screen text that has no key. ----
     p(text) = one string. watch() = keeps the whole page translated as it changes.
     Anything inside translate="no" (the user's own data) is never touched. */
  var PT = {};
  function table() {
    if (PT[cur]) return PT[cur];
    var P = (D.phrases || {})[cur] || {}, t = { x: Object.create(null), r: [] };
    Object.keys(P).forEach(function (k) {
      if (!/\{#?\d\}/.test(k)) { t.x[k] = P[k]; return; }
      var ids = [], re = k.split(/(\{#?\d\})/).map(function (b) {
        var m = /^\{(#?)(\d)\}$/.exec(b);
        if (m) { ids.push(m[2]); return m[1] ? '(\\d+)' : '([\\s\\S]+?)'; }
        return b.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
      }).join('');
      t.r.push({ re: new RegExp('^' + re + '$'), ids: ids, to: P[k], n: k.replace(/\{#?\d\}/g, '').length });
    });
    t.r.sort(function (a, b) { return b.n - a.n; });
    return (PT[cur] = t);
  }
  function look(s) {
    var t = table(), i, m;
    if (t.x[s] != null) return t.x[s];
    for (i = 0; i < t.r.length; i++) if ((m = t.r[i].re.exec(s))) {
      var v = {}; t.r[i].ids.forEach(function (id, j) { v[id] = t.x[m[j + 1]] != null ? t.x[m[j + 1]] : m[j + 1]; });
      return t.r[i].to.replace(/\{#?(\d)\}/g, function (a, id) { return v[id] == null ? a : v[id]; });
    }
    return null;
  }
  function p(text) {
    text = String(text == null ? '' : text); if (cur === 'en') return text;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text), s = m[2].replace(/\s+/g, ' '), y = api.sym, o;
    if (!/[A-Za-z]/.test(s)) return text;
    o = look(s);
    if (o == null && y && y !== '\u20b9' && s.indexOf(y) > -1) { o = look(s.split(y).join('\u20b9')); if (o != null) o = o.split('\u20b9').join(y); }
    return o == null ? text : m[1] + o + m[3];
  }
  var SKIP = '[translate="no"],script,style,textarea,#testPanel,[data-i18n],[data-i18n-html],select.lang-sel', ATT = ['placeholder', 'title'], watching = false;
  function text(n) {
    var e = n.parentElement; if (!e || e.closest(SKIP)) return;
    if (n.__tr == null || n.data !== n.__tr) n.__en = n.data;
    var o = p(n.__en); n.__tr = o; if (n.data !== o) n.data = o;
  }
  function attrs(e) {
    ATT.forEach(function (a) {
      if (!e.hasAttribute(a) || (a === 'placeholder' && e.hasAttribute('data-i18n-ph')) || e.closest('[translate="no"],#testPanel')) return;
      var v = e.getAttribute(a), k = '__' + a, c = e[k]; if (!c || c.tr !== v) c = e[k] = { en: v };
      c.tr = p(c.en); if (c.tr !== v) e.setAttribute(a, c.tr);
    });
  }
  function walk(n) {
    if (n.nodeType === 3) { text(n); return; }
    if (n.nodeType !== 1 || n.closest('script,style,#testPanel')) return;
    attrs(n); n.querySelectorAll('[placeholder],[title]').forEach(attrs);
    var w2 = document.createTreeWalker(n, 4), l = [], x; while ((x = w2.nextNode())) l.push(x); l.forEach(text);
  }
  function watch() {
    if (watching) return; watching = true; walk(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attrs(m.target); else m.addedNodes.forEach(walk); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATT });
  }
  function set(c) {
    if (!D.langs[c]) return; cur = c;
    try { localStorage.setItem(K, c); } catch (e) {}
    apply(document); if (watching) walk(document.body); document.dispatchEvent(new CustomEvent('ffr:lang', { detail: c }));
  }
  document.addEventListener('change', function (e) { if (e.target.matches && e.target.matches('select.lang-sel')) set(e.target.value); });
  var api = w.FFR_I18N = { p: p, watch: watch, sym: '', t: t, f: f, apply: apply, set: set, get: function () { return cur; }, langs: D.langs };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { apply(); }); else apply();
})(window);
