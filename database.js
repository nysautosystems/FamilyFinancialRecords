/* =====================================================================
   database.js  -  LIVE DATABASE (Supabase)
   Accounts, trial dates and access codes. Set up with supabase_setup.sql.
   The page must be served over https:// (or http://localhost). Google sign-in
   does not work from a file:// page.
   DATA POLICY: only auth details are stored on the server (Google name and email,
   referral code, trial dates, access codes). Book records and CSV files are never
   sent. rpc() below enforces this by allowing only the argument names listed.
   The old test version (made-up accounts) is in Git history: commit 33c778e.
   ===================================================================== */
(function () {
  'use strict';
  var SUPABASE_URL = 'https://wrqocosuhmepkokmgxew.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_j1xqkFAUzDAk3Iw2mpByeg_c_Is7hdy';          // the publishable key: safe to be public. NEVER put a secret (sb_secret_...) or service_role key here
  var LOCAL_LIB = 'supabase.js';                            // copy kept beside the page, so an open session also works offline
  var LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  /* Must match the numbers in supabase_setup.sql (the SQL functions are the real authority). */
  var CONFIG = { trial_days: 30, access_hours: 24, referral_required: false, app_url: 'https://nysautosystems.github.io/FamilyFinancialRecords/family_financial_record.html',
    free_code: 'FREEONE',   /* shared code, once per user: Premium until 1 year after registration. '' hides the offer; must match v_free_code in the SQL */
    payment: { enabled: false, price: 99, renewal: 999, hours: 8760 } };   /* set enabled: true after the Razorpay steps in GO_LIVE.md; prices must match premium_quote() */
  var CHECKOUT = 'https://checkout.razorpay.com/v1/checkout.js';   /* app_url: your public link, used when sharing */
  var KNOWN = ['not_authenticated', 'referral_required', 'invalid_referral_code', 'already_registered', 'no_profile',
               'invalid_code', 'code_already_used', 'code_not_yours', 'access_still_active',
    'premium_required', 'user_not_found', 'cannot_add_self', 'already_allowed', 'allow_limit', 'access_denied', 'owner_not_found',
    'free_year_used', 'free_year_ended', 'free_year_not_needed'];
  var sb = null;

  function E(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function fail(error) {
    var m = String((error && error.message) || '').trim();
    if (KNOWN.indexOf(m) > -1) throw E(m);
    if (!error || /fetch|network|Failed/i.test(m)) throw E('network', m);
    throw E('server', m);
  }
  function script(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res;
      s.onerror = function () { s.remove(); rej(E('network', 'Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadLib() { return window.supabase ? Promise.resolve() : script(LOCAL_LIB).catch(function () { return script(LIB); }); }
  function pub(u) {
    var m = u.user_metadata || {};
    return { id: u.id, email: u.email, name: m.full_name || m.name || (u.email || '').split('@')[0], avatar: m.avatar_url || '' };
  }
  var ALLOWED = { get_account: [], complete_first_login: ['ref'], redeem_access_code: ['c'], add_allowed: ['e'], remove_allowed: ['e'], get_backup_key: ['o'] };   /* nothing else may be sent */
  function rpc(name, args) {
    args = args || {};
    if (!ALLOWED[name]) throw E('blocked', 'Unknown server call');
    Object.keys(args).forEach(function (k) {
      if (ALLOWED[name].indexOf(k) < 0 || String(args[k]).length > 64) throw E('blocked', 'Only auth details may be sent to the server');
    });
    return sb.rpc(name, args).then(function (r) { if (r.error) fail(r.error); return r.data; },
      function (e) { throw E('network', e && e.message); });
  }

  window.Backend = {
    mode: 'supabase',
    init: function () {
      return loadLib().then(function () {
        sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
        return sb.auth.getSession();            // also completes the Google redirect when returning to the page
      }).then(function () {});
    },
    getConfig: function () { return CONFIG; },
    auth: {
      signInWithGoogle: function () {
        return sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
          .then(function (r) { if (r.error) fail(r.error); return new Promise(function () {}); });   // the page navigates away
      },
      getUser: function () { return sb.auth.getSession().then(function (r) { return r.data.session ? pub(r.data.session.user) : null; }); },
      signOut: function () { return sb.auth.signOut().then(function () {}); }
    },
    getAccount: function () { return rpc('get_account'); },
    completeFirstLogin: function (ref) { return rpc('complete_first_login', { ref: ref || '' }); },
    redeemAccessCode: function (code) { return rpc('redeem_access_code', { c: code }); },
    addAllowed: function (email) { return rpc('add_allowed', { e: email }); },
    removeAllowed: function (email) { return rpc('remove_allowed', { e: email }); },
    getBackupKey: function (ownerId) { return rpc('get_backup_key', { o: ownerId }); },
    /* Payment: the server creates the order and decides the amount. Premium is added only by the signed
       Razorpay webhook, never by this page. Here we open the payment form, then wait for the server. */
    buyPremium: function () {
      var before = 0;
      function until(a) { return Date.parse(a.profile && a.profile.access_until) || 0; }
      function wait(n) {
        return rpc('get_account').then(function (a) { if (until(a) > before) return a; throw E('network'); })
          .catch(function () { if (n <= 0) throw E('payment_pending'); return new Promise(function (r) { setTimeout(r, 2000); }).then(function () { return wait(n - 1); }); });
      }
      return rpc('get_account').then(function (a) {
        if (!a.profile) throw E('no_profile'); before = until(a);
        return Promise.all([window.Razorpay ? null : script(CHECKOUT), sb.functions.invoke('create-order', { body: {} }), sb.auth.getUser()]);
      }).then(function (r) {
        var o = r[1].data, u = r[2].data.user;
        if (r[1].error || !o || !o.order_id) throw E('payment_failed');
        return new Promise(function (res, rej) {
          new window.Razorpay({
            key: o.key_id, order_id: o.order_id, amount: o.amount, currency: o.currency,
            name: 'Family Financial Record Book', description: 'Premium for 1 year',
            prefill: { name: pub(u).name, email: u.email },
            handler: function () { res(); }, modal: { ondismiss: function () { rej(E('cancelled')); } }
          }).open();
        });
      }).then(function () { return wait(30); });
    }
    /* no Backend.test in live mode */
  };
})();
