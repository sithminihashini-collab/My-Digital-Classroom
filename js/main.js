/* =========================================================
   My Digital Classroom – interactions
   1. Mobile menu + active nav link
   2. Lesson viewer (presentation + quiz)
   3. Embed toggle, copy class code, scroll reveal
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 1. Navigation ---------- */
  var toggle = document.getElementById('navToggle');
  var menu = document.getElementById('navMenu');
  toggle.addEventListener('click', function () {
    var open = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  menu.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });

  var links = [].slice.call(menu.querySelectorAll('a'));
  var targets = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  function markActive() {
    var y = window.scrollY + 120, idx = 0;
    targets.forEach(function (t, i) { if (t && t.offsetTop <= y) idx = i; });
    links.forEach(function (a, i) { a.classList.toggle('active', i === idx); });
  }
  window.addEventListener('scroll', markActive, { passive: true });
  markActive();

  /* ---------- 2. Lesson viewer ---------- */
  var DATA = window.LESSONS_DATA;
  var stage = document.getElementById('stage');
  var chipsEl = document.getElementById('lessonChips');
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  var fillEl = document.getElementById('progressFill');
  var textEl = document.getElementById('progressText');
  var viewer = document.getElementById('viewer');
  var fsBtn = document.getElementById('fsBtn');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // steps: cover, (lesson, quiz) x 10, end
  var steps = [{ type: 'cover' }];
  DATA.lessons.forEach(function (l, i) {
    steps.push({ type: 'lesson', i: i });
    steps.push({ type: 'quiz', i: i });
  });
  steps.push({ type: 'end' });

  var current = 0;
  var quizState = {};   // lesson index -> { wrong:[...], solved:bool }
  var visited = {};     // lesson index -> true

  function lessonStepOf(i) { return 1 + i * 2; }

  // chips
  var chipButtons = DATA.lessons.map(function (l, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = 'පාඩම ' + l.no;
    b.setAttribute('role', 'tab');
    b.addEventListener('click', function () { go(lessonStepOf(i)); });
    chipsEl.appendChild(b);
    return b;
  });

  function renderBody(l) {
    var items = [];
    l.body.forEach(function (p) {
      if (p[0] === 0) items.push({ h: p[1], d: [] });
      else if (items.length) items[items.length - 1].d.push(p[1]);
    });
    var hasDetails = items.some(function (it) { return it.d.length; });
    if (!hasDetails) {
      return '<div class="poem">' + items.map(function (it) { return '<p>' + esc(it.h) + '</p>'; }).join('') + '</div>';
    }
    return '<div class="points">' + items.map(function (it) {
      var d = '';
      if (it.d.length === 1) d = '<p>' + esc(it.d[0]) + '</p>';
      else if (it.d.length > 1) d = '<ul>' + it.d.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      return '<div class="point"><h3>' + esc(it.h) + '</h3>' + d + '</div>';
    }).join('') + '</div>';
  }

  function renderLesson(i) {
    var l = DATA.lessons[i];
    var img = l.img ? '<div class="lesson-img"><img src="assets/slides/' + l.img + '" alt="' + esc(l.title) + '"></div>' : '';
    return '<div class="slide">' +
      '<span class="slide-badge">' + esc(l.badge) + '</span>' +
      '<h3 class="slide-title">' + esc(l.title) + '</h3>' +
      '<div class="lesson-layout' + (l.img ? '' : ' no-img') + '">' + renderBody(l) + img + '</div></div>';
  }

  function renderQuiz(i) {
    var l = DATA.lessons[i];
    var st = quizState[i] || (quizState[i] = { wrong: [], solved: false });
    var opts = l.options.map(function (o, k) {
      var cls = '', dis = '';
      if (st.solved && k === l.correct) { cls = ' correct'; }
      if (st.wrong.indexOf(k) > -1) { cls = ' wrong'; }
      if (st.solved || st.wrong.indexOf(k) > -1) dis = ' disabled';
      return '<button type="button" class="option' + cls + '" data-k="' + k + '"' + dis + '>' +
        '<span class="num">' + (k + 1) + '</span><span>' + esc(o) + '</span></button>';
    }).join('');
    var fb = '';
    if (st.solved) fb = '<div class="feedback ok">🎉 නිවැරදියි! ඉතා හොඳයි!</div>';
    else if (st.wrong.length) fb = '<div class="feedback no">නැවත උත්සාහ කරමු! 💪</div>';
    else fb = '<div class="feedback"></div>';
    var reveal = st.solved ? '' : '<div class="reveal-row"><button type="button" class="btn btn-soft" id="showAnswer">පිළිතුර බලමු</button></div>';
    return '<div class="slide">' +
      '<span class="slide-badge q">' + esc(l.qbadge.trim()) + '</span>' +
      '<div class="question">' + esc(l.q) + '</div>' +
      '<div class="options">' + opts + '</div>' + fb + reveal + '</div>';
  }

  function renderCover() {
    return '<div class="slide cover">' +
      '<img src="assets/slides/' + DATA.cover_img + '" alt="">' +
      '<h3>' + esc(DATA.cover) + '</h3>' +
      '<p>පාඩම් 10ක් • සෑම පාඩමකට පසුව ප්‍රශ්නයක්</p>' +
      '<button type="button" class="btn btn-primary btn-lg" id="startBtn">පාඩම ආරම්භ කරමු →</button></div>';
  }

  function renderEnd() {
    var total = DATA.lessons.length;
    var ok = Object.keys(quizState).filter(function (k) { return quizState[k].solved; }).length;
    return '<div class="slide cover">' +
      '<h3>Thank You! 🎉</h3>' +
      '<p>ඔබ නිවැරදිව පිළිතුරු දුන් ප්‍රශ්න: <b>' + ok + ' / ' + total + '</b></p>' +
      '<p>දැන් පහත ක්‍රියාකාරකම් වලට එක්වෙමු!</p>' +
      '<div class="btn-row"><a class="btn btn-primary" href="#video">🎬 වීඩියෝව</a>' +
      '<a class="btn btn-soft" href="#kahoot">🎮 Kahoot</a>' +
      '<button type="button" class="btn btn-soft" id="restartBtn">↺ නැවත ආරම්භයට</button></div></div>';
  }

  function go(n) {
    current = Math.max(0, Math.min(steps.length - 1, n));
    var s = steps[current];
    if (s.type === 'lesson' || s.type === 'quiz') visited[s.i] = true;
    if (s.type === 'quiz') visited[s.i] = 'quiz';
    stage.innerHTML =
      s.type === 'cover' ? renderCover() :
      s.type === 'lesson' ? renderLesson(s.i) :
      s.type === 'quiz' ? renderQuiz(s.i) : renderEnd();
    bindStage(s);
    updateBar(s);
  }

  function bindStage(s) {
    var start = stage.querySelector('#startBtn');
    if (start) start.addEventListener('click', function () { go(1); });
    var re = stage.querySelector('#restartBtn');
    if (re) re.addEventListener('click', function () { quizState = {}; visited = {}; go(0); });
    if (s.type === 'quiz') {
      var l = DATA.lessons[s.i];
      var st = quizState[s.i];
      [].forEach.call(stage.querySelectorAll('.option'), function (b) {
        b.addEventListener('click', function () {
          var k = +b.getAttribute('data-k');
          if (k === l.correct) st.solved = true; else if (st.wrong.indexOf(k) < 0) st.wrong.push(k);
          go(current);
        });
      });
      var sa = stage.querySelector('#showAnswer');
      if (sa) sa.addEventListener('click', function () { st.solved = true; go(current); });
    }
  }

  function updateBar(s) {
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === steps.length - 1;
    var pct = (current / (steps.length - 1)) * 100;
    fillEl.style.width = pct + '%';
    textEl.textContent = (current + 1) + ' / ' + steps.length;
    var activeLesson = (s.type === 'lesson' || s.type === 'quiz') ? s.i : -1;
    chipButtons.forEach(function (b, i) {
      b.classList.toggle('active', i === activeLesson);
      b.classList.toggle('done', visited[i] === 'quiz');
      b.setAttribute('aria-selected', i === activeLesson ? 'true' : 'false');
      if (i === activeLesson && b.scrollIntoView && chipsEl.scrollWidth > chipsEl.clientWidth) {
        chipsEl.scrollTo({ left: b.offsetLeft - 40, behavior: 'smooth' });
      }
    });
  }

  prevBtn.addEventListener('click', function () { go(current - 1); });
  nextBtn.addEventListener('click', function () { go(current + 1); });

  // keyboard (only while the viewer has focus / is in view)
  viewer.addEventListener('keydown', function (e) {
    if (e.target.closest('video')) return;
    if (e.key === 'ArrowRight') { go(current + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { go(current - 1); e.preventDefault(); }
  });

  // swipe
  var sx = null, sy = null;
  stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1));
    sx = null;
  }, { passive: true });

  // fullscreen
  fsBtn.addEventListener('click', function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (viewer.requestFullscreen) viewer.requestFullscreen();
    else viewer.classList.toggle('is-fs');
  });
  if (!document.fullscreenEnabled) fsBtn.hidden = true;

  go(0);

  /* ---------- 3. Misc ---------- */
  // lazy embed toggle (Padlet)
  [].forEach.call(document.querySelectorAll('[data-embed-toggle]'), function (btn) {
    btn.addEventListener('click', function () {
      var box = document.getElementById(btn.getAttribute('data-embed-toggle'));
      var frame = box.querySelector('iframe');
      var show = box.hidden;
      if (show && !frame.getAttribute('src')) frame.setAttribute('src', frame.getAttribute('data-src'));
      box.hidden = !show;
      btn.textContent = show ? 'සඟවන්න' : 'මෙතනම බලමු';
    });
  });

  // copy class code
  var copyBtn = document.getElementById('copyBtn');
  var copyMsg = document.getElementById('copyMsg');
  copyBtn.addEventListener('click', function () {
    var code = document.getElementById('classCode').textContent.trim();
    function done(ok) {
      copyMsg.textContent = ok ? '✅ කේතය පිටපත් විය!' : 'පිටපත් කිරීමට නොහැකි විය. කේතය අතින් තෝරා පිටපත් කරන්න.';
      setTimeout(function () { copyMsg.textContent = ''; }, 3000);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(code).then(function () { done(true); }, function () { fallback(); });
    } else fallback();
    function fallback() {
      var t = document.createElement('textarea');
      t.value = code; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(t); done(ok);
    }
  });

  // scroll reveal
  var rev = [].slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    rev.forEach(function (el) { io.observe(el); });
  } else rev.forEach(function (el) { el.classList.add('in'); });
})();
