/* YORD — Project Page v2: animace
   Přehled (vše se vypne, když má uživatel v systému omezený pohyb):
   1) plynulý scroll se setrvačností (z v1)
   2) nástup prvků při vjezdu do okna — typ animace určuje data-r, prvky, které
      vjedou do okna současně, naskočí postupně (stagger), data-d = vlastní zpoždění
   3) nadpisy po slovech (data-r="words"), hero nadpis po písmenech (data-r="chars")
   4) text, který se při scrollu rozsvěcuje slovo po slovu (data-words, z v1)
   5) parallaxa (data-speed), posun velkých nápisů do strany (data-drift),
      fotka uvnitř nápisu YOURS (data-bg-speed)
   6) načítání čísel (data-count) a odlesk na růžových kartách (data-shine)
   7) karty se při najetí myší naklopí a pod kurzorem se rozsvítí (data-tilt)
   8) navigace se při scrollu dolů schová a při scrollu nahoru vrátí */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  var root = document.documentElement;
  root.classList.add('anim');

  function getS() {
    return parseFloat(getComputedStyle(root).getPropertyValue('--s')) || 1;
  }
  function onScroll(fn) {
    var queued = false;
    function run() { queued = false; fn(); }
    function req() { if (!queued) { queued = true; requestAnimationFrame(run); } }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    req();
    return req;
  }

  /* --- 1) Plynulý scroll se setrvačností (kolečko myši / touchpad) --- */
  (function smoothScroll() {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    var EASE = 0.09, target = window.scrollY, current = target, running = false, last = 0;
    function maxScroll() { return root.scrollHeight - window.innerHeight; }
    function frame(now) {
      var dt = last ? Math.min(64, now - last) : 16.7;
      last = now;
      current += (target - current) * (1 - Math.pow(1 - EASE, dt / 16.7));
      if (Math.abs(target - current) < 0.5) current = target;
      window.scrollTo(0, current);
      if (current !== target) requestAnimationFrame(frame);
      else { running = false; last = 0; }
    }
    function stop() { running = false; last = 0; target = current = window.scrollY; }
    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      var d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
      e.preventDefault();
      if (!running) target = current = window.scrollY;
      target = Math.max(0, Math.min(maxScroll(), target + d));
      if (!running) { running = true; requestAnimationFrame(frame); }
    }, { passive: false });
    window.addEventListener('keydown', stop);
    window.addEventListener('mousedown', stop);
    window.addEventListener('scroll', function () { if (!running) target = current = window.scrollY; }, { passive: true });
    // Odkazy na kotvy (náhledy kapitol, Contact us): plynulý dojezd místo skoku
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a || a.getAttribute('href').length < 2) return;
      var el = document.querySelector(a.getAttribute('href'));
      if (!el) return;
      e.preventDefault();
      target = Math.min(maxScroll(), el.getBoundingClientRect().top + window.scrollY);
      current = window.scrollY;
      if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
    });
  })();

  /* --- 3) Rozdělení nadpisů na slova / písmena --- */
  function split(el, mode) {
    var parts = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          var tokens = mode === 'chars' ? Array.from(child.textContent) : child.textContent.split(/(\s+)/);
          tokens.forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
            var s = document.createElement('span');
            s.className = mode === 'chars' ? 'ch' : 'w';
            s.textContent = t;
            frag.appendChild(s);
            parts.push(s);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    })(el);
    parts.forEach(function (p, i) { p.style.setProperty('--i', i); });
    return parts;
  }
  document.querySelectorAll('[data-r="words"]').forEach(function (el) { split(el, 'words'); });
  document.querySelectorAll('[data-r="chars"]').forEach(function (el) { split(el, 'chars'); });

  /* --- 6a) Čísla: připravit na nulu --- */
  function parseCount(el) {
    var m = el.textContent.match(/^([^\d]*)([\d,]+)(.*)$/);
    if (!m) return null;
    return { pre: m[1], n: parseInt(m[2].replace(/,/g, ''), 10), comma: m[2].indexOf(',') > -1, post: m[3] };
  }
  function fmt(c, v) {
    return c.pre + (c.comma ? v.toLocaleString('en-US') : String(v)) + c.post;
  }
  var counts = [];
  document.querySelectorAll('[data-count]').forEach(function (el) {
    var c = parseCount(el);
    if (!c) return;
    el._count = c;
    el.setAttribute('aria-label', el.textContent);
    el.textContent = fmt(c, 0);
    counts.push(el);
  });
  function easeOutQuart(t) { return 1 - Math.pow(1 - t, 4); }
  function runCount(el, delay) {
    var c = el._count, start = null, DUR = 1600;
    setTimeout(function () {
      requestAnimationFrame(function frame(now) {
        if (start === null) start = now;
        var t = Math.min(1, (now - start) / DUR);
        el.textContent = fmt(c, Math.round(c.n * easeOutQuart(t)));
        if (t < 1) requestAnimationFrame(frame);
        else {
          var shine = el.closest('[data-shine]');
          if (shine) shine.classList.add('is-shining');
        }
      });
    }, delay);
  }

  /* --- 2) Nástup prvků při vjezdu do okna --- */
  var STEP = 0.09; // s mezi prvky, které vjedou do okna současně
  function reveal(el, delay) {
    el.style.setProperty('--d', delay + 's');
    el.classList.add('is-in');
    if (el._count) runCount(el, delay * 1000 + 250);
    el.querySelectorAll('[data-count]').forEach(function (c) {
      if (c._count && !c._started) { c._started = true; runCount(c, delay * 1000 + 300); }
    });
  }
  var io = new IntersectionObserver(function (entries) {
    var batch = entries.filter(function (e) {
      return e.isIntersecting || e.boundingClientRect.top < 0;
    }).map(function (e) { return e.target; });
    // pořadí podle polohy na stránce: shora dolů, zleva doprava
    batch.sort(function (a, b) {
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return Math.abs(ra.top - rb.top) > 40 ? ra.top - rb.top : ra.left - rb.left;
    });
    var i = 0;
    batch.forEach(function (el) {
      io.unobserve(el);
      var d = el.dataset.d !== undefined ? parseFloat(el.dataset.d) : (i++) * STEP;
      reveal(el, d);
    });
  }, { rootMargin: '0px 100% -12% 100%', threshold: 0 }); // do stran velká rezerva: v úzkém okně leží část obsahu mimo
  document.querySelectorAll('[data-r]').forEach(function (el) { io.observe(el); });
  // čísla, která nejsou uvnitř animovaného prvku, spustit samostatně
  var countIo = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if ((e.isIntersecting || e.boundingClientRect.top < 0) && !e.target._started) {
        e.target._started = true;
        countIo.unobserve(e.target);
        runCount(e.target, 200);
      }
    });
  }, { rootMargin: '0px 100% -15% 100%' });
  counts.forEach(function (el) { if (!el.closest('[data-r]')) countIo.observe(el); });

  /* --- 4) Text se při scrollu rozsvěcuje slovo po slovu (z v1) --- */
  document.querySelectorAll('[data-words]').forEach(function (el) {
    var words = split(el, 'words');
    el.classList.add('is-split');
    var lit = 0;
    onScroll(function () {
      var r = el.getBoundingClientRect(), vh = window.innerHeight;
      var p = (vh * 0.9 - r.top) / (vh * 0.9 - vh * 0.55 + r.height);
      p = Math.min(1, Math.max(0, p));
      var target = Math.round(p * words.length);
      while (lit < target) words[lit++].classList.add('is-lit');
      while (lit > target) words[--lit].classList.remove('is-lit');
    });
  });

  /* --- 5) Parallaxa, posun nápisů a fotka v nápisu ---
     Poloha se počítá z neposunutého místa prvku (offsetTop), aby se posun nesčítal. */
  function pageTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }
  var movers = Array.prototype.slice.call(document.querySelectorAll('[data-speed], [data-drift], [data-bg-speed]'));
  var geo = [];
  function measure() {
    geo = movers.map(function (el) { return { el: el, top: pageTop(el), h: el.offsetHeight }; });
  }
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  onScroll(function () {
    var vh = window.innerHeight, sy = window.scrollY, s = getS();
    geo.forEach(function (g) {
      var top = g.top - sy;
      if (top > vh + 400 || top + g.h < -400) return;
      var el = g.el, ds = el.dataset;
      // −1 = prvek vjíždí zespodu, 0 = je uprostřed okna, 1 = odjíždí nahoru
      var p = ((vh / 2) - (top + g.h / 2)) / ((vh + g.h) / 2);
      p = Math.max(-1.2, Math.min(1.2, p));
      if (ds.speed) el.style.setProperty('--py', (p * parseFloat(ds.speed) * 1000 * s).toFixed(1));
      if (ds.drift) el.style.setProperty('--px', (p * parseFloat(ds.drift) * 120 * s).toFixed(1));
      if (ds.bgSpeed) el.style.backgroundPositionY = (50 + p * parseFloat(ds.bgSpeed) * 100).toFixed(2) + '%';
    });
  });

  /* --- 7) Karty: naklopení a světlo pod kurzorem --- */
  if (window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('[data-tilt]').forEach(function (el) {
      var MAX = parseFloat(el.dataset.tilt) || 5;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        el.style.setProperty('--tx', ((x - 0.5) * 2 * MAX).toFixed(2));
        el.style.setProperty('--ty', ((0.5 - y) * 2 * MAX).toFixed(2));
      });
      el.addEventListener('pointerenter', function () { el.classList.add('is-hover'); });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('is-hover');
        el.style.setProperty('--tx', 0);
        el.style.setProperty('--ty', 0);
      });
    });
  }

  /* --- 8) Navigace: schovat při scrollu dolů, vrátit při scrollu nahoru --- */
  var nav = document.querySelector('.nav');
  if (nav) {
    var lastY = window.scrollY;
    onScroll(function () {
      var y = window.scrollY;
      if (Math.abs(y - lastY) < 6) return;
      nav.classList.toggle('is-hidden', y > lastY && y > 200);
      nav.classList.toggle('is-solid', y > 200);
      lastY = y;
    });
  }

  /* Formulář je zatím jen vizuální — nic neodesílá */
  var form = document.querySelector('.form');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); });
})();
