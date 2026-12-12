import { Vector3 } from "three";
import { camera } from "./world";

let context: AudioContext, master: GainNode, noise: AudioBuffer;
export let muted = localStorage.sound === "off";
export function enable() {
  if (context) {
    void context.resume();
    return;
  }
  const ctx = (context = new AudioContext());
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.37;
  const limit = ctx.createDynamicsCompressor();
  limit.connect(ctx.destination);
  master.connect(limit);
  const reverb = ctx.createConvolver();
  const impulse = ctx.createBuffer(2, ctx.sampleRate * 0.68, ctx.sampleRate);
  for (let i = 0; i < 2; i++) {
    const samples = impulse.getChannelData(i);
    for (let j = 0; j < samples.length; j++)
      samples[j] = (Math.random() * 2 - 1) * (1 - j / samples.length) ** 6;
  }
  reverb.buffer = impulse;
  const send = ctx.createGain();
  send.gain.value = 0.23;
  master.connect(send).connect(reverb).connect(limit);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
export function toggle() {
  muted = !muted;
  localStorage.sound = muted ? "off" : "on";
  if (master) master.gain.value = muted ? 0 : 0.37;
}
type Cue =
  | "shot"
  | "step"
  | "ping"
  | "click"
  | "hiss"
  | "bounce"
  | "case"
  | "tag";
export function play(cue: Cue, i = 0, where?: Vector3) {
  if (!context || muted) return;
  const ctx = context;
  const pan = ctx.createStereoPanner();
  let volume = 1;
  if (where) {
    const diff = where
      .clone()
      .sub(camera.position)
      .applyQuaternion(camera.quaternion.clone().invert());
    volume = 4 / (4 + diff.length());
    pan.pan.value = diff.normalize().x;
  }
  pan.connect(master);
  function sound(
    hz: number,
    level: number,
    length: number,
    delay = 0,
    tone = false,
  ) {
    const start = ctx.currentTime + delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level * volume, start + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(pan);
    if (tone) {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(hz, start);
      osc.frequency.exponentialRampToValueAtTime(
        hz * (hz > 600 ? 0.96 : 0.31),
        start + length,
      );
      osc.connect(gain);
      osc.start(start);
      osc.stop(start + length);
    } else {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = hz;
      src.connect(filter).connect(gain);
      src.start(start, Math.random() * 0.38);
      src.stop(start + length);
    }
  }
  switch (cue) {
    case "shot": {
      const level = [1, 0.37, 1.4, 0.9][i];
      sound([175, 240, 110, 202][i], level, 0.32, 0, true);
      sound([2100, 870, 1650, 2900][i], 3 * level, [0.33, 0.18, 0.61, 0.27][i]);
      sound(5400, 0.67, 0.09, 0.013);
      sound(470, 0.62, 0.48, 0.047);
      break;
    }
    case "step":
      sound([960, 530, 2270][i], 0.38, 0.18);
      sound(117, 0.2, 0.14, 0, true);
      break;
    case "ping":
      sound(1570, 0.52, 0.36, 0, true);
      sound(2600, 0.22, 0.28, 0.021, true);
      break;
    case "tag":
      sound(1410, 0.6, 0.16);
      break;
    case "case":
      sound(3880, 0.12, 0.13, 0, true);
      sound(2400, 0.1, 0.12, 0.056, true);
      break;
    case "click":
      sound(3100, 0.92, 0.12);
      sound(1320, 0.94, 0.16, 0.092);
      break;
    case "hiss":
      sound(1560, 0.9, 1.6);
      sound(3300, 0.32, 1.8, 0.4);
      break;
    case "bounce":
      sound(310, 0.45, 0.19, 0, true);
      sound(2370, 0.63, 0.13);
      break;
  }
}
