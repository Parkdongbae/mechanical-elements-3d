// standard-fit 「나사와 단자·플러그 끼워 보기」 — 넓은 탁자 위 네 칸(앞 = 통로 쪽).
//   칸 ㄱ 나사: 볼트 둘(나사산 55°·60°, 머리를 아래로 세움)과 너트 둘. 뒤에 두 나사산 단면 판(휘트워스 1841 · 55°, 셀러스 1864 · 60°).
//   칸 ㄴ 충전 단자: 기기 셋(구멍 ○□△)과 단자 케이블 셋 + 같은 규격 단자 케이블 하나. 「같은 규격 단자로 모두 바꾸기」 → 구멍이 모두 같은 꼴로, 한 케이블이 세 기기를 차례로 잇는다.
//   칸 ㄷ 전기 플러그: 콘센트 둘(둥근 구멍·납작 구멍)과 플러그 둘.
//   칸 ㄹ 전압 바꾸기: 1973 → 2005 시간 막대 판(110 V → 220 V, 32년)과 집 여덟 채(지붕 색이 바뀐 만큼 — 눈금은 체험용).
// 체험: 칸 탭을 고르고 「끼울 부품」 하나와 「끼울 짝」 하나를 누른다. 맞으면 끝까지 들어가고(너트는 돌며 내려감) 「딸깍」, 틀리면 닿은 곳에서 걸려 튕겨 나오고 붉은 고리 + 까닭.
//   나사는 볼트·너트 단면 겹친 그림(창 안)으로 각도 차이를 보여 준다. 네 칸을 다 마치면 「표준이 같아야 서로 바꿔 쓸 수 있어요」.
//   쉬움: 맞는 짝 단추가 반짝임. 보통: 단추 차례가 섞임. 시범 보기는 틀린 짝 → 맞는 짝을 번갈아 끼우며 네 칸을 끝까지 마친다.
// 글은 data.ts 의 FIT 만 쓴다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { FONT } from '../../../../../musk/kit/text';
import { noteEl } from '../../../../shared/note';
import {
  type Ctx,
  type Part,
  type View,
  TagBag,
  frame,
  frontView,
  world,
  Exp,
  infoInto,
  hangPhotos,
  plinthSize,
  addStation,
  standPos,
  stationHook,
  tabRow,
  levelRow,
  resultLine,
  row,
  el,
  Board,
  box,
  cyl,
  Marker,
  collapseKeep,
  rigid,
  focusFit,
  B_COLOR,
  OK_COLOR,
  clamp01,
  smooth,
  lerp
} from '../common';
import { FIT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';

const T = FIT.exp;
const L = FIT.labels;
const PT = T.parts;
/** 칸 가운데 x */
const CX = [-0.975, -0.325, 0.325, 0.975];

// ── 칸 ㄱ 나사 ──
const ANG = [55, 60];
const BOLT_X = [CX[0]! - 0.15, CX[0]! + 0.15];
const BOLT_Z = -0.14;
const NUT_X = [CX[0]! + 0.15, CX[0]! - 0.15]; // 너트 55°는 오른쪽, 60°는 왼쪽에 둔다(바로 앞에 짝이 있지 않게)
const NUT_Z = 0.26;
const HEAD_H = 0.04;
const SHAFT_H = 0.26;
const SHAFT_R = 0.05;
const PITCH = 0.032;
const NUT_H = 0.05;
const TOP_Y = HEAD_H + SHAFT_H;
const NUT_REST = NUT_H / 2;
const NUT_FIT = HEAD_H + NUT_H / 2 + 0.004;

// ── 칸 ㄴ 충전 단자 ──
type Shp = 0 | 1 | 2 | 3; // ○ □ △ 같은 규격
const DEV_X = [CX[1]! - 0.2, CX[1]!, CX[1]! + 0.2];
const DEV_Z = -0.2;
const DEV_F = DEV_Z + 0.02;
const PORT_Y = 0.05;
const CAB_REST_X = [DEV_X[1]!, DEV_X[2]!, DEV_X[0]!];
const CAB_Z = 0.22;
const CAB_Y = 0.016;
const STD_REST: [number, number, number] = [CX[1]!, CAB_Y, 0.42];

// ── 칸 ㄷ 전기 플러그 ──
const SOCK_X = [CX[2]! - 0.15, CX[2]! + 0.15];
const SOCK_Z = -0.22;
const SOCK_F = SOCK_Z + 0.015;
const SOCK_Y = 0.14;
const PLUG_REST_X = [SOCK_X[1]!, SOCK_X[0]!];
const PLUG_Z = 0.24;
const PLUG_Y = 0.035;

// ── 칸 ㄹ 전압 ──
const Y0 = 1973;
const Y1 = 2005;
const HOUSES: [number, number][] = [];
for (const z of [0.14, 0.36]) for (const dx of [-0.21, -0.07, 0.07, 0.21]) HOUSES.push([CX[3]! + dx, z]);

const seg = (u: number, a: number, b: number): number => smooth(0, 1, clamp01((u - a) / (b - a)));

/** 볼트 나사산: V 꼴 단면을 축 둘레로 돌린 홈(나선 대신 고리 무늬 — 단순하게 그린 모형). 각도가 작을수록 홈이 깊고 뾰족하다 */
function threadGeo(ang: number): THREE.BufferGeometry {
  const depth = PITCH / 2 / Math.tan((ang * Math.PI) / 360);
  const core = SHAFT_R - depth;
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(core, 0)];
  let y = 0;
  while (y + PITCH <= SHAFT_H + 1e-6) {
    pts.push(new THREE.Vector2(SHAFT_R, y + PITCH / 2), new THREE.Vector2(core, y + PITCH));
    y += PITCH;
  }
  pts.push(new THREE.Vector2(core, SHAFT_H), new THREE.Vector2(0, SHAFT_H));
  return new THREE.LatheGeometry(pts, 28);
}

function hexShape(r: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    if (k === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

function nutGeo(): THREE.BufferGeometry {
  const s = hexShape(0.085);
  const hole = new THREE.Path();
  hole.absarc(0, 0, SHAFT_R - 0.002, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: NUT_H, bevelEnabled: false, curveSegments: 20 });
  geo.translate(0, 0, -NUT_H / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** 단자·구멍 꼴(앞면 = +z): ○ □ △ 같은 규격(둥근 긴 꼴) */
function portShape(k: Shp, sc: number): THREE.Shape {
  const s = new THREE.Shape();
  if (k === 0) s.absarc(0, 0, 0.018 * sc, 0, Math.PI * 2, false);
  else if (k === 1) {
    const h = 0.017 * sc;
    s.moveTo(-h, -h);
    s.lineTo(h, -h);
    s.lineTo(h, h);
    s.lineTo(-h, h);
    s.closePath();
  } else if (k === 2) {
    const r = 0.022 * sc;
    s.moveTo(0, r);
    s.lineTo(r * 0.87, -r * 0.5);
    s.lineTo(-r * 0.87, -r * 0.5);
    s.closePath();
  } else {
    const w = 0.02 * sc;
    const h = 0.008 * sc;
    s.moveTo(-w, -h);
    s.lineTo(w, -h);
    s.absarc(w, 0, h, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(-w, h);
    s.absarc(-w, 0, h, Math.PI / 2, (Math.PI * 3) / 2, false);
  }
  return s;
}

/** 케이블 단자 묶음(몸 + 쇠 끝 + 짧은 줄). 원점 = 몸 가운데, 끝은 −z 로 0.025 나온다 */
function cableGroup(c: Ctx, k: Shp): THREE.Group {
  const g = new THREE.Group();
  const body = box(k === 3 ? c.M.blue : c.M.plasticDark, [0.04, 0.03, 0.05], [0, 0, 0]);
  const tipGeo = new THREE.ExtrudeGeometry(portShape(k, 0.78), { depth: 0.025, bevelEnabled: false, curveSegments: 14 });
  tipGeo.translate(0, 0, -0.05);
  const tip = new THREE.Mesh(tipGeo, c.M.chrome);
  const wire = cyl(c.M.black, 0.007, 0.14, [0, 0, 0.095], 'z', 8);
  g.add(body, tip, wire);
  return g;
}

/** 전기 플러그 묶음(몸 + 핀 둘 + 줄). 원점 = 몸 가운데, 핀은 −z 로 0.04 나온다. round = 둥근 두 핀 */
function plugGroup(c: Ctx, round: boolean): THREE.Group {
  const g = new THREE.Group();
  g.add(box(c.M.white, [0.1, 0.07, 0.06], [0, 0, 0]));
  for (const dx of [-0.035, 0.035]) {
    if (round) g.add(cyl(c.M.chrome, 0.0065, 0.04, [dx, 0, -0.05], 'z', 10));
    else g.add(box(c.M.brass, [0.005, 0.024, 0.04], [dx, 0, -0.05]));
  }
  g.add(cyl(c.M.black, 0.009, 0.12, [0, 0, 0.09], 'z', 8));
  return g;
}

/** 칸 ㄱ 뒤 판: 두 나사산 단면(같은 간격, 각도만 다름) */
function drawStdProfiles(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f2f4f6';
  g.fillRect(0, 0, w, h);
  const half = w / 2;
  const items: [number, string, string][] = [
    [55, L.whitworth, '#e0852a'],
    [60, L.sellers, '#2f78c8']
  ];
  items.forEach(([ang, label, col], i) => {
    const x0 = i * half;
    g.fillStyle = col;
    g.fillRect(x0 + 6, 6, half - 12, 8);
    g.font = `800 ${Math.round(h * 0.13)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#1b1d22';
    g.fillText(label, x0 + half / 2, h * 0.17);
    // 나사산 톱니(간격 P 같음, 깊이 = P/2 ÷ tan(각/2))
    const P = half / 4.2;
    const depth = P / 2 / Math.tan((ang * Math.PI) / 360);
    const yTop = h * 0.42;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x0 + 10, h - 12);
    let x = x0 + 10;
    g.lineTo(x, yTop + depth);
    while (x + P <= x0 + half - 10) {
      g.lineTo(x + P / 2, yTop);
      g.lineTo(x + P, yTop + depth);
      x += P;
    }
    g.lineTo(x, h - 12);
    g.closePath();
    g.globalAlpha = 0.35;
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = col;
    g.lineWidth = 5;
    g.stroke();
    // 가운데 홈의 각도 표시
    const vx = x0 + 10 + P * 2;
    const vy = yTop + depth;
    const a = (ang * Math.PI) / 360;
    g.strokeStyle = '#1b1d22';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(vx, vy, depth * 0.62, -Math.PI / 2 - a, -Math.PI / 2 + a);
    g.stroke();
    g.font = `900 ${Math.round(h * 0.15)}px ${FONT}`;
    g.fillStyle = '#1b1d22';
    g.fillText(`${ang}°`, vx, vy + h * 0.13);
  });
  g.fillStyle = '#9aa0a8';
  g.fillRect(half - 2, 20, 4, h - 30);
}

/** 창 안 단면 겹친 그림: 볼트(주황) 위에 너트(파랑). 같으면 꼭 겹치고, 다르면 어긋난다 */
function drawPair(g: CanvasRenderingContext2D, bolt: number, nut: number): void {
  const W = g.canvas.width;
  const H = g.canvas.height;
  g.fillStyle = '#eef1f3';
  g.fillRect(0, 0, W, H);
  const P = 92;
  const line = (ang: number, col: string, w: number, dash: number[]): void => {
    const depth = P / 2 / Math.tan((ang * Math.PI) / 360);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.beginPath();
    const y0 = 26;
    g.moveTo(0, y0 + depth);
    for (let x = 0; x <= W + P; x += P) {
      g.lineTo(x + P / 2, y0);
      g.lineTo(x + P, y0 + depth);
    }
    g.stroke();
    g.setLineDash([]);
  };
  line(ANG[bolt]!, '#e0852a', 8, []);
  line(ANG[nut]!, '#2f78c8', 4, bolt === nut ? [10, 8] : []);
  g.font = `800 22px ${FONT}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = '#c56a14';
  g.fillText(PT.bolt[bolt]!, 12, H - 40);
  g.fillStyle = '#2f78c8';
  g.fillText(PT.nut[nut]!, 12, H - 14);
}

function drawVolt(g: CanvasRenderingContext2D, w: number, h: number, year: number): void {
  g.fillStyle = '#20242c';
  g.fillRect(0, 0, w, h);
  const k = (year - Y0) / (Y1 - Y0);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `900 ${Math.round(h * 0.2)}px ${FONT}`;
  g.fillStyle = '#f4f2ea';
  g.fillText(String(year), w / 2, h * 0.16);
  // 110 V · 220 V 표지
  const tag = (x: number, text: string, col: string, on: boolean): void => {
    g.globalAlpha = on ? 1 : 0.35;
    g.fillStyle = col;
    g.fillRect(x - w * 0.15, h * 0.3, w * 0.3, h * 0.17);
    g.fillStyle = '#111317';
    g.font = `900 ${Math.round(h * 0.12)}px ${FONT}`;
    g.fillText(text, x, h * 0.39);
    g.globalAlpha = 1;
  };
  tag(w * 0.2, L.v110, '#b8bec6', k < 1);
  tag(w * 0.8, L.v220, '#5fd07e', k > 0);
  // 시간 막대
  const bx = w * 0.06;
  const bw = w * 0.88;
  const by = h * 0.58;
  const bh = h * 0.13;
  g.fillStyle = '#3a3f4a';
  g.fillRect(bx, by, bw, bh);
  g.fillStyle = '#5fd07e';
  g.fillRect(bx, by, bw * k, bh);
  g.strokeStyle = '#f4f2ea';
  g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const x = bx + (bw * i) / 4;
    g.beginPath();
    g.moveTo(x, by + bh);
    g.lineTo(x, by + bh + 8);
    g.stroke();
  }
  g.font = `800 ${Math.round(h * 0.1)}px ${FONT}`;
  g.fillStyle = '#f4f2ea';
  g.textAlign = 'left';
  g.fillText(String(Y0), bx, h * 0.86);
  g.textAlign = 'right';
  g.fillText(String(Y1), bx + bw, h * 0.86);
}

type Cell = 0 | 1 | 2;
type Anim = { cell: Cell | 3; a: number; b: number; ok: boolean; t: number; dur: number };

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, FIT.title, FIT.part, 1.45);
  const g = f.g;
  const M = c.M;
  const parts = new TagBag(0.065);
  const keep: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T): T => {
    g.add(o);
    return o;
  };
  const kept = <T extends THREE.Object3D>(o: T): T => {
    keep.push(add(o));
    return o;
  };
  const tagAt = (text: string, p: [number, number, number], pitch = 0): void => parts.add(text, world(f, p), { yaw: s.yaw, pitch, color: B_COLOR });

  // ── 탁자 위 네 칸(칸 판 + 칸막이) + 칸 이름 ──
  CX.forEach((x, i) => {
    add(box(i % 2 ? M.plastic : M.white, [0.62, 0.008, 1.12], [x, 0.004, 0]));
    tagAt(FIT.exp.cells[i]!, [x, -0.13, plinthSize(s).hd + 0.03]); // 받침 앞면(사진 액자를 가리지 않게)
  });
  for (const x of [-0.65, 0, 0.65]) add(box(M.steelDark, [0.014, 0.03, 1.12], [x, 0.015, 0]));

  // ── 칸 ㄱ: 볼트 둘(정적) + 너트 둘(움직임) + 단면 판 ──
  ANG.forEach((a, i) => {
    const sh = new THREE.Mesh(threadGeo(a), M.steel);
    sh.position.set(BOLT_X[i]!, HEAD_H, BOLT_Z);
    add(sh);
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, HEAD_H, 6), M.steelDark);
    hd.position.set(BOLT_X[i]!, HEAD_H / 2, BOLT_Z);
    add(hd);
    tagAt(i === 0 ? L.bolt55 : L.bolt60, [BOLT_X[i]!, TOP_Y + 0.07, BOLT_Z]);
  });
  const nutG = nutGeo();
  const nuts = [0, 1].map((j) => {
    const m = kept(new THREE.Mesh(nutG, M.brass));
    m.position.set(NUT_X[j]!, NUT_REST, NUT_Z);
    return m;
  });
  tagAt(L.nut55, [NUT_X[0]!, 0.042, NUT_Z + 0.15], 1.0); // 눕힌 이름표의 아랫변이 칸 판(0.008)에 묻히지 않는 높이
  tagAt(L.nut60, [NUT_X[1]!, 0.042, NUT_Z + 0.15], 1.0);
  const prof = new Board(800, 340, 0.6, 0.255, drawStdProfiles);
  prof.mesh.position.set(CX[0]!, 0.62, -0.47);
  add(box(M.steelDark, [0.63, 0.28, 0.02], [CX[0]!, 0.62, -0.485]));
  add(box(M.steelDark, [0.02, 0.5, 0.02], [CX[0]! - 0.26, 0.25, -0.49]));
  add(box(M.steelDark, [0.02, 0.5, 0.02], [CX[0]! + 0.26, 0.25, -0.49]));
  add(prof.mesh);

  // ── 칸 ㄴ: 기기 셋(정적) + 구멍 셋 + 케이블 셋 + 같은 규격 케이블 ──
  DEV_X.forEach((x) => {
    add(box(M.plasticDark, [0.13, 0.22, 0.04], [x, 0.11, DEV_Z]));
    add(box(M.blue, [0.11, 0.13, 0.004], [x, 0.14, DEV_Z + 0.021]));
  });
  const holeGeo = (k: Shp): THREE.ShapeGeometry => new THREE.ShapeGeometry(portShape(k, 1), 16);
  const holes = DEV_X.map((x, i) => {
    const m = kept(new THREE.Mesh(holeGeo(i as Shp), M.black));
    m.position.set(x, PORT_Y, DEV_F + 0.0015);
    return m;
  });
  tagAt(L.hole, [CX[1]!, 0.29, DEV_Z]);
  const cables = [0, 1, 2].map((k) => {
    const cg = cableGroup(c, k as Shp);
    cg.position.set(CAB_REST_X[k]!, CAB_Y, CAB_Z);
    return kept(cg);
  });
  const stdCable = kept(cableGroup(c, 3));
  stdCable.position.set(...STD_REST);
  tagAt(L.cable, [CX[1]!, CAB_Y + 0.04, 0.565], 1.0); // 케이블 줄보다 위(줄이 글자를 가로지르지 않게)

  // ── 칸 ㄷ: 콘센트 둘(정적) + 플러그 둘 ──
  SOCK_X.forEach((x, i) => {
    add(box(M.white, [0.2, 0.2, 0.03], [x, SOCK_Y, SOCK_Z]));
    add(box(M.gray, [0.17, 0.04, 0.08], [x, 0.02, SOCK_Z]));
    add(cyl(M.plastic, 0.07, 0.006, [x, SOCK_Y, SOCK_F + 0.003], 'z', 28));
    for (const dx of [-0.035, 0.035]) {
      if (i === 0) add(cyl(M.black, 0.0095, 0.004, [x + dx, SOCK_Y, SOCK_F + 0.0065], 'z', 14));
      else add(box(M.black, [0.008, 0.03, 0.004], [x + dx, SOCK_Y, SOCK_F + 0.0065]));
    }
  });
  tagAt(L.socket, [CX[2]!, 0.32, SOCK_Z]);
  const plugs = [true, false].map((round, m) => {
    const pg = plugGroup(c, round);
    pg.position.set(PLUG_REST_X[m]!, PLUG_Y, PLUG_Z);
    return kept(pg);
  });

  // ── 칸 ㄹ: 시간 막대 판 + 집 여덟 채(지붕 색 = 바꾼 집) ──
  let year = Y0;
  const volt = new Board(640, 400, 0.58, 0.3625, (bg, w, h) => drawVolt(bg, w, h, year));
  volt.mesh.position.set(CX[3]!, 0.38, -0.32);
  add(box(M.steelDark, [0.61, 0.39, 0.02], [CX[3]!, 0.38, -0.335]));
  add(box(M.steelDark, [0.03, 0.2, 0.03], [CX[3]!, 0.1, -0.35]));
  kept(volt.mesh);
  HOUSES.forEach(([x, z]) => add(box(M.white, [0.085, 0.065, 0.075], [x, 0.0325, z])));
  const roofGeo = new THREE.ConeGeometry(0.072, 0.05, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), HOUSES.length);
  const dummy = new THREE.Object3D();
  HOUSES.forEach(([x, z], i) => {
    dummy.position.set(x, 0.065 + 0.025, z);
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
  });
  const c110 = new THREE.Color(0x9aa0a8);
  const c220 = new THREE.Color(OK_COLOR);
  kept(roofs);

  rigid([...cables, stdCable, ...plugs]);
  collapseKeep(g, keep);
  parts.flush(c.kit.root, 'sc:fit:tags');
  hangPhotos(c, s, { width: 0.5, y: 1.55 });
  const marker = new Marker(0.06);

  // ── 상태 ──
  let fast = 1;
  let tab = 0;
  let easy = true;
  let demo = false;
  const demoQ: (() => void)[] = [];
  let demoWait = 0;
  let anim: Anim | null = null;
  let yearRun = false;
  const nutOn: (number | null)[] = [null, null];
  const boltOn: (number | null)[] = [null, null];
  const cabOn: (number | null)[] = [null, null, null];
  const devOn: (number | null)[] = [null, null, null];
  const plugOn: (number | null)[] = [null, null];
  const sockOn: (number | null)[] = [null, null];
  let std = false;
  let stdAt: number | null = null;
  let stdStep = -1;
  const done = [false, false, false, false];
  const sel = [0, 0, 0];
  let tried = false;
  let lastPair: [number, number] = [0, 0];
  let xctx: ExperienceCtx | null = null;
  let ui: {
    res: ReturnType<typeof resultLine>;
    tabs: ReturnType<typeof tabRow>;
    panes: HTMLElement[];
    partBtns: HTMLButtonElement[][];
    mateBtns: HTMLButtonElement[][];
    partBox: HTMLElement[];
    mateBox: HTMLElement[];
    cv: HTMLCanvasElement;
    stdBtn: HTMLButtonElement;
    slider: { input: HTMLInputElement; set(v: number): void };
    yearOut: HTMLElement;
  } | null = null;

  const names = [
    [PT.bolt, PT.nut],
    [PT.cable, PT.hole],
    [PT.plug, PT.socket]
  ] as const;
  const used = (cell: Cell, side: 0 | 1, i: number): boolean => {
    if (cell === 0) return (side === 0 ? boltOn[i] : nutOn[i]) != null;
    if (cell === 1) return std || (side === 0 ? cabOn[i] : devOn[i]) != null;
    return (side === 0 ? plugOn[i] : sockOn[i]) != null;
  };
  /** 짝 판정: 나사는 같은 각도, 단자는 같은 꼴, 플러그는 같은 핀 */
  const fits = (_cell: Cell, a: number, b: number): boolean => a === b;
  const busy = (): boolean => !!anim || stdStep >= 0 || yearRun;

  const firstFree = (cell: Cell): number => {
    const n = names[cell][0].length;
    for (let i = 0; i < n; i++) if (!used(cell, 0, i)) return i;
    return 0;
  };
  const paint = (): void => {
    if (!ui) return;
    ([0, 1, 2] as Cell[]).forEach((cell) => {
      const order = (n: number): number[] => (easy ? [...Array(n).keys()] : [...Array(n).keys()].reverse());
      const pb = ui!.partBtns[cell]!;
      const mb = ui!.mateBtns[cell]!;
      order(pb.length).forEach((i) => ui!.partBox[cell]!.appendChild(pb[i]!));
      order(mb.length).forEach((i) => ui!.mateBox[cell]!.appendChild(mb[i]!));
      pb.forEach((b, i) => {
        const u = used(cell, 0, i);
        b.textContent = names[cell][0][i]! + (u && !(cell === 1 && std) ? ' ✓' : '');
        b.disabled = u || busy();
        b.classList.toggle('sc-on', !u && sel[cell] === i);
      });
      mb.forEach((b, j) => {
        const u = used(cell, 1, j);
        b.textContent = names[cell][1][j]! + (u && !(cell === 1 && std) ? ' ✓' : '');
        b.disabled = u || busy();
        b.classList.toggle('sc-blink', easy && !u && !busy() && !used(cell, 0, sel[cell]!) && fits(cell, sel[cell]!, j));
      });
    });
    ui.stdBtn.disabled = std || busy();
    ui.stdBtn.classList.toggle('sc-blink', easy && !std && !busy() && devOn.some((v) => v != null));
    ui.tabs.buttons.forEach((_, i) => ui!.tabs.done(i, done[i]));
    const show = easy || tried;
    ui.cv.style.display = show ? '' : 'none';
    if (show) drawPair(ui.cv.getContext('2d')!, tried ? lastPair[0] : sel[0]!, tried ? lastPair[1] : sel[0]!);
    ui.slider.input.disabled = done[3] || yearRun;
  };

  const allDone = (): boolean => done.every(Boolean);
  const say = (kind: 'ok' | 'bad' | 'info', text: string): void => {
    if (!ui) return;
    if (kind !== 'bad' && allDone()) ui.res.set('ok', `${text} ${T.ok}`);
    else ui.res.set(kind, text);
  };

  const tryPair = (cell: Cell, a: number, b: number): void => {
    if (busy() || used(cell, 0, a) || used(cell, 1, b)) return;
    sel[cell] = a;
    if (cell === 0) {
      tried = true;
      lastPair = [a, b];
    }
    marker.hide();
    const ok = fits(cell, a, b);
    anim = { cell, a, b, ok, t: 0, dur: cell === 0 ? (ok ? 3.2 : 3.0) : ok ? 2.0 : 2.4 };
    ui?.res.set('', '');
    paint();
  };
  const finish = (a: Anim): void => {
    marker.hide();
    if (a.cell === 0) {
      if (a.ok) {
        boltOn[a.a] = a.b;
        nutOn[a.b] = a.a;
        if (boltOn.every((v) => v != null)) done[0] = true;
        sel[0] = firstFree(0);
        say('info', T.click);
      } else say('bad', T.failScrew);
    } else if (a.cell === 1) {
      if (a.ok) {
        cabOn[a.a] = a.b;
        devOn[a.b] = a.a;
        sel[1] = firstFree(1);
        say('info', T.click);
      } else say('bad', T.failPort);
    } else if (a.cell === 2) {
      if (a.ok) {
        plugOn[a.a] = a.b;
        sockOn[a.b] = a.a;
        if (plugOn.every((v) => v != null)) done[2] = true;
        sel[2] = firstFree(2);
        say('info', T.click);
      } else say('bad', T.failPlug);
    }
    paint();
  };

  // 같은 규격 단자: 구멍을 모두 같은 꼴로 바꾸고, 한 케이블이 세 기기를 차례로 잇는다
  const goStd = (): void => {
    if (std || busy()) return;
    std = true;
    marker.hide();
    holes.forEach((h) => {
      h.geometry.dispose();
      h.geometry = holeGeo(3);
    });
    cables.forEach((cg) => (cg.visible = false));
    cabOn.fill(null);
    devOn.fill(null);
    stdStep = 0;
    anim = { cell: 3, a: 0, b: 0, ok: true, t: 0, dur: 1.9 };
    ui?.res.set('info', T.stdCable);
    paint();
  };
  const stdNext = (): void => {
    stdAt = stdStep;
    stdStep++;
    if (stdStep < 3) anim = { cell: 3, a: stdAt, b: stdStep, ok: true, t: 0, dur: 1.6 };
    else {
      stdStep = -1;
      done[1] = true;
      say('ok', T.portStd);
    }
    paint();
  };

  const setYear = (v: number): void => {
    year = Math.max(Y0, Math.min(Y1, Math.round(v)));
    volt.redraw();
    const n = Math.round((HOUSES.length * (year - Y0)) / (Y1 - Y0));
    HOUSES.forEach((_, i) => roofs.setColorAt(i, i < n ? c220 : c110));
    if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
    if (ui) {
      ui.slider.set(year);
      ui.yearOut.textContent = fill(T.voltNow, { 해: year, 년: year - Y0 });
    }
    if (year >= Y1 && !done[3]) {
      done[3] = true;
      say('ok', T.voltOk);
      paint();
    }
  };

  const cellView = (i: number): View => ({ pos: world(f, [CX[i]!, 1.05, 1.45]), target: world(f, [CX[i]!, 0.16, -0.06]) });
  const view = frontView(f, 2.7, 1.55, 0.26);
  const showTab = (i: number, cam = true): void => {
    tab = i;
    ui?.panes.forEach((p, k) => (p.style.display = k === i ? '' : 'none'));
    if (cam && xctx) focusFit(xctx, cellView(i), 0.8);
    paint();
  };

  const resetAll = (): void => {
    demo = false;
    demoQ.length = 0;
    anim = null;
    yearRun = false;
    stdStep = -1;
    std = false;
    stdAt = null;
    tried = false;
    [nutOn, boltOn, cabOn, devOn, plugOn, sockOn].forEach((a) => a.fill(null));
    done.fill(false);
    sel.fill(0);
    holes.forEach((h, i) => {
      h.geometry.dispose();
      h.geometry = holeGeo(i as Shp);
    });
    cables.forEach((cg) => (cg.visible = true));
    marker.hide();
    ui?.res.set('', '');
    setYear(Y0);
    paint();
    pose(0);
  };
  const stopDemo = (): void => {
    demo = false;
    demoQ.length = 0;
  };
  const startDemo = (): void => {
    if (!ui) return;
    resetAll();
    demo = true;
    ui.res.set('info', T.demo);
    const q: (() => void)[] = [
      () => showTab(0),
      () => tryPair(0, 0, 1),
      () => tryPair(0, 0, 0),
      () => tryPair(0, 1, 1),
      () => showTab(1),
      () => tryPair(1, 0, 1),
      () => tryPair(1, 0, 0),
      () => goStd(),
      () => showTab(2),
      () => tryPair(2, 0, 1),
      () => tryPair(2, 0, 0),
      () => tryPair(2, 1, 1),
      () => showTab(3),
      () => {
        yearRun = true;
        paint();
      },
      () => {
        demo = false;
        showTab(3, false);
      }
    ];
    demoQ.push(...q);
    demoWait = 1.2;
  };

  const exp = new Exp({
    title: FIT.title,
    line: FIT.line,
    desc: FIT.desc,
    view,
    orbit: [0.9, 4.6],
    build: (x: ExperienceCtx, p) => {
      xctx = x;
      const user = (fn: () => void) => (): void => {
        stopDemo();
        fn();
      };
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.body.appendChild(el('p', '', T.how));
      const tabs = tabRow(p.body, T.cells, (i) => {
        stopDemo();
        // 같은 규격 케이블이 기기를 잇는 중에 다른 칸으로 가면 바로 끝맺는다(끝날 때까지 다른 칸이 안 눌리던 것)
        while (stdStep >= 0 && anim?.cell === 3) {
          anim = null;
          stdNext();
        }
        showTab(i);
      });
      const panes = [0, 1, 2, 3].map(() => {
        const d = el('div');
        p.body.appendChild(d);
        return d;
      });
      const partBtns: HTMLButtonElement[][] = [];
      const mateBtns: HTMLButtonElement[][] = [];
      const partBox: HTMLElement[] = [];
      const mateBox: HTMLElement[] = [];
      ([0, 1, 2] as Cell[]).forEach((cell) => {
        const pane = panes[cell]!;
        const n = names[cell][0].length;
        const grid = n === 3 ? 'sc-grid3' : 'sc-grid2';
        pane.appendChild(el('div', 'sc-sec', T.pickPart));
        const pbox = el('div', grid);
        pane.appendChild(pbox);
        pane.appendChild(el('div', 'sc-sec', T.pickMate));
        const mbox = el('div', grid);
        pane.appendChild(mbox);
        partBox.push(pbox);
        mateBox.push(mbox);
        partBtns.push(
          names[cell][0].map((_, i) => {
            const b = el('button', 'mk-btn');
            b.type = 'button';
            b.addEventListener(
              'click',
              user(() => {
                if (busy() || used(cell, 0, i)) return;
                sel[cell] = i;
                paint();
              })
            );
            pbox.appendChild(b);
            return b;
          })
        );
        mateBtns.push(
          names[cell][1].map((_, j) => {
            const b = el('button', 'mk-btn');
            b.type = 'button';
            b.addEventListener(
              'click',
              user(() => tryPair(cell, sel[cell]!, j))
            );
            mbox.appendChild(b);
            return b;
          })
        );
      });
      const cv = el('canvas', 'sc-cv');
      cv.width = 700;
      cv.height = 170;
      panes[0]!.appendChild(cv);
      const [stdBtn] = row(panes[1]!, [[T.stdCable, user(goStd), true]]);
      const sl = p.slider({
        label: T.yearLabel,
        min: Y0,
        max: Y1,
        step: 1,
        value: Y0,
        format: (v) => String(v),
        ends: [String(Y0), String(Y1)],
        onInput: (v) => {
          stopDemo();
          if (!done[3]) setYear(v);
          else ui?.slider.set(year);
        }
      });
      panes[3]!.appendChild(sl.el);
      const yearOut = el('div', 'sc-count');
      panes[3]!.appendChild(yearOut);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, user(resetAll)]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', T.note);
      p.body.appendChild(n);
      ui = { res, tabs, panes, partBtns, mateBtns, partBox, mateBox, cv, stdBtn: stdBtn!, slider: sl, yearOut };
      resetAll();
      showTab(0, false);
      stationHook(s.id, hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[s.id], B_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      xctx = null;
      stationHook(s.id, null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({
      id: s.id,
      tab,
      easy,
      demo,
      busy: busy(),
      done: [...done],
      screw: boltOn.filter((v) => v != null).length,
      port: devOn.filter((v) => v != null).length,
      std,
      stdAt,
      plug: plugOn.filter((v) => v != null).length,
      year,
      sel: [...sel],
      kind: ui?.res.kind() ?? '',
      text: ui?.res.el.textContent ?? ''
    })
  };
  addStation(c, { id: s.id, title: FIT.title, pos: standPos(s, 1.1), exp, reach: 2.8, bubbleY: f.top + 1.3, verb: UI.try });

  // ── 자세 ──
  /** 꽂기 움직임(ㄴ·ㄷ): 들어 올림 → 짝 앞 → 밀어 넣음(맞음) / 닿고 걸려 튕겨 나옴(틀림) */
  const insertPose = (o: THREE.Object3D, u: number, ok: boolean, rest: [number, number, number], tx: number, ty: number, zIn: number, zTouch: number, t: number): [number, number, number] => {
    const zNear = zTouch + 0.1;
    const hover = Math.max(ty, rest[1]) + 0.06;
    let x = lerp(rest[0], tx, seg(u, 0.12, 0.4));
    let z = lerp(rest[2], zNear, seg(u, 0.12, 0.4));
    let y = lerp(rest[1], hover, seg(u, 0, 0.14));
    y = lerp(y, ty, seg(u, 0.38, 0.5));
    if (ok) z = lerp(z, zIn, seg(u, 0.5, 0.82));
    else {
      z = lerp(z, zTouch, seg(u, 0.5, 0.6));
      const wob = seg(u, 0.6, 0.64) * (1 - seg(u, 0.7, 0.74));
      x += Math.sin(t * 46) * 0.004 * wob;
      const back = seg(u, 0.74, 0.84);
      z = lerp(z, zNear + 0.05, back);
      y += Math.sin(Math.PI * back) * 0.035;
      const ret = seg(u, 0.84, 1);
      x = lerp(x, rest[0], ret);
      z = lerp(z, rest[2], ret);
      y = lerp(y, rest[1], ret) + Math.sin(Math.PI * ret) * 0.05;
    }
    o.position.set(x, y, z);
    return [tx, ty, zTouch];
  };
  const restCable = (k: number): [number, number, number] => [CAB_REST_X[k]!, CAB_Y, CAB_Z];
  const restPlug = (m: number): [number, number, number] => [PLUG_REST_X[m]!, PLUG_Y, PLUG_Z];
  const CAB_IN = DEV_F + 0.025;
  const CAB_TOUCH = DEV_F + 0.05;
  const PLUG_IN = SOCK_F + 0.03;
  const PLUG_TOUCH = SOCK_F + 0.07;

  const pose = (t: number): void => {
    const a = anim;
    const u = a ? a.t / a.dur : 0;
    // 너트
    nuts.forEach((m, j) => {
      if (a && a.cell === 0 && a.b === j) {
        const bx = BOLT_X[a.a]!;
        const hover = TOP_Y + 0.1;
        let x = lerp(NUT_X[j]!, bx, seg(u, 0.14, 0.3));
        let z = lerp(NUT_Z, BOLT_Z, seg(u, 0.14, 0.3));
        let y = lerp(NUT_REST, hover, seg(u, 0, 0.14));
        let ry = 0;
        if (a.ok) {
          const d = seg(u, 0.3, 0.9);
          y = lerp(y, NUT_FIT, d);
          ry = (-d * (TOP_Y - NUT_FIT) * Math.PI * 2) / PITCH;
        } else {
          const d = seg(u, 0.3, 0.46);
          y = lerp(y, TOP_Y + NUT_H / 2 - 0.004, d);
          ry = -d * Math.PI * 0.4;
          const wob = seg(u, 0.46, 0.5) * (1 - seg(u, 0.6, 0.64));
          ry += Math.sin(t * 30) * 0.14 * wob;
          const up = seg(u, 0.64, 0.76);
          y += Math.sin(Math.PI * up) * 0.09;
          const ret = seg(u, 0.74, 1);
          x = lerp(x, NUT_X[j]!, ret);
          z = lerp(z, NUT_Z, ret);
          y = lerp(y, NUT_REST, ret) + Math.sin(Math.PI * ret) * 0.06;
          ry = lerp(ry, 0, ret);
        }
        m.position.set(x, y, z);
        m.rotation.set(0, ry, 0);
        if (!a.ok && u > 0.44 && u < 0.7) marker.at(g, [bx, TOP_Y + 0.02, BOLT_Z + 0.09], 0);
      } else if (nutOn[j] != null) {
        m.position.set(BOLT_X[nutOn[j]!]!, NUT_FIT, BOLT_Z);
        m.rotation.set(0, 0, 0);
      } else {
        m.position.set(NUT_X[j]!, NUT_REST, NUT_Z);
        m.rotation.set(0, 0, 0);
      }
    });
    // 케이블
    cables.forEach((cg, k) => {
      if (a && a.cell === 1 && a.a === k) {
        const p = insertPose(cg, u, a.ok, restCable(k), DEV_X[a.b]!, PORT_Y, CAB_IN, CAB_TOUCH, t);
        if (!a.ok && u > 0.58 && u < 0.8) marker.at(g, [p[0], p[1], DEV_F + 0.01], 0);
      } else if (cabOn[k] != null) cg.position.set(DEV_X[cabOn[k]!]!, PORT_Y, CAB_IN);
      else cg.position.set(...restCable(k));
    });
    // 같은 규격 케이블: 처음엔 제자리 → 기기 0, 그다음 기기에서 빼서 옆 기기로
    if (a && a.cell === 3) {
      if (stdAt == null) insertPose(stdCable, u, true, STD_REST, DEV_X[a.b]!, PORT_Y, CAB_IN, CAB_TOUCH, t);
      else if (u < 0.18) stdCable.position.set(DEV_X[stdAt]!, PORT_Y, lerp(CAB_IN, CAB_IN + 0.1, seg(u, 0, 0.18)));
      else insertPose(stdCable, (u - 0.18) / 0.82, true, [DEV_X[stdAt]!, PORT_Y, CAB_IN + 0.1], DEV_X[a.b]!, PORT_Y, CAB_IN, CAB_TOUCH, t);
    } else if (stdAt != null) stdCable.position.set(DEV_X[stdAt]!, PORT_Y, CAB_IN);
    else stdCable.position.set(...STD_REST);
    // 플러그
    plugs.forEach((pg, m) => {
      if (a && a.cell === 2 && a.a === m) {
        const p = insertPose(pg, u, a.ok, restPlug(m), SOCK_X[a.b]!, SOCK_Y, PLUG_IN, PLUG_TOUCH, t);
        if (!a.ok && u > 0.58 && u < 0.8) marker.at(g, [p[0], p[1], SOCK_F + 0.01], 0);
      } else if (plugOn[m] != null) pg.position.set(SOCK_X[plugOn[m]!]!, SOCK_Y, PLUG_IN);
      else pg.position.set(...restPlug(m));
    });
  };
  setYear(Y0);
  pose(0);

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      marker.update(t);
      if (yearRun) {
        const v = Math.min(Y1, year + dt * 8);
        const prev = year;
        year = v;
        if (Math.floor(v) !== Math.floor(prev) || v >= Y1) {
          setYear(Math.floor(v));
          if (v >= Y1) {
            yearRun = false;
            paint();
          }
        }
      }
      if (anim) {
        anim.t += dt;
        if (anim.t >= anim.dur) {
          const d = anim;
          anim = null;
          if (d.cell === 3) stdNext();
          else finish(d);
        }
      }
      if (anim || ui) pose(t);
      if (demo && !busy()) {
        demoWait -= dt;
        if (demoWait <= 0) {
          const step = demoQ.shift();
          if (step) {
            step();
            demoWait = 1.0;
          } else demo = false;
        }
      }
    },
    dispose() {
      exp.exit();
      stationHook(s.id, null);
      nutG.dispose();
      roofs.dispose();
    }
  };
}
