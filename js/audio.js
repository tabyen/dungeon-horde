export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let noiseBuf = null;
  let voices = 0;
  const masterLevel = 0.5;
  const maxVoices = 10;
  const last = { hit: 0, shoot: 0, gem: 0 };

  function allow(kind, gapMs) {
    const now = performance.now();
    if (now - last[kind] < gapMs) return false;
    last[kind] = now;
    return true;
  }

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = masterLevel;
    master.connect(ctx.destination);
  }

  function setMaster(level) {
    if (!master || !ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(level, t);
  }

  function whenRunning(fn) {
    ensure();
    if (!ctx || muted) return;
    const run = () => {
      if (!ctx || muted || ctx.state === "closed") return;
      try {
        fn();
      } catch (err) {
        console.warn("audio", err);
      }
    };
    if (ctx.state === "running") run();
    else ctx.resume().then(run).catch(() => {});
  }

  function beep(freq, dur, type = "square", vol = 0.4, slide = 0) {
    if (voices >= maxVoices) return;
    voices += 1;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = Math.max(40, freq);
    const end = Math.max(40, freq + slide);
    osc.type = type;
    osc.frequency.setValueAtTime(start, t);
    if (slide) osc.frequency.linearRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(Math.max(0.0001, vol), t);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.onended = () => {
      voices = Math.max(0, voices - 1);
    };
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.2) {
    if (voices >= maxVoices) return;
    if (!noiseBuf) {
      const n = Math.max(1, Math.floor(ctx.sampleRate * 0.2));
      noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    }
    voices += 1;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.onended = () => {
      voices = Math.max(0, voices - 1);
    };
    src.start(t);
    src.stop(t + dur);
  }

  function chime() {
    whenRunning(() => {
      beep(523, 0.12, "square", 0.28, 0);
      setTimeout(() => whenRunning(() => beep(784, 0.18, "square", 0.24, 0)), 90);
    });
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
    },
    suspend() {
      if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
    },
    resume() {
      if (ctx && !muted && ctx.state === "suspended") ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      whenRunning(() => setMaster(muted ? 0 : masterLevel));
      if (!muted) chime();
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      if (!allow("shoot", 50)) return;
      whenRunning(() => beep(520, 0.06, "square", 0.22, -220));
    },
    hit() {
      if (!allow("hit", 45)) return;
      whenRunning(() => {
        beep(180, 0.08, "sawtooth", 0.28, -80);
        noise(0.05, 0.2);
      });
    },
    gem() {
      if (!allow("gem", 40)) return;
      whenRunning(() => beep(880, 0.08, "sine", 0.22, 200));
    },
    hurt() {
      whenRunning(() => {
        beep(140, 0.18, "sawtooth", 0.4, -90);
        noise(0.12, 0.28);
      });
    },
    level() {
      whenRunning(() => {
        beep(440, 0.1, "square", 0.26, 0);
        setTimeout(() => whenRunning(() => beep(554, 0.1, "square", 0.26, 0)), 80);
        setTimeout(() => whenRunning(() => beep(659, 0.18, "square", 0.28, 0)), 160);
      });
    },
    bash() {
      whenRunning(() => {
        noise(0.16, 0.33);
        beep(155, 0.25, "triangle", 0.65, -100);
        beep(810, 0.18, "sine", 0.16, -250);
      });
    },
    thunder() {
      whenRunning(() => {
        noise(0.19, 0.46);
        beep(125, 0.48, "triangle", 0.62, -80);
        beep(410, 0.07, "sawtooth", 0.12, -310);
      });
    },
    frost() {
      whenRunning(() => {
        beep(1175, 0.35, "sine", 0.21, -790);
        beep(1760, 0.48, "triangle", 0.12, -910);
        noise(0.2, 0.16);
      });
    },
    footfall() {
      whenRunning(() => {
        beep(104, 0.27, "triangle", 0.7, -64);
        noise(0.09, 0.16);
      });
    },
    death() {
      whenRunning(() => {
        beep(220, 0.4, "sawtooth", 0.4, -160);
        setTimeout(() => whenRunning(() => beep(110, 0.5, "triangle", 0.32, -40)), 180);
      });
    },
    pickup() {
      whenRunning(() => beep(660, 0.12, "sine", 0.26, 120));
    },
    descend() {
      whenRunning(() => {
        beep(196, 0.2, "triangle", 0.32, -60);
        setTimeout(() => whenRunning(() => beep(147, 0.3, "triangle", 0.28, -40)), 160);
      });
    },
  };
}
