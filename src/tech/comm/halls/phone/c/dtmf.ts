// 누름 단추 전화의 두 소리 내기(WebAudio). 공용 kit/audio.ts 에는 임의 높이의 소리 함수가 없어 여기서 따로 내되,
// 소리 끔 설정(muskSoundOn)을 그대로 따른다 — 꺼져 있으면 소리 없이 false 를 돌려줘 막대·물결로만 보이게 한다.

import { muskSoundOn } from '../../../../../musk/kit/audio';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let live: { stop(): void }[] = [];

function ac(): AudioContext | null {
  if (!muskSoundOn() || typeof window === 'undefined') return null;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.6;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** 소리가 켜져 있고 낼 수 있는가 */
export function canPlay(): boolean {
  return muskSoundOn();
}

/** 높이(Hz)들을 함께 sec 초 낸다. 소리를 못 내면 false */
export function playTones(freqs: number[], sec = 0.55): boolean {
  const c = ac();
  if (!c || !master) return false;
  stopTones();
  const t = c.currentTime;
  const per = 0.17 / Math.max(1, freqs.length);
  for (const f of freqs) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(per, t + 0.02);
    g.gain.setValueAtTime(per, t + sec - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + sec + 0.05);
    live.push({
      stop(): void {
        try {
          g.gain.cancelScheduledValues(c.currentTime);
          g.gain.setValueAtTime(0.0001, c.currentTime);
          o.stop();
        } catch {
          /* 이미 끝남 */
        }
      }
    });
  }
  return true;
}

export function stopTones(): void {
  for (const l of live) l.stop();
  live = [];
}
