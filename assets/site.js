(function () {
  // Interactive quizzes
  document.querySelectorAll('.quiz').forEach(function (quiz) {
    var qs = quiz.querySelectorAll('.q');
    var scoreEl = quiz.querySelector('.score');
    function update() {
      var done = quiz.querySelectorAll('.q.done').length;
      var right = quiz.querySelectorAll('.q.correct').length;
      scoreEl.textContent = done ? ('Score: ' + right + ' / ' + done + (done < qs.length ? ' answered' : '')) : qs.length + ' questions';
    }
    qs.forEach(function (q) {
      var ans = q.getAttribute('data-ans');
      var fb = q.querySelector('.fb');
      q.querySelectorAll('.opt').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (q.classList.contains('done')) return;
          q.classList.add('done');
          var k = btn.getAttribute('data-k');
          var good = k === ans;
          if (good) q.classList.add('correct');
          q.querySelectorAll('.opt').forEach(function (b) {
            b.disabled = true;
            if (b.getAttribute('data-k') === ans) b.classList.add('right');
          });
          if (!good) btn.classList.add('wrong');
          fb.textContent = good ? 'Correct.' : 'Not quite: the answer is (' + ans + ').';
          fb.className = 'fb ' + (good ? 'good' : 'bad');
          if (window.Course) Course.log('quiz_answer', { quiz: quiz.id, question: Array.prototype.indexOf.call(qs, q) + 1, picked: k, correct: good });
          update();
        });
      });
    });
    quiz.querySelector('.reset').addEventListener('click', function () {
      qs.forEach(function (q) {
        q.classList.remove('done', 'correct');
        q.querySelector('.fb').textContent = '';
        q.querySelectorAll('.opt').forEach(function (b) { b.disabled = false; b.classList.remove('right', 'wrong'); });
      });
      update();
    });
    update();
  });

  // Highlight current section in the chapter table of contents
  var links = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if (links.length && 'IntersectionObserver' in window) {
    var map = {}, seen = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (a) { a.classList.remove('on'); });
          var a = map[e.target.id]; if (a) a.classList.add('on');
          if (window.Course && !seen[e.target.id]) { seen[e.target.id] = 1; Course.log('section_view', e.target.id); }
        }
      });
    }, { rootMargin: '-70px 0px -70% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) obs.observe(el); });
  }

  // On small screens, tap the chapter title to show the section list
  var st = document.querySelector('.side-title');
  if (st) st.addEventListener('click', function () { st.parentNode.classList.toggle('open'); });
})();
