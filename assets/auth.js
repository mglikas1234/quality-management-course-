/* Registration, sign-in and activity logging for the course site.
   Talks to the Google Apps Script web app set in assets/config.js (window.COURSE_API). */
(function () {
  var API = window.COURSE_API || '';
  var me = document.currentScript && document.currentScript.src || '';
  var BASE = me.replace(/assets\/auth\.js.*$/, '');
  var KEY = 'qmcourse-user';
  var listeners = [];
  var queue = [];
  var t0 = Date.now();

  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function sess() {
    try { var s = sessionStorage.getItem('qmcourse-session'); if (!s) { s = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); sessionStorage.setItem('qmcourse-session', s); } return s; }
    catch (e) { return 'nosession'; }
  }
  var SESSION = sess();
  var user = store(KEY);
  function page() { return location.pathname.replace(/^.*?(quality-management-course-\/)?/, '/') + location.hash; }

  function api(action, payload) {
    if (!API) return Promise.resolve({ ok: false, error: 'Registration is not available in this copy of the site.' });
    var body = Object.assign({}, payload || {}, { action: action, session: SESSION, ua: navigator.userAgent, page: page() });
    if (user && user.token && !body.token) body.token = user.token;
    return fetch(API, { method: 'POST', body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.error === 'Not signed in') { setUser(null); }
        return res;
      })
      .catch(function () { return { ok: false, error: 'Could not reach the course server. Check your connection and try again.' }; });
  }

  function setUser(u) { user = u; store(KEY, u); render(); listeners.forEach(function (f) { try { f(u); } catch (e) {} }); }

  /* ---- activity log ---- */
  function log(e, d) {
    if (!user || !API) return;
    queue.push({ t: new Date().toISOString(), e: e, p: page(), d: d || '' });
    if (queue.length >= 20) flush();
  }
  function flush(beacon) {
    if (!queue.length || !user || !API) return;
    var evs = queue.splice(0, 50);
    var body = JSON.stringify({ action: 'log', token: user.token, session: SESSION, ua: navigator.userAgent, events: evs });
    if (beacon && navigator.sendBeacon) { navigator.sendBeacon(API, new Blob([body], { type: 'text/plain' })); return; }
    fetch(API, { method: 'POST', body: body, keepalive: true }).catch(function () { queue = evs.concat(queue); });
  }
  setInterval(flush, 8000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { log('page_hidden', { seconds: Math.round((Date.now() - t0) / 1000) }); flush(true); }
  });
  window.addEventListener('beforeprint', function () { log('print', document.title); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && user) log('link_click', { to: a.getAttribute('href'), text: (a.textContent || '').trim().slice(0, 80) });
  }, true);

  /* ---- account widget ---- */
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function render() {
    var el = document.getElementById('acct');
    if (!el) return;
    if (!API) { el.innerHTML = ''; return; }
    if (user) {
      el.innerHTML = '<button class="acct-btn" id="acct-me" aria-haspopup="true">' + esc(user.name.split(' ')[0]) + ' ▾</button>' +
        '<div class="acct-menu" id="acct-menu" hidden><div class="acct-who">' + esc(user.name) + '<br><small>' + esc(user.email) + '</small></div>' +
        '<a href="' + BASE + 'certification.html">My progress and certificates</a><button id="acct-out">Sign out</button></div>';
      document.getElementById('acct-me').onclick = function () { var m = document.getElementById('acct-menu'); m.hidden = !m.hidden; };
      document.getElementById('acct-out').onclick = function () { log('logout'); flush(); setTimeout(function () { setUser(null); }, 300); };
    } else {
      el.innerHTML = '<button class="acct-btn" id="acct-in">Sign in</button><button class="acct-btn solid" id="acct-reg">Register</button>';
      document.getElementById('acct-in').onclick = function () { openModal('login'); };
      document.getElementById('acct-reg').onclick = function () { openModal('register'); };
    }
  }

  function openModal(tab, why) {
    if (!API) { alertBox('Registration is not available in this copy of the site.'); return; }
    var old = document.getElementById('auth-modal'); if (old) old.remove();
    var m = document.createElement('div');
    m.id = 'auth-modal'; m.className = 'modal';
    m.innerHTML = '<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="auth-title">' +
      '<button class="modal-x" aria-label="Close">×</button>' +
      '<div class="tabs"><button data-t="login">Sign in</button><button data-t="register">Register</button></div>' +
      (why ? '<p class="why">' + esc(why) + '</p>' : '') +
      '<form id="f-login" class="af"><h2 id="auth-title">Sign in</h2>' +
      '<label>Email<input name="email" type="email" autocomplete="email" required></label>' +
      '<label>Password<input name="password" type="password" autocomplete="current-password" required></label>' +
      '<button class="btn" type="submit">Sign in</button><p class="msg" aria-live="polite"></p></form>' +
      '<form id="f-register" class="af"><h2>Create your account</h2>' +
      '<label>Full name (as it should appear on certificates)<input name="name" autocomplete="name" required maxlength="80"></label>' +
      '<label>Email<input name="email" type="email" autocomplete="email" required></label>' +
      '<label>Password (at least 8 characters)<input name="password" type="password" minlength="8" autocomplete="new-password" required></label>' +
      '<label>Organisation or university (optional)<input name="organisation" maxlength="120"></label>' +
      '<label>I am a<select name="role"><option>Student</option><option>Professional</option><option>Educator</option><option>Other</option></select></label>' +
      '<label class="chk"><input type="checkbox" name="consent" required> I agree that my registration details, my activity on this site and my exam results are recorded to run the course and issue certificates, as described in the <a href="' + BASE + 'pages/privacy.html" target="_blank">privacy notice</a>.</label>' +
      '<button class="btn" type="submit">Register</button><p class="msg" aria-live="polite"></p></form></div>';
    document.body.appendChild(m);
    function show(t) {
      m.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === t); });
      m.querySelector('#f-login').hidden = t !== 'login';
      m.querySelector('#f-register').hidden = t !== 'register';
      var f = m.querySelector(t === 'login' ? '#f-login input' : '#f-register input'); if (f) f.focus();
    }
    m.querySelectorAll('.tabs button').forEach(function (b) { b.onclick = function () { show(b.dataset.t); }; });
    m.querySelector('.modal-x').onclick = function () { m.remove(); };
    m.addEventListener('click', function (e) { if (e.target === m) m.remove(); });
    function submit(form, action) {
      form.onsubmit = function (e) {
        e.preventDefault();
        var fd = new FormData(form), data = {};
        fd.forEach(function (v, k) { data[k] = v; });
        if (action === 'register') data.consent = !!form.consent.checked;
        var msg = form.querySelector('.msg'), btn = form.querySelector('button[type=submit]');
        msg.textContent = 'Please wait…'; btn.disabled = true;
        api(action, data).then(function (res) {
          btn.disabled = false;
          if (!res.ok) { msg.textContent = res.error || 'Something went wrong.'; return; }
          setUser({ token: res.token, name: res.user.name, email: res.user.email, id: res.user.user_id });
          log('page_view', document.title);
          m.remove();
        });
      };
    }
    submit(m.querySelector('#f-login'), 'login');
    submit(m.querySelector('#f-register'), 'register');
    show(tab || 'login');
  }
  function alertBox(t) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4000); }

  window.Course = {
    api: api,
    log: log,
    flush: flush,
    get user() { return user; },
    enabled: !!API,
    base: BASE,
    onUser: function (f) { listeners.push(f); },
    requireLogin: function (why) { openModal('register', why); },
    openLogin: openModal
  };

  document.addEventListener('DOMContentLoaded', render);
  if (document.readyState !== 'loading') render();
  log('page_view', document.title);
})();
