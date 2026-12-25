/* Deck behaviour: navigation, counter, progress, notes, slide list, full screen, compact scroll mode. No dependencies. */
(function () {
  'use strict';
  var root = document.documentElement, stage = document.querySelector('.stage');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var compact = window.matchMedia('screen and (max-width:900px),screen and (orientation:portrait)');
  var calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  var cur = 0, idle, listeners = [];
  var titleOf = function (s) { return s.dataset.title || s.querySelector('h1,h2').textContent.trim(); };

  // ---- shell ----
  var bar = document.createElement('nav'); bar.className = 'bar'; bar.setAttribute('aria-label', 'Slide controls');
  bar.innerHTML = '<button type="button" data-do="prev">Back</button><button type="button" data-do="next">Next</button>' +
    '<button type="button" data-do="list">Slides</button><button type="button" data-do="notes" aria-pressed="false">Notes</button>' +
    '<button type="button" class="wide" data-do="full">Full screen</button><span class="count" aria-live="polite"></span>';
  stage.appendChild(bar);
  var prog = document.createElement('div'); prog.className = 'progress'; prog.setAttribute('role', 'progressbar');
  prog.setAttribute('aria-label', 'Progress through the slides'); prog.setAttribute('aria-valuemin', 1); prog.setAttribute('aria-valuemax', slides.length);
  prog.innerHTML = '<i></i>'; stage.appendChild(prog);
  var panel = document.createElement('aside'); panel.className = 'panel'; panel.hidden = true; panel.setAttribute('aria-label', 'Speaker notes'); document.body.appendChild(panel);
  var list = document.createElement('dialog'); list.setAttribute('aria-label', 'Slides');
  list.innerHTML = '<h3>Slides</h3><ol>' + slides.map(function (s, i) { return '<li><button type="button" data-go="' + i + '"><span>' + (i + 1) + '</span>' + titleOf(s) + '</button></li>'; }).join('') +
    '</ol><p>Keys: left and right arrows, Page Up, Page Down or Space move between slides. Home and End jump to the first and last. F is full screen, N is notes, S is this list.</p><button type="button" class="close">Close</button>';
  document.body.appendChild(list);
  var btn = {}; bar.querySelectorAll('button').forEach(function (b) { btn[b.dataset.do] = b; });
  if (!document.fullscreenEnabled) btn.full.remove();

  // ---- layout ----
  function fit() {
    var w = window.innerWidth - (panel.hidden || compact.matches ? 0 : panel.offsetWidth), h = window.innerHeight;
    root.style.setProperty('--k', Math.min(w / 1920, h / 1080).toFixed(5));
    root.style.setProperty('--x', w / 2 + 'px');
    listeners.forEach(function (f) { f('resize'); });
  }

  // ---- moving ----
  function show(i, how) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    var changed = i !== cur || how === 'init'; cur = i;
    slides.forEach(function (s, n) {
      s.classList.toggle('is-active', n === i);
      if (compact.matches) { s.removeAttribute('inert'); s.removeAttribute('aria-hidden'); }
      else { s.toggleAttribute('inert', n !== i); s.setAttribute('aria-hidden', n !== i); }
    });
    bar.querySelector('.count').textContent = (i + 1) + ' / ' + slides.length;
    prog.setAttribute('aria-valuenow', i + 1); root.style.setProperty('--p', (i + 1) / slides.length);
    btn.prev.disabled = i === 0; btn.next.disabled = i === slides.length - 1;
    list.querySelectorAll('[data-go]').forEach(function (b, n) { b.setAttribute('aria-current', n === i); });
    document.title = titleOf(slides[i]) + ' (' + (i + 1) + ' of ' + slides.length + ')';
    if (how !== 'init' && how !== 'hash') { try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) { location.hash = i + 1; } }
    if (compact.matches && how !== 'scroll' && how !== 'init') slides[i].scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    fillNotes();
    if (changed) { count(slides[i]); slides[i].dispatchEvent(new CustomEvent('slide:show')); }
  }
  function fillNotes() {
    var n = slides[cur].querySelector('.notes');
    panel.innerHTML = '<h3>' + titleOf(slides[cur]) + '</h3>' + (n ? n.innerHTML : '<p>No notes for this slide.</p>'); panel.scrollTop = 0;
  }
  function count(s) {
    if (calm.matches || compact.matches) return;
    s.querySelectorAll('[data-count]').forEach(function (el) {
      var to = parseFloat(el.dataset.count), d = (el.dataset.count.split('.')[1] || '').length, t0 = performance.now(), end = el.dataset.count;
      (function step(t) {
        var u = Math.max(0, Math.min(1, (t - t0) / 650)), e = 1 - Math.pow(1 - u, 3);
        el.textContent = u < 1 ? (to * e).toFixed(d) : end;
        if (u < 1 && s.classList.contains('is-active')) requestAnimationFrame(step); else el.textContent = end;
      })(t0);
      setTimeout(function () { el.textContent = end; }, 700);   // a covered window draws no frames, but it may still be shared on a call
    });
  }

  // ---- actions ----
  var act = {
    prev: function () { show(cur - 1); }, next: function () { show(cur + 1); },
    list: function () { list.open ? list.close() : list.showModal(); },
    notes: function () { panel.hidden = !panel.hidden; btn.notes.setAttribute('aria-pressed', !panel.hidden); fillNotes(); fit(); },
    full: function () { document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen().catch(function () {}); }
  };
  bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) act[b.dataset.do](); });
  list.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (e.target === list || (b && b.classList.contains('close'))) list.close();
    else if (b) { list.close(); show(+b.dataset.go); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || list.open) return;
    var t = e.target, range = t.matches && t.matches('input,select,textarea'), press = t.closest && t.closest('button,[role=button],a');
    var k = e.key, go = null;
    if (k === 'PageDown') go = 'next'; else if (k === 'PageUp') go = 'prev';
    else if (range) { if (k === 'Escape') t.blur(); return; }
    else if (k === 'ArrowRight' || k === 'ArrowDown') go = 'next'; else if (k === 'ArrowLeft' || k === 'ArrowUp') go = 'prev';
    else if ((k === ' ' || k === 'Enter') && !press) go = e.shiftKey ? 'prev' : 'next';
    else if (k === 'Home') { e.preventDefault(); return show(0); } else if (k === 'End') { e.preventDefault(); return show(slides.length - 1); }
    else if (k === 'f' || k === 'F') go = 'full'; else if (k === 'n' || k === 'N') go = 'notes'; else if (k === 's' || k === 'S') go = 'list';
    if (compact.matches && (k === 'ArrowDown' || k === 'ArrowUp' || k === ' ')) return;     // leave normal scrolling alone
    if (go) { e.preventDefault(); act[go] && act[go](); }
  });
  // a control used with the mouse should not keep the arrow keys or Space
  document.addEventListener('pointerup', function (e) { var t = e.target.closest && e.target.closest('input[type=range],.choice,.part,.bar button'); if (t) t.blur(); });
  document.addEventListener('fullscreenchange', function () { if (btn.full) btn.full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; wake(); fit(); });
  var x0 = null, y0;
  document.addEventListener('touchstart', function (e) { var c = e.target.closest('input,.scrollx,dialog'); x0 = c || e.touches.length > 1 ? null : e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (x0 === null || compact.matches) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
  function wake() { root.classList.remove('is-idle'); clearTimeout(idle); if (document.fullscreenElement) idle = setTimeout(function () { root.classList.add('is-idle'); }, 2500); }
  ['pointermove', 'pointerdown', 'focusin'].forEach(function (n) { document.addEventListener(n, wake, { passive: true }); });
  window.addEventListener('hashchange', function () { var n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== cur) show(n - 1, 'hash'); });
  window.addEventListener('resize', fit);
  compact.addEventListener('change', function () { fit(); show(cur, 'hash'); });
  var io = new IntersectionObserver(function (es) { if (!compact.matches) return; es.forEach(function (e) { if (e.isIntersecting) show(slides.indexOf(e.target), 'scroll'); }); }, { rootMargin: '-45% 0px -45% 0px' });

  window.Deck = { show: show, get current() { return cur; }, slides: slides, compact: compact, calm: calm, onLayout: function (f) { listeners.push(f); } };
  document.addEventListener('DOMContentLoaded', function () {
    fit(); show((parseInt(location.hash.slice(1), 10) || 1) - 1, 'init');
  });
  // On a phone the slides are one long page: scroll to the slide in the address, and only then follow the scrolling.
  // An earlier start would report slide 1 and overwrite the address.
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (compact.matches && cur && !window.scrollY) slides[cur].scrollIntoView();   // after a reload the browser has already restored the place
      slides.forEach(function (s) { io.observe(s); });
    });
  });
})();
