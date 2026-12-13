(function () {
  var stage = document.getElementById('stage');
  var slides = Array.prototype.slice.call(stage.querySelectorAll('.slide'));
  var count = document.getElementById('count');
  var bar = document.getElementById('bar');
  var i = 0;

  slides.forEach(function (s, k) { s.setAttribute('data-n', (k + 1) + ' / ' + slides.length); });

  function fit() {
    var vp = stage.parentNode;
    var sc = Math.min(vp.clientWidth / 1280, vp.clientHeight / 720) * 0.97;
    stage.style.transform = 'translate(-50%,-50%) scale(' + sc + ')';
  }

  function show(n) {
    i = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach(function (s, k) { s.classList.toggle('active', k === i); });
    count.textContent = (i + 1) + ' / ' + slides.length;
    bar.style.width = ((i + 1) / slides.length * 100) + '%';
    if (history.replaceState) history.replaceState(null, '', '#' + (i + 1));
    clearTimeout(window.__lt);
    window.__lt = setTimeout(function () { if (window.Course) Course.log('slide_view', { deck: document.title, slide: i + 1, of: slides.length }); }, 1200);
  }

  function reveal(list, picked) {
    if (!list || list.classList.contains('revealed')) return;
    var ans = list.getAttribute('data-ans');
    list.classList.add('revealed');
    list.querySelectorAll('li').forEach(function (li) {
      if (li.getAttribute('data-k') === ans) li.classList.add('right');
    });
    if (picked && picked.getAttribute('data-k') !== ans) picked.classList.add('wrong');
    if (window.Course) Course.log('slide_quiz', { deck: document.title, slide: i + 1, picked: picked ? picked.getAttribute('data-k') : 'revealed', correct: picked ? picked.getAttribute('data-k') === ans : null });
  }

  stage.addEventListener('click', function (e) {
    var li = e.target.closest('.qopts li');
    if (li) { reveal(li.parentNode, li); return; }
  });

  document.getElementById('prev').onclick = function () { show(i - 1); };
  document.getElementById('next').onclick = function () { show(i + 1); };
  document.getElementById('pr').onclick = function () { window.print(); };
  function fs() {
    if (window.Course) Course.log('fullscreen', document.title);
    if (!document.fullscreenElement) { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); }
    else if (document.exitFullscreen) document.exitFullscreen();
  }
  document.getElementById('fs').onclick = fs;

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter') { e.preventDefault(); show(i + 1); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); show(i - 1); }
    else if (k === 'Home') show(0);
    else if (k === 'End') show(slides.length - 1);
    else if (k === 'f' || k === 'F') fs();
    else if (k === 'a' || k === 'A') reveal(slides[i].querySelector('.qopts'));
  });

  var x0 = null;
  document.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 45) show(dx < 0 ? i + 1 : i - 1);
    x0 = null;
  });

  window.addEventListener('resize', fit);
  fit();
  var h = parseInt((location.hash || '').slice(1), 10);
  show(isNaN(h) ? 0 : h - 1);
})();
