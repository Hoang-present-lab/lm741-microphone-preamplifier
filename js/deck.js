/* Deck behaviour: navigation, animation, notes, slide list, full screen, compact scroll mode. No dependencies. */
(function () {
  'use strict';
  var root = document.documentElement, stage = document.querySelector('.stage');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var compact = window.matchMedia('screen and (max-width:900px),screen and (orientation:portrait)');
  var calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  var cur = 0, listeners = [];
  var titleOf = function (s) { return s.dataset.title || s.querySelector('h1,h2').textContent.trim(); };

  // ---- shell ----
  var place = document.createElement('p'); place.className = 'count'; place.setAttribute('aria-live', 'polite'); stage.appendChild(place);   // read by screen readers, not shown
  var panel = document.createElement('aside'); panel.className = 'panel'; panel.hidden = true; panel.setAttribute('aria-label', 'Speaker notes'); document.body.appendChild(panel);
  var list = document.createElement('dialog'); list.setAttribute('aria-label', 'Slides');
  list.innerHTML = '<h3>Slides</h3><ol>' + slides.map(function (s, i) { return '<li><button type="button" data-go="' + i + '"><span>' + (i + 1) + '</span>' + titleOf(s) + '</button></li>'; }).join('') +
    '</ol><p>Keys: left and right arrows, Page Up, Page Down or Space move between slides. Home and End jump to the first and last. F is full screen, N is notes, S is this list. A click on an empty part of a slide goes to the next one.</p><button type="button" class="close">Close</button>';
  document.body.appendChild(list);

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
    place.textContent = 'Slide ' + (i + 1) + ' of ' + slides.length;
    list.querySelectorAll('[data-go]').forEach(function (b, n) { b.setAttribute('aria-current', n === i); });
    document.title = titleOf(slides[i]) + ' (' + (i + 1) + ' of ' + slides.length + ')';
    if (how !== 'init' && how !== 'hash') { try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) { location.hash = i + 1; } }
    if (compact.matches && how !== 'scroll' && how !== 'init') slides[i].scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    fillNotes();
    if (changed) enter(slides[i]);
  }
  function fillNotes() {
    var n = slides[cur].querySelector('.notes');
    panel.innerHTML = '<h3>' + titleOf(slides[cur]) + '</h3>' + (n ? n.innerHTML : '<p>No notes for this slide.</p>'); panel.scrollTop = 0;
  }

  // ---- animation ----
  // Calls fn with 0 to 1 over ms and always finishes on 1. The timer is needed because a covered window draws no frames,
  // but it may still be shared on a call. A new run with the same key replaces the old one; ms = 0 only stops it.
  function tween(key, ms, fn) {
    var run = key._run = (key._run || 0) + 1, t0 = performance.now();
    function end() { if (key._run === run) { key._run++; fn(1); } }
    if (!ms || calm.matches) return end();
    (function step(t) {
      if (key._run !== run) return;
      var u = Math.max(0, (t - t0) / ms); if (u >= 1) return end();
      fn(u); requestAnimationFrame(step);
    })(t0);
    setTimeout(end, ms + 50);
  }
  // progress inside the part a..b of a tween: fast start, soft landing
  function ease(u, a, b) { a = a || 0; b = b || 1; u = Math.max(0, Math.min(1, (u - a) / (b - a))); return 1 - Math.pow(1 - u, 3); }
  // the number in a text such as "−0.47 V" at k = 0 to 1 of its value, with the same decimals; k = 1 is the text itself
  function counted(text, k) {
    return k >= 1 ? text : text.replace(/\d[\d,]*(\.\d+)?/, function (n, dec) {
      var d = dec ? dec.length - 1 : 0; return (parseFloat(n.replace(/,/g, '')) * k).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    });
  }
  function rise(els, gap) {
    if (calm.matches) return;
    Array.prototype.forEach.call(els, function (el, i) {
      var a = el.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 550, delay: i * gap, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.2,1)' });
      setTimeout(function () { a.cancel(); }, i * gap + 620);   // also ends it in a covered window
    });
  }
  var numbers = slides.map(function (s) { return Array.prototype.map.call(s.querySelectorAll('[data-count]'), function (el) { return { el: el, text: el.textContent }; }); });
  var RISE = 'h1,h2:not(.words),.words span,.lead,.who,.asks li,.under li,.plain .part,.part-info,.say>p,.sums>div,.method>.scrollx,.facts p,tbody tr,.side>*,.key>span,.answers li';
  function enter(s) {
    var own = numbers[slides.indexOf(s)];
    if (!compact.matches) {        // on a phone the slide is already in view, so nothing may disappear
      rise(s.querySelectorAll(RISE), 70);
      own.forEach(function (n) { n.el.textContent = n.text; n.el.className = ''; n.w = n.el.offsetWidth; });
      if (own.length) tween(s, 1500, function (u) {
        own.forEach(function (n, i) {
          var a = .5 * i / own.length, k = ease(u, a, a + .5);
          n.el.className = k < 1 ? 'rolling' : ''; n.el.style.minWidth = k < 1 ? n.w + 'px' : ''; n.el.textContent = counted(n.text, k);
        });
      });
    }
    s.dispatchEvent(new CustomEvent('slide:show'));
  }

  // ---- actions ----
  var act = {
    prev: function () { show(cur - 1); }, next: function () { show(cur + 1); },
    list: function () { list.open ? list.close() : list.showModal(); },
    notes: function () { panel.hidden = !panel.hidden; fillNotes(); fit(); },
    full: function () { document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen().catch(function () {}); }
  };
  // a click on an empty part of a slide goes on; around controls and readable charts it does nothing
  stage.addEventListener('click', function (e) {
    if (!compact.matches && !String(getSelection()) && !e.target.closest('button,.side,.c-circuit .fillbox,#freq')) show(cur + 1);
  });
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
  document.addEventListener('pointerup', function (e) { var t = e.target.closest && e.target.closest('input[type=range],.choice,.part'); if (t) t.blur(); });
  document.addEventListener('fullscreenchange', fit);
  var x0 = null, y0;
  document.addEventListener('touchstart', function (e) { var c = e.target.closest('input,.scrollx,dialog'); x0 = c || e.touches.length > 1 ? null : e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (x0 === null || compact.matches) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
  window.addEventListener('hashchange', function () { var n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== cur) show(n - 1, 'hash'); });
  window.addEventListener('resize', fit);
  compact.addEventListener('change', function () { fit(); show(cur, 'hash'); });
  var io = new IntersectionObserver(function (es) { if (!compact.matches) return; es.forEach(function (e) { if (e.isIntersecting) show(slides.indexOf(e.target), 'scroll'); }); }, { rootMargin: '-45% 0px -45% 0px' });

  window.Deck = { show: show, get current() { return cur; }, slides: slides, compact: compact, calm: calm, onLayout: function (f) { listeners.push(f); }, tween: tween, ease: ease, counted: counted, rise: rise };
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
