// Web Audio ringtone generator for incoming video calls.
// No external audio files are loaded, so the ringtone never fails because of a
// missing MP3. The sound is a classic two-burst telephone ring built from two
// carriers (440 Hz + 480 Hz) with a 20 Hz bell tremolo.

export function createRingtone() {
  let ctx = null;
  let master = null;
  let timer = null;
  let unlock = null;
  let started = false;
  let stopped = false;

  const scheduleCycle = () => {
    if (!ctx || stopped || ctx.state !== "running") return;
    const now = ctx.currentTime + 0.05;
    const rings = [now, now + 1.25];

    rings.forEach((start) => {
      try {
        const envelope = ctx.createGain();
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.exponentialRampToValueAtTime(0.2, start + 0.035);
        envelope.gain.setValueAtTime(0.2, start + 0.82);
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);

        const tremolo = ctx.createGain();
        tremolo.gain.setValueAtTime(0.55, start);

        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.type = "sine";
        lfo.frequency.setValueAtTime(20, start);
        lfoDepth.gain.setValueAtTime(0.35, start);
        lfo.connect(lfoDepth);
        lfoDepth.connect(tremolo.gain);

        envelope.connect(tremolo);
        tremolo.connect(master);

        [440, 480].forEach((frequency) => {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.setValueAtTime(frequency, start);
          osc.connect(envelope);
          osc.start(start);
          osc.stop(start + 0.92);
        });

        lfo.start(start);
        lfo.stop(start + 0.92);
      } catch {
        // A single failed burst should not stop the ringtone loop.
      }
    });
  };

  const ensureRunning = () => {
    if (!ctx || stopped || ctx.state === "closed") return;
    if (ctx.state === "running") {
      if (!started) {
        started = true;
        scheduleCycle();
      }
      return;
    }
    try {
      const resumed = ctx.resume();
      if (resumed?.then) {
        resumed
          .then(() => {
            if (!started && !stopped && ctx && ctx.state === "running") {
              started = true;
              scheduleCycle();
            }
          })
          .catch(() => {});
      }
    } catch {
      // Autoplay is still blocked; the unlock listener will retry.
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (unlock && typeof window !== "undefined") {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", unlock);
      unlock = null;
    }
    try {
      if (master && ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(0, ctx.currentTime);
      }
    } catch {
      // ignore
    }
    const closing = ctx;
    ctx = null;
    master = null;
    started = false;
    try {
      const result = closing?.close?.();
      if (result?.catch) result.catch(() => {});
    } catch {
      // ignore
    }
  };

  const start = () => {
    if (stopped || ctx || typeof window === "undefined") return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.setValueAtTime(0.9, ctx.currentTime);
      master.connect(ctx.destination);

      unlock = () => ensureRunning();
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock);
      window.addEventListener("touchstart", unlock, { passive: true });

      ensureRunning();
      timer = setInterval(() => {
        if (!ctx || stopped || ctx.state === "closed") return;
        if (!started) ensureRunning();
        else scheduleCycle();
      }, 3200);
    } catch {
      stop();
    }
  };

  return { start, stop };
}
