// 「요즘 기계 100」 소리(Web Audio) — 소리가 본질인 모델(스피커·오르골·트럼펫)이 실제 높이의 소리를 낸다.
// 모델은 update 안에서 mdPluck / MdTone.set 만 부른다. 켜고 끄기·저장·브라우저의 자동 재생 제한은 여기서 맡는다.
// 이어지는 소리(MdTone)는 set 이 약 0.3초 동안 다시 불리지 않으면 스스로 잦아든다
// — 일시정지, 다른 번호로 가기, 탭 숨김처럼 update 가 멈추는 모든 경우에 따로 끌 필요가 없다.

const KEY = 'mech3d-md100-sound-v1';
const VOLUME = 0.8;

function readOn(): boolean {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

let on = readOn();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bus: AudioNode | null = null;
let waiting = false;

/** 사용자가 화면을 한 번이라도 눌렀는가(그 전에는 브라우저가 소리를 막는다) */
function activated(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return ua ? ua.hasBeenActive : true;
}

function waitForGesture(): void {
  if (waiting || typeof window === 'undefined') return;
  waiting = true;
  const go = (): void => {
    waiting = false;
    window.removeEventListener('pointerdown', go, true);
    window.removeEventListener('keydown', go, true);
    if (on) ready();
  };
  window.addEventListener('pointerdown', go, true);
  window.addEventListener('keydown', go, true);
}

/** 소리를 낼 수 있으면 AudioContext 를 돌려준다(꺼져 있거나 아직 막혀 있으면 null) */
function ready(): AudioContext | null {
  if (!on || typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      if (!activated()) {
        waitForGesture();
        return null;
      }
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 5;
      master = ctx.createGain();
      master.gain.value = VOLUME;
      comp.connect(master).connect(ctx.destination);
      bus = comp;
    }
    if (ctx.state !== 'running') {
      // 다시 켜지는 데 한두 프레임 걸린다 — 그동안은 소리를 건너뛴다
      void ctx.resume().catch(() => undefined);
      waitForGesture();
      return null;
    }
    return ctx;
  } catch {
    return null;
  }
}

export function mdSoundOn(): boolean {
  return on;
}

/** 소리 단추 — 누르는 동작 안에서 부르므로 여기서 소리를 연다 */
export function setMdSoundOn(v: boolean): void {
  on = v;
  try {
    localStorage.setItem(KEY, v ? 'on' : 'off');
  } catch {
    /* 저장하지 못해도 이번 화면에서는 동작한다 */
  }
  if (v) ready();
  if (ctx && master) master.gain.setTargetAtTime(v ? VOLUME : 0, ctx.currentTime, 0.03);
}

/** 쇠 빗살 하나를 튕긴 소리: 맑은 기본음이 길게 남고, 튕기는 순간의 높은 「팅」이 짧게 섞인다 */
export function mdPluck(freq: number, vel = 1): void {
  const c = ready();
  if (!c || !bus) return;
  const t0 = c.currentTime;
  // [기본음의 몇 배, 크기, 잦아드는 시간(초)] — 한쪽 끝이 잡힌 막대의 둘째 떨림은 기본음의 약 6.27배
  const parts: [number, number, number][] = [
    [1, 0.3, 1.5],
    [2, 0.035, 0.5],
    [6.27, 0.05, 0.14]
  ];
  for (const [mul, amp, dur] of parts) {
    const f = freq * mul;
    if (f > 15000) continue;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(amp * vel, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(bus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }
}

/** 이어지는 소리 하나. kind 'sine' = 맑은 소리(스피커), 'brass' = 금관 악기 같은 소리 */
export class MdTone {
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private lp: BiquadFilterNode | null = null;

  constructor(private readonly kind: 'sine' | 'brass') {}

  /** 매 프레임 부른다. freq Hz, level 0~1 */
  set(freq: number, level: number): void {
    const c = ready();
    if (!c || !bus) return;
    if (!this.osc || !this.gain) {
      if (level <= 0) return;
      const osc = c.createOscillator();
      const gain = c.createGain();
      gain.gain.value = 0;
      osc.frequency.value = freq;
      if (this.kind === 'brass') {
        osc.type = 'sawtooth';
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.2;
        lp.frequency.value = 1200;
        osc.connect(lp).connect(gain).connect(bus);
        this.lp = lp;
      } else {
        osc.type = 'sine';
        osc.connect(gain).connect(bus);
      }
      osc.start();
      this.osc = osc;
      this.gain = gain;
    }
    const t = c.currentTime;
    const lv = Math.max(0, Math.min(1, level));
    this.osc.frequency.setTargetAtTime(Math.max(20, freq), t, 0.012);
    // 세게 불수록 밝은 소리
    if (this.lp) this.lp.frequency.setTargetAtTime(Math.min(6000, freq * (2.5 + 4 * lv)), t, 0.03);
    const p = this.gain.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(lv * (this.kind === 'brass' ? 0.3 : 0.25), t, 0.025);
    p.setTargetAtTime(0, t + 0.3, 0.06); // 다시 불리지 않으면 스스로 잦아든다
  }

  dispose(): void {
    const osc = this.osc;
    const gain = this.gain;
    this.osc = null;
    this.gain = null;
    this.lp = null;
    if (!osc || !gain || !ctx) return;
    try {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, 0.03);
      osc.stop(t + 0.3);
    } catch {
      /* 이미 멈춤 */
    }
  }
}

/** 소리 단추의 글(화면 언어별) */
export const SOUND_TEXT: Record<string, { label: string; on: string; off: string }> = {
  ko: { label: '소리', on: '소리 끄기', off: '소리 켜기' },
  en: { label: 'Sound', on: 'Turn sound off', off: 'Turn sound on' },
  zh: { label: '声音', on: '关闭声音', off: '打开声音' },
  ja: { label: '音', on: '音を消す', off: '音を出す' },
  hi: { label: 'ध्वनि', on: 'ध्वनि बंद करें', off: 'ध्वनि चालू करें' },
  ar: { label: 'الصوت', on: 'إيقاف الصوت', off: 'تشغيل الصوت' }
};

/** 소리 단추의 그림(스피커) */
export const SOUND_ICON =
  '<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/></svg>';
