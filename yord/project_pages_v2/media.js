/* YORD — Project Page v2: videa
   1) Smyčky (video.loop): hrají pořád bez zvuku, ale jen když jsou v okně — mimo okno
      se pozastaví, aby stránka zbytečně nedekódovala video. Při omezeném pohybu
      v systému zůstane vidět jen náhledový obrázek (poster).
   2) Lightbox: tlačítko s data-video otevře video přes celou obrazovku.
      Zavírá se křížkem, klávesou Esc nebo kliknutím mimo video. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- 1) Smyčky --- */
  var loops = Array.prototype.slice.call(document.querySelectorAll('video.loop'));
  loops.forEach(function (v) {
    v.muted = true; // pro jistotu: bez zvuku prohlížeč dovolí automatické přehrávání
    v.removeAttribute('autoplay');
    v.pause();
  });
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var loopIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          if (v.preload === 'none') v.preload = 'auto';
          var p = v.play();
          if (p && p.catch) p.catch(function () {}); // prohlížeč přehrání odmítl → zůstane poster
        } else {
          v.pause();
        }
      });
    }, { rootMargin: '200px 100% 200px 100%' });
    loops.forEach(function (v) { loopIo.observe(v); });
  }

  /* --- 2) Lightbox --- */
  var box = null, video = null, lastFocus = null;

  function build() {
    box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Video');
    box.innerHTML =
      '<div class="lightbox__frame">' +
        '<video class="lightbox__video" controls playsinline preload="auto"></video>' +
      '</div>' +
      '<button class="lightbox__close" type="button" aria-label="Close video">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19"/></svg>' +
      '</button>';
    document.body.appendChild(box);
    video = box.querySelector('video');
    // Pod otevřeným videem se stránka neposouvá (kolečko ani dotyk)
    ['wheel', 'touchmove'].forEach(function (t) {
      box.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
    });
    box.addEventListener('click', function (e) {
      if (!e.target.closest('.lightbox__video')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && box.classList.contains('is-open')) close();
    });
  }

  function open(btn) {
    if (!box) build();
    lastFocus = btn;
    // Video „vyroste“ z místa, kde je tlačítko Play
    var r = btn.getBoundingClientRect();
    box.style.setProperty('--ox', (r.left + r.width / 2) + 'px');
    box.style.setProperty('--oy', (r.top + r.height / 2) + 'px');
    video.src = btn.dataset.video;
    if (btn.dataset.poster) video.poster = btn.dataset.poster; else video.removeAttribute('poster');
    box.classList.add('is-open');
    document.documentElement.classList.add('has-lightbox');
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
    box.querySelector('.lightbox__close').focus({ preventScroll: true });
  }

  function close() {
    box.classList.remove('is-open');
    document.documentElement.classList.remove('has-lightbox');
    video.pause();
    // zdroj uvolnit až po dojetí animace zavření
    setTimeout(function () {
      if (!box.classList.contains('is-open')) { video.removeAttribute('src'); video.load(); }
    }, 500);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  document.querySelectorAll('[data-video]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      open(btn);
    });
  });
})();
