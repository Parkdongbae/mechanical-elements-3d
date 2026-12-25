// 표준과 적정 기술의 관 방 꾸밈(주인): 서쪽 반(A·B)은 바닥에 옅은 모눈이 그어진 밝은 「규격 시험실」, 동쪽 셋째 구역(C)은 흙빛 마을 마당 바닥,
// 넷째 구역(D)은 차분한 바닥. 바닥 주제 띠 넷(연도 없음 — 구역 이름), 구역 입구 패널 넷(남쪽, 서쪽을 봄), 들어가는 글(통로 북쪽),
// 나가는 길 패널(동쪽 벽 문 북쪽), 이름 없는 소품(교실 책상과 의자 4호 실물 크기·작은 컨테이너 더미·질그릇 항아리·흙담).
// 모든 소품은 통로(|z| < 2.4)·문 앞·전시대 자리 밖에 둔다.

import * as THREE from 'three';
import { type Ctx, canvasTex, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SC_COLOR, addStatic, box } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, X_START, X_A, X_B, X_C, X_D, X_END } from './zone';
import { yearBand } from '../../../shared/yearBand';
import { isSocHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;

/** 구역 x 범위·색 */
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  floor(c);
  bands(c);
  gates(c);
  entrance(c);
  exitPanel(c);
  props(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 바닥: A·B 모눈, C 흙 마당, D 차분한 판 ─────────

function floorPlane(c: Ctx, x0: number, x1: number, tex: THREE.Texture, name: string): void {
  const w = x1 - x0;
  const d = D - 0.4;
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.name = name;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((x0 + x1) / 2, 0.006, 0);
  mesh.renderOrder = 1;
  c.kit.root.add(mesh);
}

function floor(c: Ctx): void {
  const bright = c.bright;
  // 규격 모눈(1 m 칸, 5 m마다 굵은 줄) — A·B 를 한 판으로
  const grid = canvasTex(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    g.strokeStyle = bright ? 'rgba(60,100,190,0.16)' : 'rgba(120,160,240,0.16)';
    g.lineWidth = 3;
    for (let k = 0; k <= 5; k++) {
      const p = (k * 512) / 5;
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, 512);
      g.moveTo(0, p);
      g.lineTo(512, p);
      g.stroke();
    }
    g.strokeStyle = bright ? 'rgba(60,100,190,0.34)' : 'rgba(120,160,240,0.32)';
    g.lineWidth = 6;
    g.strokeRect(0, 0, 512, 512);
  });
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping;
  grid.repeat.set((X_C - X_A) / 5, (D - 0.4) / 5);
  floorPlane(c, X_A, X_C, grid, 'sc:floorGrid');
  // 흙 마당(옅은 황토 얼룩) — C
  const r = (s: number): (() => number) => {
    let v = s;
    return () => ((v = (v * 16807) % 2147483647) / 2147483647);
  };
  const rnd = r(7);
  const yard = canvasTex(512, 512, (g) => {
    g.fillStyle = bright ? 'rgba(201,150,90,0.42)' : 'rgba(150,105,60,0.5)';
    g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 260; k++) {
      g.fillStyle = `rgba(${120 + Math.floor(rnd() * 60)},${85 + Math.floor(rnd() * 40)},${45 + Math.floor(rnd() * 30)},${0.08 + rnd() * 0.12})`;
      g.beginPath();
      g.arc(rnd() * 512, rnd() * 512, 4 + rnd() * 22, 0, Math.PI * 2);
      g.fill();
    }
  });
  yard.wrapS = yard.wrapT = THREE.RepeatWrapping;
  yard.repeat.set((X_D - X_C) / 6, (D - 0.4) / 6);
  floorPlane(c, X_C, X_D, yard, 'sc:floorYard');
  // 가운데 통로 줄(구역색 점선, 서 → 동) — 정적 묶음
  const dash = new THREE.PlaneGeometry(0.5, 0.06);
  dash.rotateX(-Math.PI / 2);
  const geos: THREE.BufferGeometry[] = [];
  for (let x = X_START + 3; x < X_END - 2.5; x += 1.2) {
    const g = dash.clone();
    g.translate(x, 0.01, 0);
    geos.push(g);
  }
  const mat = c.P.get('sc:aisleLine', () => new THREE.MeshBasicMaterial({ color: SC_COLOR, transparent: true, opacity: 0.45, depthWrite: false }));
  for (const g of geos) c.statics.add(new THREE.Mesh(g, mat));
  // 첫째 구역 바닥 횡단보도(남쪽, 생활 속 표준) — 흰 줄 여섯
  const zebra = c.P.get('sc:zebra', () => new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6, transparent: true, opacity: bright ? 0.85 : 0.6, depthWrite: false }));
  for (let k = 0; k < 6; k++) addStatic(c, new THREE.PlaneGeometry(0.45, 2.6), zebra, -19.6 + k * 0.85, 0.008, 6.6, -Math.PI / 2);
}

// ───────── 주제 띠 넷(공용 yearBand, 연도 없음) ─────────

function bands(c: Ctx): void {
  const list: [number, { text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, text: bb.text, color, bright: c.bright }));
}

// ───────── 패널 받침대 ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  const M = c.M;
  const legH = 0.55;
  for (const s of [-1, 1]) {
    const lx = axis === 'x' ? x : x + s * (w / 2 - 0.1);
    const lz = axis === 'x' ? z + s * (w / 2 - 0.1) : z;
    c.statics.add(box(M.frame, [0.06, legH, 0.06], [lx, legH / 2, lz]));
  }
  c.statics.add(box(M.frame, axis === 'x' ? [0.06, 0.06, w] : [w, 0.06, 0.06], [x, 0.05, z]));
  c.kit.collider.addBox(x, z, axis === 'x' ? 0.15 : w / 2, axis === 'x' ? w / 2 : 0.15);
}

// ───────── 구역 입구 패널(남쪽, 서쪽에서 걸어오며 읽음) ─────────

function gates(c: Ctx): void {
  const gz = 9.5;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.7);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.6, y: 1.55, ratio: 0.72 });
  }
}

// ───────── 들어가는 글(통로 북쪽, 서쪽 문을 봄) ─────────

function entrance(c: Ctx): void {
  const x = -23.6;
  const z = -4.6;
  stand(c, x, z, 'x', 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SC_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.6, ratio: 0.9 });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isSocHallOpen('solve');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: 0x8a58c0, pos: [W / 2 - OFF, -5.4], rotY: -Math.PI / 2, width: 2.8, y: 1.9, ratio: 0.72 });
}

// ───────── 소품(이름표 없음) ─────────

function props(c: Ctx): void {
  const M = c.M;
  // 교실 책상과 의자(4호 — 책상 64 cm, 의자 38 cm, V2-079) — 첫째 구역 남쪽 벽 앞
  const dx = -16.2;
  const dz = 10.4;
  c.statics.add(box(M.woodLight, [1.2, 0.03, 0.5], [dx, 0.64, dz]));
  for (const [sx, sz] of [
    [-0.55, -0.2],
    [0.55, -0.2],
    [-0.55, 0.2],
    [0.55, 0.2]
  ] as const)
    c.statics.add(box(M.steel, [0.03, 0.625, 0.03], [dx + sx, 0.3125, dz + sz]));
  for (const ox of [-0.3, 0.3]) {
    const cx = dx + ox;
    const cz = dz - 0.5;
    c.statics.add(box(M.woodLight, [0.38, 0.025, 0.36], [cx, 0.38, cz]));
    c.statics.add(box(M.woodLight, [0.38, 0.3, 0.02], [cx, 0.6, cz - 0.18]));
    for (const [sx, sz] of [
      [-0.17, -0.16],
      [0.17, -0.16],
      [-0.17, 0.16],
      [0.17, 0.16]
    ] as const)
      c.statics.add(box(M.steel, [0.025, 0.37, 0.025], [cx + sx, 0.185, cz + sz]));
  }
  c.kit.collider.addBox(dx, dz - 0.2, 0.7, 0.55);
  // 작은 컨테이너 더미(둘째 구역 북쪽 벽 앞) — 2.4 : 1 : 1 꼴 상자 셋
  const cc = [M.orange, M.blue, M.red];
  const cx = -1.4;
  const cz = -10.6;
  c.statics.add(box(cc[0]!, [1.5, 0.62, 0.62], [cx, 0.31, cz]));
  c.statics.add(box(cc[1]!, [1.5, 0.62, 0.62], [cx + 1.6, 0.31, cz]));
  c.statics.add(box(cc[2]!, [1.5, 0.62, 0.62], [cx + 0.8, 0.93, cz]));
  c.kit.collider.addBox(cx + 0.8, cz, 1.6, 0.4);
  // 질그릇 항아리 둘과 낮은 흙담(셋째 구역 북쪽 벽 앞)
  for (const [px, s] of [
    [15.6, 1],
    [16.3, 0.75]
  ] as const) {
    const prof = [
      [0, 0],
      [0.16, 0.02],
      [0.26, 0.18],
      [0.27, 0.32],
      [0.2, 0.48],
      [0.14, 0.52],
      [0.15, 0.56],
      [0, 0.56]
    ].map(([a, b]) => new THREE.Vector2(a! * s, b! * s));
    addStatic(c, new THREE.LatheGeometry(prof, 20), M.clay, px, 0, -10.7);
  }
  c.kit.collider.addBox(15.95, -10.7, 0.7, 0.35);
  c.statics.add(box(M.earth, [4.2, 0.5, 0.28], [6.0, 0.25, -11.4]));
}
