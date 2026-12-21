// life-wool-yarn 「양털에서 실로」 + 옷감 줄 앞쪽: 양털 더미 → 빗는 기계 → 통(가락) → 실 잣는 기계(꼬기) → [직기(loom.ts)] → 옷감 두루마리.
// 체험은 실이 꼬이는 모습을 아주 크게 키운 모형(짧은 섬유 20가닥)을 두고, 꼬임 슬라이더로 가닥들이 한 줄로 꼬이는 것을 보고
// 「당겨 보기」로 끊어지는 힘 눈금을 본다. 꼬임이 적으면 섬유가 미끄러져 빠지며 끊어진다. 꼬임 수·눈금은 모형 값이다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, type TagItem, boxPlinth, clamp01, lerp, light, smooth } from '../common';
import { EARLY, TEXT } from '../data';
import { Demo, Tweens, demoButton, ease, focusEarly, head, tail } from './ui';
import { box, cylV, cylX, cylZ, pipeCurve, rodBetween, sph } from './lib';

export const YARN_STATION: [number, number] = [-11.6, 7.7];
export const WZ = 5.4;
const DEMO_X = -11.6;
const DEMO_Z = 8.9;
const DEMO_Y = 0.98;
const YL = 1.7; // 확대 실 길이
const NF = 20;
const NSEG = 7;
const FL = 0.72; // 섬유 한 가닥 길이

export function buildYarn(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.yarn;
  const G = EARLY.tags;
  const S = c.statics;
  const root = c.kit.root;
  const cardCloth = c.P.get('lf:cardCloth', () => {
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 64;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#6c7580';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#b8c0c8';
    g.lineWidth = 2;
    for (let i = -64; i < 128; i += 8) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 64, 64);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.5 });
  });

  // ── 양털 더미(자루 + 보풀) ──
  const bx = -18.4;
  for (const [dz, dy] of [[-0.55, 0.0], [0.1, 0.0], [-0.2, 0.34]] as const) {
    box(S, c.M.sack, 0.95, 0.34, 0.6, bx, 0.17 + dy, WZ + dz);
    for (const sx of [-0.2, 0.2]) box(S, c.M.iron, 0.03, 0.35, 0.62, bx + sx, 0.17 + dy, WZ + dz);
  }
  for (let i = 0; i < 9; i++) {
    const a = rand(i) * 6.28;
    sph(S, c.M.woolRaw, 0.2 + rand(i + 9) * 0.13, bx + Math.cos(a) * 0.45 + 0.1, 0.95 + rand(i + 3) * 0.1, WZ + Math.sin(a) * 0.45 - 0.2, 10);
  }
  c.kit.collider.addBox(bx, WZ - 0.2, 0.55, 0.75);

  // ── 빗는 기계 ──
  const kx = -15.4;
  for (const sz of [-0.6, 0.6]) {
    box(S, c.M.paintGreen, 2.3, 1.15, 0.06, kx, 1.22, WZ + sz);
    for (const lx of [-1.05, 1.05]) box(S, c.M.iron, 0.1, 0.66, 0.1, kx + lx, 0.33, WZ + sz);
  }
  box(S, c.M.iron, 2.3, 0.08, 1.2, kx, 0.66, WZ); // 옆판 바깥면(z ±0.63)과 겹치지 않게 조금 좁게
  box(S, c.M.paintGreen, 0.3, 0.4, 0.4, kx + 1.35, 0.9, WZ - 0.1);
  box(S, c.M.woolRaw, 0.7, 0.06, 0.9, kx - 1.2, 1.05, WZ);
  box(S, c.M.wood, 0.7, 0.04, 1.0, kx - 1.2, 0.95, WZ);
  const drums: { m: THREE.Mesh; sp: number }[] = [];
  const addDrum = (x: number, y: number, r: number, sp: number): void => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.96, 28), cardCloth);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, WZ);
    root.add(m);
    drums.push({ m, sp });
  };
  addDrum(kx, 1.18, 0.42, 1.6);
  addDrum(kx - 0.88, 1.0, 0.14, -2.2);
  addDrum(kx + 0.78, 1.26, 0.2, -1.8);
  for (const a of [Math.PI * 0.62, Math.PI * 0.5, Math.PI * 0.38]) addDrum(kx + Math.cos(a) * 0.56, 1.18 + Math.sin(a) * 0.56, 0.1, 2.4);
  c.kit.collider.addBox(kx, WZ, 1.25, 0.72);
  // 통(빗은 털이 줄이 되어 담긴다)
  const cx = -13.6;
  cylV(S, c.M.steel, 0.25, 0.25, 0.6, cx, 0.3, WZ, 24, true);
  cylV(S, c.M.steel, 0.27, 0.27, 0.04, cx, 0.02, WZ, 24);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 8, 20), c.M.woolRaw);
  rope.rotation.x = Math.PI / 2;
  rope.position.set(cx, 0.6, WZ);
  S.add(rope);
  const woolDots = new FlowDots(pipeCurve([[kx - 1.2, 1.12, WZ], [kx - 0.7, 1.1, WZ], [kx, 1.68, WZ], [kx + 0.6, 1.62, WZ], [kx + 1.05, 1.1, WZ], [cx, 0.85, WZ]]), { count: 16, color: 0xf2ecde, size: 0.09, speed: 0.55 });
  root.add(woolDots);
  c.kit.collider.addCircle(cx, WZ, 0.35);

  // ── 실 잣는 기계(꼬기) ──
  const fx = -11.6;
  const NB = 8;
  const bxs = Array.from({ length: NB }, (_, i) => fx - 1.1 + (i * 2.2) / (NB - 1));
  for (const sz of [-0.5, 0.5]) for (const lx of [-1.35, 1.35]) box(S, c.M.iron, 0.1, 1.4, 0.1, fx + lx, 0.7, WZ + sz);
  box(S, c.M.iron, 2.9, 0.09, 1.1, fx, 0.72, WZ);
  box(S, c.M.paintGreen, 2.9, 0.07, 0.12, fx, 1.38, WZ - 0.5);
  box(S, c.M.paintGreen, 2.9, 0.07, 0.12, fx, 1.38, WZ + 0.5);
  box(S, c.M.paintGreen, 2.9, 0.1, 0.1, fx, 2.0, WZ - 0.5);
  for (const lx of [-1.35, 1.35]) box(S, c.M.iron, 0.07, 0.62, 0.07, fx + lx, 1.7, WZ - 0.5);
  box(S, c.M.paintRed, 0.5, 0.7, 0.7, fx + 1.75, 0.55, WZ);
  cylX(S, c.M.steel, 0.03, 2.6, fx, 1.52, WZ - 0.12, 10);
  cylX(S, c.M.steel, 0.03, 2.6, fx, 1.6, WZ - 0.04, 10);
  for (const bxx of bxs) {
    cylV(S, c.M.woolRaw, 0.075, 0.075, 0.2, bxx, 1.9, WZ - 0.5, 12); // 위쪽 통(가락 감긴 것)
    rodBetween(S, c.M.woolRaw, [bxx, 1.8, WZ - 0.5], [bxx, 1.56, WZ - 0.1], 0.008, 5);
    rodBetween(S, c.M.woolRaw, [bxx, 1.54, WZ - 0.08], [bxx, 0.98, WZ + 0.36], 0.007, 5);
    cylV(S, c.M.steel, 0.012, 0.012, 0.3, bxx, 0.9, WZ + 0.36, 6);
    cylV(S, c.M.woolRaw, 0.045, 0.045, 0.16, bxx, 0.84, WZ + 0.36, 10);
  }
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.012, 0.012), c.M.brass, NB);
  arms.frustumCulled = false;
  root.add(arms);
  c.kit.collider.addBox(fx + 0.2, WZ, 1.65, 0.65);

  // ── 두루마리 옷감 걸이 ──
  const rx = -3.7;
  for (const sz of [-0.55, 0.55]) box(S, c.M.wood, 0.08, 1.1, 0.08, rx, 0.55, WZ + sz);
  box(S, c.M.wood, 0.08, 0.06, 1.2, rx, 1.1, WZ);
  box(S, c.M.wood, 0.08, 0.06, 1.2, rx, 0.62, WZ);
  for (const [dy, mat] of [[0.86, c.M.clothRed], [0.38, c.M.clothBlue]] as const) {
    const roll = cylZ(S, mat, 0.2, 0.9, rx + 0.05, dy + 0.0, WZ, 24);
    void roll;
  }
  cylZ(S, c.M.clothGrey, 0.16, 0.9, rx + 0.05, 1.34, WZ, 24);
  for (const [dx, mat] of [[0.52, c.M.clothRed], [0.52 + 0.45, c.M.clothBlue]] as const) cylZ(S, mat, 0.2, 0.9, rx + dx, 0.2, WZ - 0.0, 24);
  c.kit.collider.addBox(rx + 0.4, WZ, 0.8, 0.7);

  // 실이 직기로 가는 길(낮은 홈통 + 흐르는 실 점)
  const trough = [[-10.1, 0.34, WZ], [-8.4, 0.34, WZ], [-8.4, 0.34, WZ - 1.05], [-7.5, 0.5, WZ - 1.05]] as [number, number, number][];
  for (let i = 0; i < trough.length - 1; i++) rodBetween(S, c.M.iron, trough[i]!, trough[i + 1]!, 0.04, 6);
  const yarnDots = new FlowDots(pipeCurve(trough), { count: 14, color: 0xb2483c, size: 0.08, speed: 0.55 });
  root.add(yarnDots);

  // ── 체험 큰 모형(받침 + 확대한 실) ──
  boxPlinth(c, DEMO_X, DEMO_Z, 1.3, 0.55, 0.9, true);
  box(S, c.M.caseGrey, 2.45, 0.05, 0.95, DEMO_X, 0.93, DEMO_Z);
  // 당기는 틀: 왼쪽 고정 집게, 오른쪽 움직이는 집게
  const x0 = DEMO_X - YL / 2;
  box(S, c.M.steel, 0.12, 0.3, 0.3, x0 - 0.1, DEMO_Y + 0.16, DEMO_Z);
  const clampR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.3), c.M.steel);
  root.add(clampR);
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 1), new THREE.MeshStandardMaterial({ color: 0xff7a3a }));
  ruler.position.set(DEMO_X + 1.0, DEMO_Y + 0.03, DEMO_Z - 0.25);
  root.add(ruler);
  box(S, c.M.caseGrey, 0.1, 0.02, 1.05, DEMO_X + 1.0, DEMO_Y + 0.015, DEMO_Z - 0.25 + 0.0);
  light(c, [DEMO_X + 0.5, 5.9, DEMO_Z - 2.5], [DEMO_X, DEMO_Y + 0.1, DEMO_Z], { intensity: 200, angle: 0.4, lens: 'warm', color: 0xffe9cf });
  // 섬유 가닥(구간 상자들)
  const segMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const segs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 0.02), segMat, NF * NSEG);
  segs.frustumCulled = false;
  root.add(segs);
  const wool = [0xf0e6d0, 0xe0cfa8, 0xcfb98a, 0xf7f1e4, 0xd8c39a];
  const fibers = Array.from({ length: NF }, (_, j) => ({
    s: rand(j * 3.3 + 1) * (YL - FL),
    phi: rand(j * 5.1 + 2) * 6.283,
    rt: 0.015 + Math.sqrt(rand(j * 7.7 + 3)) * 0.065,
    rl: 0.07 + rand(j * 9.3 + 4) * 0.12,
    ys: (rand(j * 11.1 + 5) - 0.5) * 0.06,
    col: wool[j % wool.length]!
  }));
  fibers.forEach((f, j) => {
    for (let k = 0; k < NSEG; k++) segs.setColorAt(j * NSEG + k, new THREE.Color(f.col));
  });
  if (segs.instanceColor) segs.instanceColor.needsUpdate = true;
  tags.push(
    { text: G.wool, pos: [bx, 1.35, WZ + 0.1], color: 0xe6dcc6 },
    { text: G.card, pos: [kx, 2.0, WZ + 0.7], color: 0x9aa7b4 },
    { text: G.spin, pos: [fx, 2.45, WZ + 0.2], color: 0x6fae8a },
    { text: G.yarnDemo, pos: [DEMO_X, DEMO_Y - 0.5, DEMO_Z + 0.75], pitch: 0.55, color: 0xe6dcc6 },
    { text: G.yarnPull, pos: [DEMO_X + 1.0, DEMO_Y + 0.28, DEMO_Z + 0.5], color: 0xff9a4a },
    { text: G.cloth, pos: [rx + 0.3, 1.75, WZ + 0.05], color: 0xc0676a },
    { text: T.fiber, pos: [DEMO_X - 0.65, DEMO_Y + 0.55, DEMO_Z + 0.3], color: 0xe0cfa8 },
    { text: TEXT.scale.model, pos: [DEMO_X, DEMO_Y - 0.78, DEMO_Z + 0.78], pitch: 0.55, color: 0x8a9aa0 }
  );
  light(c, [-15.6, 5.8, WZ + 3.4], [-15.6, 1.2, WZ], { intensity: 210, angle: 0.5, lens: 'warm', color: 0xffe2b8 });
  light(c, [-11.4, 5.8, WZ + 3.4], [-11.4, 1.3, WZ], { intensity: 210, angle: 0.5, lens: 'warm', color: 0xffe2b8 });

  // ── 상태 ──
  const tw = new Tweens();
  const demo = new Demo();
  let twist = 0.1; // 0~1
  let ext = 0; // 당긴 길이
  let gap = 0; // 끊어진 틈
  let broke = false;
  let force = 0;
  let inExp = false;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mForce: { set(k: number, text?: string): void } | null = null;
  let mFeel: { set(k: number, text?: string): void } | null = null;
  let sTwist: { set(v: number): void } | null = null;
  const strength = (k: number): number => 0.12 + 0.88 * smooth(0.1, 0.6, k);
  const slips = (k: number): boolean => k < 0.35;
  const setCard = (k: readonly string[], big: string): void => card?.set(big, k[0]!, k[1]);
  const refresh = (): void => {
    mFeel?.set(twist, twist < 0.2 ? T.feelTexts[0]! : twist < 0.65 ? T.feelTexts[1]! : twist < 0.85 ? T.feelTexts[2]! : T.feelTexts[3]!);
    mForce?.set(force, force < 0.01 ? '' : force < 0.25 ? T.forceTexts[0]! : force < 0.5 ? T.forceTexts[1]! : force < 0.8 ? T.forceTexts[2]! : T.forceTexts[3]!);
  };
  const adviceCard = (): void => (twist < 0.35 ? setCard(T.cardLow, '○') : twist < 0.85 ? setCard(T.cardGood, '✓') : setCard(T.cardHigh, '○'));
  const setTwist = (k: number): void => {
    twist = k;
    sTwist?.set(Math.round(k * 100));
    ext = 0;
    gap = 0;
    broke = false;
    force = 0;
    refresh();
    adviceCard();
  };
  const doPull = (): void => {
    if (tw.busy) return;
    broke = false;
    gap = 0;
    ext = 0;
    force = 0;
    const slip = slips(twist);
    const F = strength(twist);
    tw.add(
      2.6,
      (k) => {
        const e = ease(k);
        if (slip) {
          force = Math.min(F, e * F * 1.5);
          if (k > 0.55) {
            broke = true;
            gap = (k - 0.55) / 0.45 * 0.32;
            force = F * (1 - smooth(0.55, 0.85, k) * 0.7);
          } else ext = e * 0.05;
        } else {
          force = e * F;
          ext = e * 0.06;
        }
        refresh();
      },
      () => {
        setCard(slip ? T.slipped : T.held, slip ? '✕' : '✓');
      }
    );
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      inExp = true;
      sTwist = x.panel.slider({ label: T.twist, min: 0, max: 100, step: 1, value: Math.round(twist * 100), ends: T.twistEnds, format: () => '', onInput: (v) => (demo.stop(), tw.clear(), setTwist(v / 100)) });
      x.panel.button(T.pull, () => (demo.stop(), doPull()), true);
      demoButton(x, () =>
        demo.start([
          [0, () => (tw.clear(), setTwist(0.05))],
          [1.2, () => doPull()],
          [5.2, () => (tw.clear(), setTwist(0.6))],
          [6.6, () => doPull()],
          [10.6, () => (tw.clear(), setTwist(0.95))]
        ])
      );
      mForce = x.panel.meter(T.meterForce);
      mFeel = x.panel.meter(T.meterFeel);
      card = x.panel.card();
      x.panel.text([TEXT.scale.model], 'mk-exp-note');
      tail(x, T);
      setTwist(twist);
      focusEarly(x, { pos: [DEMO_X + 0.6, DEMO_Y + 1.6, DEMO_Z + 2.0], target: [DEMO_X, DEMO_Y + 0.1, DEMO_Z] }, [DEMO_X, DEMO_Y + 0.1, DEMO_Z]);
      x.setOrbitLimits(1.4, 5);
    },
    update() {},
    exit() {
      demo.stop();
      tw.clear();
      inExp = false;
      card = mForce = mFeel = sTwist = null;
      twist = 0.1;
      ext = gap = force = 0;
      broke = false;
    }
  };
  c.kit.station({ id: 'life-wool-yarn', title: T.title, pos: YARN_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: 1.9, desc: T.desc, experience: exp });
  void inExp;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const ex = new THREE.Vector3(1, 0, 0);
  const one = new THREE.Vector3(1, 1, 1);
  let tt = 0;
  // 섬유 위치(축 위치 p → 3D). 꼬임이 크면 반지름이 줄고 나선이 촘촘해진다
  const fiberPoint = (j: number, p: number, out: THREE.Vector3): void => {
    const f = fibers[j]!;
    const tk = smooth(0.0, 0.5, twist);
    const rho = lerp(f.rl, f.rt, tk);
    const turns = twist * 9; // 1 m 당 감김 수(모형)
    const th = f.phi + Math.PI * 2 * turns * p;
    // 늘어짐: 오른쪽 집게가 끌고 간다
    let dxs = 0;
    if (broke) dxs = gap * smooth(YL * 0.5 - 0.32, YL * 0.5 + 0.32, p);
    else dxs = ext * (p / YL);
    const sag = twist < 0.12 ? f.ys * 2 : 0;
    out.set(DEMO_X - YL / 2 + p + dxs, DEMO_Y + 0.16 + Math.cos(th) * rho + sag, DEMO_Z + Math.sin(th) * rho);
  };
  return {
    update(dt) {
      tt += dt;
      demo.update(dt);
      tw.update(dt);
      drums.forEach((d) => (d.m.rotation.y = tt * d.sp));
      woolDots.update(dt);
      yarnDots.update(dt);
      for (let i = 0; i < NB; i++) {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), tt * 14 + i);
        m4.compose(pA.set(bxs[i]!, 1.04, WZ + 0.36), q, one);
        arms.setMatrixAt(i, m4);
      }
      arms.instanceMatrix.needsUpdate = true;
      // 확대 실
      for (let j = 0; j < NF; j++) {
        const f = fibers[j]!;
        for (let k = 0; k < NSEG; k++) {
          const p0 = f.s + (k / NSEG) * FL;
          const p1 = f.s + ((k + 1) / NSEG) * FL;
          fiberPoint(j, p0, pA);
          fiberPoint(j, p1, pB);
          mid.addVectors(pA, pB).multiplyScalar(0.5);
          dir.subVectors(pB, pA);
          const len = dir.length();
          q.setFromUnitVectors(ex, dir.normalize());
          m4.compose(mid, q, sc.set(len * 1.06, 1, 1));
          segs.setMatrixAt(j * NSEG + k, m4);
        }
      }
      segs.instanceMatrix.needsUpdate = true;
      // 집게와 눈금
      clampR.position.set(DEMO_X + YL / 2 + 0.1 + ext + (broke ? gap : 0), DEMO_Y + 0.16, DEMO_Z);
      ruler.scale.set(1, 1 + force * 12, 1);
      ruler.scale.z = 0.01 + force * 0.8;
      ruler.position.z = DEMO_Z - 0.25 + (0.01 + force * 0.8) / 2 - 0.4;
      (ruler.material as THREE.MeshStandardMaterial).color.setHex(force < 0.35 ? 0xff7a3a : force < 0.7 ? 0xe2c93a : 0x4fcf6a);
      void clamp01;
    }
  };
}

function rand(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

void mergeStatic;
