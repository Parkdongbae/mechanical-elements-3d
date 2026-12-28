// 자동차의 관 방 꾸밈(주인): 정비소·시험장 — 칠한 콘크리트 블록 벽(위는 골함석) + 붉은 칠 강철 H형 기둥(아래 노랑·검정 경고 띠), 벽에 그린 셔터 문,
// 천장 강철 I형 보와 긴 형광등(묶음 'car:ceiling' — 위에서 내려다볼 때 숨긴다), 천장 구역 표지, 에폭시 바닥(구역 색)과
// 가운데 시험 주행로(아스팔트 띠·노란 가운데 점선·흰 가장자리 선·「그래서 → 다음」 화살표·넷째 구역 건널목), 연도 띠 넷(1859·1885·1893·1903),
// 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 벽 패널 넷(기둥 발명품 여섯 물음 자리 둘·섀시 다섯 부분·힘의 줄기), 나가는 길 패널,
// 빈자리를 채우는 이름 없는 소품(두 기둥 리프트와 올린 차체·타이어 더미·공구 수레·기름통·교통 고깔·작업대·바퀴 받침).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, CAR_COLOR, CAR_2, TUBE, rng } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, BOOTH_X, BOOTH_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isTransHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;
/** 블록 벽 높이(그 위는 골함석) */
const BLOCK_H = 4.2;
const TIN_H = 6.0;
/** 강철 기둥 x(북·남 벽 앞) — 엔진 시험실 자리는 뺀다 */
const COL_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
const BOOTH: [number, number] = [BOOTH_X - BOOTH_W / 2 - 0.4, BOOTH_X + BOOTH_W / 2 + 0.4];
/** 벽에 그린 셔터 문 [x, 벽(−1 북 / 1 남)] */
const SHUTTERS: [number, number][] = [
  [-12.75, 1],
  [6.2, -1],
  [26.2, -1]
];

/** 구역 x 범위·색 */
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR }
];
/** 넷째 구역 건널목 가운데 x */
const CROSS_X = 24.0;

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 강철 I형 보 + 긴 형광등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'car:ceiling';
  c.kit.root.add(ceil);
  const st = c.M.steelDark;
  const yb = 6.45;
  // 남북으로 걸친 I형 보(위·아래 날개 + 가운데 판)
  for (const x of COL_X) {
    for (const dy of [-0.16, 0.16]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, D - 0.3), st);
      f.position.set(x, yb + dy, 0);
      ceil.add(f);
    }
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.32, D - 0.3), st);
    web.position.set(x, yb, 0);
    ceil.add(web);
  }
  // 동서로 걸친 도리
  for (const z of [-9, -4.5, 0, 4.5, 9]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.12, 0.1), st);
    b.position.set(0, yb + 0.26, z);
    ceil.add(b);
  }
  // 긴 형광등(보 사이, 다섯 줄): 매단 줄 + 등 몸 + 빛 판
  const tube = c.M.tube;
  const body = c.M.alu;
  for (let x = COL_X[0]! + 3; x < W / 2; x += 6) {
    for (const z of [-8.2, -4.0, 0, 4.0, 8.2]) {
      const ly = 5.35;
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.26), body);
      box.position.set(x, ly + 0.04, z);
      const lit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.02, 0.16), tube);
      lit.position.set(x, ly - 0.005, z);
      ceil.add(box, lit);
      for (const dx of [-1.0, 1.0]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, yb - 0.16 - ly, 4), st);
        w.position.set(x + dx, (yb - 0.16 + ly) / 2, z);
        ceil.add(w);
      }
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z = 0): void => {
      const p = new THREE.PointLight(col, k * 0.45, 0, 1.4);
      p.position.set(x, H - 2.2, z);
      c.kit.root.add(p);
    };
    add(TUBE, 220, -28);
    add(TUBE, 300, -20);
    add(TUBE, 300, -10);
    add(TUBE, 320, 0);
    add(TUBE, 300, 9);
    add(TUBE, 300, 18);
    add(TUBE, 280, 26);
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.45);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#1a1716';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f8f5f2';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'car:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 5.6;
  const top = 6.3;
  ZONES.forEach((z, i) => {
    // 첫째 구역 표지는 엔진 시험실 앞을 가리지 않게 조금 동쪽으로
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'A' ? 1.6 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.steelDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.steelDark);
      w.position.set(sx, (top + sy + 0.53) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 })));
}

// ───────── 바닥: 에폭시 + 구역 색 구획 · 가운데 시험 주행로 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 에폭시 판 이음매(4 m 칸)
    g.globalAlpha = b ? 0.14 : 0.1;
    g.strokeStyle = b ? '#6b6966' : '#bdb8b2';
    g.lineWidth = 2;
    for (let x = 0; x <= W; x += 4) {
      g.beginPath();
      g.moveTo(x * PX, 0);
      g.lineTo(x * PX, D * PX);
      g.stroke();
    }
    for (let z = 1; z < D; z += 4) {
      g.beginPath();
      g.moveTo(0, z * PX);
      g.lineTo(W * PX, z * PX);
      g.stroke();
    }
    // 들어가는 곳(옅은 살구)
    g.fillStyle = css(CAR_2);
    g.globalAlpha = b ? 0.3 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = b ? 0.14 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = b ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 시험 주행로(아스팔트 띠) — 들어가는 곳 끝부터 동쪽 문 앞까지
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.2);
    g.globalAlpha = b ? 0.75 : 0.85;
    g.fillStyle = b ? '#6a6c70' : '#1d1e20';
    g.fillRect(ax0, toZ(-AISLE), ax1 - ax0, toZ(AISLE) - toZ(-AISLE));
    // 흰 가장자리 선
    g.globalAlpha = b ? 0.9 : 0.7;
    g.fillStyle = '#f2f2ee';
    for (const zz of [-AISLE + 0.12, AISLE - 0.12]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 노란 가운데 점선(띠 자리와 화살표 자리는 비운다)
    g.fillStyle = '#f0c020';
    for (let x = X_A + 1.0; x < X_END - 2.4; x += 1.6) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.0)) continue;
      if (Math.abs(x - CROSS_X) < 1.6) continue;
      g.fillRect(toX(x), toZ(-0.95) - 4, 0.8 * PX, 8);
      g.fillRect(toX(x), toZ(0.95) - 4, 0.8 * PX, 8);
    }
    // 건널목(넷째 구역): 길을 가로지르는 흰 줄
    g.fillStyle = '#f4f4f0';
    g.globalAlpha = b ? 0.92 : 0.75;
    for (let z = -AISLE + 0.35; z < AISLE - 0.3; z += 0.62) g.fillRect(toX(CROSS_X - 1.1), toZ(z), 2.2 * PX, 0.34 * PX);
    // 「그래서 → 다음」 화살표(주행로 가운데, 서 → 동)
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.8; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      if (Math.abs(x - CROSS_X) < 2.2) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = b ? 0.95 : 0.8;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = '#f4f4f0';
      g.beginPath();
      g.moveTo(cx - L / 2, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.22);
      g.lineTo(cx + L / 2 - w * 1.3, cz - w * 0.55);
      g.lineTo(cx + L / 2, cz);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.55);
      g.lineTo(cx + L / 2 - w * 1.3, cz + w * 0.22);
      g.lineTo(cx - L / 2, cz + w * 0.22);
      g.closePath();
      g.fill();
      if (label) {
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    // 주행로 이름(시작점, 동쪽을 보는 사람이 읽게)
    g.save();
    g.translate(toX(X_A + 1.0), toZ(0));
    g.rotate(Math.PI / 2);
    g.fillStyle = '#f4f4f0';
    g.font = `900 ${Math.round(0.34 * PX)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(T.laneTag, 0, 0);
    g.restore();
    // 주차 칸 선(전시대 줄 앞, 흰 선 짧게)
    g.globalAlpha = b ? 0.5 : 0.35;
    g.fillStyle = '#f4f4f0';
    for (let x = X_B + 1.5; x < X_END - 2; x += 3.0) {
      if ([X_C, X_D].some((bx) => Math.abs(x - bx) < 1.0)) continue;
      for (const s of [-1, 1]) g.fillRect(toX(x) - 3, toZ(s * (AISLE + 0.15)) - (s < 0 ? 1.4 * PX : 0), 6, 1.4 * PX);
    }
    // 엔진 시험실 앞 노랑·검정 빗금(들어가는 자리)
    g.globalAlpha = b ? 0.75 : 0.6;
    const bx0 = toX(BOOTH_X - BOOTH_W / 2);
    const bx1 = toX(BOOTH_X + BOOTH_W / 2);
    const bz0 = toZ(-7.9);
    const bz1 = toZ(-7.6);
    g.save();
    g.beginPath();
    g.rect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    g.clip();
    for (let x = bx0 - 40; x < bx1 + 40; x += 28) {
      g.fillStyle = '#e8b923';
      g.beginPath();
      g.moveTo(x, bz1);
      g.lineTo(x + 14, bz1);
      g.lineTo(x + 26, bz0);
      g.lineTo(x + 12, bz0);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = -1;
  tmesh.name = 'car:floorTint';
  c.kit.root.add(tmesh);
}

// ───────── 연도 띠 넷(공용 yearBand) ─────────

function bands(c: Ctx): void {
  const list: [number, { year?: string; text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, year: bb.year, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 칠한 블록 + 골함석 + 붉은 강철 기둥 + 셔터 문 ─────────

function blockTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = bright ? '#c9c4bb' : '#3e3b38';
    g.fillRect(0, 0, 512, 512);
    const r = rng(5);
    const rows = 5;
    const bh = 512 / rows;
    const bw = 256;
    for (let i = 0; i < rows; i++) {
      const off = (i % 2) * (bw / 2);
      for (let x = -bw; x < 512 + bw; x += bw) {
        const v = 0.94 + r() * 0.08;
        const base = bright ? [222, 218, 210] : [104, 100, 96];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(x + off + 3, i * bh + 3, bw - 6, bh - 6);
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function tinTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(256, 64, (g) => {
    const grd = g.createLinearGradient(0, 0, 256, 0);
    const a = bright ? '#b9bcc0' : '#4a4d51';
    const bb = bright ? '#e3e5e8' : '#6a6e73';
    for (let i = 0; i <= 8; i++) grd.addColorStop(i / 8, i % 2 ? bb : a);
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 64);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 판 하나(가로 len, 높이 h, 앞면 +z) — 텍스처 한 장이 가로 ux m × 세로 uy m 가 되게 UV 를 늘린다 */
function wallPlane(len: number, h: number, ux: number, uy: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / ux), uv.getY(k) * (h / uy));
  return geo;
}

function walls(c: Ctx): void {
  const block = c.P.get('car:blockWall', () => new THREE.MeshStandardMaterial({ map: blockTexture(c.bright), roughness: 0.9, metalness: 0 }));
  const tin = c.P.get('car:tinWall', () => new THREE.MeshStandardMaterial({ map: tinTexture(c.bright), roughness: 0.5, metalness: 0.6 }));
  const bg: THREE.BufferGeometry[] = [];
  const tg: THREE.BufferGeometry[] = [];
  const base = 0.3;
  const hb = BLOCK_H - base;
  const ht = TIN_H - BLOCK_H;
  const put = (list: THREE.BufferGeometry[], len: number, h: number, ux: number, uy: number, rot: number, x: number, y: number, z: number): void => {
    const geo = wallPlane(len, h, ux, uy);
    geo.rotateY(rot);
    geo.translate(x, y, z);
    list.push(geo);
  };
  // 북·남 벽
  for (const s of [-1, 1]) {
    const rot = s > 0 ? Math.PI : 0;
    const z = s * (D / 2 - 0.045);
    put(bg, W - 0.1, hb, 1.6, 1.0, rot, 0, base + hb / 2, z);
    put(tg, W - 0.1, ht, 0.8, ht, rot, 0, BLOCK_H + ht / 2, z);
  }
  // 서·동 벽(문 자리 |z| < 2.2 는 비움)
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const rot = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      put(bg, len, hb, 1.6, 1.0, rot, sx * (W / 2 - 0.045), base + hb / 2, s * (2.2 + len / 2));
      put(tg, len, ht, 0.8, ht, rot, sx * (W / 2 - 0.045), BLOCK_H + ht / 2, s * (2.2 + len / 2));
    }
  }
  const bm = new THREE.Mesh(mergeGeometries(bg, false)!, block);
  bm.name = 'car:block';
  const tm = new THREE.Mesh(mergeGeometries(tg, false)!, tin);
  tm.name = 'car:tin';
  c.statics.add(bm, tm);
  const g = new THREE.Group();
  // 걸레받이(검정 고무 띠)와 블록 위 강철 턱
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.06);
    const sk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.1), c.M.rubber);
    sk.position.set(0, base / 2, z);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.08, 0.14), c.M.steelDark);
    ledge.position.set(0, BLOCK_H + 0.04, z);
    g.add(sk, ledge);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, base, len), c.M.rubber);
      sk.position.set(sx * (W / 2 - 0.06), base / 2, s * (2.2 + len / 2));
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, len), c.M.steelDark);
      ledge.position.set(sx * (W / 2 - 0.06), BLOCK_H + 0.04, s * (2.2 + len / 2));
      g.add(sk, ledge);
    }
  }
  // 붉은 칠 H형 강철 기둥(북·남 벽 앞) + 아래 노랑·검정 경고 띠
  const top = TIN_H + 0.3;
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.3);
    const xs = COL_X.filter((x) => !(s < 0 && x > BOOTH[0] && x < BOOTH[1]));
    for (const x of xs) {
      for (const dz of [-0.13, 0.13]) {
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.3, top, 0.03), c.M.red);
        fl.position.set(x, top / 2, z + dz);
        g.add(fl);
      }
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.03, top, 0.26), c.M.red);
      web.position.set(x, top / 2, z);
      g.add(web);
      for (let k = 0; k < 4; k++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.15, 0.3), k % 2 ? c.M.rubber : c.M.yellow);
        band.position.set(x, 0.08 + k * 0.15, z);
        g.add(band);
      }
      c.kit.collider.addBox(x, z, 0.22, 0.22);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.24, 0.2), c.M.redDark);
    beam.position.set(0, top + 0.05, z);
    g.add(beam);
  }
  // 셔터 문(벽에 붙인 납작한 판: 골 무늬 + 위 상자 + 양옆 레일)
  const shut = c.P.get('car:shutter', () => new THREE.MeshStandardMaterial({ map: shutterTexture(c.bright), roughness: 0.55, metalness: 0.5 }));
  for (const [x, s] of SHUTTERS) {
    const z = s * (D / 2 - 0.1);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.4), shut);
    p.position.set(x, 0.3 + 1.7, z);
    if (s > 0) p.rotation.y = Math.PI;
    const boxTop = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.36, 0.3), c.M.steelDark);
    boxTop.position.set(x, 3.9, z);
    g.add(p, boxTop);
    for (const dx of [-1.88, 1.88]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.6, 0.14), c.M.steelDark);
      rail.position.set(x + dx, 1.9, z);
      g.add(rail);
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.4], yaw: Math.PI / 2, color: CAR_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 5.8], yaw: Math.PI / 2, color: CAR_COLOR }
    ],
    0.2
  );
  t.name = 'car:entryTags';
  c.kit.root.add(t);
}

function shutterTexture(bright: boolean): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = bright ? '#a9adb2' : '#555a5f';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12) {
      g.fillStyle = bright ? '#d7dade' : '#777c82';
      g.fillRect(0, y, 256, 5);
      g.fillStyle = bright ? '#878b90' : '#3c4044';
      g.fillRect(0, y + 10, 256, 2);
    }
    g.fillStyle = bright ? '#6d7176' : '#2e3135';
    g.fillRect(0, 246, 256, 10);
    g.fillStyle = '#e8b923';
    g.fillRect(110, 236, 36, 8);
  });
}

// ───────── 정비소 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const col = c.kit.collider;
  const r = rng(31);
  // 두 기둥 리프트와 올린 차체(첫째 구역 남쪽 벽 앞, 셔터 문 앞)
  {
    const [lx0, lx1, lz] = [-15.0, -10.5, 11.0];
    for (const x of [lx0, lx1]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.4, 0.34), M.red), x, 1.7, lz);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), M.steelDark), x, 0.03, lz);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), M.steelDark), x, 1.55, lz);
      // 받침 팔 둘(차 밑으로)
      for (const dz of [-0.75, 0.75]) add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 1.5), M.steel), x + (x < -12 ? 0.55 : -0.55), 1.5, lz + dz * 0.5, 0, x < -12 ? 0.5 * Math.sign(dz) : -0.5 * Math.sign(dz));
    }
    add(new THREE.Mesh(new THREE.BoxGeometry(lx1 - lx0 + 0.34, 0.16, 0.3), M.red), (lx0 + lx1) / 2, 3.45, lz);
    // 올린 차체(바퀴 넷 + 차 몸 + 지붕) — 아래가 1.6 m 높이
    const cx = (lx0 + lx1) / 2;
    const y0 = 1.62;
    add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 1.5), M.blue), cx, y0 + 0.35, lz);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 1.36), M.blue), cx - 0.2, y0 + 0.82, lz);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.36, 1.38), M.glass), cx - 0.2, y0 + 0.82, lz);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-0.72, 0.72]) {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 16), M.tire), cx + dx, y0 + 0.14, lz + dz, Math.PI / 2);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.21, 12), M.alu), cx + dx, y0 + 0.14, lz + dz, Math.PI / 2);
      }
    }
    col.addBox(lx0, lz, 0.4, 0.4);
    col.addBox(lx1, lz, 0.4, 0.4);
    col.addBox(cx, lz, 1.9, 0.85);
  }
  // 타이어 더미(둘째 구역 남쪽)
  const tireAt = (x: number, z: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.12, 8, 18), M.tire), x + (r() - 0.5) * 0.05, 0.12 + i * 0.235, z + (r() - 0.5) * 0.05, Math.PI / 2);
    }
    col.addCircle(x, z, 0.5);
  };
  tireAt(-0.9, 10.7, 5);
  tireAt(0.1, 11.2, 3);
  tireAt(-0.6, 11.7, 2);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.12, 8, 18), M.tire), 0.8, 0.42, 11.75, 0.15, 0, 0);
  // 공구 수레(둘째·셋째 구역 북쪽 벽 앞)
  {
    const [x, z] = [4.6, -11.3];
    add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.55), M.red), x, 0.55, z);
    for (let k = 0; k < 4; k++) add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.01), M.steelDark), x, 0.3 + k * 0.2, z + 0.28);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.04, 0.6), M.steelDark), x, 1.02, z);
    for (const dx of [-0.48, 0.48]) for (const dz of [-0.22, 0.22]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), M.rubber), x + dx, 0.05, z + dz, Math.PI / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.06), M.chrome), x - 0.2, 1.06, z - 0.05, 0, 0.4);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), M.chrome), x + 0.25, 1.06, z + 0.05, 0, 0, Math.PI / 2);
    col.addBox(x, z, 0.65, 0.4);
  }
  // 기름통 셋(셋째 구역 남쪽)
  for (const [x, z, k] of [
    [14.6, 10.6, 0],
    [15.3, 10.9, 1],
    [14.9, 11.5, 0]
  ] as const) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 18), k ? M.blue : M.red), x, 0.44, z);
    for (const y of [0.25, 0.63]) add(new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.015, 4, 20), M.steelDark), x, y, z, Math.PI / 2);
  }
  col.addCircle(14.95, 11.0, 0.95);
  // 기름 얼룩(바닥, 아주 옅게)
  {
    const s = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), c.P.get('car:stain', () => new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: c.bright ? 0.08 : 0.16, depthWrite: false })));
    s.rotation.x = -Math.PI / 2;
    s.position.set(14.3, 0.008, 9.9);
    g.add(s);
  }
  // 교통 고깔(넷째 구역 건널목 양옆, 주행로 밖)
  for (const [x, z] of [
    [CROSS_X - 1.5, -2.85],
    [CROSS_X + 1.5, -2.85],
    [CROSS_X - 1.5, 2.85],
    [CROSS_X + 1.5, 2.85],
    [-27.4, 10.6],
    [-27.0, 11.3]
  ] as const) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.36), M.rubber), x, 0.015, z);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 12), c.P.get('car:cone', () => new THREE.MeshStandardMaterial({ color: 0xf06a1c, roughness: 0.5 }))), x, 0.28, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.08, 12), M.white), x, 0.3, z);
    col.addCircle(x, z, 0.24);
  }
  // 작업대(들어가는 곳 북쪽 벽 앞) + 바이스 + 바퀴 받침
  {
    const [x, z] = [-27.6, -11.8];
    add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.8), M.wood), x, 0.92, z);
    for (const dx of [-0.92, 0.92]) for (const dz of [-0.34, 0.34]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), M.steelDark), x + dx, 0.45, z + dz);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.03, 0.7), M.steelDark), x, 0.2, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.18), M.blue), x + 0.6, 1.03, z + 0.2);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.08, 8, 16), M.tire), x - 0.4, 1.03, z, Math.PI / 2);
    // 벽의 공구판
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 0.03), M.woodDark), x, 1.75, -D / 2 + 0.12);
    for (let i = 0; i < 6; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3 + r() * 0.2, 0.03), M.chrome), x - 0.75 + i * 0.3, 1.75, -D / 2 + 0.16, 0, 0, (r() - 0.5) * 0.4);
    col.addBox(x, z, 1.1, 0.5);
  }
  // 바퀴 받침 둘(넷째 구역 남쪽 벽 앞)
  for (const x of [28.2, 28.9]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.5), M.yellow), x, 0.08, 11.6);
  }
  // 타이어 걸이(셋째 구역 북쪽 벽 앞): 강철 틀 + 세운 타이어 넷
  {
    const [x, z] = [17.9, -11.9];
    for (const dx of [-1.1, 1.1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 0.06), M.steelDark), x + dx, 0.7, z);
    for (const y of [0.45, 1.15]) add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 0.5), M.steelDark), x, y, z);
    for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 8, 18), M.tire), x - 0.8 + i * 0.53, 0.5 + 0.3, z, 0, Math.PI / 2);
    col.addBox(x, z, 1.25, 0.4);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), c.M.red);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.steelDark);
    foot.position.set(px, 0.025, pz);
    c.statics.add(post, foot);
  }
  if (axis === 'x') c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
  else c.kit.collider.addBox(x, z, w / 2 + 0.1, 0.18);
}

function gates(c: Ctx): void {
  const gz = 10.4;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 'x', 2.8);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.7 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -23.6;
  stand(c, x, 0, 'x', 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: CAR_COLOR, pos: [x - 0.07, 0], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.98 });
  // 뒷면(동쪽에서 돌아오는 사람): 관람 순서 지도
  k.panel({
    title: T.walk,
    color: CAR_COLOR,
    pos: [x + 0.07, 0],
    rotY: Math.PI / 2,
    width: 2.6,
    y: 1.62,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(ZONES[i]!.color);
        g.globalAlpha = 0.9;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#141010';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 16;
        const words = T.zones[i]!.t.split(' ');
        let fs = 26;
        const fit = (s: string): void => {
          g.font = `800 ${fs}px ${FONT}`;
          while (fs > 14 && g.measureText(s).width > colW) g.font = `800 ${--fs}px ${FONT}`;
        };
        const half = Math.ceil(words.length / 2);
        const lines = colW < 190 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [T.zones[i]!.t];
        lines.forEach((l) => fit(l));
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 22 + (j - (lines.length - 1) / 2) * (fs + 4)));
        const yr = T.zones[i]!.k.split(' · ')[1] ?? '';
        g.font = `700 ${Math.min(20, fs)}px ${FONT}`;
        g.fillText(yr, cx, gy + gh / 2 + 34);
      }
    }
  });
}

// ───────── 벽 패널: 기둥 발명품 여섯 물음 자리 둘(북쪽 벽) · 섀시 다섯 부분(북쪽 벽) · 힘의 줄기(남쪽 벽) ─────────

function rowsDraw(rows: [string, string][], color: number, split = 0.46) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, bb], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#f4f0ee';
      let fs = 28;
      g.font = `700 ${fs}px ${FONT}`;
      while (fs > 16 && g.measureText(bb).width > gw * (1 - split) - 14) g.font = `700 ${--fs}px ${FONT}`;
      g.fillText(bb, gx + gw * split, y + rh / 2);
    });
  };
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-23.8, nz], rotY: 0, width: 2.9, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR, 0.4) });
  k.panel({ title: T.wallB.title, kicker: T.wallB.kicker, color: B_COLOR, pos: [-1.8, nz], rotY: 0, width: 2.9, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallB.rows, B_COLOR, 0.4) });
  k.panel({ title: T.five.title, kicker: T.five.kicker, color: C_COLOR, pos: [11.8, nz], rotY: 0, width: 2.9, y: 2.35, ratio: 0.62, drawAt: 'bottom', draw: rowsDraw(T.five.rows, C_COLOR, 0.42) });
  const P = T.power;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: D_COLOR,
    pos: [8.4, sz],
    rotY: Math.PI,
    width: 2.9,
    y: 2.45,
    ratio: 0.6,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = P.steps.length;
      const bw = (gw - (n - 1) * 26) / n;
      P.steps.forEach((s, i) => {
        const x = gx + i * (bw + 26);
        const here = i === n - 1;
        g.fillStyle = here ? css(CAR_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = '#f8f4f2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 26;
        const words = s.split(' ');
        const lines: string[] = [];
        let cur = '';
        g.font = `800 ${fs}px ${FONT}`;
        for (const w of words) {
          const t = cur ? `${cur} ${w}` : w;
          if (g.measureText(t).width > bw - 20 && cur) {
            lines.push(cur);
            cur = w;
          } else cur = t;
        }
        if (cur) lines.push(cur);
        while (fs > 16 && lines.length * (fs + 6) > gh - 60) fs--;
        g.font = `800 ${fs}px ${FONT}`;
        lines.forEach((l, j) => g.fillText(l, x + bw / 2, gy + 30 + (gh - 40) / 2 + (j - (lines.length - 1) / 2) * (fs + 6)));
        if (here) {
          g.fillStyle = css(CAR_COLOR);
          g.font = `900 24px ${FONT}`;
          g.fillText(P.here, x + bw / 2, gy + 12);
        }
        if (i < n - 1) {
          g.fillStyle = '#f0d8cf';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 13, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isTransHallOpen('sky');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: E.title, body, kicker: E.kicker, color: 0x4f9ad8, pos: [W / 2 - OFF, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.78 });
}
