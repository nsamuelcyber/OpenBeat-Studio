// This file is loaded verbatim as an AudioWorklet module, including in the
// single-file build. The processor has no DOM, network or module dependencies.
export class LivePitch {
  constructor(rate, config) {
    this.rate = rate;
    this.ring = new Float32Array(1 << 15);
    this.mask = this.ring.length - 1;
    this.cursor = 0;
    this.latency = Math.round(rate * 0.022);
    this.delay = this.latency;
    this.stride = Math.max(1, Math.floor(rate / 8000));
    this.hop = Math.round(rate * 0.006);
    const sr = rate / this.stride;
    this.win = Math.round(0.024 * sr);
    this.low = Math.floor(sr / 1050);
    this.high = Math.ceil(sr / 70);
    this.analysis = new Float32Array(this.win + this.high + 2);
    this.score = new Float32Array(this.high + 2);
    this.fade = Math.round(rate * 0.003);
    this.shift = 0;
    this.fadeLeft = 0;
    this.target = 0;
    this.hz = 0;
    this.level = 0;
    this.configure(config);
  }
  configure({ allowed, amount, speed }) {
    this.allowed = allowed;
    this.amount = amount / 100;
    this.smoothing = speed ? 1 - Math.exp(-6 / speed) : 1;
  }
  analyse() {
    const { ring, mask, cursor, stride, analysis, score, win, low, high } =
      this;
    let energy = 0;
    for (let i = 0; i < analysis.length; i++) {
      let v = 0;
      for (let j = 0; j < stride; j++)
        v += ring[(cursor - 1 - i * stride - j) & mask];
      analysis[i] = v / stride;
      if (i < win) energy += analysis[i] ** 2;
    }
    this.level = Math.sqrt(energy / win);
    if (this.level < 0.003) return 0;
    let peak = 0;
    for (let lag = low - 1; lag <= high + 1; lag++) {
      let corr = 0,
        sum = energy;
      for (let i = 0; i < win; i++) {
        const v = analysis[i + lag];
        corr += v * analysis[i];
        sum += v * v;
      }
      score[lag] = (2 * corr) / sum;
      if (lag >= low && lag <= high) peak = Math.max(peak, score[lag]);
    }
    for (let i = low; i <= high; i++) {
      const a = score[i - 1],
        b = score[i],
        c = score[i + 1];
      if (b > a && b >= c && b >= Math.max(0.72, 0.91 * peak))
        return this.rate / stride / (i + (0.5 * (a - c)) / (a - 2 * b + c));
    }
    return 0;
  }
  update() {
    this.hz = this.analyse();
    if (!this.hz) {
      this.target = 0;
      this.shift = 0;
      return;
    }
    const note = 69 + 12 * Math.log2(this.hz / 440);
    let best = Infinity,
      chosen = 0;
    for (let k = Math.floor(note) - 12; k <= note + 12; k++) {
      if (!this.allowed.includes(k % 12)) continue;
      // Small hysteresis keeps vibrato near a boundary from switching every block.
      const distance = Math.abs(k - note) - (k === this.target ? 0.09 : 0);
      if (distance < best) {
        best = distance;
        chosen = k;
      }
    }
    this.target = chosen;
    const delta = (chosen - note) * this.amount;
    this.shift += (Math.pow(2, delta / 12) - 1 - this.shift) * this.smoothing;
  }
  read(delay) {
    const at = this.cursor - delay,
      i = Math.floor(at),
      a = this.ring[i & this.mask];
    return a + (this.ring[(i + 1) & this.mask] - a) * (at - i);
  }
  process(input, output) {
    for (let i = 0; i < output.length; i++) {
      this.ring[this.cursor & this.mask] = input?.[i] ?? 0;
      if (this.cursor % this.hop === 0) this.update();
      this.delay -= this.shift;
      // Keep the read head close to a fixed delay. When it drifts, splice in a
      // second head one detected period away, so voiced cycles stay in phase.
      if (!this.fadeLeft) {
        const drift = this.delay - this.latency;
        const period = this.hz ? this.rate / this.hz : 0;
        if (
          (period && Math.abs(drift) > period * 0.6) ||
          (!period && Math.abs(drift) > 1)
        ) {
          this.oldDelay = this.delay;
          this.delay = period
            ? this.delay - Math.sign(drift) * period
            : this.latency;
          this.fadeLeft = this.fade;
        }
      }
      let value = this.read(this.delay);
      if (this.fadeLeft) {
        const w = this.fadeLeft / this.fade;
        value += w * (this.read(this.oldDelay) - value);
        this.oldDelay -= this.shift;
        this.fadeLeft--;
      }
      output[i] = value;
      this.cursor++;
    }
  }
}

if (typeof AudioWorkletProcessor !== "undefined") {
  class Monitor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      this.tuner = new LivePitch(sampleRate, options.processorOptions);
      this.active = true;
      this.last = 0;
      this.port.onmessage = ({ data }) => {
        if (data.stop) this.active = false;
        else this.tuner.configure(data);
      };
    }
    process(inputs, outputs) {
      if (!this.active) return false;
      const t = this.tuner;
      t.process(inputs[0][0], outputs[0][0]);
      if (t.cursor - this.last > sampleRate * 0.07) {
        this.last = t.cursor;
        this.port.postMessage({ hz: t.hz, target: t.target, level: t.level });
      }
      return true;
    }
  }
  registerProcessor("openbeat-live", Monitor);
}
