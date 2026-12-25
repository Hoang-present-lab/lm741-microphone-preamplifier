/* Slide-specific code: signal flow, part panel, picture switch, sliders. */
(function () {
  'use strict';
  var D = window.LM741, $ = function (id) { return document.getElementById(id); };
  var row = function (test) { return D.rows.find(function (r) { return r.test === test; }); };
  var press = function (group, on) { group.querySelectorAll('.choice').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.v === on); }); };

  Charts.hero($('hero')); Charts.tap($('tap')); Charts.frequency($('freq')); Charts.distortion($('thd'));

  // circuit: dots run along the signal path, larger after the op-amp
  document.querySelectorAll('.circuit').forEach(function (svg) {
    svg.querySelector('.junction').insertAdjacentHTML('beforebegin', '<g class="flow"><path d="M217 357H352"/><path d="M377 357H730"/>' +
      '<path class="big" d="M838 383H1106"/><path class="big" d="M1135 437V553"/><path d="M974 383V547H817"/><path d="M753 547H621V411H730"/></g>');
  });

  // circuit: redrawn or supplied picture
  $('original').addEventListener('click', function () {
    var on = this.getAttribute('aria-pressed') !== 'true', box = this.closest('.overview');
    this.setAttribute('aria-pressed', on);
    box.querySelector('img').hidden = !on; box.querySelector('svg').toggleAttribute('hidden', on);
  });

  // circuit: what each part does
  var parts = {
    mic: ['Microphone', 'not stated', 'Turns sound into a small voltage. In the simulation a 10 mV source takes its place.'],
    r3: ['Resistor R3', '4.7 kΩ', 'Feeds the microphone from +9 V and turns its changing current into a voltage.'],
    bias: ['Supply', '±9 V', 'The +9 V powers the microphone through R3. The op-amp uses +9 V and −9 V.'],
    c1: ['Capacitor C1', '0.1 µF', 'Lets the sound signal through and blocks the constant voltage at the microphone.'],
    r4: ['Resistor R4', '100 kΩ', 'Holds the + input near 0 V when there is no sound. With C1 it weakens the lowest frequencies.'],
    u1: ['Op-amp U1', 'LM741', 'Compares its two inputs and moves its output until they are almost equal.'],
    r2: ['Resistor R2', '100 kΩ', 'Sends part of the output back to the − input. With R1 it sets the gain.'],
    r1: ['Resistor R1', '1 kΩ', 'Carries the returned part of the output. The gain is 1 + R2/R1 = 101.'],
    pot: ['Potentiometer', '10 kΩ', 'A resistor in series with the speaker. More resistance makes the sound quieter.'],
    spk: ['Speaker', '~5 W', 'Turns the current back into sound. Its resistance is not given. The simulation assumes 8 Ω.']
  };
  var nets = { mic: 'mic gndmic', r3: 'bias mic', bias: 'bias', c1: 'mic inp', r4: 'inp gndr4', u1: 'inp inn out', r2: 'inn out', r1: 'inn gndr1', pot: 'out spk', spk: 'spk gndspk' };
  var drawn = Array.prototype.slice.call(document.querySelectorAll('.part[tabindex]'));
  function value(text) {
    var e = $('p-value'); if (/^[A-Z]/.test(text)) return Deck.tween(e, 0, function () { e.textContent = text; });     // LM741 is a name, not a number
    Deck.tween(e, 800, function (u) { e.textContent = Deck.counted(text, Deck.ease(u)); });
  }
  function pick(g) {
    if (g.classList.contains('is-on')) return;
    var p = parts[g.dataset.part], own = nets[g.dataset.part].split(' ');
    g.ownerSVGElement.querySelectorAll('.wire').forEach(function (w) { w.classList.toggle('is-on', own.indexOf(w.dataset.net) >= 0); });
    drawn.forEach(function (q) { q.classList.toggle('is-on', q === g); q.setAttribute('aria-pressed', q === g); });
    $('p-name').textContent = p[0]; $('p-text').textContent = p[2];
    value(p[1]);
    Deck.rise([$('p-name'), $('p-text')], 80);
  }
  drawn.forEach(function (g) {
    ['pointerenter', 'focus', 'click'].forEach(function (n) { g.addEventListener(n, function () { pick(g); }); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g); } });
  });
  pick(document.querySelector('.part[tabindex][data-part=r2]'));
  $('p-value').closest('.slide').addEventListener('slide:show', function () { if (!Deck.compact.matches) value(parts[document.querySelector('.part.is-on').dataset.part][1]); });

  // Moves a slider to a value, and the number and the chart with it. to: the exact end value for set(value, end value).
  function glide(slider, from, to, set) { Deck.tween(slider, 1100, function (u) { set(u === 1 ? to : from + (to - from) * Deck.ease(u), to); }); }
  function say(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }   // a screen reader speaks every write
  function stop(slider) { Deck.tween(slider, 0, function () {}); }      // a hand on the slider wins
  function opening(slider, run) { slider.closest('.slide').addEventListener('slide:show', function () { if (!Deck.compact.matches) run(); }); }

  // input level and clipping
  var tested = { 1: 'Quiet', 10: 'Baseline', 50: 'Loud', 100: 'Overload' }, vin = $('vin'), mV = 100, aimV = 100;
  var clip = Charts.clip($('clip'), function () { return { vin: mV, rp: 5000, sup: tested[mV] && row(tested[mV]).sup.Vout_pk_V }; });
  function level(x, end) {          // x is shown now, end is where the slider will stop
    mV = x; vin.value = x;
    var v = aimV = end || x, now = Model.g1k * x / 1e3, want = Model.g1k * v / 1e3, max = Model.pot(5000).vmax, cut = want > max;
    var volts = function (x) { return x.toFixed(x < 1 ? 3 : 2) + ' V'; };
    $('vin-out').textContent = Math.round(x) + ' mV'; vin.setAttribute('aria-valuetext', v + ' millivolts'); press($('vin-set'), v);
    $('clip-num').innerHTML = volts(Math.min(now, max)).replace(' V', '<small>V</small>');
    $('clip-num').classList.toggle('is-cut', now > max);
    $('clip-state').textContent = 'Calculated output peak, ' + (now > max ? 'clipped' : 'clean');
    say('clip-why', cut ? 'The gain asks for ' + volts(want) + '. The output stops at ' + max + ' V.' : 'The whole wave fits below the ' + max + ' V limit.');
    $('clip-sup').innerHTML = tested[v] ? '<span><i class="p" style="--c:var(--blue)"></i>Supplied result ' + row(tested[v]).sup.Vout_pk_V + ' V</span>' : '<span>No supplied test at this level</span>';
    clip();
  }
  vin.addEventListener('input', function () { stop(vin); level(+vin.value); });
  $('vin-set').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) glide(vin, mV, +b.dataset.v, level); });
  opening(vin, function () { glide(vin, 1, aimV, level); });
  level(100);

  // pot setting and speaker power; the slider is logarithmic
  var pot = $('pot'), rp = 100, aimR = 100, at = function (x) { return Math.pow(10, x / 100); }, power = Charts.power($('power'), function () { return { rp: rp }; });
  function loud(x, end) {
    rp = x; aimR = end || x; pot.value = 100 * Math.log10(x);
    var r = +x.toPrecision(2), m = Model.pot(aimR), set = aimR / 1e4, mA = 8e3 / m.load;
    $('pot-out').textContent = +(r / 1e4).toPrecision(2) + ' (' + (r < 1e3 ? r + ' Ω' : r / 1e3 + ' kΩ') + ')'; pot.setAttribute('aria-valuetext', 'setting ' + set); press($('pot-set'), set);
    $('pot-num').innerHTML = (Model.pot(x).pmax * 1e3).toPrecision(2) + '<small>mW</small>';
    say('pot-why', 'An 8 V peak would need ' + (Math.abs(mA - 25) < 0.5 ? mA.toPrecision(3) : mA.toPrecision(2)) * 1 + ' mA. ' + (m.by === 'current' ? 'The op-amp stops at 25 mA, so the current limit acts.' : 'That is below 25 mA, so the voltage limit acts.'));
    power();
  }
  pot.addEventListener('input', function () { stop(pot); var x = +pot.value; loud(+at(x).toPrecision(2)); pot.value = x; });
  $('pot-set').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) turn(rp, b.dataset.v * 1e4); });
  function turn(from, to) { glide(pot, Math.log10(from), Math.log10(to), function (x) { loud(x === Math.log10(to) ? to : Math.pow(10, x), to); }); }
  opening(pot, function () { turn(aimR === 1e4 ? 100 : 1e4, aimR); });
  loud(rp);
})();
