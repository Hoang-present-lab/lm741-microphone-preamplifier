/* Slide-specific code: part panel, picture switch, sliders, jump buttons. */
(function () {
  'use strict';
  var D = window.LM741, $ = function (id) { return document.getElementById(id); };
  var row = function (test) { return D.rows.find(function (r) { return r.test === test; }); };
  var press = function (group, on) { group.querySelectorAll('.choice').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.v === on); }); };

  Charts.hero($('hero')); Charts.tap($('tap')); Charts.frequency($('freq')); Charts.distortion($('thd'));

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
  var drawn = Array.prototype.slice.call(document.querySelectorAll('.part[tabindex]'));
  function pick(g) {
    var p = parts[g.dataset.part];
    drawn.forEach(function (q) { q.classList.toggle('is-on', q === g); q.setAttribute('aria-pressed', q === g); });
    $('p-name').textContent = p[0]; $('p-value').textContent = p[1]; $('p-text').textContent = p[2];
  }
  drawn.forEach(function (g) {
    ['pointerenter', 'focus', 'click'].forEach(function (n) { g.addEventListener(n, function () { pick(g); }); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g); } });
  });
  pick(document.querySelector('.part[tabindex][data-part=r2]'));

  // input level and clipping
  var tested = { 1: 'Quiet', 10: 'Baseline', 50: 'Loud', 100: 'Overload' }, vin = $('vin');
  var clip = Charts.clip($('clip'), function () { return { vin: +vin.value, rp: 5000, sup: tested[vin.value] && row(tested[vin.value]).sup.Vout_pk_V }; });
  function level() {
    var v = +vin.value, want = Model.g1k * v / 1e3, max = Model.pot(5000).vmax, cut = want > max;
    var volts = function (x) { return x.toFixed(x < 1 ? 3 : 2) + ' V'; };
    $('vin-out').textContent = v + ' mV'; vin.setAttribute('aria-valuetext', v + ' millivolts'); press($('vin-set'), v);
    $('clip-num').innerHTML = volts(Math.min(want, max)).replace(' V', '<small>V</small>');
    $('clip-state').textContent = 'Calculated output peak, ' + (cut ? 'clipped' : 'clean');
    $('clip-why').textContent = cut ? 'The gain asks for ' + volts(want) + '. The output stops at ' + max + ' V.' : 'The whole wave fits below the ' + max + ' V limit.';
    $('clip-sup').innerHTML = tested[v] ? '<span><i class="p" style="--c:var(--blue)"></i>Supplied result ' + row(tested[v]).sup.Vout_pk_V + ' V</span>' : '<span>No supplied test at this level</span>';
    clip();
  }
  vin.addEventListener('input', level);
  $('vin-set').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { vin.value = b.dataset.v; level(); } });
  level();

  // pot setting and speaker power; the slider is logarithmic
  var pot = $('pot'), rp = 100, power = Charts.power($('power'), function () { return { rp: rp }; });
  function loud() {
    var m = Model.pot(rp), set = rp / 1e4, mA = 8e3 / m.load;
    $('pot-out').textContent = set + ' (' + (rp < 1e3 ? rp + ' Ω' : rp / 1e3 + ' kΩ') + ')'; pot.setAttribute('aria-valuetext', 'setting ' + set); press($('pot-set'), set);
    $('pot-num').innerHTML = (m.pmax * 1e3).toPrecision(2) + '<small>mW</small>';
    $('pot-why').textContent = 'An 8 V peak would need ' + (Math.abs(mA - 25) < 0.5 ? mA.toPrecision(3) : mA.toPrecision(2)) * 1 + ' mA. ' + (m.by === 'current' ? 'The op-amp stops at 25 mA, so the current limit acts.' : 'That is below 25 mA, so the voltage limit acts.');
    power();
  }
  pot.addEventListener('input', function () { rp = +Math.pow(10, pot.value / 100).toPrecision(2); loud(); });
  $('pot-set').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { rp = b.dataset.v * 1e4; pot.value = 100 * Math.log10(rp); loud(); } });
  loud();

  document.querySelectorAll('[data-jump]').forEach(function (b) { b.addEventListener('click', function () { Deck.show(+b.dataset.jump); }); });
})();
