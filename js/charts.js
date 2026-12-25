/* Charts for the deck: plain SVG, redrawn to the size of their box. Model = the hand calculation in research/verification/derive.py. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', D = window.LM741;
  var Model = (function () {
    var R1 = 1e3, R2 = 1e5, R4 = 1e5, C1 = 1e-7, RS = 8, TRACK = 1e4, A = 2e5, GBW = 1e6, G0 = 1 + R2 / R1, SWING = 8, ILIM = 0.025;
    var fL = 1 / (2 * Math.PI * R4 * C1), fH = GBW / G0;
    var gain = function (f) { return G0 / (1 + G0 / A) / Math.sqrt(1 + Math.pow(fL / f, 2)) / Math.sqrt(1 + Math.pow(f / fH, 2)); };
    var pot = function (rp) {
      var rs = rp + RS, load = rs * (R1 + R2) / (rs + R1 + R2), v = Math.min(SWING, ILIM * load), k = RS / rs;
      return { rs: rs, load: load, k: k, vmax: v, by: v === SWING ? 'voltage' : 'current', pmax: Math.pow(v * k, 2) / (2 * RS) };
    };
    return { G0: G0, fL: fL, fH: fH, gain: gain, pot: pot, g1k: gain(1000), RS: RS };
  })();

  function el(p, tag, at, txt) {
    var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]);
    if (txt !== undefined) e.textContent = txt; p.appendChild(e); return e;
  }
  var lin = function (d, r) { return function (v) { return r[0] + (v - d[0]) * (r[1] - r[0]) / (d[1] - d[0]); }; };
  var log = function (d, r) { var a = Math.log10(d[0]), b = Math.log10(d[1]); return function (v) { return r[0] + (Math.log10(v) - a) * (r[1] - r[0]) / (b - a); }; };
  var path = function (pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); };
  var small = function () { return Deck.compact.matches; };

  /* frame: o = {x:[lo,hi], y:[lo,hi], xlog, ylog, xt:[[v,label]], yt:[[v,label]], xl, yl, label} */
  function frame(host, o) {
    host.innerHTML = ''; var W = host.clientWidth || 1200, H = host.clientHeight || 600, s = small(), fs = s ? (W > 600 ? 18 : 13) : 28, svg = el(host, 'svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.label });
    var m = o.m || (s ? { l: 46, r: 14, t: 26, b: fs * 3.6 } : { l: 104, r: 30, t: 52, b: 96 });
    var fx = (o.xlog ? log : lin)(o.x, [m.l, W - m.r]), fy = (o.ylog ? log : lin)(o.y, [H - m.b, m.t]);
    (o.yt || []).forEach(function (t) { el(svg, 'line', { class: 'gridln', x1: m.l, x2: W - m.r, y1: fy(t[0]), y2: fy(t[0]) }); el(svg, 'text', { class: 'tick', x: m.l - fs * .55, y: fy(t[0]) + fs * .35, 'text-anchor': 'end', 'font-size': fs }, t[1]); });
    (o.xt || []).forEach(function (t) { el(svg, 'line', { class: 'ax', x1: fx(t[0]), x2: fx(t[0]), y1: H - m.b, y2: H - m.b + fs * .35 }); el(svg, 'text', { class: 'tick', x: fx(t[0]), y: H - m.b + fs * 1.45, 'text-anchor': 'middle', 'font-size': fs }, t[1]); });
    if (o.base !== false) el(svg, 'line', { class: 'ax', x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b });
    if (o.xl) el(svg, 'text', { class: 'axl', x: (m.l + W - m.r) / 2, y: H - fs * .3, 'text-anchor': 'middle', 'font-size': fs }, o.xl);
    if (o.yl) el(svg, 'text', { class: 'axl', x: m.l - (s ? 40 : 96), y: m.t - fs * .8, 'font-size': fs }, o.yl);
    return { svg: svg, x: fx, y: fy, W: W, H: H, m: m, fs: fs, line: function (pts, at) { at.d = path(pts.map(function (p) { return [fx(p[0]), fy(p[1])]; })); return el(svg, 'path', at); },
      dot: function (x, y, at) { return el(svg, 'circle', Object.assign({ class: 'pt', cx: fx(x), cy: fy(y), r: s ? 6 : 13 }, at || {})); },
      text: function (x, y, t, at) { return el(svg, 'text', Object.assign({ class: 'lab', x: x, y: y, 'font-size': fs }, at || {}), t); } };
  }
  // draw(u) paints the chart at u = 0 to 1 of its opening animation of ms; 1 is the chart at rest. Returns a function that repaints it.
  function live(host, ms, draw) {
    var now = 1, paint = function () { draw(now); };
    Deck.onLayout(paint);
    host.closest('.slide').addEventListener('slide:show', function () { Deck.tween(host, Deck.compact.matches ? 0 : ms, function (u) { now = u; paint(); }); });
    paint(); return paint;
  }
  var ease = function (u, a, b) { return Deck.ease(u, a, b); }, count = function (t, k) { return Deck.counted(t, k); };
  // shows only what lies left of x, so a line seems to be drawn
  function reveal(f, host, x) { var c = el(f.svg, 'clipPath', { id: host.id + '-cut' }); el(c, 'rect', { x: 0, y: -50, width: Math.max(0, x), height: f.H + 100 }); return 'url(#' + host.id + '-cut)'; }
  function tip(host) { var t = document.createElement('div'); t.className = 'tip'; host.appendChild(t); return t; }
  function place(t, f, x, y) { var w = t.offsetWidth, left = x + 18 + w > f.W ? x - w - 18 : x + 18; t.style.transform = 'translate(' + left + 'px,' + Math.max(0, y - t.offsetHeight / 2) + 'px)'; t.style.left = 0; t.style.top = 0; t.classList.add('on'); }
  function local(f, e) { var p = new DOMPoint(e.clientX, e.clientY).matrixTransform(f.svg.getScreenCTM().inverse()); return p; }

  var C = {};

  /* microphone input and op-amp output on one voltage scale */
  C.hero = function (host) {
    live(host, 1800, function (u) {
      var k = ease(u), amp = .01 + .99 * k, f = frame(host, { x: [0, 2], y: [-1.12, 1.12], base: false, m: small() ? { l: 0, r: 0, t: 6, b: 6 } : { l: 0, r: 0, t: 10, b: 10 }, label: 'Microphone input of 10 millivolts peak and op-amp output of 1.00 volt peak drawn on the same voltage scale' });
      var a = [], b = []; for (var i = 0; i <= 400; i++) { var t = i / 200; a.push([t, .01 * Math.sin(2 * Math.PI * t)]); b.push([t, amp * Math.sin(2 * Math.PI * t)]); }
      f.line(b, { class: 'ln', stroke: 'var(--blue)', style: 'stroke-width:' + (small() ? 4 : 7) }); f.line(a, { class: 'ln', stroke: 'var(--blue)' });
      if (u === 1 && !Deck.calm.matches) [[1, 7], [.01, 4]].forEach(function (w) {   // two dots read both waves at the same moment
        var dot = el(f.svg, 'circle', { class: 'pt run', cx: f.x(.25), cy: f.y(w[0]), r: small() ? w[1] : 2.4 * w[1] }), at = []; for (var i = 0; i <= 96; i++) at.push(f.y(w[0] * Math.sin(2 * Math.PI * i / 48)).toFixed(1));
        el(dot, 'animate', { attributeName: 'cx', from: f.x(0), to: f.x(2), dur: '7s', repeatCount: 'indefinite' }); el(dot, 'animate', { attributeName: 'cy', values: at.join(';'), dur: '7s', repeatCount: 'indefinite' });
      });
      [[.75, .8, 'Op-amp output', amp.toFixed(2) + ' V peak'], [1.25, -.16, 'Microphone', '10 mV peak']].forEach(function (q) { [q[2], q[3]].forEach(function (s, i) { f.text(f.x(q[0]), f.y(q[1]) + i * 1.3 * f.fs, s, { 'text-anchor': 'middle', 'font-size': f.fs * (small() ? 1 : 1.15), 'font-weight': i ? 400 : 600 }); }); });
    });
  };

  /* the output voltage as 101 equal parts: R1 keeps one, R2 the other hundred */
  C.tap = function (host) {
    live(host, 1900, function (u) {
      var k = ease(u), s = small(), f = frame(host, { x: [0, 1], y: [0, 101], base: false, m: s ? { l: 0, r: 0, t: 8, b: 8 } : { l: 0, r: 0, t: 16, b: 16 }, label: 'Bar of the output voltage in 101 equal parts: the output is 1.01 volts, R2 holds 100 parts, R1 holds 1 part, which is 10 millivolts' });
      var w = s ? 90 : 190, x = w + f.fs, top = f.y(101), bot = f.y(0), cut = f.y(1), put = function (y, a, b) { f.text(x, y, a, { 'font-size': f.fs * 1.7, 'font-weight': 600 }); f.text(x, y + f.fs * 1.35, b, { style: 'fill:var(--soft)' }); };
      for (var i = 0; i < 101; i++) el(f.svg, 'rect', { x: 0, y: f.y(i + 1) + 1, width: w, height: f.y(i) - f.y(i + 1) - (s ? 1 : 1.6), fill: i >= Math.round(101 * k) ? 'var(--fill)' : i ? '#c4c8cf' : 'var(--ink)' });
      put(Math.min(f.y(101 * k) + f.fs * 1.25, bot - f.fs * 1.35), count('1.01 V', k), 'op-amp output');   // the label rides on top of the rising bar
      if (k > .8) put((top + cut) / 2, '100 parts', 'across R2');
      if (k > .3) put(bot - f.fs * 1.35, '1 part, ' + count('10 mV', k), 'across R1, back to the − input');
    });
  };

  C.frequency = function (host) {
    live(host, 1800, function (u) {
      var s = small(), f = frame(host, { x: [5, 1e5], y: [0, 112], xlog: true, xt: [[10, '10'], [100, '100'], [1e3, '1 k'], [1e4, '10 k'], [1e5, '100 k']], yt: [[0, '0'], [25, '25'], [50, '50'], [75, '75'], [100, '100']], xl: 'Frequency (Hz)', yl: 'Gain (output ÷ input)', label: 'Gain against frequency: flat near 100 from about 50 hertz to 5 kilohertz, 70.8 at 10 kilohertz, 44.5 at 20 kilohertz' });
      var pts = []; for (var i = 0; i <= 240; i++) { var q = 5 * Math.pow(2e4, i / 240); pts.push([q, Model.gain(q)]); }
      var lvl = Model.g1k / Math.SQRT2, edge = f.m.l + (f.W - f.m.l) * ease(u), cut = u < 1 ? reveal(f, host, edge) : 'none';
      el(f.svg, 'line', { class: 'ref-ln', x1: f.m.l, x2: f.W - f.m.r, y1: f.y(lvl), y2: f.y(lvl) }); f.text(f.x(430), f.y(lvl) + f.fs * 1.25, s ? '−3 dB' : '3 dB below the 1 kHz gain', { 'text-anchor': 'middle', style: 'fill:var(--soft)' });
      f.line(pts, { class: 'ln', stroke: 'var(--ink)', 'clip-path': cut });
      f.line(D.sweep.f.map(function (q, i) { return [q, D.sweep.ti[i]]; }), { class: 'ln dash', stroke: 'var(--orange)', 'clip-path': cut });
      [['Low', 100, 0, -1], ['Baseline', 1000, 0, -1], ['High', 1e4, -1, 1], ['Top of hearing', 2e4, -1, 1]].forEach(function (p) {
        var text = D.rows.find(function (r) { return r.test === p[0]; }).sup.gain, g = +text, k = u < 1 ? Math.max(0, Math.min(1, (edge - f.x(p[1])) / (.12 * f.W))) : 1;
        if (!k) return;                // the line has not reached this point yet
        f.dot(p[1], g, { r: (s ? 6 : 13) * (k + .9 * Math.sin(Math.PI * k)) });
        f.text(f.x(p[1]) + (p[2] ? -f.fs * .9 : 0), f.y(g) + (p[2] ? f.fs * .9 : -f.fs * .95), count(text, k), { 'text-anchor': p[2] ? 'end' : 'middle', 'font-weight': 600 });
      });
      var t = tip(host), rule = el(f.svg, 'line', { class: 'ax', y1: f.m.t, y2: f.H - f.m.b, visibility: 'hidden' }), ring = el(f.svg, 'circle', { class: 'pt ring', r: s ? 6 : 12, visibility: 'hidden' });
      var off = function () { t.classList.remove('on'); [rule, ring].forEach(function (e) { e.setAttribute('visibility', 'hidden'); }); };
      f.svg.addEventListener('pointermove', function (e) {
        var p = local(f, e); if (p.x < f.m.l || p.x > f.W - f.m.r) return off();
        var q = 5 * Math.pow(2e4, (p.x - f.m.l) / (f.W - f.m.r - f.m.l)), g = Model.gain(q); rule.setAttribute('x1', p.x); rule.setAttribute('x2', p.x); rule.setAttribute('visibility', 'visible'); ring.setAttribute('cx', p.x); ring.setAttribute('cy', f.y(g)); ring.setAttribute('visibility', 'visible');
        t.innerHTML = 'Hand calculation<br>' + (q < 1000 ? q.toPrecision(3) * 1 + ' Hz' : (q / 1000).toPrecision(3) * 1 + ' kHz') + '<br>gain ' + g.toFixed(1) + ' (' + (20 * Math.log10(g)).toFixed(1) + ' dB)'; place(t, f, p.x, f.y(g));
      });
      f.svg.addEventListener('pointerleave', off);
    });
  };

  /* calculated output wave for an input peak (mV) and a pot resistance (ohm): a sine cut flat at the limit */
  C.clip = function (host, get) {
    return live(host, 0, function () {
      var g = get(), a = Model.g1k * g.vin / 1e3, lim = Model.pot(g.rp).vmax, s = small();
      var f = frame(host, { x: [0, 2], y: [-12.5, 12.5], xt: [[0, '0'], [.5, '0.5'], [1, '1'], [1.5, '1.5'], [2, '2']], yt: [[-10, '−10'], [-5, '−5'], [0, '0'], [5, '5'], [10, '10']], xl: 'Time (ms)', yl: s ? 'Op-amp output (V)' : 'Op-amp output (V) at 1 kHz, pot setting 0.5', label: 'Calculated op-amp output for ' + g.vin + ' millivolts input' });
      var id = [], out = []; for (var i = 0; i <= 400; i++) { var t = i / 200, v = a * Math.sin(2 * Math.PI * t); id.push([t, v]); out.push([t, Math.max(-lim, Math.min(lim, v))]); }
      [lim, -lim].forEach(function (y) { el(f.svg, 'line', { class: a > lim ? 'ref-ln hit-ln' : 'ref-ln', x1: f.m.l, x2: f.W - f.m.r, y1: f.y(y), y2: f.y(y) }); });
      f.text(f.W - f.m.r, f.y(lim) - f.fs * .45, 'limit ' + (lim === 8 ? '8 V' : lim.toFixed(2) + ' V'), { 'text-anchor': 'end', style: 'fill:var(--soft)' });
      if (a > lim) { f.line(id, { class: 'ln dash', stroke: 'var(--grey)', style: 'stroke-width:' + (s ? 2 : 3) }); f.text(f.x(1.25), f.y(a) - .5 * f.fs, 'without the limit', { 'text-anchor': 'middle', style: 'fill:var(--soft)' }); }
      f.line(out, { class: 'ln', stroke: 'var(--ink)', style: 'stroke-width:' + (s ? 3.5 : 7) });
      if (g.sup) { f.dot(.25, +g.sup); f.text(f.x(.41), a > lim ? f.y(lim) + 1.15 * f.fs : Math.min(f.y(+g.sup), f.y(0) - .7 * f.fs), 'supplied peak', { 'font-weight': 600 }); }
    });
  };

  /* speaker power against pot resistance, with the chosen position marked */
  C.power = function (host, get) {
    return live(host, 1600, function (u) {
      var g = get(), s = small(), f = frame(host, { x: [10, 1e4], y: [2e-5, 2e4], xlog: true, ylog: true, xt: [[10, '10'], [100, '100'], [1e3, '1 k'], [1e4, '10 k']], yt: [[1e-4, '0.0001'], [1e-2, '0.01'], [1, '1'], [100, '100'], [1e4, '10,000']], xl: 'Pot resistance in series with the speaker (Ω)', yl: 'Speaker power (mW, log scale)', m: s ? { l: 54, r: 14, t: 26, b: host.clientWidth > 600 ? 65 : 47 } : { l: 124, r: 30, t: 52, b: 96 }, label: 'Speaker power against pot resistance; the largest clean power is 2.5 milliwatts, far below 5 watts' });
      var hi = [], lo = []; for (var i = 0; i <= 200; i++) { var rp = 10 * Math.pow(1e3, i / 200), p = Model.pot(rp); hi.push([rp, p.pmax * 1e3]); lo.push([rp, 1e3 * Math.pow(Math.min(.01 * Model.g1k, p.vmax) * p.k, 2) / 16]); }
      el(f.svg, 'line', { class: 'ref-ln', x1: f.m.l, x2: f.W - f.m.r, y1: f.y(5000), y2: f.y(5000) }); f.text(f.W - f.m.r, f.y(5000) + f.fs * 1.2, 'speaker label, about 5 W', { 'text-anchor': 'end', style: 'fill:var(--soft)' });
      var edge = f.W * ease(u), cut = u < 1 ? reveal(f, host, edge) : 'none';
      f.line(hi, { class: 'ln', stroke: 'var(--ink)', 'clip-path': cut }); f.line(lo, { class: 'ln dash', stroke: 'var(--ink)', 'clip-path': cut });
      var m = Model.pot(g.rp); el(f.svg, 'line', { class: 'ax', x1: f.x(g.rp), x2: f.x(g.rp), y1: f.y(m.pmax * 1e3), y2: f.H - f.m.b });
      var knee = f.x(313), up = f.y(2.5) - f.fs * 1.1;
      el(f.svg, 'line', { class: 'ref-ln', x1: knee, x2: knee, y1: up - f.fs * 1.1, y2: f.H - f.m.b });
      f.text(knee - f.fs * .6, up, s ? '25 mA' : 'current limit, 25 mA', { 'text-anchor': 'end' }); f.text(knee + f.fs * .6, up, s ? '8 V' : 'voltage limit, 8 V');
      f.text(f.x(1350), f.y(.27), s ? 'largest clean' : 'largest clean power'); f.text(knee + f.fs * .6, f.y(.00045), s ? '10 mV' : '10 mV input');
      [['Near zero', 100], ['Baseline', 5000], ['Full resistance', 1e4]].forEach(function (q) { if (u === 1 || edge > f.x(q[1])) f.dot(q[1], +D.rows.find(function (r) { return r.test === q[0]; }).sup.P_uW / 1e3); });
      f.dot(g.rp, m.pmax * 1e3, { style: 'fill:#fff;stroke:var(--ink);stroke-width:' + (s ? 3 : 6) });
    });
  };

  /* distortion of the two clipped runs, three sources */
  C.distortion = function (host) {
    live(host, 1700, function (u) {
      var s = small(), rows = ['Overload', 'Near zero, loud'].map(function (n) { return D.rows.find(function (r) { return r.test === n; }); }), sup = [17, 39], cols = ['var(--blue)', 'var(--orange)', 'var(--ink)'];
      var f = frame(host, { x: [0, 45], y: [0, 1], base: false, m: s ? { l: 0, r: 60, t: 24, b: 6 } : { l: 0, r: 110, t: 46, b: 10 }, label: 'Total harmonic distortion of the two clipped runs from three sources' });
      var band = (f.H - f.m.t - f.m.b) / 2, h = Math.min(s ? 30 : 58, band / 4.4);
      rows.forEach(function (r, i) {
        var y0 = f.m.t + i * band; f.text(0, y0 + f.fs * .2, r.vin + ' mV input, pot setting ' + r.w, { style: 'fill:var(--soft)' });
        [sup[i], r.ti.thd, r.thd_calc].forEach(function (v, j) {
          var n = i * 3 + j, k = ease(u, n * .09, n * .09 + .55), y = y0 + f.fs * .75 + j * (h + 4), w = Math.max(4, f.x(v * k)); el(f.svg, 'path', { d: 'M0 ' + y + 'H' + (w - 4) + 'q4 0 4 4V' + (y + h - 4) + 'q0 4 -4 4H0z', fill: cols[j] });
          f.text(w + f.fs * .5, y + h / 2 + f.fs * .36, count((j ? v.toFixed(1) : v) + '%', k), { 'font-weight': 600 });
        });
      });
    });
  };

  window.Charts = C; window.Model = Model;
})();
