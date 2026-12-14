// Tổng hợp âm thanh retro 8-bit bằng Web Audio API (không cần file ngoài)
(function (global) {
  class RetroAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    tone(freq, endFreq, duration, type = "square", volume = 0.08, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    }

    slash() {
      this.tone(520, 140, 0.09, "sawtooth", 0.07);
    }

    hit() {
      this.tone(240, 80, 0.08, "square", 0.09);
    }

    slimePop() {
      this.tone(300, 620, 0.09, "triangle", 0.1);
    }

    coin() {
      this.tone(987, 987, 0.06, "square", 0.06, 0);
      this.tone(1318, 1318, 0.12, "square", 0.06, 0.055);
    }

    heal() {
      this.tone(523, 659, 0.08, "triangle", 0.08, 0);
      this.tone(784, 1046, 0.14, "triangle", 0.08, 0.08);
    }

    dash() {
      this.tone(420, 180, 0.11, "triangle", 0.07);
    }

    hurt() {
      this.tone(180, 55, 0.18, "sawtooth", 0.11);
    }

    waveClear() {
      this.tone(523, 523, 0.08, "square", 0.07, 0);
      this.tone(659, 659, 0.08, "square", 0.07, 0.08);
      this.tone(784, 784, 0.08, "square", 0.07, 0.16);
      this.tone(1046, 1046, 0.2, "square", 0.08, 0.24);
    }

    gameOver() {
      this.tone(392, 349, 0.16, "sawtooth", 0.08, 0);
      this.tone(349, 293, 0.16, "sawtooth", 0.08, 0.16);
      this.tone(261, 130, 0.35, "sawtooth", 0.09, 0.32);
    }
  }

  global.SFX = new RetroAudio();
})(window);
