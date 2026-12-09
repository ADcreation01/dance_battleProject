"use client";

let context: AudioContext | undefined;

/** A short vibration and beep: one rising tone for valid, a low double buzz for a red result. */
export function signal(kind: "ok" | "bad") {
  navigator.vibrate?.(kind === "ok" ? 60 : [120, 60, 120]);
  try {
    context ??= new AudioContext();
    const now = context.currentTime;
    const tones =
      kind === "ok"
        ? [[880, 0, 0.12]]
        : [
            [220, 0, 0.14],
            [220, 0.2, 0.14],
          ];
    for (const [hz, delay, length] of tones) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.frequency.value = hz!;
      gain.gain.setValueAtTime(0.18, now + delay!);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay! + length!);
      osc.connect(gain).connect(context.destination);
      osc.start(now + delay!);
      osc.stop(now + delay! + length! + 0.02);
    }
  } catch {
    // No audio on this device or it was not allowed yet.
  }
}
