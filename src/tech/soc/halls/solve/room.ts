// 문제 해결의 관 방 꾸밈(주인): 기술 교실·만들기 작업실 — 벽 아래 나무 징두리 판(위는 키트의 옅은 크림 벽), 북쪽 벽 초록 칠판(여섯 단계와 네 단계),
// 남쪽 벽 창(하늘빛)과 작업실 안전 수칙 판, 벽 곳곳의 구멍 판(공구 걸이 그림), 흰 천장 판과 형광등 줄(묶음 'sv:ceiling' — 위에서 볼 때 숨김),
// 바닥(옅은 회색 타일 + 구역색 테두리 + 가운데 「여섯 걸음의 길」 큰 발자국 여섯과 평가에서 되돌아가는 점선 화살표), 주제 띠 넷(연도 없음),
// 매단 구역 표지 넷, 구역 입구 패널 넷, 들어가는 글, 나가는 길 패널, 빈자리 소품(작업대·의자·재료 선반·골판지 상자 — 이름표 없음).

import * as THREE from 'three';
import { type Ctx, canvasTex, flatBoard, A_COLOR, B_COLOR, C_COLOR, D_COLOR, SV_COLOR, rng } from './common';
import { TEXT, STEPS6, STEPS4, SIX_TO_FOUR, FOUR_NOTE } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, LAB_X, LAB_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';

const T = TEXT;
/** 벽에 붙이는 판 가운데와 벽 사이 */
const OFF = 0.06;
/** 징두리 판 높이 */
const WAIN = 1.05;
/** 여섯 걸음 발자국 자리 x(통로 가운데) — 단계마다 그 단계를 다루는 구역 언저리 */
export const STEP_X = [-19.0, -12.6, -4.0, 5.0, 9.6, 15.2];

const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  chalkboard(c);
  props(c);
  gates(c);
  entrance(c);
  exitPanel(c);
  safetyPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 흰 판 + 형광등 줄 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'sv:ceiling';
  c.kit.root.add(ceil);
  const board = c.P.get('sv:ceilBoard', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xf4f2ec : 0x45424a, roughness: 0.95, side: THREE.DoubleSide }));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), board);
  p.rotation.x = Math.PI / 2;
  p.position.y = H - 0.02;
  ceil.add(p);
  // 천장 판 줄눈(가는 회색 띠) + 형광등 줄(두 줄씩, 통로 위와 전시대 줄 위)
  const grid: THREE.BufferGeometry[] = [];
  for (let x = -W / 2 + 1.2; x < W / 2; x += 1.2) {
    const g = new THREE.BoxGeometry(0.03, 0.01, D - 0.2);
    g.translate(x, H - 0.04, 0);
    grid.push(g);
  }
  const gm = c.P.get('sv:ceilGrid', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc9c6bf : 0x2c2a30, roughness: 0.8 }));
  ceil.add(new THREE.Mesh(mergeGeometries(grid, false)!, gm));
  const tubes: THREE.BufferGeometry[] = [];
  const cases: THREE.BufferGeometry[] = [];
  for (let x = -23; x <= 23; x += 3.2) {
    for (const z of [-6.4, -1.4, 1.4, 6.4]) {
      const cs = new THREE.BoxGeometry(1.3, 0.06, 0.26);
      cs.translate(x, H - 0.07, z);
      cases.push(cs);
      const tb = new THREE.BoxGeometry(1.2, 0.02, 0.18);
      tb.translate(x, H - 0.11, z);
      tubes.push(tb);
    }
  }
  ceil.add(new THREE.Mesh(mergeGeometries(cases, false)!, c.M.white), new THREE.Mesh(mergeGeometries(tubes, false)!, c.M.tube));
  if (!c.bright) {
    for (const [x, k] of [
      [-22, 200],
      [-14, 260],
      [-5, 260],
      [4, 260],
      [13, 260],
      [21, 220]
    ] as const) {
      const pl = new THREE.PointLight(0xeef2ff, k * 0.45, 0, 1.4);
      pl.position.set(x, 4.4, 0);
      c.kit.root.add(pl);
    }
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.6);
  }
}

// ───────── 매단 구역 표지(통로 위, 양면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#231b2c';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f2fc';
      g.font = `900 70px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'sv:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 4.1;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'C' ? -2.2 : z.key === 'D' ? -0.6 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(3.6, 0.9);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, 3.66), c.M.woodDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.5, 1.5]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, H - (sy + 0.48), 4), c.M.steelDark);
      w.position.set(sx, (H + sy + 0.48) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
}

// ───────── 바닥: 타일 + 구역색 테두리 + 여섯 걸음 발자국 길 ─────────

function footprint(g: CanvasRenderingContext2D, x: number, y: number, s: number, left: boolean): void {
  // 발바닥(타원) + 발가락 다섯 — 동쪽(+x)을 향함
  g.save();
  g.translate(x, y);
  if (left) g.scale(1, -1);
  g.beginPath();
  g.ellipse(0, 0, s * 0.5, s * 0.22, 0, 0, Math.PI * 2);
  g.fill();
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    g.arc(s * 0.56 + (k === 0 ? 0.02 * s : 0), -s * 0.15 + k * s * 0.08, s * (k === 0 ? 0.075 : 0.055), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function floor(c: Ctx): void {
  const PX = 32;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    // 타일(0.5 m, 옅은 회색 얼룩)
    const ts = 0.5 * PX;
    for (let i = 0; i * ts < W * PX; i++) {
      for (let j = 0; j * ts < D * PX; j++) {
        const v = 0.93 + r() * 0.09;
        const base = b ? [214, 211, 204] : [70, 68, 74];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(i * ts, j * ts, ts - 1, ts - 1);
      }
    }
    // 들어가는 곳(옅은 보라 판)
    g.globalAlpha = b ? 0.25 : 0.12;
    g.fillStyle = css(SV_COLOR);
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 30);
    g.fill();
    // 구역색 테두리(전시대 두 줄)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 26;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 26);
      for (const [za, zb] of [
        [-10.4, -AISLE - 0.3],
        [AISLE + 0.3, 10.4]
      ] as const) {
        g.globalAlpha = b ? 0.13 : 0.1;
        g.fillStyle = css(z.color);
        roundRect(g, x0, toZ(za), x1 - x0, toZ(zb) - toZ(za), 26);
        g.fill();
        g.globalAlpha = b ? 0.75 : 0.55;
        g.strokeStyle = css(z.color);
        g.lineWidth = 4;
        roundRect(g, x0 + 6, toZ(za) + 6, x1 - x0 - 12, toZ(zb) - toZ(za) - 12, 22);
        g.stroke();
      }
    }
    // 가운데 통로 길(옅은 띠 + 가장자리 선)
    const ax0 = toX(X_A + 0.6);
    const ax1 = toX(X_END - 2.0);
    g.globalAlpha = b ? 0.5 : 0.35;
    g.fillStyle = b ? '#f2ecf8' : '#3a3344';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    g.globalAlpha = b ? 0.85 : 0.7;
    g.fillStyle = css(SV_COLOR);
    for (const zz of [-AISLE, AISLE]) g.fillRect(ax0, toZ(zz) - 2, ax1 - ax0, 4);
    // 여섯 걸음: 큰 발자국 한 쌍 + 번호 + 단계 이름 + 다음 걸음까지 화살표
    const cz = toZ(-0.2);
    STEP_X.forEach((sx, i) => {
      const x = toX(sx);
      const zc = ZONES.find((zz) => sx >= zz.x0 && sx < zz.x1)?.color ?? SV_COLOR;
      g.globalAlpha = b ? 0.92 : 0.8;
      g.fillStyle = css(zc);
      footprint(g, x - 0.35 * PX, cz - 0.28 * PX, 0.7 * PX, true);
      footprint(g, x + 0.15 * PX, cz + 0.28 * PX, 0.7 * PX, false);
      // 번호 동그라미
      g.beginPath();
      g.arc(x - 1.0 * PX, cz, 0.32 * PX, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `900 ${Math.round(0.42 * PX)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), x - 1.0 * PX, cz + 1);
      // 단계 이름(동쪽으로 걸으며 읽게 — 글 위쪽이 −z)
      g.fillStyle = b ? '#2a2233' : '#f2ecf8';
      g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
      g.fillText(STEPS6[i]!, x - 0.1 * PX, cz + 0.95 * PX);
      // 다음 걸음까지 화살표
      if (i < STEP_X.length - 1) {
        const x2 = toX(STEP_X[i + 1]!) - 1.5 * PX;
        const xa = x + 1.0 * PX;
        if (x2 > xa + 10) {
          g.globalAlpha = b ? 0.7 : 0.6;
          g.fillStyle = css(SV_COLOR);
          g.fillRect(xa, cz - 3, x2 - xa - 12, 6);
          g.beginPath();
          g.moveTo(x2, cz);
          g.lineTo(x2 - 16, cz - 10);
          g.lineTo(x2 - 16, cz + 10);
          g.closePath();
          g.fill();
        }
      }
    });
    // 평가에서 되돌아가는 점선 화살표(평가 → 해결 방안 탐색 및 선정, 통로 북쪽 가장자리를 따라 서쪽으로)
    const rz = toZ(-1.75);
    const rx1 = toX(STEP_X[5]!);
    const rx0 = toX(STEP_X[2]!);
    g.globalAlpha = b ? 0.85 : 0.75;
    g.strokeStyle = css(SV_COLOR);
    g.lineWidth = 5;
    g.setLineDash([16, 12]);
    g.beginPath();
    g.moveTo(rx1, cz - 0.5 * PX);
    g.quadraticCurveTo(rx1, rz, rx1 - 1.0 * PX, rz);
    g.lineTo(rx0 + 1.0 * PX, rz);
    g.quadraticCurveTo(rx0, rz, rx0, cz - 0.5 * PX);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = css(SV_COLOR);
    g.beginPath();
    g.moveTo(rx0, cz - 0.42 * PX);
    g.lineTo(rx0 - 10, cz - 0.42 * PX - 16);
    g.lineTo(rx0 + 10, cz - 0.42 * PX - 16);
    g.closePath();
    g.fill();
    g.font = `800 ${Math.round(0.28 * PX)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(T.board.back, (rx0 + rx1) / 2, rz - 6);
    g.globalAlpha = 1;
  });
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: b ? 0.75 : 0.68, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.name = 'sv:floorTiles';
  c.kit.root.add(m);
}

// ───────── 주제 띠 넷(연도 없음) ─────────

function bands(c: Ctx): void {
  const list: [number, { text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.2, width: 0.95, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 징두리 판 + 남쪽 창 + 구멍 판 ─────────

function walls(c: Ctx): void {
  const wain = c.P.get('sv:wain', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xb98d5e : 0x5e452f, roughness: 0.7 }));
  const rail = c.M.woodDark;
  const wg: THREE.BufferGeometry[] = [];
  const rg: THREE.BufferGeometry[] = [];
  const put = (len: number, rot: number, x: number, z: number): void => {
    const p = new THREE.PlaneGeometry(len, WAIN);
    p.rotateY(rot);
    p.translate(x, WAIN / 2, z);
    wg.push(p);
    const rr = new THREE.BoxGeometry(len, 0.05, 0.05);
    rr.rotateY(rot);
    rr.translate(x, WAIN + 0.02, z);
    rg.push(rr);
  };
  const doorGap = 1.6;
  // 북·남 벽(시험실 자리는 북쪽 징두리를 뺀다 — 시험실 벽이 따로 선다)
  const nz = -D / 2 + 0.02;
  const sz = D / 2 - 0.02;
  const lab0 = LAB_X - LAB_W / 2;
  const lab1 = LAB_X + LAB_W / 2;
  put(lab0 + W / 2, 0, (-W / 2 + lab0) / 2, nz);
  put(W / 2 - lab1, 0, (lab1 + W / 2) / 2, nz);
  put(W, Math.PI, 0, sz);
  // 서·동 벽(문 자리 비움)
  for (const [x, rot] of [
    [-W / 2 + 0.02, Math.PI / 2],
    [W / 2 - 0.02, -Math.PI / 2]
  ] as const) {
    const seg = D / 2 - doorGap;
    put(seg, rot, x, -(doorGap + seg / 2));
    put(seg, rot, x, doorGap + seg / 2);
  }
  c.statics.add(new THREE.Mesh(mergeGeometries(wg, false)!, wain), new THREE.Mesh(mergeGeometries(rg, false)!, rail));
  // 남쪽 벽 창(하늘빛 판 + 창살) — 구역 입구 패널과 안전 판 자리는 비운다
  const sky = c.P.get('sv:sky', () => new THREE.MeshBasicMaterial({ color: c.bright ? 0xdcebf8 : 0x5a6f88, toneMapped: false }));
  const glass: THREE.BufferGeometry[] = [];
  const bars: THREE.BufferGeometry[] = [];
  for (const x of [-20.5, -16.5, -12.5, -6.5, -2.5, 5.5, 14.5, 22.5]) {
    const gp = new THREE.PlaneGeometry(2.4, 1.9);
    gp.rotateY(Math.PI);
    gp.translate(x, 2.85, sz - 0.01);
    glass.push(gp);
    for (const [w, h, ox, oy] of [
      [2.5, 0.07, 0, 0.95],
      [2.5, 0.07, 0, -0.95],
      [0.07, 1.95, -1.22, 0],
      [0.07, 1.95, 1.22, 0],
      [0.05, 1.9, 0, 0],
      [2.4, 0.05, 0, 0.2]
    ] as const) {
      const bb = new THREE.BoxGeometry(w, h, 0.05);
      bb.translate(x + ox, 2.85 + oy, sz - 0.04);
      bars.push(bb);
    }
  }
  c.statics.add(new THREE.Mesh(mergeGeometries(glass, false)!, sky), new THREE.Mesh(mergeGeometries(bars, false)!, c.M.white));
  // 구멍 판(공구 걸이 그림) — 북쪽 벽 B·D 구역, 서쪽 벽 남쪽
  const peg = canvasTex(512, 256, (g) => {
    g.fillStyle = c.bright ? '#d8c09a' : '#6e5a40';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(40,28,16,.5)';
    for (let x = 12; x < 512; x += 24) for (let y = 12; y < 256; y += 24) {
      g.beginPath();
      g.arc(x, y, 3.5, 0, Math.PI * 2);
      g.fill();
    }
    // 공구 그림자 꼴(자·삼각자·가위 손잡이 고리·풀 통) — 「제자리」 표시
    g.fillStyle = 'rgba(40,40,56,.55)';
    g.fillRect(40, 40, 22, 170);
    g.beginPath();
    g.moveTo(110, 200);
    g.lineTo(220, 200);
    g.lineTo(110, 70);
    g.closePath();
    g.fill();
    for (const cx of [290, 330]) {
      g.beginPath();
      g.arc(cx, 190, 20, 0, Math.PI * 2);
      g.lineWidth = 9;
      g.strokeStyle = 'rgba(40,40,56,.55)';
      g.stroke();
    }
    g.fillRect(304, 60, 12, 110);
    roundRect(g, 400, 90, 60, 120, 12);
    g.fill();
  });
  const pegM = new THREE.MeshStandardMaterial({ map: peg, roughness: 0.85 });
  const pegs: THREE.BufferGeometry[] = [];
  for (const [x, z, rot] of [
    [-1.5, nz + OFF, 0],
    [19.6, nz + OFF, 0]
  ] as const) {
    const p = new THREE.PlaneGeometry(2.4, 1.2);
    p.rotateY(rot);
    p.translate(x, 2.0, z);
    pegs.push(p);
  }
  c.statics.add(new THREE.Mesh(mergeGeometries(pegs, false)!, pegM));
}

// ───────── 북쪽 칠판: 여섯 단계와 네 단계 ─────────

function chalkboard(c: Ctx): void {
  const x0 = -12.8;
  const w = 4.6;
  const h = 1.7;
  const z = -D / 2 + OFF + 0.03;
  // 칠판 틀(나무) + 분필 받침
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.05), c.M.woodDark);
  fr.position.set(x0, 2.35, z - 0.03);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.1), c.M.woodDark);
  tray.position.set(x0, 2.35 - h / 2 - 0.05, z + 0.03);
  c.statics.add(fr, tray);
  const brd = flatBoard(w, h, 1600, (g, Wc, Hc) => {
    g.fillStyle = '#2a5540';
    g.fillRect(0, 0, Wc, Hc);
    g.globalAlpha = 0.06;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) g.fillRect(Math.random() * Wc, Math.random() * Hc, 80, 3);
    g.globalAlpha = 1;
    g.fillStyle = '#f3f0e4';
    g.font = `900 52px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(T.board.title, 40, 26);
    // 여섯 단계 칸
    const n = 6;
    const bw = (Wc - 80 - (n - 1) * 30) / n;
    const y = 120;
    const bh = 120;
    const fourCol = ['#ffd27a', '#8fd0ff', '#a8e6a0', '#ffb0c8'];
    for (let i = 0; i < n; i++) {
      const x = 40 + i * (bw + 30);
      g.strokeStyle = fourCol[SIX_TO_FOUR[i]!]!;
      g.lineWidth = 5;
      roundRect(g, x, y, bw, bh, 14);
      g.stroke();
      g.fillStyle = '#f3f0e4';
      g.font = `800 ${STEPS6[i]!.length > 8 ? 26 : 32}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const words = STEPS6[i]!.split(' ');
      const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [STEPS6[i]!];
      lines.forEach((l, k) => g.fillText(l, x + bw / 2, y + bh / 2 + (k - (lines.length - 1) / 2) * 34));
      g.font = `900 26px ${FONT}`;
      g.fillText(String(i + 1), x + 20, y + 20);
      if (i < n - 1) {
        g.font = `900 34px ${FONT}`;
        g.fillText('→', x + bw + 15, y + bh / 2);
      }
    }
    // 되돌아가는 화살표(평가 → 앞 단계)
    const xe = 40 + 5 * (bw + 30) + bw / 2;
    const xs = 40 + 2 * (bw + 30) + bw / 2;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 4;
    g.setLineDash([14, 10]);
    g.beginPath();
    g.moveTo(xe, y + bh + 6);
    g.lineTo(xe, y + bh + 44);
    g.lineTo(xs, y + bh + 44);
    g.lineTo(xs, y + bh + 14);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(xs, y + bh + 6);
    g.lineTo(xs - 10, y + bh + 24);
    g.lineTo(xs + 10, y + bh + 24);
    g.closePath();
    g.fill();
    g.font = `800 28px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(T.board.back, (xs + xe) / 2, y + bh + 52);
    // 네 단계 묶음
    const y4 = y + bh + 120;
    g.textAlign = 'left';
    g.fillStyle = '#f3f0e4';
    g.font = `800 30px ${FONT}`;
    g.fillText(FOUR_NOTE, 40, y4);
    const spans: [number, number][] = [
      [0, 0],
      [1, 3],
      [4, 4],
      [5, 5]
    ];
    spans.forEach(([a, bb], k) => {
      const xa = 40 + a * (bw + 30);
      const xb = 40 + bb * (bw + 30) + bw;
      g.fillStyle = fourCol[k]!;
      roundRect(g, xa, y4 + 50, xb - xa, 64, 12);
      g.fill();
      g.fillStyle = '#1e2a22';
      g.font = `900 28px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(STEPS4[k]!, (xa + xb) / 2, y4 + 82);
      g.textAlign = 'left';
      g.textBaseline = 'top';
    });
  });
  brd.position.set(x0, 2.35, z);
  c.kit.root.add(brd);
}

// ───────── 소품: 작업대·의자·재료 선반·골판지 상자(이름표 없음) ─────────

function props(c: Ctx): void {
  const M = c.M;
  const g = new THREE.Group();
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, ry = 0): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
  };
  // 작업대(합판 윗면 + 쇠 다리) — 벽 앞 빈자리
  const bench = (x: number, z: number, ry: number): void => {
    const grp = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.7), M.ply);
    top.position.y = 0.78;
    grp.add(top);
    for (const [lx, lz] of [
      [-0.74, -0.3],
      [0.74, -0.3],
      [-0.74, 0.3],
      [0.74, 0.3]
    ] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.76, 0.05), M.steelDark);
      leg.position.set(lx, 0.38, lz);
      grp.add(leg);
    }
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.6), M.woodLight);
    shelf.position.y = 0.22;
    grp.add(shelf);
    // 위에 종이 묶음·테이프 둘레
    const pap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.21), M.paper);
    pap.position.set(-0.4, 0.82, 0);
    const tp = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.02, 6, 16), M.tape);
    tp.rotation.x = Math.PI / 2;
    tp.position.set(0.3, 0.82, 0.05);
    grp.add(pap, tp);
    grp.position.set(x, 0, z);
    grp.rotation.y = ry;
    g.add(grp);
    c.kit.collider.addBox(x, z, Math.abs(Math.cos(ry)) * 0.85 + Math.abs(Math.sin(ry)) * 0.4, Math.abs(Math.sin(ry)) * 0.85 + Math.abs(Math.cos(ry)) * 0.4);
  };
  bench(-8.4, -10.2, 0);
  bench(1.4, -10.2, 0);
  bench(17.8, 10.2, 0);
  bench(-19.0, 10.2, 0);
  // 둥근 의자
  for (const [x, z] of [
    [-8.9, -9.4],
    [-7.9, -9.4],
    [0.9, -9.4],
    [17.3, 9.4],
    [-19.5, 9.4]
  ] as const) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 14), M.purple);
    seat.position.set(x, 0.46, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6), M.steelDark);
    post.position.set(x, 0.22, z);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 14), M.steelDark);
    foot.position.set(x, 0.015, z);
    g.add(seat, post, foot);
  }
  // 재료 선반(서쪽 벽 북쪽): 종이 묶음·말아 둔 종이·골판지
  const sx = -W / 2 + 0.45;
  const sz0 = -7.2;
  bx(0.5, 1.6, 2.2, sx, 0.8, sz0, M.woodLight);
  for (let k = 0; k < 4; k++) bx(0.52, 0.03, 2.24, sx, 0.15 + k * 0.45, sz0, M.woodDark);
  const r = rng(5);
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 4; i++) {
      const mat = (i + k) % 3 === 0 ? M.card : (i + k) % 3 === 1 ? M.paper : M.paperB;
      bx(0.36, 0.08 + r() * 0.12, 0.38, sx + 0.02, 0.17 + k * 0.45 + 0.08, sz0 - 0.8 + i * 0.52, mat);
    }
  }
  c.kit.collider.addBox(sx, sz0, 0.3, 1.15);
  // 골판지 상자 더미(동쪽 벽 남쪽)
  for (const [x, z, s, y] of [
    [24.9, 8.6, 0.6, 0.3],
    [24.95, 9.4, 0.5, 0.25],
    [24.9, 8.9, 0.42, 0.81]
  ] as const) bx(s, s, s, x, y, z, M.card, r() * 0.3);
  c.kit.collider.addBox(24.9, 9.0, 0.4, 0.7);
  g.traverse((o) => o.updateMatrix());
  c.statics.add(g);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, w: number, along: 'x' | 'z' = 'z'): void {
  for (const s of [-1, 1]) {
    const px = along === 'x' ? x + (s * w) / 2 : x;
    const pz = along === 'z' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), c.M.woodDark);
    post.position.set(px, 1.25, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(along === 'z' ? 0.5 : 0.12, 0.05, along === 'z' ? 0.12 : 0.5), c.M.steelDark);
    foot.position.set(px, 0.025, pz);
    c.statics.add(post, foot);
  }
  if (along === 'z') c.kit.collider.addBox(x, z, 0.16, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.16);
}

function gates(c: Ctx): void {
  const gz = 9.5;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.4);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.06, gz], rotY: -Math.PI / 2, width: 2.3, y: 1.55, ratio: 0.74 });
  }
}

// ───────── 들어가는 글(통로 가운데에서 남쪽으로 비켜 — 문 정면을 막지 않는다) ─────────

function entrance(c: Ctx): void {
  // 통로 남쪽 가장자리에 통로를 보며 선다(들어서서 오른쪽으로 고개를 돌리면 읽힌다)
  const x = -23.4;
  const z = 3.35;
  stand(c, x, z, 2.5, 'x');
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: SV_COLOR, pos: [x, z - 0.06], rotY: Math.PI, width: 2.4, y: 1.6, ratio: 0.92 });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: SV_COLOR, pos: [W / 2 - 0.1, -5.2], rotY: -Math.PI / 2, width: 2.6, y: 1.95, ratio: 0.7 });
}

// ───────── 작업실 안전 수칙(남쪽 벽, 셋째 구역) ─────────

function safetyPanel(c: Ctx): void {
  const S = T.safety;
  c.kit.panel({
    title: S.title,
    kicker: S.kicker,
    color: C_COLOR,
    pos: [10.2, D / 2 - 0.1],
    rotY: Math.PI,
    width: 2.8,
    y: 2.5,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const rh = Math.min(70, gh / S.rows.length);
      S.rows.forEach((row, i) => {
        const y = gy + i * rh;
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)';
        roundRect(g, gx, y + 4, gw, rh - 8, 10);
        g.fill();
        g.fillStyle = css(C_COLOR);
        g.font = `900 30px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(String(i + 1), gx + 18, y + rh / 2);
        g.fillStyle = '#f4f0ee';
        g.font = `800 30px ${FONT}`;
        g.fillText(row, gx + 60, y + rh / 2);
      });
    }
  });
}
