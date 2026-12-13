/* Exams, progress and certificates. Marking and certificates are handled by the course server. */
(function () {
  var D = window.EXAM_DATA, C = window.Course;
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function examById(id) { if (id === 'masters') return D.masters; return D.parts.filter(function (p) { return p.id === id; })[0]; }
  function levelName(id) { var l = D.levels.filter(function (x) { return x.id === id; })[0]; return l ? l.name : id; }
  function needSignIn(el, why) {
    el.innerHTML = '<div class="gate"><h2>Sign in to continue</h2><p>' + esc(why) + '</p><button class="btn" id="gate-reg">Register or sign in</button></div>';
    $('#gate-reg').onclick = function () { C.requireLogin(why); };
  }
  function notConfigured(el) { el.innerHTML = '<div class="gate"><h2>Exams are not available here</h2><p>This copy of the site is not connected to the course server.</p></div>'; }

  /* ---------------- certification page ---------------- */
  var certsEl = $('#certs');
  if (certsEl) {
    var tbody = $('.progress-table tbody');
    var nameIn = $('#cname');
    function loadProgress() {
      if (!C.enabled) { notConfigured(certsEl); return; }
      if (!C.user) { needSignIn(certsEl, 'Register for free to take the exams, track your progress and receive certificates.'); return; }
      certsEl.innerHTML = '<p class="muted">Loading your progress…</p>';
      if (nameIn && !nameIn.value) nameIn.value = C.user.name;
      C.api('progress').then(function (res) {
        if (!res.ok) { certsEl.innerHTML = '<p class="msg-bad">' + esc(res.error) + '</p>'; return; }
        var best = res.best || {}, allParts = true;
        D.parts.forEach(function (p, i) {
          var tr = tbody.querySelector('tr[data-part="' + (i + 1) + '"]'), b = best[p.id];
          if (!b || !b.passed) allParts = false;
          tr.querySelector('.st').innerHTML = b ? (b.passed ? '<span class="pill ok">Passed</span>' : '<span class="pill no">Not passed yet</span>') : 'Not taken';
          tr.querySelector('.best').textContent = b ? b.percent + '%' : '–';
        });
        var mr = tbody.querySelector('tr[data-part="masters"]'), mb = best.masters;
        mr.querySelector('.st').innerHTML = !allParts ? 'Locked until all Parts are passed' : mb ? (mb.passed ? '<span class="pill ok">Passed</span>' : '<span class="pill no">Not passed yet</span>') : 'Open';
        mr.querySelector('.best').textContent = mb ? mb.percent + '%' : '–';
        mr.querySelector('a').classList.toggle('disabled', !allParts);
        var have = {}; (res.certificates || []).forEach(function (c) { have[c.level] = c; });
        certsEl.innerHTML = D.levels.map(function (l) {
          var eligible = l.parts.every(function (n) { return best['part-' + n] && best['part-' + n].passed; }) && (!l.masters || (mb && mb.passed));
          var c = have[l.id];
          var action = c ? '<a class="btn small" href="certificate.html?id=' + encodeURIComponent(c.id) + '">View and print</a><div class="cid">' + esc(c.id) + '</div>'
            : eligible ? '<button class="btn small" data-issue="' + l.id + '">Get my certificate</button>'
            : '<span class="muted">' + esc(l.desc) + '</span>';
          return '<div class="cert-card lv-' + l.id + (c ? ' earned' : eligible ? ' ready' : '') + '"><div class="lv-badge">' + l.name + '</div>' + action + '</div>';
        }).join('');
        certsEl.querySelectorAll('[data-issue]').forEach(function (b) {
          b.onclick = function () {
            b.disabled = true; b.textContent = 'Issuing…';
            C.api('issue', { level: b.dataset.issue, name: (nameIn && nameIn.value.trim()) || C.user.name }).then(function (r) {
              if (!r.ok) { b.disabled = false; b.textContent = 'Get my certificate'; alert(r.error); return; }
              location.href = 'certificate.html?id=' + encodeURIComponent(r.certificate.id);
            });
          };
        });
      });
    }
    var rp = $('#reset-progress'); if (rp) rp.parentNode.remove();
    C.onUser(loadProgress);
    loadProgress();
  }

  /* ---------------- exam page ---------------- */
  var examEl = $('#exam');
  if (examEl) {
    var EX = examById(examEl.dataset.exam), paper = [], answers = {}, cur = 0, started = 0;
    function intro() {
      if (!C.enabled) { notConfigured(examEl); return; }
      if (!C.user) { needSignIn(examEl, 'Please register or sign in to take this exam. Your result is recorded and counts towards your certificate.'); return; }
      examEl.innerHTML = '<p class="muted">Checking your progress…</p>';
      C.api('progress').then(function (res) {
        if (!res.ok) { examEl.innerHTML = '<p class="msg-bad">' + esc(res.error) + '</p>'; return; }
        var best = res.best || {};
        if (EX.id === 'masters') {
          var missing = D.parts.filter(function (p) { return !(best[p.id] && best[p.id].passed); });
          if (missing.length) {
            examEl.innerHTML = '<div class="gate"><h2>The Masters exam is locked</h2><p>Pass all five Part exams first. Still to pass: ' + missing.map(function (p) { return '<a href="' + p.id + '.html">' + p.label + '</a>'; }).join(', ') + '.</p></div>';
            return;
          }
        }
        var b = best[EX.id];
        examEl.innerHTML = '<div class="exam-intro"><ul class="facts"><li><strong>' + EX.n + '</strong> questions</li><li>Pass mark <strong>' + Math.round(EX.pass * 100) + '%</strong></li><li>Your best so far: <strong>' + (b ? b.percent + '%' + (b.passed ? ' (passed)' : '') : 'not taken') + '</strong></li></ul>' +
          '<p>Questions are drawn at random each time. Answer every question, then submit. You can move back and forth before submitting.</p>' +
          '<button class="btn" id="start">Start the exam</button></div>';
        $('#start').onclick = start;
      });
    }
    function start() {
      var pool = EX.pool.slice();
      for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      paper = pool.slice(0, EX.n); answers = {}; cur = 0; started = Date.now();
      C.log('exam_start', { exam: EX.id, questions: paper.map(function (q) { return q.id; }).join(',') });
      draw();
    }
    function draw() {
      var q = paper[cur], done = Object.keys(answers).length;
      examEl.innerHTML = '<div class="exam-run"><div class="exam-top"><span>Question ' + (cur + 1) + ' of ' + paper.length + '</span><span>' + done + ' answered</span></div>' +
        '<div class="exam-bar"><i style="width:' + (done / paper.length * 100) + '%"></i></div>' +
        '<div class="q big"><p class="stem">' + esc(q.q) + '</p><div class="opts">' + q.o.map(function (o, k) {
          return '<button type="button" class="opt' + (answers[q.id] === k ? ' picked' : '') + '" data-k="' + k + '"><span class="ok">' + 'abcde'[k] + '</span>' + esc(o) + '</button>';
        }).join('') + '</div><p class="muted small">From Chapter ' + q.c + '</p></div>' +
        '<div class="exam-nav"><button class="btn ghost" id="prev"' + (cur ? '' : ' disabled') + '>‹ Previous</button>' +
        '<div class="dots">' + paper.map(function (p, i) { return '<button class="dot' + (answers[p.id] !== undefined ? ' a' : '') + (i === cur ? ' c' : '') + '" data-i="' + i + '" aria-label="Question ' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('') + '</div>' +
        (cur < paper.length - 1 ? '<button class="btn" id="next">Next ›</button>' : '<button class="btn" id="submit">Submit exam</button>') + '</div><p class="msg" aria-live="polite"></p></div>';
      examEl.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () { answers[q.id] = +b.dataset.k; if (cur < paper.length - 1) { cur++; } draw(); };
      });
      examEl.querySelectorAll('.dot').forEach(function (b) { b.onclick = function () { cur = +b.dataset.i; draw(); }; });
      var p = $('#prev'), n = $('#next'), s = $('#submit');
      if (p) p.onclick = function () { cur--; draw(); };
      if (n) n.onclick = function () { cur++; draw(); };
      if (s) s.onclick = submit;
    }
    function submit() {
      var left = paper.length - Object.keys(answers).length, msg = $('.exam-run .msg');
      if (left) { msg.textContent = 'Answer the remaining ' + left + ' question' + (left > 1 ? 's' : '') + ' (shown without colour in the row of numbers) before submitting.'; return; }
      msg.textContent = 'Marking…'; $('#submit').disabled = true;
      C.api('submit', { exam: EX.id, answers: answers, seconds: Math.round((Date.now() - started) / 1000) }).then(function (r) {
        if (!r.ok) { msg.textContent = r.error; $('#submit').disabled = false; return; }
        result(r);
      });
    }
    function result(r) {
      var wrong = paper.filter(function (q) { return answers[q.id] !== r.key[q.id]; });
      examEl.innerHTML = '<div class="exam-result ' + (r.passed ? 'pass' : 'fail') + '"><div class="big-score">' + r.percent + '%</div><div><h2>' + (r.passed ? 'Passed' : 'Not passed yet') + '</h2><p>' + r.score + ' of ' + r.total + ' correct. Pass mark ' + Math.round(EX.pass * 100) + '%.</p>' +
        '<p>' + (r.passed ? 'Your result is recorded. Go to <a href="../certification.html">Certification</a> to see which certificates you can now receive.' : 'Review the chapters for the questions below and try again. A new set of questions is drawn each time.') + '</p>' +
        '<button class="btn ghost" id="again">Take the exam again</button></div></div>' +
        (wrong.length ? '<h3 class="rev-h">Questions to review</h3><ol class="review-list">' + wrong.map(function (q) {
          return '<li><p>' + esc(q.q) + '</p><p class="small">Your answer: <span class="bad">' + esc(q.o[answers[q.id]]) + '</span><br>Correct answer: <span class="good">' + esc(q.o[r.key[q.id]]) + '</span> · <a href="../chapters/chapter-' + ('0' + q.c).slice(-2) + '.html">Chapter ' + q.c + '</a></p></li>';
        }).join('') + '</ol>' : '');
      $('#again').onclick = intro;
      window.scrollTo(0, 0);
    }
    C.onUser(intro);
    intro();
  }

  /* ---------------- certificate page ---------------- */
  var root = $('#cert-root');
  if (root) {
    var id = new URLSearchParams(location.search).get('id') || '';
    if (!id) { root.innerHTML = '<p class="nocert">No certificate selected.</p>'; }
    else {
      root.innerHTML = '<p class="nocert">Loading certificate…</p>';
      C.api('verify', { id: id }).then(function (r) {
        if (!r.ok || !r.found) { root.innerHTML = '<p class="nocert">Certificate ' + esc(id) + ' was not found.</p>'; return; }
        var c = r.certificate, L = D.levels.filter(function (x) { return x.id === c.level; })[0] || { name: c.level, desc: '' };
        var d = new Date(c.issued_on + 'T12:00:00');
        var dateTxt = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        var scope = { beginner: 'Part I · Foundations, Techniques and Tools', intermediate: 'Parts I–II · Foundations, Tools, Methodologies, TQM and Standards', advanced: 'Parts I–IV · Foundations to Lean, Quality Economics, Services and Integrative Cases', masters: 'All five Parts and the comprehensive Masters examination' }[c.level] || '';
        root.innerHTML = '<div class="cert lv-' + esc(c.level) + '"><div class="frame">' +
          '<div class="c-top"><span class="c-mark">QM</span><span class="c-course">Quality Management · Open Course</span></div>' +
          '<div class="c-kind">Certificate of Achievement</div><div class="c-level">' + esc(L.name) + ' Level</div>' +
          '<div class="c-pre">This certifies that</div><div class="c-name">' + esc(c.name) + '</div>' +
          '<div class="c-text">has successfully completed the assessed examinations of the course<br><strong>Quality Management: Principles, Methods, Standards and Maturity</strong><br>' + esc(scope) + '</div>' +
          '<div class="c-foot"><div class="c-sig"><div class="line"></div><strong>Professor Michail Glykas</strong><span>Course author</span></div>' +
          '<div class="c-seal"><span>' + esc(L.name) + '</span></div>' +
          '<div class="c-meta"><div>Issued ' + esc(dateTxt) + '</div><div>Certificate no. <strong>' + esc(c.id) + '</strong></div><div>Verify at ' + esc(location.origin + location.pathname.replace(/certificate\.html$/, 'verify.html')) + '</div></div></div>' +
          '<div class="c-note">Certifies completion of online course assessments. It is not an academic degree or an accredited qualification.</div>' +
          '</div></div>';
        document.title = L.name + ' certificate · ' + c.name;
        C.log('certificate_view', { id: c.id, level: c.level });
      });
    }
  }

  /* ---------------- verification page ---------------- */
  var vf = $('#verify');
  if (vf) {
    var pre = new URLSearchParams(location.search).get('id'); if (pre) vf.id.value = pre;
    vf.onsubmit = function (e) {
      e.preventDefault();
      var out = $('#vres'); out.className = 'vres'; out.textContent = 'Checking…';
      C.api('verify', { id: vf.id.value.trim() }).then(function (r) {
        if (!r.ok) { out.textContent = r.error; return; }
        if (!r.found) { out.className = 'vres bad'; out.textContent = 'No certificate with this number was issued by the course.'; return; }
        var c = r.certificate;
        out.className = 'vres good';
        out.innerHTML = '<strong>Valid certificate.</strong><br>' + esc(levelName(c.level)) + ' level, issued to <strong>' + esc(c.name) + '</strong> on ' + esc(c.issued_on) + '.';
      });
    };
  }
})();
