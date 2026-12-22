// ★ build-tower-game 「초고층 올리기」(방 안 체험): 둥근 받침 위에서 탑을 네 구간(쉬움은 세 구간)으로 올린다.
// 서쪽의 바람 부는 장치(선풍기 셋)가 바람을 보내고, 구간마다 바람 화살표가 길어지고 위쪽 무게 화살표가 커진다.
// 구간 1: 순서(코어 먼저 / 바닥판 먼저 — 틀리면 바닥판이 하나씩 흔들리고 되돌아옴) + 코어 벽 두께(얇게 / 보통 / 두껍게)
// 구간 2: 위에서 본 꼴(네모 / 세 갈래 꼴 / 위로 갈수록 줄이기) — 계기 판의 위에서 본 그림에 소용돌이 줄무늬
// 구간 3: 추(없음 / 달기) — 추가 탑과 반대로 흔들린다
// 구간 4(보통만): 바람 방향이 돌아가 계기가 올라감 → 다시 바꿀 것(그대로 / 꼴을 바람 쪽으로 다시 맞추기 / 코어를 얇게 / 추 떼기)
// 대책을 고르면 구간이 올라가고 바람 시험(약 3초) 뒤 흔들림 계기가 초록 구간(0.4 아래)이면 통과. 틀리면 까닭 글 + 견주는 그림(아쉬움 창).
// 흔들림 값은 모두 모형 값(아래 AMP 표). 탑의 흔들림은 보기 쉽게 키웠다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { FONT } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, roundPlinth, light, ACCENT, WIND_COL } from '../common';
import { TALL } from '../data';
import { Board, focusFit, head, tail, txt } from '../ui';
import { Arrow3, type Disp, popButton, popup, rr, tallShared } from './util';

const T = TALL.game;
const U = TALL.ui.game;

export const GAME_POS: [number, number] = [6.4, -4.6];
const GX = GAME_POS[0];
const GZ = GAME_POS[1];
const PH = 0.3;
const SH = 2.2; // 구간 높이
const NF = 5; // 구간마다 바닥판 수
const CORE = 0.62; // 코어 바깥 너비
const FAN_R = 3.3; // 탑 가운데 ↔ 바람 장치
const GREEN = 0.4; // 초록 구간 끝(모형 값)
const OMEGA = 2 * Math.PI * 0.55;

type Shape = 'square' | 'y' | 'taper';
type Thick = 0 | 1 | 2;
type WhyKey = 'slabFirst' | 'thinCore' | 'square' | 'noDamper' | 'windTurn';

/** 흔들림 크기(모형 값) */
const AMP = {
  ghost: [0.7, 0.76, 0.86, 0.66],
  thick: [0.78, 0.3, 0.24],
  shape: { square: 0.82, y: 0.32, taper: 0.35 } as Record<Shape, number>,
  damper: [0.9, 0.31],
  turn: [0.7, 0.29, 0.85, 0.9]
};
/** 구간마다 바람 세기 · 바람 방향(도) */
const WIND = [1.0, 1.5, 2.0, 2.2];
const TURN_DEG = 55;

interface SecSpec {
  shape: Shape;
  thick: Thick;
  core: boolean;
  rot: number;
  damper: boolean;
  floorBase: number;
}

const COL = {
  ok: '#5be07a',
  warn: '#ffc23a',
  bad: '#ff6a55',
  wind: '#58b4ff',
  white: '#ffffff',
  dim: 'rgba(255,255,255,0.6)'
};

/** 바닥판 한 장(위에서 본 꼴) */
function slabGeo(shape: Shape, k: number, rot: number, y: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  if (shape === 'y') {
    for (let w = 0; w < 3; w++) {
      const g = new THREE.BoxGeometry(0.86 * k, 0.045, 0.5 * k);
      g.translate(0.43 * k, 0, 0);
      g.rotateY(rot + (w * Math.PI * 2) / 3);
      g.translate(0, y, 0);
      out.push(g);
    }
    const hub = new THREE.CylinderGeometry(0.4 * k, 0.4 * k, 0.045, 6);
    hub.rotateY(rot);
    hub.translate(0, y, 0);
    out.push(hub);
  } else {
    const s = 1.5 * k;
    const g = new THREE.BoxGeometry(s, 0.045, s);
    g.rotateY(rot);
    g.translate(0, y, 0);
    out.push(g);
  }
  return out;
}

/** 기둥 자리(바닥판 가장자리 안쪽) */
function columnSpots(shape: Shape, k: number, rot: number): [number, number][] {
  const pts: [number, number][] = [];
  if (shape === 'y') {
    for (let w = 0; w < 3; w++) {
      const a = rot + (w * Math.PI * 2) / 3;
      for (const [l, s] of [
        [0.78, 0.19],
        [0.78, -0.19],
        [0.42, 0.19],
        [0.42, -0.19]
      ] as const) {
        const x = l * k * Math.cos(a) + s * k * Math.sin(a);
        const z = -l * k * Math.sin(a) + s * k * Math.cos(a);
        pts.push([x, z]);
      }
    }
  } else {
    const h = 0.66 * k;
    for (const [sx, sz] of [
      [-1, -1],
      [0, -1],
      [1, -1],
      [-1, 0],
      [1, 0],
      [-1, 1],
      [0, 1],
      [1, 1]
    ] as const) {
      const x0 = sx * h;
      const z0 = sz * h;
      pts.push([x0 * Math.cos(rot) + z0 * Math.sin(rot), -x0 * Math.sin(rot) + z0 * Math.cos(rot)]);
    }
  }
  return pts;
}

function toFlat(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...(g.attributes.position!.array as Float32Array));
    nor.push(...(g.attributes.normal!.array as Float32Array));
    if (g !== g0) g.dispose();
    g0.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

export function buildGame(c: Ctx, tags: TagItem[]): Disp {
  const kit = c.kit;
  roundPlinth(c, GX, GZ, 2.0, PH, true);
  // 받침 위 바닥 무늬(기초판)
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 2.0), c.M.concreteDark);
  pad.position.set(GX, PH + 0.03, GZ);
  c.statics.add(pad);

  // ── 탑(구간 그룹이 겹겹이 들어간다: 흔들 때 위로 갈수록 더 휜다) ──
  const root = new THREE.Group();
  root.position.set(GX, PH + 0.06, GZ);
  kit.root.add(root);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a63a, metalness: 0.85, roughness: 0.28 });
  const ghostMat = new THREE.MeshBasicMaterial({ color: c.bright ? 0x3d8fd0 : 0x9fd8ff, transparent: true, opacity: 0.22, depthWrite: false });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1.6, SH, 1.6), ghostMat);
  ghost.visible = false;
  const secs: (THREE.Group | null)[] = [null, null, null, null];
  const specs: (SecSpec | null)[] = [null, null, null, null];
  let ball: THREE.Mesh | null = null;
  let rope: THREE.LineSegments | null = null;
  let wobble: THREE.Mesh[] = [];

  const disposeSec = (g: THREE.Object3D): void => {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    g.removeFromParent();
  };
  const parentOf = (i: number): THREE.Object3D => (i === 0 ? root : secs[i - 1]!);
  const removeFrom = (i: number): void => {
    for (let k = 3; k >= i; k--) {
      if (secs[k]) disposeSec(secs[k]!);
      secs[k] = null;
      specs[k] = null;
    }
    if (ball && !secs[2]) {
      ball = null;
      rope = null;
    }
  };
  const makeSec = (i: number, sp: SecSpec): THREE.Group => {
    const g = new THREE.Group();
    g.position.y = i === 0 ? 0 : SH;
    const slabs: THREE.BufferGeometry[] = [];
    const cols: THREE.BufferGeometry[] = [];
    for (let j = 0; j < NF; j++) {
      const f = sp.floorBase + j;
      const k = sp.shape === 'taper' ? Math.max(0.55, 1 - 0.028 * f) : 1;
      const y = ((j + 1) * SH) / NF - 0.0225;
      slabs.push(...slabGeo(sp.shape, k, sp.rot, y));
      for (const [cx, cz] of columnSpots(sp.shape, k, sp.rot)) {
        const cg = new THREE.BoxGeometry(0.05, SH / NF - 0.045, 0.05);
        cg.translate(cx, (j * SH) / NF + (SH / NF - 0.045) / 2, cz);
        cols.push(cg);
      }
    }
    g.add(new THREE.Mesh(toFlat(slabs), c.M.concrete));
    g.add(new THREE.Mesh(toFlat(cols), c.M.steel));
    if (sp.core) {
      const t = [0.045, 0.1, 0.15][sp.thick]!;
      const walls: THREE.BufferGeometry[] = [];
      for (const [w, d, x, z] of [
        [CORE, t, 0, CORE / 2 - t / 2],
        [CORE, t, 0, -CORE / 2 + t / 2],
        [t, CORE - 2 * t, CORE / 2 - t / 2, 0],
        [t, CORE - 2 * t, -CORE / 2 + t / 2, 0]
      ] as const) {
        const wg = new THREE.BoxGeometry(w, SH + 0.02, d);
        wg.translate(x, SH / 2, z);
        walls.push(wg);
      }
      g.add(new THREE.Mesh(toFlat(walls), c.M.concreteDark));
    }
    if (sp.damper) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), goldMat);
      b.position.set(0, SH - 0.5, 0);
      g.add(b);
      ball = b;
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      rope = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xdfe5ec }));
      g.add(rope);
    }
    return g;
  };
  const putSec = (i: number, sp: SecSpec, rise = true): void => {
    const above = secs[i + 1] ?? null;
    if (above) above.removeFromParent();
    if (secs[i]) disposeSec(secs[i]!);
    if (i === 2 && !sp.damper) {
      ball = null;
      rope = null;
    }
    const g = makeSec(i, sp);
    parentOf(i).add(g);
    // 위 구간이 있으면 새 구간 아래로 옮긴다
    if (above) g.add(above);
    secs[i] = g;
    specs[i] = sp;
    if (rise) {
      g.scale.y = 0.02;
      riseSec = { i, t: 0 };
    }
  };
  let riseSec: { i: number; t: number } | null = null;

  // ── 바람 부는 장치(선풍기 셋) — 바람 방향을 따라 탑 둘레를 돈다 ──
  const fanPivot = new THREE.Group();
  fanPivot.position.set(GX, 0, GZ);
  kit.root.add(fanPivot);
  const fanFrame = (() => {
    const L: THREE.BufferGeometry[] = [];
    for (const z of [-0.82, 0.82]) {
      const p = new THREE.BoxGeometry(0.12, 8.2, 0.12);
      p.translate(-FAN_R, 4.1, z);
      L.push(p);
    }
    const base = new THREE.BoxGeometry(0.9, 0.12, 2.0);
    base.translate(-FAN_R, 0.06, 0);
    L.push(base);
    for (const y of [2.2, 4.6, 7.0]) {
      const ring = new THREE.TorusGeometry(0.62, 0.07, 8, 32);
      ring.rotateY(Math.PI / 2);
      ring.translate(-FAN_R, y, 0);
      L.push(ring);
      const duct = new THREE.CylinderGeometry(0.66, 0.66, 0.42, 32, 1, true);
      duct.rotateZ(Math.PI / 2);
      duct.translate(-FAN_R - 0.2, y, 0);
      L.push(duct);
      const hub = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 12);
      hub.rotateZ(Math.PI / 2);
      hub.translate(-FAN_R - 0.12, y, 0);
      L.push(hub);
      for (const z of [-1, 1]) {
        const arm = new THREE.BoxGeometry(0.06, 0.06, 0.7);
        arm.translate(-FAN_R - 0.12, y, z * 0.48);
        L.push(arm);
      }
    }
    return toFlat(L);
  })();
  const fanHousing = new THREE.Mesh(fanFrame, c.P.get('bd:tallFan', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x5b636d : 0x3d444d, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })));
  fanPivot.add(fanHousing);
  const bladeGeo = (() => {
    const L: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 5; b++) {
      const g = new THREE.BoxGeometry(0.02, 0.5, 0.16);
      g.translate(0, 0.3, 0);
      g.rotateY(0.35);
      g.rotateX((b * Math.PI * 2) / 5);
      L.push(g);
    }
    return toFlat(L);
  })();
  const rotors = new THREE.InstancedMesh(bladeGeo, c.M.caseSilver, 3);
  fanPivot.add(rotors);

  // ── 화살표: 바람(구간마다) · 위쪽 무게 ──
  const windArrows = [0, 1, 2, 3].map(() => new Arrow3(WIND_COL, 0.05));
  windArrows.forEach((a) => kit.root.add(a.group));
  const weight = new Arrow3(0xd8dee6, 0.05);
  kit.root.add(weight.group);

  // ── 계기 판 ──
  const BW = 2.3;
  const BH = 2.9;
  let gaugeV = 0;
  let windNow = 0;
  let weightNow = 0;
  let secShown = -1;
  let planShape: Shape = 'square';
  let planRot = 0;
  let windDeg = 0;
  let vortexMode: 'none' | 'regular' | 'mixed' = 'none';
  let vt = 0;
  const board = new Board(690, 870, BW, BH, (g, w, h) => {
    g.fillStyle = 'rgba(10,16,24,0.94)';
    rr(g, 0, 0, w, h, 28);
    g.fill();
    txt(g, secShown >= 0 ? U.secNames[secShown]! : T.title, 30, 60, 38, COL.white);
    // 바람 · 위쪽 무게 막대
    const barRow = (label: string, v: number, col: string, y: number): void => {
      txt(g, label, 30, y, 28, COL.dim, 'left', 700);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(200, y - 22, w - 240, 22);
      g.fillStyle = col;
      g.fillRect(200, y - 22, (w - 240) * Math.min(1, v), 22);
    };
    barRow(U.wind, windNow / 2.4, COL.wind, 118);
    barRow(U.weight, weightNow / 4, '#c9d2dc', 160);
    // 흔들림 계기(반원)
    const cx = w / 2;
    const cy = 420;
    const R = 200;
    g.lineWidth = 34;
    g.strokeStyle = 'rgba(91,224,122,0.85)';
    g.beginPath();
    g.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * GREEN);
    g.stroke();
    g.strokeStyle = 'rgba(255,194,58,0.8)';
    g.beginPath();
    g.arc(cx, cy, R, Math.PI + Math.PI * GREEN, Math.PI + Math.PI * 0.62);
    g.stroke();
    g.strokeStyle = 'rgba(255,106,85,0.85)';
    g.beginPath();
    g.arc(cx, cy, R, Math.PI + Math.PI * 0.62, Math.PI * 2);
    g.stroke();
    const a = Math.PI + Math.PI * Math.min(1, Math.max(0, gaugeV));
    g.strokeStyle = COL.white;
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10));
    g.stroke();
    g.fillStyle = COL.white;
    g.beginPath();
    g.arc(cx, cy, 14, 0, Math.PI * 2);
    g.fill();
    const vcol = gaugeV <= GREEN ? COL.ok : gaugeV <= 0.62 ? COL.warn : COL.bad;
    txt(g, U.gauge, cx, cy + 50, 30, COL.dim, 'center', 700);
    txt(g, `${Math.round(gaugeV * 100)}`, cx, cy - 60, 64, vcol, 'center', 900);
    txt(g, `${U.green} ≤ ${Math.round(GREEN * 100)} · ${TALL.ui.modelTag}`, cx, cy + 86, 24, COL.dim, 'center', 600);
    // 위에서 본 모습(꼴 + 바람 + 소용돌이)
    const py = 690;
    const pcx = w * 0.32;
    g.save();
    g.translate(pcx, py);
    const s = 70;
    g.fillStyle = '#9ca3ab';
    g.beginPath();
    if (planShape === 'y') {
      for (let k = 0; k < 3; k++) {
        const ang = -(planRot + (k * Math.PI * 2) / 3);
        g.save();
        g.rotate(ang);
        g.fillRect(0, -s * 0.33, s * 1.1, s * 0.66);
        g.restore();
      }
      g.arc(0, 0, s * 0.5, 0, Math.PI * 2);
    } else {
      g.save();
      g.rotate(-planRot);
      const q = planShape === 'taper' ? s * 0.8 : s;
      g.rect(-q, -q, q * 2, q * 2);
      g.restore();
    }
    g.fill();
    // 바람 화살표(위에서 본 그림: 오른쪽 = 동쪽, 아래 = 남쪽)
    const wd = (windDeg * Math.PI) / 180;
    const dx = Math.cos(wd);
    const dz = Math.sin(wd);
    g.strokeStyle = COL.wind;
    g.fillStyle = COL.wind;
    g.lineWidth = 8;
    for (const off of [-30, 0, 30]) {
      const ox = -dz * off;
      const oz = dx * off;
      const x1 = -dx * 175 + ox;
      const z1 = -dz * 175 + oz;
      const x2 = -dx * 110 + ox;
      const z2 = -dz * 110 + oz;
      g.beginPath();
      g.moveTo(x1, z1);
      g.lineTo(x2, z2);
      g.stroke();
      g.beginPath();
      g.moveTo(x2 + dx * 16, z2 + dz * 16);
      g.lineTo(x2 - dz * 12, z2 + dx * 12);
      g.lineTo(x2 + dz * 12, z2 - dx * 12);
      g.fill();
    }
    // 소용돌이(뒤쪽)
    if (vortexMode !== 'none') {
      for (let k = 0; k < 6; k++) {
        const regular = vortexMode === 'regular';
        const along = 110 + ((k * 52 + vt * 60) % 312);
        const side = regular ? (k % 2 ? 1 : -1) * 34 : Math.sin(k * 2.3 + vt * 1.7) * 26;
        const r = regular ? 20 : 8 + ((k * 7) % 9);
        const px = dx * along - dz * side;
        const pz = dz * along + dx * side;
        g.strokeStyle = regular ? 'rgba(255,138,90,0.9)' : 'rgba(159,216,255,0.75)';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(px, pz, r, vt * (k % 2 ? 4 : -4), vt * (k % 2 ? 4 : -4) + Math.PI * 1.5);
        g.stroke();
      }
    }
    g.restore();
    txt(g, U.vortex, w * 0.72, 600, 26, vortexMode === 'regular' ? '#ff8a5a' : COL.dim, 'center', 700);
    g.font = `600 22px ${FONT}`;
  }, { transparent: true });
  board.mesh.position.set(GX + 3.3, PH + 1.85, GZ + 0.6);
  board.mesh.rotation.y = -0.35;
  kit.root.add(board.mesh);
  // 다리는 판 아래 끝까지 닿게(짧으면 판이 떠 보인다), 판 바로 뒤에 세운다
  const legH = PH + 1.85 - BH / 2 + 0.06;
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, legH, 0.06), c.M.frame);
    leg.position.set(GX + 3.3 + Math.cos(-0.35) * s * (BW / 2 - 0.2) + Math.sin(0.35) * 0.05, legH / 2, GZ + 0.6 - Math.sin(-0.35) * s * (BW / 2 - 0.2) - Math.cos(0.35) * 0.05);
    c.statics.add(leg);
  }

  tags.push(
    { text: U.tagFan, pos: [GX - FAN_R, 0.35, GZ + 1.35], pitch: 0.6, color: WIND_COL },
    { text: `★ ${T.title}`, pos: [GX, 0.14, GZ + 2.35], pitch: 0.7, color: ACCENT },
    { text: U.modelNote, pos: [GX, 0.1, GZ + 2.75], pitch: 0.7, color: 0x8a9aa0 }
  );
  light(c, [GX + 1.2, 12.5, GZ + 5.0], [GX, 5.0, GZ], { intensity: 900, angle: 0.36, lens: 'mid', color: 0xfff1dc, shadow: true });
  light(c, [GX + 3.6, 12.4, GZ + 4.0], [GX + 3.3, 2.0, GZ + 0.6], { intensity: 260, angle: 0.25, lens: 'mid' });

  // ── 상태 ──
  type Phase = 'idle' | 'intro' | 'ask' | 'slab' | 'build' | 'test' | 'pass' | 'fail' | 'done';
  let phase: Phase = 'idle';
  let level = 0; // 0 쉬움, 1 보통
  let sec = 0;
  let qi = 0; // 구간 안 질문 번호
  let pick: { order: number; thick: Thick; shape: Shape; damper: boolean; turn: number } = { order: 0, thick: 1, shape: 'y', damper: true, turn: 1 };
  let amp = 0; // 지금 흔들림 크기(목표)
  let ampNow = 0;
  let persist = false; // 추 없음: 흔들림이 줄지 않음
  let testT = 0;
  let lastWhy: WhyKey | null = null;
  let swayPhase = 0;
  let demoOn = false;
  let demoT = 0;
  let demoStep = 0;
  let x: ExperienceCtx | null = null;
  const ui: { step?: HTMLElement; q?: HTMLElement; say?: HTMLElement; meter?: { set(k: number, t?: string): void }; start?: HTMLButtonElement; lvl?: { set(i: number): void }; lvlNote?: HTMLElement; pop?: HTMLElement } = {};

  const nSecs = (): number => (level === 0 ? 3 : 4);
  const say = (s: string, bad = false): void => {
    if (!ui.say) return;
    ui.say.textContent = s;
    ui.say.style.color = bad ? '#ff8a7a' : '';
  };
  const windDir = (): number => (sec >= 3 && phase !== 'intro' ? TURN_DEG : 0);

  /** 완성된 모습(체험 밖) */
  const showFinished = (): void => {
    removeFrom(0);
    let fb = 0;
    const base = (i: number, sp: Partial<SecSpec>): void => {
      putSec(i, { shape: 'square', thick: 1, core: true, rot: 0, damper: false, floorBase: fb, ...sp }, false);
      fb += NF;
    };
    base(0, {});
    base(1, { shape: 'y', rot: Math.PI });
    base(2, { shape: 'y', rot: Math.PI, damper: true });
    base(3, { shape: 'y', rot: Math.PI });
    planShape = 'y';
    planRot = Math.PI;
    windDeg = 0;
    vortexMode = 'mixed';
    secShown = -1;
    amp = 0.22;
    persist = false;
  };

  const clearQ = (): void => {
    if (ui.q) ui.q.innerHTML = '';
  };
  const ask = (label: string, opts: string[], good: number[], onPick: (i: number) => void): void => {
    if (!ui.q) return;
    ui.q.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = label;
    p.style.fontWeight = '800';
    ui.q.appendChild(p);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:6px';
    opts.forEach((o, i) => {
      const star = level === 0 && good.includes(i) ? ' ★' : '';
      popButton(row, o + star, () => {
        if (demoOn || phase !== 'ask') return;
        onPick(i);
      });
    });
    ui.q.appendChild(row);
  };

  const setWindVisual = (): void => {
    windNow = WIND[Math.min(sec, 3)]!;
    windDeg = windDir();
    weightNow = secs.filter(Boolean).length;
  };

  const ghostAt = (i: number): void => {
    ghost.removeFromParent();
    parentOf(i).add(ghost);
    ghost.position.set(0, (i === 0 ? 0 : SH) + SH / 2, 0);
    ghost.visible = true;
  };

  const enterSec = (i: number): void => {
    sec = i;
    qi = 0;
    secShown = i;
    lastWhy = null;
    setWindVisual();
    vortexMode = 'none';
    if (ui.step) ui.step.textContent = U.secNames[i]!;
    if (i < 3) {
      ghostAt(i);
      amp = AMP.ghost[i]!;
      persist = false;
      phase = 'ask';
      say(U.waiting);
      if (i === 1) vortexMode = 'regular';
      askNow();
    } else {
      // 구간 4: 앞에서 고른 꼴로 먼저 올리고, 바람이 돌아간다
      ghost.visible = false;
      putSec(3, { shape: pick.shape, thick: pick.thick, core: true, rot: specs[2]!.rot, damper: false, floorBase: NF * 3 });
      phase = 'build';
      testT = 0;
      afterBuild = () => {
        windDeg = TURN_DEG;
        amp = AMP.ghost[3]!;
        phase = 'ask';
        say(T.wrong.windTurn, true);
        askNow();
      };
    }
  };
  let afterBuild: (() => void) | null = null;

  const askNow = (): void => {
    if (sec === 0 && qi === 0) ask(U.q.order, U.opt.order, [0], (i) => chooseOrder(i));
    else if (sec === 0 && qi === 1) ask(U.q.thick, U.opt.thick, [1, 2], (i) => chooseThick(i as Thick));
    else if (sec === 1) ask(U.q.shape, U.opt.shape, [1, 2], (i) => chooseShape((['square', 'y', 'taper'] as Shape[])[i]!));
    else if (sec === 2) ask(U.q.damper, U.opt.damper, [1], (i) => chooseDamper(i === 1));
    else ask(U.q.turn, U.opt.turn, [1], (i) => chooseTurn(i));
  };

  const chooseOrder = (i: number): void => {
    pick.order = i;
    if (i === 1) {
      // 바닥판 먼저: 코어 없이 바닥판만 서고 하나씩 흔들린다 → 되돌아온다
      ghost.visible = false;
      phase = 'slab';
      testT = 0;
      wobble = [];
      const g = new THREE.Group();
      for (let j = 0; j < NF; j++) {
        const m = new THREE.Mesh(toFlat(slabGeo('square', 1, 0, ((j + 1) * SH) / NF)), c.M.concrete);
        g.add(m);
        wobble.push(m);
      }
      root.add(g);
      slabGroup = g;
      say(T.wrong.slabFirst, true);
      sfx('wrong', 0.5);
      return;
    }
    qi = 1;
    say(U.waiting);
    askNow();
  };
  let slabGroup: THREE.Group | null = null;

  const runTest = (a: number, why: WhyKey | null, keepRinging = false): void => {
    ghost.visible = false;
    phase = 'build';
    testT = 0;
    clearQ();
    afterBuild = () => {
      phase = 'test';
      testT = 0;
      amp = a;
      persist = keepRinging;
      lastWhy = why;
      say(U.testing);
    };
  };

  const chooseThick = (t: Thick): void => {
    pick.thick = t;
    putSec(0, { shape: 'square', thick: t, core: true, rot: 0, damper: false, floorBase: 0 });
    runTest(AMP.thick[t]!, t === 0 ? 'thinCore' : null);
  };
  const chooseShape = (s: Shape): void => {
    pick.shape = s;
    const rot = s === 'y' ? Math.PI : 0;
    planShape = s;
    planRot = rot;
    vortexMode = s === 'square' ? 'regular' : 'mixed';
    putSec(1, { shape: s, thick: pick.thick, core: true, rot, damper: false, floorBase: NF });
    runTest(AMP.shape[s], s === 'square' ? 'square' : null);
  };
  const chooseDamper = (d: boolean): void => {
    pick.damper = d;
    putSec(2, { shape: pick.shape, thick: pick.thick, core: true, rot: specs[1]!.rot, damper: d, floorBase: NF * 2 });
    runTest(AMP.damper[d ? 1 : 0]!, d ? null : 'noDamper', !d);
  };
  const chooseTurn = (i: number): void => {
    pick.turn = i;
    const sp = specs[3]!;
    const rot0 = specs[2]!.rot;
    if (i === 1) {
      // 꼴을 바람 쪽으로 돌려 맞춘 새 구간
      const rot = rot0 - (TURN_DEG * Math.PI) / 180;
      putSec(3, { ...sp, rot });
      planRot = rot;
      runTest(AMP.turn[1]!, null);
    } else if (i === 2) {
      putSec(3, { ...sp, thick: 0 });
      runTest(AMP.turn[2]!, 'thinCore');
    } else if (i === 3) {
      putSec(2, { ...specs[2]!, damper: false }, false);
      runTest(AMP.turn[3]!, 'noDamper', true);
    } else runTest(AMP.turn[0]!, 'windTurn');
  };

  const start = (): void => {
    closePop();
    demoOn = false;
    removeFrom(0);
    ghost.visible = false;
    planShape = 'square';
    planRot = 0;
    windDeg = 0;
    pick = { order: 0, thick: 1, shape: 'y', damper: true, turn: 1 };
    if (ui.start) ui.start.style.display = 'none';
    enterSec(0);
  };
  const toIntro = (): void => {
    closePop();
    demoOn = false;
    removeFrom(0);
    ghost.visible = false;
    if (slabGroup) (disposeSec(slabGroup), (slabGroup = null));
    phase = 'intro';
    sec = 0;
    secShown = 0;
    amp = 0;
    persist = false;
    planShape = 'square';
    planRot = 0;
    windDeg = 0;
    windNow = WIND[0]!;
    weightNow = 0;
    vortexMode = 'none';
    clearQ();
    ghostAt(0);
    if (ui.step) ui.step.textContent = '';
    if (ui.start) ui.start.style.display = '';
    say(T.how);
  };

  const closePop = (): void => {
    if (ui.pop) ui.pop.style.display = 'none';
  };

  /** 견주는 그림(까닭 창) */
  const compareCanvas = (k: WhyKey): HTMLCanvasElement => {
    const cv = document.createElement('canvas');
    cv.width = 640;
    cv.height = 250;
    cv.style.cssText = 'width:100%;height:auto;display:block;margin:10px 0;border-radius:10px;background:#0c141d';
    const g = cv.getContext('2d')!;
    g.textBaseline = 'alphabetic';
    const labels = U.compare[k === 'slabFirst' ? 'thinCore' : k];
    for (let side = 0; side < 2; side++) {
      const ox = side * 320;
      // 바람 방향 그림만 왼쪽이 「바뀌기 전」(괜찮음), 오른쪽이 「바뀐 뒤」(문제)
      const bad = k === 'windTurn' ? side === 1 : side === 0;
      const col = bad ? COL.bad : COL.ok;
      txt(g, labels[side]!, ox + 160, 34, 24, col, 'center', 800);
      if (k === 'thinCore' || k === 'slabFirst') {
        const bend = bad ? 60 : 16;
        g.strokeStyle = '#9ca3ab';
        g.lineWidth = 26;
        g.beginPath();
        g.moveTo(ox + 130, 232);
        g.quadraticCurveTo(ox + 130, 120, ox + 130 + bend, 60);
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.setLineDash([6, 6]);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(ox + 130, 232);
        g.lineTo(ox + 130, 60);
        g.stroke();
        g.setLineDash([]);
        g.strokeStyle = col;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(ox + 130, 52);
        g.lineTo(ox + 130 + bend, 52);
        g.stroke();
        txt(g, U.bend, ox + 230, 140, 22, col, 'center', 700);
        for (let a = 0; a < 3; a++) {
          g.strokeStyle = COL.wind;
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(ox + 30, 90 + a * 45);
          g.lineTo(ox + 90, 90 + a * 45);
          g.stroke();
        }
      } else if (k === 'square') {
        g.fillStyle = '#9ca3ab';
        if (bad) g.fillRect(ox + 50, 115, 50, 50);
        else
          for (let w = 0; w < 3; w++) {
            g.save();
            g.translate(ox + 75, 140);
            g.rotate(Math.PI + (w * Math.PI * 2) / 3);
            g.fillRect(0, -10, 34, 20);
            g.restore();
          }
        for (let v = 0; v < 5; v++) {
          const px = ox + 130 + v * 38;
          const pz = bad ? 140 + (v % 2 ? 26 : -26) : 140 + Math.sin(v * 2.1) * 18;
          g.strokeStyle = bad ? 'rgba(255,138,90,0.95)' : 'rgba(159,216,255,0.8)';
          g.lineWidth = 4;
          g.beginPath();
          g.arc(px, pz, bad ? 16 : 6 + (v % 3) * 3, 0, Math.PI * 1.6);
          g.stroke();
        }
        g.fillStyle = COL.wind;
        g.fillRect(ox + 10, 138, 30, 5);
      } else if (k === 'noDamper') {
        g.strokeStyle = 'rgba(255,255,255,0.3)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(ox + 20, 150);
        g.lineTo(ox + 300, 150);
        g.stroke();
        g.strokeStyle = col;
        g.lineWidth = 4;
        g.beginPath();
        for (let i = 0; i <= 140; i++) {
          const tt = i / 140;
          const env = bad ? 1 : Math.exp(-tt * 4.2);
          const y = 150 - Math.sin(tt * Math.PI * 12) * 70 * env;
          if (i === 0) g.moveTo(ox + 20 + tt * 280, y);
          else g.lineTo(ox + 20 + tt * 280, y);
        }
        g.stroke();
      } else {
        // 바람 방향
        g.fillStyle = '#9ca3ab';
        g.save();
        g.translate(ox + 170, 145);
        for (let w = 0; w < 3; w++) {
          g.save();
          g.rotate(Math.PI + (w * Math.PI * 2) / 3);
          g.fillRect(0, -11, 40, 22);
          g.restore();
        }
        const a = bad ? (TURN_DEG * Math.PI) / 180 : 0;
        g.strokeStyle = COL.wind;
        g.fillStyle = COL.wind;
        g.lineWidth = 6;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        g.beginPath();
        g.moveTo(-dx * 140, -dz * 140);
        g.lineTo(-dx * 70, -dz * 70);
        g.stroke();
        g.beginPath();
        g.moveTo(-dx * 56, -dz * 56);
        g.lineTo(-dx * 74 - dz * 10, -dz * 74 + dx * 10);
        g.lineTo(-dx * 74 + dz * 10, -dz * 74 - dx * 10);
        g.fill();
        g.restore();
      }
    }
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(320, 14);
    g.lineTo(320, 238);
    g.stroke();
    return cv;
  };

  /** 결과 창 자리: 넓은 화면에서는 조작 칸 바로 왼쪽에 붙여, 화면 왼쪽의 탑과 계기를 가리지 않게 한다 */
  const placePop = (pop: HTMLElement): void => {
    const side = document.querySelector('.mk-exp')?.getBoundingClientRect();
    const W = window.innerWidth;
    pop.style.bottom = 'auto';
    pop.style.transform = 'translate(-50%,-50%)';
    pop.style.maxHeight = '70vh';
    if (side && W >= 900 && side.left > W * 0.5) {
      const pw = Math.min(440, side.left - 32);
      pop.style.width = `${pw}px`;
      pop.style.left = `${side.left - 16 - pw / 2}px`;
      pop.style.top = '46%';
    } else if (W < 700 && window.innerHeight > W) {
      // 좁은 세로 화면(폰): 가운데에 뜨면 탑 모형을 가려서, 아래쪽(조작 칸 자리)에 붙인다 — 창 안에 다음 단추가 있어 조작 칸은 잠시 가려도 된다
      pop.style.width = 'min(460px,94vw)';
      pop.style.left = '50%';
      pop.style.top = 'auto';
      pop.style.bottom = '8px';
      pop.style.transform = 'translate(-50%,0)';
      pop.style.maxHeight = '46vh';
    } else {
      pop.style.width = 'min(460px,88vw)';
      pop.style.left = '50%';
      pop.style.top = '40%';
    }
  };
  const showFail = (k: WhyKey): void => {
    phase = 'fail';
    const pop = ui.pop;
    if (!pop) return;
    pop.style.borderColor = '#ff9a3a';
    pop.innerHTML = '';
    const h = document.createElement('b');
    h.style.cssText = 'font-size:18px;display:block;margin-bottom:6px';
    h.textContent = U.noTitle;
    pop.appendChild(h);
    const p1 = document.createElement('div');
    p1.textContent = T.resultSoso;
    pop.appendChild(p1);
    const p2 = document.createElement('div');
    p2.style.cssText = 'margin-top:8px;color:#ffb3a6';
    p2.textContent = `${U.whyTitle} ${T.wrong[k]}`;
    pop.appendChild(p2);
    pop.appendChild(compareCanvas(k));
    const p3 = document.createElement('div');
    p3.style.cssText = 'opacity:.85;font-weight:500';
    p3.textContent = T.resultCommon;
    pop.appendChild(p3);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap';
    popButton(row, U.retry, () => retrySec(), true);
    popButton(row, U.restart, () => start());
    pop.appendChild(row);
    placePop(pop);
    pop.style.display = 'block';
    sfx('wrong', 0.6);
  };
  const showOk = (): void => {
    phase = 'done';
    const pop = ui.pop;
    sfx('ok', 0.7);
    clearQ(); // 「꼭대기 확인하기」 단추가 남지 않게
    if (!pop) return;
    pop.style.borderColor = '#5be07a';
    pop.innerHTML = '';
    const h = document.createElement('b');
    h.style.cssText = 'font-size:18px;display:block;margin-bottom:6px';
    h.textContent = U.okTitle;
    pop.appendChild(h);
    const p1 = document.createElement('div');
    p1.textContent = T.resultOk;
    pop.appendChild(p1);
    const p3 = document.createElement('div');
    p3.style.cssText = 'margin-top:8px;opacity:.85;font-weight:500';
    p3.textContent = T.resultCommon;
    pop.appendChild(p3);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap';
    popButton(row, U.restart, () => start(), true);
    popButton(row, U.back, () => x?.close());
    pop.appendChild(row);
    placePop(pop);
    pop.style.display = 'block';
  };
  const retrySec = (): void => {
    closePop();
    if (sec === 3) {
      // 구간 4 다시: 떼어 낸 추를 되돌리고 바람이 돌아간 상태에서 다시 고른다
      if (specs[2] && !specs[2].damper) putSec(2, { ...specs[2], damper: true }, false);
      putSec(3, { shape: pick.shape, thick: pick.thick, core: true, rot: specs[2]!.rot, damper: false, floorBase: NF * 3 }, false);
      planRot = specs[2]!.rot;
      windDeg = TURN_DEG;
      amp = AMP.ghost[3]!;
      persist = false;
      phase = 'ask';
      say(T.wrong.windTurn, true);
      askNow();
      return;
    }
    removeFrom(sec);
    if (sec === 1) {
      planShape = 'square';
      planRot = 0;
    }
    enterSec(sec);
  };
  const nextSec = (): void => {
    if (sec + 1 >= nSecs()) showOk();
    else enterSec(sec + 1);
  };

  // ── 시범 보기: 구간 1 을 컴퓨터가 올린다 ──
  const startDemo = (): void => {
    toIntro();
    level = 0;
    ui.lvl?.set(0);
    if (ui.start) ui.start.style.display = 'none';
    demoOn = true;
    demoT = 0;
    demoStep = 0;
    say(U.demo[0]!);
  };
  const updateDemo = (dt: number): void => {
    demoT += dt;
    const steps: [number, () => void][] = [
      [1.2, () => (enterSec(0), say(U.demo[1]!))],
      [3.6, () => say(U.demo[2]!)],
      [6.4, () => (say(U.demo[3]!), (pick.order = 0), (qi = 1), askNow())],
      [8.2, () => chooseThick(1)],
      [13.0, () => say(U.demo[4]!)],
      [16.5, () => ((demoOn = false), toIntro(), say(U.demo[4]!))]
    ];
    while (demoStep < steps.length && demoT >= steps[demoStep]![0]) {
      steps[demoStep]![1]();
      demoStep++;
    }
  };

  // ── 체험 ──
  const exp: Experience = {
    enter(cx) {
      x = cx;
      head(cx, T, TALL.common.kickerNext);
      ui.lvl = cx.panel.choices(T.levels, (i) => {
        level = i;
        if (ui.lvlNote) ui.lvlNote.textContent = T.levelNote[i]!;
        if (!demoOn) toIntro();
      }, level);
      ui.lvlNote = cx.panel.text([T.levelNote[level]!], 'mk-exp-note');
      ui.start = cx.panel.button(U.start, () => start(), true);
      ui.step = cx.panel.text([''], 'mk-exp-lead');
      ui.q = cx.panel.text(['']);
      ui.meter = cx.panel.meter(U.meter);
      ui.say = cx.panel.text([''], 'mk-exp-note');
      cx.panel.button(TALL.common.demo, () => startDemo());
      cx.panel.button(TALL.common.reset, () => toIntro());
      cx.panel.text([T.success], 'mk-exp-note');
      tail(cx, T);
      ui.pop = popup(cx.layer);
      toIntro();
      tallShared.gameOpen = true;
      focusFit(cx, { pos: [GX + 0.8, 5.6, GZ + 11.0], target: [GX + 1.3, 4.5, GZ] }, [GX + 0.6, 4.6, GZ]);
      if (import.meta.env.DEV) (window as unknown as { __tower?: unknown }).__tower = {
        start,
        level: (l: number) => ((level = l), ui.lvl?.set(l), toIntro()),
        pick: (i: number) => {
          if (phase !== 'ask') return false;
          if (sec === 0 && qi === 0) chooseOrder(i);
          else if (sec === 0) chooseThick(i as Thick);
          else if (sec === 1) chooseShape((['square', 'y', 'taper'] as Shape[])[i]!);
          else if (sec === 2) chooseDamper(i === 1);
          else chooseTurn(i);
          return true;
        },
        next: () => phase === 'pass' && nextSec(),
        retry: () => retrySec(),
        demo: startDemo,
        state: () => ({ phase, sec, qi, level, gauge: gaugeV, amp, why: lastWhy, pop: ui.pop?.style.display })
      };
    },
    update() {},
    exit() {
      tallShared.gameOpen = false;
      demoOn = false;
      ui.pop?.remove();
      for (const k of Object.keys(ui)) delete (ui as Record<string, unknown>)[k];
      if (slabGroup) (disposeSec(slabGroup), (slabGroup = null));
      x = null;
      phase = 'idle';
      showFinished();
      if (import.meta.env.DEV) delete (window as unknown as { __tower?: unknown }).__tower;
    }
  };

  // ── 매 프레임 ──
  const axis = new THREE.Vector3();
  const qa = new THREE.Quaternion();
  let nextBtn: HTMLButtonElement | null = null;
  let boardT = 0;
  showFinished();
  return {
    object: new THREE.Group(),
    experience: exp,
    update(dt, t) {
      if (demoOn) updateDemo(dt);
      // 구간 올라오기
      if (riseSec) {
        riseSec.t += dt / 1.0;
        const k = Math.min(1, riseSec.t);
        const g = secs[riseSec.i];
        if (g) g.scale.y = 0.02 + 0.98 * k * k * (3 - 2 * k);
        if (k >= 1) riseSec = null;
      }
      if (phase === 'build') {
        testT += dt;
        if (!riseSec && testT > 0.3) {
          const f = afterBuild;
          afterBuild = null;
          if (f) f();
          else phase = 'test';
        }
      } else if (phase === 'test') {
        testT += dt;
        if (testT > 3.2) {
          if (lastWhy) {
            if (demoOn) phase = 'pass';
            else showFail(lastWhy);
          } else {
            phase = 'pass';
            say(U.pass);
            sfx('ok', 0.5);
            if (!demoOn && ui.q) {
              ui.q.innerHTML = '';
              const row = document.createElement('div');
              nextBtn = popButton(row, sec + 1 >= nSecs() ? U.finish : U.next, () => nextSec(), true);
              ui.q.appendChild(row);
            }
          }
        }
      } else if (phase === 'slab') {
        testT += dt;
        wobble.forEach((m, j) => {
          m.position.x = Math.sin(t * (5 + j * 1.3) + j) * 0.06 * (j + 1) * 0.5;
          m.position.z = Math.cos(t * (4 + j) + j * 2) * 0.03 * (j + 1) * 0.5;
        });
        if (testT > 2.6) {
          if (slabGroup) (disposeSec(slabGroup), (slabGroup = null));
          wobble = [];
          phase = 'ask';
          ghostAt(0);
          askNow();
        }
      }
      void nextBtn;
      // 흔들림: 목표 크기로 다가가고(바람이 세짐), 추가 있으면 시험 뒤 줄어든다
      let target = amp;
      if (phase === 'idle') target = 0.22 + 0.06 * Math.sin(t * 0.3);
      if (phase === 'intro') target = 0;
      if (phase === 'pass' || phase === 'done') target = Math.min(amp, 0.3);
      ampNow += (target - ampNow) * Math.min(1, dt * (persist ? 1.2 : 1.6));
      swayPhase += dt * OMEGA;
      const s = ampNow * Math.sin(swayPhase) * (vortexMode === 'regular' && phase !== 'idle' ? 0.85 + 0.15 * Math.sin(swayPhase * 0.5) : 1);
      // 기우는 쪽: 보통은 바람 방향 앞뒤로, 네모 꼴의 소용돌이가 같은 박자로 생길 때는 바람에 직각인 옆으로(위로 갈수록 더)
      const wd = (windDeg * Math.PI) / 180;
      const cross = vortexMode === 'regular' && phase !== 'idle' && phase !== 'intro';
      const ux = cross ? -Math.sin(wd) : Math.cos(wd);
      const uz = cross ? Math.cos(wd) : Math.sin(wd);
      axis.set(uz, 0, -ux);
      qa.setFromAxisAngle(axis, s * 0.016);
      for (let i = 0; i < 4; i++) if (secs[i]) secs[i]!.quaternion.copy(qa);
      ghost.quaternion.copy(qa);
      if (ghost.visible) ghostMat.opacity = (c.bright ? 0.26 : 0.18) + 0.07 * Math.sin(t * 3);
      // 추: 건물이 기우는 쪽(+u)과 반대로
      if (ball && rope) {
        const dx = s * 0.12;
        ball.position.set(-dx * ux, SH - 0.55, -dx * uz);
        const arr = rope.geometry.attributes.position!.array as Float32Array;
        arr.set([0.06, SH - 0.02, 0, ball.position.x + 0.04, ball.position.y + 0.12, ball.position.z, -0.06, SH - 0.02, 0, ball.position.x - 0.04, ball.position.y + 0.12, ball.position.z]);
        rope.geometry.attributes.position!.needsUpdate = true;
      }
      // 계기(흔들림 폭)
      const env = Math.abs(ampNow) * (0.9 + 0.1 * Math.abs(Math.sin(swayPhase)));
      gaugeV += (env - gaugeV) * Math.min(1, dt * 4);
      ui.meter?.set(gaugeV, `${Math.round(gaugeV * 100)} (${TALL.ui.modelTag})`);
      // 바람 장치와 화살표
      fanPivot.rotation.y = -wd;
      const m4 = new THREE.Matrix4();
      const qq = new THREE.Quaternion();
      [2.2, 4.6, 7.0].forEach((y, i) => {
        qq.setFromAxisAngle(new THREE.Vector3(1, 0, 0), t * (phase === 'intro' ? 1.5 : 6) + i);
        m4.compose(new THREE.Vector3(-FAN_R - 0.12, y, 0), qq, new THREE.Vector3(1, 1, 1));
        rotors.setMatrixAt(i, m4);
      });
      rotors.instanceMatrix.needsUpdate = true;
      const built = secs.filter(Boolean).length;
      const showUpTo = phase === 'idle' ? 4 : phase === 'intro' ? 1 : Math.max(built, sec + 1);
      windArrows.forEach((a, i) => {
        if (i >= showUpTo) {
          a.show(false);
          return;
        }
        const w = WIND[i]!;
        const L = 0.6 + 0.45 * w;
        const y = PH + SH * i + SH * 0.55;
        const d = new THREE.Vector3(Math.cos(wd), 0, Math.sin(wd));
        const tailP: [number, number, number] = [GX - d.x * (FAN_R - 0.4), y, GZ - d.z * (FAN_R - 0.4)];
        a.set(tailP, [d.x * L, 0, d.z * L]);
        a.color(i === sec && phase !== 'idle' ? 0x9fe0ff : WIND_COL);
      });
      weightNow = built;
      if (built > 0) {
        const topY = PH + 0.06 + SH * built + 1.2 + 0.25 * built;
        weight.set([GX, topY, GZ], [0, -(0.6 + 0.22 * built), 0]);
      } else weight.show(false);
      // 계기 판 다시 그리기(초당 15번)
      vt += dt;
      boardT += dt;
      if (boardT > 1 / 15) {
        boardT = 0;
        board.redraw();
      }
    },
    dispose() {
      board.dispose();
    }
  };
}
