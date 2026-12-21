// build-wind 「바람을 헷갈리게 하는 꼴」: 위에서 본 꼴(네모 / 세 갈래(Y자))과 「단 줄이기」(위로 갈수록 층층이 줄어드는 단)를 고르면 탑 모형이 바뀌고,
// 뒤의 판에 위에서 본 바람길과 옆에서 본 소용돌이 줄무늬가 움직인다. 일반 원리(소용돌이 박자) + 부르즈 할리파의 설계(B203·B201). 모든 힘·줄무늬는 이해를 돕는 그림이다.
// 네모 → 소용돌이가 같은 박자로 번갈아 생겨 옆으로 미는 힘이 크다 / 세 갈래 + 단 줄이기 → 높이마다 박자가 달라 뭉치지 못해 힘이 작다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { type Ctx, type TagItem, boxPlinth, light, WIND_COL } from '../common';
import { MINE } from '../data';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Disp, Board, Demo, backBoard, demoButton, ease, focusFit, head, tail, txt } from '../ui';

export const WIND_POS: [number, number] = [-4.6, -5.2];
const PL_H = 0.5;
const MH = 1.5; // 모형 높이

/** 옆으로 미는 힘의 크기(0~1): [모양][단 줄이기] */
const SIDE = [
  [1.0, 0.55],
  [0.55, 0.12]
];

export function buildWind(c: Ctx, tags: TagItem[]): Disp {
  const T = MINE.wind;
  const [OX, OZ] = WIND_POS;
  boxPlinth(c, OX, OZ, 1.75, 0.95, PL_H, true);
  light(c, [OX + 0.4, 12.8, OZ + 3.8], [OX, 1.5, OZ], { intensity: 1500, angle: 0.24, lens: 'mid', color: 0xf2f6ff });

  const root = new THREE.Group();
  root.name = 'build-wind';

  // 탑 모형 넷(꼴 둘 × 단 줄이기 둘). 가운데 x = −0.35, z = 0.1
  const mat = c.M.glassBlue;
  const rim = c.M.concrete;
  const mkStack = (shape: 0 | 1, taper: boolean): THREE.Group => {
    const g = new THREE.Group();
    const tiers = taper ? 7 : 1;
    const th = MH / tiers;
    for (let i = 0; i < tiers; i++) {
      const k = tiers > 1 ? i / (tiers - 1) : 0;
      const s = taper ? 1 - 0.62 * k : 1;
      const y0 = PL_H + i * th;
      if (shape === 0) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, th * 0.98, 0.46 * s), mat);
        b.position.set(0, y0 + th / 2, 0);
        g.add(b);
        if (taper) {
          const r = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s + 0.02, 0.012, 0.46 * s + 0.02), rim);
          r.position.set(0, y0 + th, 0);
          g.add(r);
        }
      } else {
        for (let w = 0; w < 3; w++) {
          const len = 0.34 * s;
          const geo = new THREE.BoxGeometry(len, th * 0.98, 0.17 * s + 0.02);
          geo.translate(len / 2, y0 + th / 2, 0);
          geo.rotateY((-w * Math.PI * 2) / 3);
          g.add(new THREE.Mesh(geo, mat));
        }
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s + 0.02, 0.1 * s + 0.02, th * 0.98, 6), mat);
        core.position.set(0, y0 + th / 2, 0);
        g.add(core);
        if (taper) {
          const r = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.012, 3), rim);
          r.position.set(0, y0 + th, 0);
          g.add(r);
        }
      }
    }
    g.position.set(-0.35, 0, 0.1);
    mergeStatic(g);
    return g;
  };
  const variants: THREE.Group[][] = [
    [mkStack(0, false), mkStack(0, true)],
    [mkStack(1, false), mkStack(1, true)]
  ];
  variants.flat().forEach((v) => root.add(v));

  // 뒤 판(바람길 그림). 판 틀은 정적
  const BW = 3.3;
  const BH = 1.65;
  const sel = { shape: 0, taper: 0, flowT: 0, amp: 1 };
  const board = new Board(1536, 768, BW, BH, (g, W, H) => drawFlow(g, W, H, sel, c.bright));
  board.mesh.position.set(0, PL_H + 0.1 + BH / 2 + 0.55, -0.82);
  root.add(board.mesh);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.1, BH + 0.1, 0.05), c.M.frame);
  frame.position.set(OX, PL_H + 0.65 + BH / 2, OZ - 0.86);
  c.statics.add(frame);
  // 뒷면(북쪽)에서 보면 검은 틀만 보이지 않게 글판을 붙인다
  const back = backBoard(BW, BH, T.title, MINE.common.backHint, c.bright);
  back.mesh.position.set(OX, PL_H + 0.65 + BH / 2, OZ - 0.89);
  c.statics.add(back.mesh);
  for (const dx of [-1.5, 1.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, PL_H + 0.65, 0.06), c.M.frame);
    leg.position.set(OX + dx, (PL_H + 0.65) / 2, OZ - 0.86);
    c.statics.add(leg);
  }

  tags.push({ text: T.windLabel, pos: [OX - 1.45, PL_H + 0.28, OZ + 0.5], color: WIND_COL });

  let meterSide: { set(k: number, t?: string): void } | null = null;
  let meterBeat: { set(k: number, t?: string): void } | null = null;
  const refresh = (): void => {
    variants.forEach((row, s) => row.forEach((v, t) => (v.visible = s === sel.shape && t === sel.taper)));
    sel.amp = SIDE[sel.shape]![sel.taper]!;
    const same = sel.amp > 0.5;
    meterSide?.set(sel.amp, sel.amp > 0.8 ? '커요' : sel.amp > 0.3 ? '보통이에요' : '작아요');
    meterBeat?.set(same ? 1 : 0.18, same ? T.beatSame : T.beatMixed);
  };
  const exp = new WindExp(sel, refresh, (a, b) => {
    meterSide = a;
    meterBeat = b;
    refresh();
  });
  refresh();
  let acc = 0;
  let sway = 0;
  return {
    object: root,
    experience: exp,
    update(dt, t) {
      exp.tick(dt);
      sel.flowT += dt;
      acc += dt;
      if (acc > 1 / 24) {
        acc = 0;
        board.redraw();
      }
      // 모형이 옆으로 살짝 흔들린다(미는 힘에 비례). 소용돌이가 미는 쪽은 바람(서 → 동, +x)에 직각인 남북(z) 방향이라 x 축으로 기운다
      sway = ease(sway, sel.amp, dt, 4);
      const v = variants[sel.shape]![sel.taper]!;
      v.rotation.z = 0;
      v.rotation.x = 0.035 * sway * (sel.taper ? 0.6 * Math.sin(t * 6.2) + 0.4 * Math.sin(t * 9.1 + 1.3) : Math.sin(t * 6.2));
      v.position.y = 0;
    },
    dispose() {
      board.dispose();
    }
  };
}

type Sel = { shape: number; taper: number; flowT: number; amp: number };

/** 판 그림: 왼쪽 「위에서 본 모습」(바람길 + 뒤쪽 소용돌이 줄) · 오른쪽 「옆에서 본 모습」(높이마다 번갈아 미는 힘) */
function drawFlow(g: CanvasRenderingContext2D, W: number, H: number, S: Sel, bright: boolean): void {
  const T = MINE.wind;
  const ink = bright ? '#17202a' : '#ffffff';
  g.fillStyle = bright ? '#e9edf1' : '#0f151c';
  g.fillRect(0, 0, W, H);
  g.fillStyle = bright ? '#d3dae1' : '#17202a';
  g.fillRect(W / 2 - 3, 40, 6, H - 80);
  txt(g, T.topView, W * 0.25, 62, 44, ink, 'center', 900);
  txt(g, T.sideView, W * 0.75, 62, 44, ink, 'center', 900);
  const t = S.flowT;
  const regular = S.taper === 0;
  const amp = S.amp;
  // ── 위에서 본 모습 ─────────────────────────
  const cx = 250;
  const cy = H / 2 + 30;
  // 바람 줄(왼쪽에서 오른쪽으로 흐르는 점선), 몸통을 비껴 간다
  g.lineWidth = 6;
  g.lineCap = 'round';
  for (let k = -3; k <= 3; k++) {
    const y0 = cy + k * 62;
    g.strokeStyle = 'rgba(88,180,255,0.75)';
    g.setLineDash([36, 26]);
    g.lineDashOffset = -t * 120;
    g.beginPath();
    const near = Math.abs(k) <= 1 ? 1 : 0;
    const bump = near ? (k === 0 ? 0 : Math.sign(k) * 34) : 0;
    g.moveTo(20, y0);
    g.bezierCurveTo(cx - 140, y0, cx - 60, y0 + bump * 1.3, cx, y0 + bump * 1.3);
    g.bezierCurveTo(cx + 80, y0 + bump * 1.3, cx + 140, y0, 600, y0);
    if (k !== 0) g.stroke();
  }
  g.setLineDash([]);
  // 몸통(위에서 본 평면)
  g.fillStyle = bright ? '#6b7b8c' : '#9fb1c4';
  g.strokeStyle = '#f0892a';
  g.lineWidth = 6;
  g.beginPath();
  if (S.shape === 0) {
    g.rect(cx - 52, cy - 52, 104, 104);
  } else {
    for (let w = 0; w < 3; w++) {
      const a = (-w * Math.PI * 2) / 3 + Math.PI;
      const ex = Math.cos(a) * 92;
      const ey = Math.sin(a) * 92;
      const nx = -Math.sin(a) * 22;
      const ny = Math.cos(a) * 22;
      g.moveTo(cx + nx, cy + ny);
      g.lineTo(cx + ex + nx, cy + ey + ny);
      g.lineTo(cx + ex - nx, cy + ey - ny);
      g.lineTo(cx - nx, cy - ny);
      g.closePath();
    }
    g.arc(cx, cy, 30, 0, Math.PI * 2);
  }
  g.fill();
  g.stroke();
  // 소용돌이(뒤쪽): 위·아래로 번갈아, 오른쪽으로 흘러가며 커졌다 사라진다
  const gap = regular ? 120 : 0;
  const speed = 95;
  for (let k = 0; k < 6; k++) {
    const up = k % 2 === 0 ? -1 : 1;
    const seed = (k * 9301 + 49297) % 233280;
    const jitter = regular ? 0 : ((seed / 233280) - 0.5) * 150;
    const span = 6 * (regular ? gap : 120);
    const px = cx + 80 + (((t * speed + k * (regular ? gap : 120) + jitter) % span) + span) % span;
    const age = (px - (cx + 80)) / span;
    if (age > 1) continue;
    const r = (14 + 34 * age) * (0.45 + 0.55 * amp);
    const py = cy + up * (46 + 12 * age) * (0.5 + 0.5 * amp) + (regular ? 0 : ((seed % 40) - 20) * age);
    g.globalAlpha = (1 - age) * (0.35 + 0.6 * amp);
    g.strokeStyle = up < 0 ? '#58b4ff' : '#ff9a4a';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(px, py, r * 0.45, 0, Math.PI * 1.5);
    g.stroke();
  }
  g.globalAlpha = 1;
  // 몸통에 걸리는 옆으로 미는 힘(위·아래로 번갈아)
  const phase = regular ? Math.sin(t * 5.2) : Math.sin(t * 5.2) * 0.25;
  const len = 150 * amp * phase;
  if (Math.abs(len) > 8) {
    const dir = Math.sign(len);
    g.strokeStyle = '#f0892a';
    g.fillStyle = '#f0892a';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(cx, cy + dir * 62);
    g.lineTo(cx, cy + dir * (62 + Math.abs(len)));
    g.stroke();
    g.beginPath();
    const ty = cy + dir * (62 + Math.abs(len) + 22);
    g.moveTo(cx, ty);
    g.lineTo(cx - 20, ty - dir * 30);
    g.lineTo(cx + 20, ty - dir * 30);
    g.closePath();
    g.fill();
  }
  txt(g, T.windLabel, 50, cy - 200, 34, '#58b4ff', 'left', 900);
  txt(g, T.sideLabel, cx + 40, H - 36, 32, '#f0892a', 'left', 900);

  // ── 옆에서 본 모습 ─────────────────────────
  const sx = W * 0.75;
  const gy = H - 70; // 바닥
  const th = H - 190; // 탑 높이
  const bands = 6;
  g.fillStyle = bright ? '#6b7b8c' : '#9fb1c4';
  for (let i = 0; i < bands; i++) {
    const k = i / (bands - 1);
    const wdt = S.taper ? 86 - 56 * k : 86;
    const y1 = gy - (th / bands) * (i + 1);
    g.fillRect(sx - wdt / 2, y1, wdt, th / bands - (S.taper ? 4 : 0));
  }
  // 높이마다 번갈아 미는 힘 화살표(좌우)
  for (let i = 0; i < bands; i++) {
    const yy = gy - (th / bands) * (i + 0.5);
    const ph = regular ? 0 : i * 1.9 + 0.7 * Math.sin(i * 3.1);
    const v = Math.sin(t * 5.2 + ph) * (0.35 + 0.65 * (S.shape === 0 ? 1 : 0.55)) * (S.taper ? 0.9 : 1);
    const L = 150 * v;
    if (Math.abs(L) < 6) continue;
    const dir = Math.sign(L);
    g.strokeStyle = dir > 0 ? '#ff9a4a' : '#58b4ff';
    g.fillStyle = g.strokeStyle;
    g.lineWidth = 10;
    const x0 = sx + dir * 70;
    g.beginPath();
    g.moveTo(x0, yy);
    g.lineTo(x0 + L, yy);
    g.stroke();
    g.beginPath();
    g.moveTo(x0 + L + dir * 22, yy);
    g.lineTo(x0 + L - dir * 4, yy - 16);
    g.lineTo(x0 + L - dir * 4, yy + 16);
    g.closePath();
    g.fill();
  }
  g.fillStyle = bright ? '#8a97a5' : '#3a4654';
  g.fillRect(W / 2 + 30, gy, W / 2 - 60, 8);
}

class WindExp implements Experience {
  private demo = new Demo();
  private shapeSeg: { set(i: number): void } | null = null;
  private taperSeg: { set(i: number): void } | null = null;
  constructor(
    private S: Sel,
    private refresh: () => void,
    private meters: (a: { set(k: number, t?: string): void }, b: { set(k: number, t?: string): void }) => void
  ) {}
  private setShape(i: number): void {
    this.S.shape = i;
    this.shapeSeg?.set(i);
    this.refresh();
    sfx('blip', 0.3);
  }
  private setTaper(i: number): void {
    this.S.taper = i;
    this.taperSeg?.set(i);
    this.refresh();
    sfx('blip', 0.3);
  }
  enter(x: ExperienceCtx): void {
    const T = MINE.wind;
    head(x, T, MINE.common.kickerNext);
    x.panel.text([T.shapeLabel], 'mk-exp-note');
    this.shapeSeg = x.panel.choices(T.shapes, (i) => {
      this.demo.stop();
      this.setShape(i);
    }, this.S.shape);
    x.panel.text([T.taperLabel], 'mk-exp-note');
    this.taperSeg = x.panel.choices([T.taperOff, T.taperOn], (i) => {
      this.demo.stop();
      this.setTaper(i);
    }, this.S.taper);
    const a = x.panel.meter(T.meterSide);
    const b = x.panel.meter(T.meterBeat);
    this.meters(a, b);
    demoButton(x, () =>
      this.demo.start([
        [0, () => (this.setShape(0), this.setTaper(0))],
        [4.5, () => this.setShape(1)],
        [8.5, () => this.setTaper(1)]
      ])
    );
    x.panel.text([T.scaleNote, T.note], 'mk-exp-note');
    tail(x, T);
    const [OX, OZ] = WIND_POS;
    // 좁은 화면에서 물러설 때 콘크리트 전시의 선 패널(x −4.5, z 2.6)을 지나지 않게 남동쪽에서 본다
    focusFit(x, { pos: [OX + 1.6, 3.0, OZ + 6.4], target: [OX, 1.7, OZ] }, [OX, 1.7, OZ]);
    x.setOrbitLimits(2.5, 11);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.S.shape = 0;
    this.S.taper = 0;
    this.refresh();
    this.shapeSeg = null;
    this.taperSeg = null;
  }
}

