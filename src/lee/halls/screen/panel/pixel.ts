// screen-pixel-mix ★ 「화소 섞기 체험」(지금): 동쪽 벽 앞의 크게 키운 화소 벽(가로 22 × 세로 11 화소, 부화소는 손바닥보다 크다 — 인스턴스 하나).
// 멀리서는 그림(노을 바다)으로 보이고, 다가가면 빨강·초록·파랑 칸이 보인다: 눈이 세 빛을 섞어 느끼는 색을 덮개 판으로 보이고,
// 카메라가 벽에 가까워질수록 덮개가 옅어진다(눈이 칸을 따로 볼 수 있게 되는 것 — 거리만 바꾼다).
// 체험: 벽 전체가 학생이 고른 세 빛 밝기로 바뀐다. 목표 색 다섯(노랑·청록·자홍·흰색·하늘색), 쉬움(켤 칸 힌트)/보통, 확인 → 통과 또는 까닭.
// 어두운 모드에서 하얗게 날아가지 않게 빛을 받지 않는 재질(toneMapped 끔)에 최대 밝기 0.86.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { roundRect } from '../../../../musk/kit/text';
import { type Ctx, COOL, lectern, light, tagSheet, type TagItem } from '../common';
import { PANEL } from '../data';
import { Board, Demo, type Disp, clamp01, focusFit, head, smooth, tail, txt } from './util';

/** 벽 앞면 x, 가운데 z·y */
export const WALL_X = 22.45;
const WZ = -2.0;
const WY = 2.15;
const NX = 22;
const NY = 11;
const P = 0.27;
/** 콘솔(전시대) 자리 */
export const PIXEL_POS: [number, number] = [19.0, WZ];
/** 화소 벽 가장 밝은 값 — 어두운 모드에서는 낮춰 흰색이 번지지 않게 */
let MAXL = 0.86;
const BASE = [new THREE.Color(1, 0.13, 0.12), new THREE.Color(0.12, 1, 0.22), new THREE.Color(0.16, 0.36, 1)];
/** 목표 색(0~1, 네 칸 눈금) */
const TARGETS: [number, number, number][] = [
  [1, 1, 0],
  [0, 1, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0.5, 0.75, 1]
];

/** 그림: 노을 진 바다와 산, 해 */
function picture(i: number, j: number): [number, number, number] {
  // j: 0 = 맨 위
  const sea = j >= 7;
  // 산 능선(열마다 꼭대기 줄) — 왼쪽 큰 산, 가운데 낮은 산
  const RIDGE = [5, 4, 3, 3, 4, 4, 5, 6, 6, 5, 5, 6, 7, 7];
  const ridge = i < RIDGE.length ? RIDGE[i]! : 99;
  const dx = i - 16.5;
  const dy = j - 3.6;
  if (!sea && dx * dx + dy * dy < 3.3) return [1, 0.9, 0.42];
  if (!sea && dx * dx + dy * dy < 6.2) return [1, 0.62, 0.3];
  if (!sea && j >= ridge) return j === ridge ? [0.2, 0.42, 0.22] : [0.1, 0.28, 0.15];
  if (sea) {
    if (Math.abs(i - 16.5) <= 1.6 - (j - 7) * 0.25 && (i + j) % 2 === 0) return [1, 0.7, 0.32];
    const d = (j - 7) / 3;
    return [0.06, 0.26 - d * 0.1, 0.58 - d * 0.2];
  }
  const t = j / 6.5;
  return [0.14 + 0.86 * t, 0.16 + 0.42 * t, 0.5 - 0.22 * t];
}

export function buildPixel(c: Ctx): Disp {
  MAXL = c.bright ? 0.86 : 0.62;
  const T = PANEL.pixelMix;
  const W = NX * P;
  const H = NY * P;
  // 뒤판·틀(정적)
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, H + 0.5, W + 0.5), c.M.caseBlack);
  back.position.set(WALL_X + 0.12, WY, WZ);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, W + 0.56), c.M.glow);
  top.position.set(WALL_X + 0.1, WY + H / 2 + 0.27, WZ);
  const bot = top.clone();
  bot.position.y = WY - H / 2 - 0.27;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.5, WY - H / 2 - 0.25, W + 0.5), c.M.plinth);
  plinth.position.set(WALL_X + 0.15, (WY - H / 2 - 0.25) / 2, WZ);
  c.statics.add(back, top, bot, plinth);
  c.kit.collider.addBox(WALL_X + 0.15, WZ, 0.32, W / 2 + 0.3);
  c.kit.collider.addBox(WALL_X - 0.06, WZ + W / 2 + 0.95, 0.12, 0.6);
  lectern(c, PIXEL_POS[0], PIXEL_POS[1], -Math.PI / 2);
  light(c, [WALL_X - 4.5, 6.0, WZ - 1.8], [WALL_X, 1.0, WZ - 1.5], { color: COOL, intensity: 70, angle: 0.5, lens: 'cool' });
  light(c, [PIXEL_POS[0] - 0.5, 6.0, PIXEL_POS[1] + 1.2], [PIXEL_POS[0], 0.9, PIXEL_POS[1]], { color: COOL, intensity: 110, angle: 0.35, lens: 'cool' });

  const g = new THREE.Group();
  g.name = 'screen-pixel-mix';
  // 물체 좌표 = 콘솔 자리 기준. 벽은 그 동쪽
  const ox = WALL_X - PIXEL_POS[0];

  // 부화소(인스턴스)
  const subGeo = new THREE.BoxGeometry(0.03, P - 0.035, P / 3 - 0.012);
  const subs = new THREE.InstancedMesh(subGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NX * NY * 3);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      for (let k = 0; k < 3; k++) {
        const z = -W / 2 + i * P + (k + 0.5) * (P / 3);
        const y = WY + H / 2 - (j + 0.5) * P;
        subs.setMatrixAt(n++, m4.makeTranslation(ox - 0.015, y, z));
      }
    }
  }
  subs.instanceMatrix.needsUpdate = true;
  g.add(subs);

  // 「눈에 보이는 색」 덮개(화소 하나 = 한 텍셀)
  const data = new Uint8Array(NX * NY * 4);
  const dtex = new THREE.DataTexture(data, NX, NY, THREE.RGBAFormat);
  dtex.magFilter = THREE.NearestFilter;
  dtex.minFilter = THREE.NearestFilter;
  dtex.colorSpace = THREE.SRGBColorSpace;
  const mixMat = new THREE.MeshBasicMaterial({ map: dtex, transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
  const mix = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mixMat);
  mix.rotation.y = -Math.PI / 2;
  mix.position.set(ox - 0.045, WY, 0);
  mix.renderOrder = 2;
  g.add(mix);

  // 견본 판(벽 남쪽 끝 옆, 서쪽을 봄): 목표 색 · 만든 색 · 통과 표시
  const S = {
    mode: 0, // 0 그림, 1 과제
    blend: 0,
    rgb: [0, 0, 0] as [number, number, number],
    target: 0,
    level: 0,
    done: [false, false, false, false, false],
    camK: 1
  };
  const css = (r: number, gg: number, b: number): string => `rgb(${Math.round(r * MAXL * 255)},${Math.round(gg * MAXL * 255)},${Math.round(b * MAXL * 255)})`;
  const swatch = new Board(600, 900, 1.1, 1.65, (cg, w, h) => {
    cg.fillStyle = '#0d1420';
    roundRect(cg, 0, 0, w, h, 24);
    cg.fill();
    const tg = TARGETS[S.target]!;
    txt(cg, T.swTarget, 40, 70, 40, '#cfe0f5', 'left', 900);
    txt(cg, T.targets[S.target]!, w - 40, 70, 40, '#ffffff', 'right', 900);
    cg.fillStyle = css(...tg);
    roundRect(cg, 40, 92, w - 80, 250, 18);
    cg.fill();
    txt(cg, T.swMade, 40, 410, 40, '#cfe0f5', 'left', 900);
    cg.fillStyle = css(...S.rgb);
    roundRect(cg, 40, 432, w - 80, 250, 18);
    cg.fill();
    cg.strokeStyle = '#3a4a62';
    cg.lineWidth = 4;
    roundRect(cg, 40, 432, w - 80, 250, 18);
    cg.stroke();
    // 통과 표시 다섯
    T.targets.forEach((name, i) => {
      const x = 40 + i * ((w - 80) / 5);
      const cw = (w - 80) / 5 - 10;
      cg.fillStyle = S.done[i] ? css(...TARGETS[i]!) : '#1b2636';
      roundRect(cg, x, 730, cw, 80, 12);
      cg.fill();
      txt(cg, S.done[i] ? '✓' : '', x + cw / 2, 790, 50, '#10161f', 'center', 900);
      txt(cg, name, x + cw / 2, 850, 24, '#9fb8d6', 'center', 800);
    });
  });
  swatch.mesh.rotation.y = -Math.PI / 2;
  swatch.mesh.position.set(ox - 0.12, 1.75, W / 2 + 0.95);
  g.add(swatch.mesh);
  const swBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 1.24), c.M.caseBlack);
  swBack.position.set(WALL_X - 0.06, 1.75, WZ + W / 2 + 0.95);
  const swLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), c.M.frame);
  swLeg.position.set(WALL_X - 0.06, 0.425, WZ + W / 2 + 0.95);
  c.statics.add(swBack, swLeg);

  const items: TagItem[] = [
    { text: PANEL.common.scalePixel, pos: [ox - 0.1, WY + H / 2 + 0.52, 0], yaw: -Math.PI / 2, color: 0x8a9aa0 },
    { text: T.tagNear, pos: [ox - 0.115, WY - H / 2 - 0.5, -1.6], yaw: -Math.PI / 2, color: 0x4f7dff },
    { text: T.tagPalm, pos: [ox - 0.115, WY - H / 2 - 0.5, 1.6], yaw: -Math.PI / 2, color: 0x4f7dff }
  ];
  g.add(tagSheet(items, 0.13));

  // 색 적용
  const col = new THREE.Color();
  const pic: [number, number, number][] = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) pic.push(picture(i, j));
  const apply = (): void => {
    const b = smooth(0, 1, S.blend);
    let k = 0;
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const p = pic[j * NX + i]!;
        const r = p[0] + (S.rgb[0] - p[0]) * b;
        const gg = p[1] + (S.rgb[1] - p[1]) * b;
        const bb = p[2] + (S.rgb[2] - p[2]) * b;
        const v = [r, gg, bb];
        for (let s = 0; s < 3; s++) subs.setColorAt(k++, col.copy(BASE[s]!).multiplyScalar(0.05 + (MAXL - 0.05) * v[s]!));
        const di = ((NY - 1 - j) * NX + i) * 4;
        data[di] = Math.round(r * MAXL * 255);
        data[di + 1] = Math.round(gg * MAXL * 255);
        data[di + 2] = Math.round(bb * MAXL * 255);
        data[di + 3] = 255;
      }
    }
    if (subs.instanceColor) subs.instanceColor.needsUpdate = true;
    dtex.needsUpdate = true;
  };
  apply();

  const cam = c.kit.camera;
  const exp = new PixelExp(S, apply, () => swatch.redraw());
  let lastBlend = -1;
  return {
    object: g,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      // 그림 ↔ 과제 색
      const to = S.mode;
      if (Math.abs(S.blend - to) > 1e-3) S.blend += Math.sign(to - S.blend) * Math.min(Math.abs(to - S.blend), dt * 1.6);
      if (S.blend !== lastBlend || exp.dirty) {
        lastBlend = S.blend;
        exp.dirty = false;
        apply();
      }
      // 거리에 따라 덮개(섞여 보이는 색)
      const d = WALL_X - cam.position.x;
      const k = smooth(3.0, 7.5, d) * (Math.abs(cam.position.z - WZ) < W ? 1 : 1);
      mixMat.opacity = k;
      mix.visible = k > 0.01;
      S.camK = k;
    },
    dispose() {
      subGeo.dispose();
      dtex.dispose();
      swatch.tex.dispose();
    }
  };
}

type PS = { mode: number; blend: number; rgb: [number, number, number]; target: number; level: number; done: boolean[]; camK: number };

class PixelExp implements Experience {
  dirty = false;
  private x: ExperienceCtx | null = null;
  private sl: { set(v: number): void }[] = [];
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private hint: HTMLElement | null = null;
  private tSeg: { el: HTMLElement; set(i: number): void } | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private demo = new Demo();

  constructor(
    private S: PS,
    private apply: () => void,
    private redraw: () => void
  ) {}

  private changed(): void {
    this.dirty = true;
    this.redraw();
  }

  private setRgb(k: number, v: number): void {
    this.S.rgb[k] = v;
    this.sl[k]?.set(Math.round(v * 4));
    this.changed();
  }

  private paintTargets(): void {
    const T = PANEL.pixelMix;
    this.tSeg?.el.querySelectorAll('button').forEach((b, i) => (b.textContent = this.S.done[i] ? `✓ ${T.targets[i]}` : T.targets[i]!));
    const n = this.S.done.filter(Boolean).length;
    this.meter?.set(n / 5, T.progress(n));
  }

  private showHint(): void {
    const T = PANEL.pixelMix;
    if (!this.hint) return;
    this.hint.style.display = this.S.level === 0 ? '' : 'none';
    this.hint.innerHTML = `<p>${T.hints[this.S.target]}</p>`;
  }

  private pick(i: number): void {
    this.S.target = i;
    this.tSeg?.set(i);
    this.showHint();
    const T = PANEL.pixelMix;
    this.card?.set(T.targets[i]!, T.cardPick[0], T.cardPick[1]);
    this.redraw();
  }

  /** 확인: 통과 또는 까닭 */
  check(): void {
    const T = PANEL.pixelMix;
    const S = this.S;
    const tg = TARGETS[S.target]!;
    const [r, g, b] = S.rgb;
    const diff = Math.abs(r - tg[0]) + Math.abs(g - tg[1]) + Math.abs(b - tg[2]);
    const name = T.targets[S.target]!;
    if (diff <= 0.3) {
      S.done[S.target] = true;
      sfx('ok', 0.6);
      if (S.done.every(Boolean)) this.card?.set(T.allDone[0], T.allDone[1], T.result);
      else this.card?.set(name, T.pass(name), T.passNote);
      this.paintTargets();
      this.redraw();
      return;
    }
    sfx('wrong', 0.5);
    const on = [r, g, b].filter((v) => v > 0).length;
    let why: readonly [string, string];
    if (S.target === 0 && r > 0 && g === 0) why = T.why[0]!;
    else if (S.target === 3 && on === 1) why = T.why[1]!;
    else if (S.target !== 3 && r >= 0.75 && g >= 0.75 && b >= 0.75) why = T.why[2]!;
    else {
      // 가장 많이 어긋난 빛 하나를 알려 준다
      const d = [r - tg[0], g - tg[1], b - tg[2]];
      let m = 0;
      for (let k = 1; k < 3; k++) if (Math.abs(d[k]!) > Math.abs(d[m]!)) m = k;
      why = [T.whyTitle, d[m]! < 0 ? T.more[m]! : T.less[m]!];
    }
    this.card?.set(name, why[0], why[1]);
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = PANEL.pixelMix;
    const S = this.S;
    S.mode = 1;
    head(x, T, 1);
    x.panel.choices(T.levels, (i) => {
      this.demo.stop();
      S.level = i;
      this.showHint();
    }, S.level);
    x.panel.text([T.targetLabel], 'mk-exp-note');
    this.tSeg = x.panel.choices(T.targets, (i) => {
      this.demo.stop();
      this.pick(i);
    }, S.target);
    this.hint = x.panel.text([''], 'mk-exp-note');
    this.sl = [];
    T.sliders.forEach((label, k) =>
      this.sl.push(
        x.panel.slider({
          label,
          min: 0,
          max: 4,
          step: 1,
          value: Math.round(S.rgb[k]! * 4),
          format: (v) => T.steps[v] ?? '',
          onInput: (v) => {
            this.demo.stop();
            S.rgb[k] = v / 4;
            this.changed();
          }
        })
      )
    );
    x.panel.button(T.check, () => {
      this.demo.stop();
      this.check();
    }, true);
    this.card = x.panel.card();
    this.meter = x.panel.meter(T.progressLabel);
    x.panel.button(T.near, () => this.view(0));
    x.panel.button(T.far, () => this.view(1));
    x.panel.button(PANEL.common.demo, () => {
      const steps: [number, () => void][] = [
        [0, () => (this.pick(0), this.setRgb(0, 0), this.setRgb(1, 0), this.setRgb(2, 0), this.view(2))],
        [0.8, () => this.setRgb(0, 0.5)],
        [1.4, () => this.setRgb(0, 1)],
        [2.2, () => this.check()],
        [4.4, () => this.setRgb(1, 0.5)],
        [5.0, () => this.setRgb(1, 1)],
        [5.8, () => this.view(0)],
        [8.2, () => this.view(1)],
        [10.6, () => this.check()]
      ];
      this.demo.start(steps);
    });
    x.panel.text([T.lightPaint], 'mk-exp-lead');
    tail(x, T);
    this.paintTargets();
    this.pick(S.target);
    this.changed();
    this.view(2);
    x.setOrbitLimits(1.5, 13);
  }

  /** 0 확대(벽 앞), 1 멀리 보기, 2 처음 자리 */
  private view(k: number): void {
    const x = this.x;
    if (!x) return;
    if (k === 0) x.focus({ pos: [WALL_X - 1.9, 2.0, WZ + 0.35], target: [WALL_X, 2.05, WZ - 0.2] }, 1.2);
    else if (k === 1) focusFit(x, { pos: [WALL_X - 10.8, 2.3, WZ + 0.8], target: [WALL_X, 2.15, WZ] }, 1.4);
    else focusFit(x, { pos: [WALL_X - 6.2, 2.2, WZ + 3.0], target: [WALL_X - 0.4, 1.95, WZ + 0.6] }, 1.1);
  }

  tick(dt: number): void {
    this.demo.update(dt);
    void clamp01;
    void this.apply;
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.S.mode = 0;
    this.x = null;
    this.card = null;
    this.hint = null;
    this.tSeg = null;
    this.meter = null;
    this.sl = [];
  }
}
