// 증기와 철도의 관 방 꾸밈(주인): 벽돌 벽(아래 돌 기단) + 무쇠 기둥과 아치 보 — 기관실·옛 역 같은 느낌,
// 천장 무쇠 트러스와 가스등(묶음 'steam:ceiling' — 위에서 내려다볼 때 숨긴다), 천장 구역 표지, 바닥 구획(구역 색)과 가운데 통로 「그래서 → 다음」 화살표,
// 연도 띠 넷(1698·1801·1807·1841), 둘째 구역을 가로지르는 실제 레일(침목·자갈·양 끝 막이), 구역 입구 패널 넷, 들어가는 글·관람 순서 지도,
// 벽 패널 셋(기둥 발명품 여섯 물음 자리 둘·힘의 줄기), 나가는 길 패널, 빈자리를 채우는 이름 없는 시대 소품(석탄 더미·급수탑·통·광차·침목 더미·신호기·짐수레·닻·나무 상자·의자·역 시계).

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, A_COLOR, B_COLOR, C_COLOR, D_COLOR, ST_COLOR, ST_STEAM, GAS, COOL, rod, rng } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, RAIL_Z, RAIL_HALF, RAIL_X } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../../../comm/halls/mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이(벽돌 판 앞) */
const OFF = 0.1;
/** 벽돌 높이(그 위는 아치 보) */
const BRICK_H = 4.9;
/** 무쇠 기둥 x(북·남 벽 앞) — 기관실(북쪽 x −17.8 ~ −11.4) 자리는 뺀다 */
const COL_X = [-27, -21, -15, -9, -3, 3, 9, 15, 21, 27];
const BOOTH_X: [number, number] = [-18.0, -11.2];

/** 구역 x 범위·색 */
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
  rail(c);
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 무쇠 트러스 + 가스등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'steam:ceiling';
  c.kit.root.add(ceil);
  const iron = c.M.castIron;
  const yb = 6.25;
  const yTop = H - 0.12;
  // 트러스(기둥마다 남북으로 걸친다): 아래 현·위 두 서까래·세로대·빗대
  for (const x of COL_X) {
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, D - 0.4), iron);
    bottom.position.set(x, yb, 0);
    ceil.add(bottom);
    for (const s of [-1, 1]) {
      ceil.add(rod([x, yb, s * (D / 2 - 0.3)], [x, yTop, 0], 0.06, iron, 6));
      for (let k = 1; k <= 4; k++) {
        const z = s * (D / 2 - 0.3) * (1 - k / 5);
        const y = yb + (yTop - yb) * (k / 5);
        ceil.add(rod([x, yb, z], [x, y, z], 0.025, iron, 5));
        const z2 = s * (D / 2 - 0.3) * (1 - (k - 1) / 5);
        ceil.add(rod([x, yb, z2], [x, y, z], 0.02, iron, 5));
      }
    }
  }
  // 도리(동서로 걸친 가는 보)
  for (const z of [-8.4, -4.2, 0, 4.2, 8.4]) {
    const y = yb + (yTop - yb) * (1 - Math.abs(z) / (D / 2 - 0.3));
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.09, 0.09), iron);
    b.position.set(0, y + 0.06, z);
    ceil.add(b);
  }
  // 가스등(트러스 사이, 세 줄): 줄 + 갓 + 유리 등불
  const metal = c.M.brassDark;
  const globe = c.P.get('st:gasGlobe', () => emissive(GAS, c.bright ? 2.4 : 3.4));
  for (let x = COL_X[0]! + 3; x < W / 2; x += 6) {
    for (const z of [-7, 0, 7]) {
      const y0 = yb + (yTop - yb) * (1 - Math.abs(z) / (D / 2 - 0.3));
      const ly = 5.0;
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, y0 - ly, 4), metal);
      cable.position.set(x, (y0 + ly) / 2, z);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.16, 12, 1, true), metal);
      shade.position.set(x, ly - 0.04, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), globe);
      bulb.position.set(x, ly - 0.2, z);
      ceil.add(cable, shade, bulb);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z = 0): void => {
      const p = new THREE.PointLight(col, k * 0.45, 0, 1.4);
      p.position.set(x, H - 2.0, z);
      c.kit.root.add(p);
    };
    add(GAS, 220, -28);
    add(GAS, 300, -20);
    add(GAS, 300, -10);
    add(GAS, 320, 0);
    add(GAS, 300, 8);
    add(COOL, 260, (X_C + X_D) / 2);
    add(GAS, 280, (X_D + X_END) / 2);
    const fm = c.kit.floors[0]?.mesh.material as THREE.MeshStandardMaterial | undefined;
    if (fm && 'roughness' in fm) fm.roughness = Math.max(fm.roughness, 0.5);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#141a16';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#f6f8f4';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'steam:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 5.5;
  const top = 6.2;
  ZONES.forEach((z, i) => {
    // 첫째 구역 표지는 기관실 앞을 가리지 않게 조금 동쪽으로
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'A' ? 1.2 : 0);
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.ironDark);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.ironDark);
      w.position.set(sx, (top + sy + 0.53) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 })));
}

// ───────── 바닥: 돌 판 무늬 + 구역 색 구획 · 가운데 통로 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 돌 판 이음매(큰 판 2 m × 1 m, 줄마다 엇갈림)
    g.globalAlpha = c.bright ? 0.16 : 0.12;
    g.strokeStyle = c.bright ? '#6d665c' : '#bfb6a6';
    g.lineWidth = 2;
    for (let zi = 0; zi < D; zi++) {
      const zz = zi * PX;
      g.beginPath();
      g.moveTo(0, zz);
      g.lineTo(W * PX, zz);
      g.stroke();
      for (let x = (zi % 2) * 1; x < W; x += 2) {
        g.beginPath();
        g.moveTo(x * PX, zz);
        g.lineTo(x * PX, zz + PX);
        g.stroke();
      }
    }
    // 들어가는 곳(증기 흰색)
    g.fillStyle = css(ST_STEAM);
    g.globalAlpha = c.bright ? 0.22 : 0.06;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = c.bright ? 0.15 : 0.08;
      roundRect(g, x0, 14, x1 - x0, D * PX - 28, 36);
      g.fill();
      g.globalAlpha = c.bright ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 6;
      roundRect(g, x0 + 12, 26, x1 - x0 - 24, D * PX - 52, 30);
      g.stroke();
    }
    // 가운데 통로 테두리(점선)
    g.globalAlpha = c.bright ? 0.45 : 0.32;
    g.strokeStyle = c.bright ? '#2c4a37' : '#cfe3d4';
    g.lineWidth = 4;
    g.setLineDash([26, 22]);
    for (const zz of [-AISLE, AISLE]) {
      g.beginPath();
      g.moveTo(toX(X_A + 0.8), toZ(zz));
      g.lineTo(toX(X_END - 2.2), toZ(zz));
      g.stroke();
    }
    g.setLineDash([]);
    // 「그래서 → 다음」 화살표(통로 가운데, 서 → 동). 띠 자리는 비운다
    const arrows: [number, boolean][] = [];
    for (let x = X_A + 1.6; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((b) => Math.abs(x - b) < 1.3)) continue;
      arrows.push([x, ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4)]);
    }
    g.globalAlpha = c.bright ? 0.75 : 0.6;
    for (const [x, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = css(ST_COLOR);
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
        g.fillStyle = c.bright ? '#173322' : '#e3f1e6';
        g.font = `800 ${Math.round(0.26 * PX)}px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(T.arrowNext, cx - L / 2, cz + w * 0.75);
      }
    }
    g.globalAlpha = 1;
  });
  tint.anisotropy = 8;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = -1;
  tmesh.name = 'steam:floorTint';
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
  for (const [x, b, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, year: b.year, text: b.text, color, bright: c.bright }));
}

// ───────── 벽: 벽돌 판 + 돌 기단 + 무쇠 기둥과 아치 보 ─────────

function brickTexture(bright: boolean): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g) => {
    const mortar = bright ? '#d9cbb8' : '#3a2c24';
    g.fillStyle = mortar;
    g.fillRect(0, 0, 512, 512);
    const r = rng(7);
    const rows = 8;
    const bh = 512 / rows;
    const bw = 128;
    for (let i = 0; i < rows; i++) {
      const off = (i % 2) * (bw / 2);
      for (let x = -bw; x < 512 + bw; x += bw) {
        const k = r();
        const base = bright ? [176, 98, 72] : [122, 60, 40];
        const v = 0.82 + k * 0.3;
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(x + off + 3, i * bh + 3, bw - 6, bh - 6);
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 벽돌 판 하나(가로 len, 높이 h, 앞면 +z) — 벽돌 크기가 일정하게 UV 를 늘린다(텍스처 한 장 = 가로 2 m × 세로 1 m) */
function brickPlane(len: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(len, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / 2), uv.getY(k) * h);
  return geo;
}

function walls(c: Ctx): void {
  const brick = c.P.get('st:brickWall', () => new THREE.MeshStandardMaterial({ map: brickTexture(c.bright), roughness: 0.92, metalness: 0 }));
  const geos: THREE.BufferGeometry[] = [];
  const base = 0.42;
  const hb = BRICK_H - base;
  // 북·남 벽
  for (const s of [-1, 1]) {
    const geo = brickPlane(W - 0.1, hb);
    if (s > 0) geo.rotateY(Math.PI);
    geo.translate(0, base + hb / 2, s * (D / 2 - 0.045));
    geos.push(geo);
  }
  // 서·동 벽(문 자리 |z| < 2.2 는 비움)
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const geo = brickPlane(len, hb);
      geo.rotateY(sx < 0 ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(sx * (W / 2 - 0.045), base + hb / 2, s * (2.2 + len / 2));
      geos.push(geo);
    }
  }
  const bm = new THREE.Mesh(mergeGeometries(geos, false)!, brick);
  bm.name = 'steam:brick';
  c.statics.add(bm);
  // 돌 기단(아래 띠)과 벽돌 위 무쇠 턱
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.06);
    const st = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, base, 0.12), c.M.stone);
    st.position.set(0, base / 2, z);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.1, 0.16), c.M.castIron);
    ledge.position.set(0, BRICK_H + 0.05, z);
    g.add(st, ledge);
  }
  for (const sx of [-1, 1]) {
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.2;
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, base, len), c.M.stone);
      st.position.set(sx * (W / 2 - 0.06), base / 2, s * (2.2 + len / 2));
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, len), c.M.castIron);
      ledge.position.set(sx * (W / 2 - 0.06), BRICK_H + 0.05, s * (2.2 + len / 2));
      g.add(st, ledge);
    }
  }
  // 무쇠 기둥(북·남 벽 앞) + 기둥 사이 낮은 아치 보 + 맨 위 긴 보
  const iron = c.M.castIron;
  const top = 5.45;
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.36);
    const xs = COL_X.filter((x) => !(s < 0 && x > BOOTH_X[0] && x < BOOTH_X[1]));
    for (const x of xs) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, top - 0.5, 14), iron);
      shaft.position.set(x, 0.5 + (top - 0.5) / 2, z);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), c.M.stone);
      foot.position.set(x, 0.25, z);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.17, 0.28, 14), iron);
      cap.position.set(x, top + 0.1, z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 6, 16), iron);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 1.6, z);
      g.add(shaft, foot, cap, ring);
      c.kit.collider.addCircle(x, z, 0.34);
    }
    // 아치(기둥 사이 6 m, 솟음 0.55 m)
    const span = 6;
    const rise = 0.55;
    const R = (span * span) / 4 / (2 * rise) + rise / 2;
    const ang = 2 * Math.asin(span / 2 / R);
    for (let i = 0; i < COL_X.length - 1; i++) {
      const x0 = COL_X[i]!;
      const mid = x0 + span / 2;
      if (s < 0 && mid > BOOTH_X[0] - 1 && mid < BOOTH_X[1] + 1) continue;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.07, 6, 24, ang), iron);
      arc.rotation.z = Math.PI / 2 - ang / 2;
      arc.position.set(mid, top + 0.24 + rise - R, z);
      g.add(arc);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.22, 0.2), iron);
    beam.position.set(0, top + 0.9, z);
    g.add(beam);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.08, 3.3, -4.4], yaw: Math.PI / 2, color: ST_COLOR },
      { text: T.line, pos: [-W / 2 + 0.08, 3.3, 5.6], yaw: Math.PI / 2, color: ST_COLOR }
    ],
    0.2
  );
  t.name = 'steam:entryTags';
  c.kit.root.add(t);
}

// ───────── 둘째 구역을 가로지르는 레일(자갈 위 침목, 레일 두 줄, 양 끝 막이) ─────────

function rail(c: Ctx): void {
  const g = new THREE.Group();
  const [x0, x1] = RAIL_X;
  const len = x1 - x0;
  const mx = (x0 + x1) / 2;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 2.5), c.M.stone);
  bed.position.set(mx, 0.03, RAIL_Z);
  g.add(bed);
  const r = rng(11);
  for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.62) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 2.2), c.M.sleeper);
    sl.position.set(x, 0.11, RAIL_Z + (r() - 0.5) * 0.04);
    g.add(sl);
  }
  for (const s of [-1, 1]) {
    const z = RAIL_Z + s * RAIL_HALF;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.13), c.M.iron);
    foot.position.set(mx, 0.17, z);
    const web = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.025), c.M.iron);
    web.position.set(mx, 0.225, z);
    const head = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.07), c.M.rail);
    head.position.set(mx, 0.29, z);
    g.add(foot, web, head);
  }
  // 막이(양 끝): 무쇠 기둥 둘 + 붉은 가로보 + 완충기 둘
  for (const [x, dir] of [
    [x0 + 0.15, 1],
    [x1 - 0.15, -1]
  ] as const) {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), c.M.ironDark);
      p.position.set(x, 0.45, RAIL_Z + s * RAIL_HALF);
      const brace = rod([x, 0.75, RAIL_Z + s * RAIL_HALF], [x - dir * 0.7, 0.12, RAIL_Z + s * RAIL_HALF], 0.04, c.M.ironDark, 6);
      const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 12), c.M.iron);
      buf.rotation.z = Math.PI / 2;
      buf.position.set(x + dir * 0.17, 0.62, RAIL_Z + s * 0.55);
      g.add(p, brace, buf);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 1.9), c.M.red);
    beam.position.set(x + dir * 0.02, 0.62, RAIL_Z);
    g.add(beam);
    c.kit.collider.addBox(x - dir * 0.25, RAIL_Z, 0.45, 1.0);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 레일 이름표(서쪽 막이 위, 서쪽에서 오는 사람이 읽게)
  const t = tagSheet([{ text: T.railTag, pos: [x0 - 0.05, 1.12, RAIL_Z], yaw: -Math.PI / 2, color: B_COLOR }], 0.11);
  t.name = 'steam:railTag';
  c.kit.root.add(t);
}

// ───────── 시대 소품(이름표 없음, 움직이지 않음) ─────────

function props(c: Ctx): void {
  const g = new THREE.Group();
  const M = c.M;
  const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh => {
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const r = rng(23);
  // 석탄 더미(첫째 구역 남쪽, 나무 칸막이 안)
  {
    const [cx, cz] = [-23.1, 10.9];
    add(new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.62, 12), M.coal), cx, 0.31, cz);
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2;
      const d = 0.4 + r() * 0.7;
      add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.08 + r() * 0.08, 0), M.coal), cx + Math.cos(a) * d, 0.06 + r() * 0.12, cz + Math.sin(a) * d, r(), r(), r());
    }
    for (const [dx, dz, w, d] of [
      [0, 1.15, 2.4, 0.08],
      [-1.2, 0.4, 0.08, 1.5],
      [1.2, 0.4, 0.08, 1.5]
    ] as const)
      add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), M.woodDark), cx + dx, 0.25, cz + dz);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.36), M.iron), cx + 0.9, 0.62, cz - 0.6, 0.5, 0.4, 0);
    add(rod([cx + 1.05, 0.65, cz - 0.7], [cx + 1.4, 1.1, cz - 1.0], 0.025, M.wood, 6), 0, 0, 0);
    c.kit.collider.addCircle(cx, cz + 0.2, 1.3);
  }
  // 급수탑(첫째 구역 남쪽 동편): 다리 넷 위 물통 + 내림관
  {
    const [cx, cz] = [-9.4, 10.6];
    for (const [dx, dz] of [
      [-0.55, -0.55],
      [0.55, -0.55],
      [-0.55, 0.55],
      [0.55, 0.55]
    ] as const)
      add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), M.castIron), cx + dx, 1.1, cz + dz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.2, 20), M.green), cx, 2.8, cz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 20), M.ironDark), cx, 3.42, cz);
    for (const y of [2.35, 3.2]) add(new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.025, 4, 24), M.ironDark), cx, y, cz, Math.PI / 2);
    add(rod([cx - 0.85, 2.4, cz - 0.2], [cx - 1.5, 2.4, cz - 0.6], 0.07, M.ironDark, 8), 0, 0, 0);
    add(rod([cx - 1.5, 2.4, cz - 0.6], [cx - 1.5, 1.6, cz - 0.6], 0.07, M.ironDark, 8), 0, 0, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 1.3), M.woodDark), cx, 2.2, cz);
    c.kit.collider.addCircle(cx, cz, 0.95);
  }
  // 나무통 셋(기관실 서쪽, 북쪽 벽 앞)
  for (const [x, z, up] of [
    [-19.3, -11.6, true],
    [-19.9, -10.9, true],
    [-19.2, -10.5, false]
  ] as const) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.72, 14), M.wood);
    if (up) add(b, x, 0.36, z);
    else add(b, x, 0.26, z, 0, 0.3, Math.PI / 2);
    for (const k of [-0.22, 0.22]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.018, 4, 18), M.ironDark);
      if (up) add(hoop, x, 0.36 + k, z, Math.PI / 2);
      else add(hoop, x + Math.cos(0.3) * k, 0.26, z - Math.sin(0.3) * k, 0, 0.3 + Math.PI / 2, 0);
    }
  }
  c.kit.collider.addCircle(-19.5, -11.0, 0.9);
  // 광차와 짧은 갱도 레일(들어가는 곳 북서 구석)
  {
    const [cx, cz] = [-28.3, -10.4];
    for (const dx of [-0.32, 0.32]) {
      const rl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 3.0), M.rail);
      add(rl, cx + dx, 0.12, cz);
    }
    for (let z = cz - 1.3; z <= cz + 1.3; z += 0.5) add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.16), M.sleeper), cx, 0.06, z);
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.45, 0.55, 4, 1, false, Math.PI / 4), M.ironDark);
    tub.scale.set(0.7, 1, 1.1);
    add(tub, cx, 0.6, cz);
    for (const [dx, dz] of [
      [-0.32, -0.35],
      [0.32, -0.35],
      [-0.32, 0.35],
      [0.32, 0.35]
    ] as const)
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 12), M.iron), cx + dx, 0.24, cz + dz, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), M.coal), cx + (r() - 0.5) * 0.4, 0.9, cz + (r() - 0.5) * 0.6, r(), r(), r());
    c.kit.collider.addBox(cx, cz, 0.55, 1.5);
  }
  // 침목 더미(둘째 구역 남쪽 서편)
  {
    const [cx, cz] = [-3.3, 5.9];
    for (let layer = 0; layer < 5; layer++) {
      const along = layer % 2 === 0;
      for (const k of [-0.6, 0, 0.6]) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(along ? 1.9 : 0.22, 0.14, along ? 0.22 : 1.9), M.sleeper);
        add(s, cx + (along ? 0 : k), 0.07 + layer * 0.14, cz + (along ? k : 0));
      }
    }
    c.kit.collider.addBox(cx, cz, 1.05, 1.05);
  }
  // 날개 신호기(둘째 구역 북쪽 동편, 레일 곁)
  {
    const [cx, cz] = [10.2, -6.3];
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.5), M.stone), cx, 0.1, cz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.4, 10), M.white), cx, 2.3, cz);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M.ironDark), cx, 4.55, cz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.04), M.red);
    add(arm, cx - 0.55, 4.1, cz + 0.12, 0, 0, -0.35);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.045), M.white);
    add(stripe, cx - 0.8, 4.19, cz + 0.12, 0, 0, -0.35);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.2), M.ironDark), cx + 0.05, 3.85, cz + 0.12);
    add(new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), c.P.get('st:sigLamp', () => emissive(0xffb04a, 2.4))), cx + 0.05, 3.88, cz + 0.225);
    for (let y = 0.6; y < 3.7; y += 0.4) add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.05), M.ironDark), cx, y, cz - 0.12);
    c.kit.collider.addCircle(cx, cz, 0.4);
  }
  // 짐수레와 트렁크 둘(둘째 구역 남쪽 동편)
  {
    const [cx, cz] = [10.6, 5.4];
    add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.8), M.woodLight), cx, 0.42, cz);
    for (const dz of [-0.42, 0.42]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 16), M.ironDark), cx + 0.35, 0.3, cz + dz, Math.PI / 2);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.06), M.ironDark), cx - 0.65, 0.21, cz);
    for (const dz of [-0.35, 0.35]) add(rod([cx - 0.72, 0.46, cz + dz], [cx - 1.2, 1.0, cz + dz], 0.025, M.ironDark, 6), 0, 0, 0);
    add(rod([cx - 1.2, 1.0, cz - 0.38], [cx - 1.2, 1.0, cz + 0.38], 0.03, M.wood, 6), 0, 0, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.55), M.red), cx - 0.25, 0.67, cz);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.45), M.woodDark), cx + 0.4, 0.61, cz + 0.05);
    for (const dx of [-0.45, -0.05]) add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.43, 0.56), M.brassDark), cx + dx, 0.67, cz);
    c.kit.collider.addBox(cx - 0.2, cz, 1.0, 0.5);
  }
  // 나무 상자 셋(셋째 구역 남서)
  for (const [x, y, z, s, ry] of [
    [13.5, 0.3, 5.0, 0.6, 0.1],
    [14.2, 0.25, 5.3, 0.5, -0.2],
    [13.7, 0.83, 5.05, 0.46, 0.35]
  ] as const) {
    add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), M.woodLight), x, y, z, 0, ry, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(s + 0.01, 0.04, s + 0.01), M.woodDark), x, y, z, 0, ry, 0);
  }
  c.kit.collider.addCircle(13.8, 5.15, 0.75);
  // 닻과 밧줄 사리(셋째 구역 북동, 벽 앞)
  {
    const [cx, cz] = [19.6, -11.4];
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), M.ironDark), cx, 1.05, cz);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12), M.ironDark), cx, 2.05, cz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), M.wood), cx, 1.75, cz, 0, 0, Math.PI / 2);
    const fl = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 20, Math.PI), M.ironDark);
    add(fl, cx, 0.72, cz, 0, 0, Math.PI);
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), M.ironDark), cx + s * 0.62, 0.82, cz, 0, 0, s * 0.3);
    for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.TorusGeometry(0.42 - i * 0.07, 0.05, 6, 20), c.P.get('st:rope', () => new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 0.95 }))), cx + 1.0, 0.05 + i * 0.09, cz + 0.4, Math.PI / 2);
    c.kit.collider.addCircle(cx + 0.4, cz + 0.2, 1.0);
  }
  // 역 의자(넷째 구역 통로 곁)
  {
    const [cx, cz] = [27.2, 4.0];
    add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.45), M.woodLight), cx, 0.46, cz);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 0.05), M.woodLight), cx, 0.78, cz + 0.24, -0.15);
    for (const dx of [-0.75, 0.75]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.45), M.castIron), cx + dx, 0.23, cz);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.06), M.castIron), cx + dx, 0.62, cz - 0.2);
    }
    c.kit.collider.addBox(cx, cz, 0.95, 0.32);
  }
  // 역 시계(넷째 구역 통로 위에 매단 두 면 시계 — 숫자 없이 눈금만)
  {
    const [cx, cy, cz] = [25.6, 4.3, 0];
    const face = canvasTex(256, 256, (q) => {
      q.fillStyle = '#f4efe2';
      q.beginPath();
      q.arc(128, 128, 124, 0, Math.PI * 2);
      q.fill();
      q.strokeStyle = '#1d1d1d';
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const l = i % 5 === 0 ? 22 : 9;
        q.lineWidth = i % 5 === 0 ? 7 : 3;
        q.beginPath();
        q.moveTo(128 + Math.sin(a) * (116 - l), 128 - Math.cos(a) * (116 - l));
        q.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116);
        q.stroke();
      }
      q.lineCap = 'round';
      q.lineWidth = 9;
      q.beginPath();
      q.moveTo(128, 128);
      q.lineTo(128 + Math.sin(-0.55) * 62, 128 - Math.cos(-0.55) * 62);
      q.stroke();
      q.lineWidth = 6;
      q.beginPath();
      q.moveTo(128, 128);
      q.lineTo(128 + Math.sin(2.2) * 94, 128 - Math.cos(2.2) * 94);
      q.stroke();
    });
    const fm = c.P.get('st:clockFace', () => new THREE.MeshStandardMaterial({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.5, roughness: 0.5 }));
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 28), M.green), cx, cy, cz, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.CircleGeometry(0.37, 28), fm), cx + s * 0.085, cy, cz, 0, (s * Math.PI) / 2, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 6.4 - cy - 0.42, 4), M.ironDark), cx, (6.3 + cy + 0.42) / 2, cz);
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
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.7, 0.09), c.M.castIron);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.ironDark);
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
  // 문 앞 들어서는 자리(로비에서 오면 x −25.7, 동쪽을 봄) 바로 앞 — 들어서자마자 읽히게
  const x = -23.4;
  stand(c, x, 0, 'x', 2.7);
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: ST_COLOR, pos: [x - 0.07, 0], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 0.9 });
  // 뒷면(동쪽에서 돌아오는 사람): 관람 순서 지도
  k.panel({
    title: T.walk,
    color: ST_COLOR,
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
        g.fillStyle = '#0e1410';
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
        // 좁은 칸은 두 줄로
        const half = Math.ceil(words.length / 2);
        const lines = colW < 170 && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [T.zones[i]!.t];
        lines.forEach((l) => fit(l));
        lines.forEach((l, j) => g.fillText(l, cx, gy + gh / 2 - 22 + (j - (lines.length - 1) / 2) * (fs + 4)));
        const yr = T.zones[i]!.k.split(' · ')[1] ?? '';
        g.font = `700 ${Math.min(20, fs)}px ${FONT}`;
        g.fillText(yr, cx, gy + gh / 2 + 30);
      }
    }
  });
}

// ───────── 벽 패널: 기둥 발명품 여섯 물음 자리 둘(북쪽 벽) · 힘의 줄기(남쪽 벽) ─────────

function rowsDraw(rows: [string, string][], color: number) {
  return (g: CanvasRenderingContext2D, gx: number, gy: number, gw: number, gh: number): void => {
    const rh = Math.min(64, gh / rows.length);
    rows.forEach(([a, b], i) => {
      const y = gy + i * rh;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
      roundRect(g, gx, y + 3, gw, rh - 6, 10);
      g.fill();
      g.fillStyle = css(color);
      g.font = `800 26px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(a, gx + 18, y + rh / 2);
      g.fillStyle = '#eef4ef';
      g.font = `700 28px ${FONT}`;
      g.fillText(b, gx + gw * 0.46, y + rh / 2);
    });
  };
}

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  k.panel({ title: T.wallA.title, kicker: T.wallA.kicker, color: A_COLOR, pos: [-24, nz], rotY: 0, width: 2.9, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallA.rows, A_COLOR) });
  k.panel({ title: T.wallB.title, kicker: T.wallB.kicker, color: B_COLOR, pos: [0, nz], rotY: 0, width: 2.9, y: 2.35, ratio: 0.72, drawAt: 'bottom', draw: rowsDraw(T.wallB.rows, B_COLOR) });
  const P = T.power;
  k.panel({
    title: P.title,
    kicker: P.kicker,
    color: C_COLOR,
    pos: [18, sz],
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
        const here = i === 2;
        g.fillStyle = here ? css(ST_COLOR) : 'rgba(255,255,255,0.1)';
        roundRect(g, x, gy + 30, bw, gh - 40, 14);
        g.fill();
        g.fillStyle = '#f4f8f4';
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
          g.fillStyle = css(ST_COLOR);
          g.font = `900 24px ${FONT}`;
          g.fillText(P.here, x + bw / 2, gy + 12);
        }
        if (i < n - 1) {
          g.fillStyle = '#cfe3d4';
          g.font = `900 30px ${FONT}`;
          g.fillText('→', x + bw + 13, gy + 30 + (gh - 40) / 2);
        }
      });
    }
  });
}

// ───────── 나가는 길: 「다음 관으로 — 자동차의 관」(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: 0xc4553a, pos: [W / 2 - OFF, -5.0], rotY: -Math.PI / 2, width: 2.9, y: 1.95, ratio: 0.74 });
}
