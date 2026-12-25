// 발명 기법의 관 방 꾸밈(주인): 발명 공방·아이디어 작업실 — 벽 아래는 나무 징두리 판(위에 손잡이 턱), 위는 크림색 회벽.
// 벽마다 코르크 판(글자 없는 스케치 종이가 압정으로 꽂힘)과 구멍 판(공구 그림자), 천장 나무 보와 북·남 두 줄 알전구 줄(전선이 처짐).
// 바닥은 밝은 나무 널빤지 위 구역색 테두리, 가운데 「생각 길」(모눈 도면 띠 + 화살표).
// 묶음 'iv:ceiling'(보·알전구 줄·구역 표지)은 위에서 내려다볼 때 숨긴다.
// 바닥 띠 넷, 구역 입구 패널 넷, 들어가는 글, 벽 패널 둘(일곱 가지 질문 · 여섯 걸음), 나가는 길 패널,
// 빈자리를 채우는 이름 없는 소품(큰 전구 조형·공구 작업대·종이 상자 더미·병 선반·도면 탁자).

import * as THREE from 'three';
import { type Ctx, canvasTex, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, IV_COLOR, IV_2, CORK } from './common';
import { TEXT, fill } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_A, X_B, X_C, X_D, X_END, AISLE, SHOP_X, SHOP_W } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { mergeStatic } from '../../../../musk/kit/merge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';
import { isInvHallOpen } from '../../registry';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.1;
/** 징두리 판 높이 */
const WAIN = 1.15;
/** 천장 보 x */
const BEAM_X = [-22.5, -17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5, 22.5];
/** 알전구 줄 z 와 높이 */
const BULB_Z = [-4.6, 4.6];
const BULB_Y = 4.55;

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
  props(c);
  gates(c);
  entrance(c);
  wallPanels(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 나무 보 + 알전구 줄(처진 전선) ─────────

function ceiling(c: Ctx): void {
  const g = new THREE.Group();
  g.name = 'iv:ceiling';
  c.kit.root.add(g);
  const M = c.M;
  for (const x of BEAM_X) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, D), M.woodDark);
    b.position.set(x, H - 0.15, 0);
    g.add(b);
  }
  for (const zz of [-8.4, 0, 8.4]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, 0.16), M.wood);
    b.position.set(0, H - 0.4, zz);
    g.add(b);
  }
  // 알전구 줄: 보와 보 사이로 처지는 전선 + 전구(소켓 + 둥근 알)
  const wires: THREE.BufferGeometry[] = [];
  const bulbs: THREE.BufferGeometry[] = [];
  const sockets: THREE.BufferGeometry[] = [];
  for (const z of BULB_Z) {
    for (let i = 0; i < BEAM_X.length - 1; i++) {
      const xa = BEAM_X[i]!;
      const xb = BEAM_X[i + 1]!;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        pts.push(new THREE.Vector3(xa + (xb - xa) * t, H - 0.55 - Math.sin(t * Math.PI) * 0.45, z));
      }
      wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.012, 4, false));
      for (const t of [0.25, 0.5, 0.75]) {
        const x = xa + (xb - xa) * t;
        const y = H - 0.55 - Math.sin(t * Math.PI) * 0.45;
        const drop = 0.18;
        const cord = new THREE.CylinderGeometry(0.008, 0.008, drop, 4);
        cord.translate(x, y - drop / 2, z);
        wires.push(cord);
        const s = new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8);
        s.translate(x, y - drop - 0.03, z);
        sockets.push(s);
        const b = new THREE.SphereGeometry(0.075, 10, 8);
        b.scale(1, 1.15, 1);
        b.translate(x, y - drop - 0.14, z);
        bulbs.push(b);
      }
    }
  }
  const wireMesh = new THREE.Mesh(mergeGeometries(wires.map((q) => q.toNonIndexed()), false)!, M.ink);
  const sockMesh = new THREE.Mesh(mergeGeometries(sockets, false)!, M.brass);
  const bulbMesh = new THREE.Mesh(mergeGeometries(bulbs, false)!, M.bulb);
  g.add(wireMesh, sockMesh, bulbMesh);
  mergeStatic(g);
  void BULB_Y;
}

// ───────── 천장 구역 표지(양면) ─────────

function zoneSigns(c: Ctx): void {
  const n = T.zones.length;
  const cols = ZONES.map((z) => z.color);
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#3a2614';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      // 작은 전구 그림
      g.beginPath();
      g.arc(960, y0 + 110, 34, 0, Math.PI * 2);
      g.fill();
      g.fillRect(944, y0 + 140, 32, 34);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fbf3e4';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'iv:signs:ceiling';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const sy = 4.0;
  const top = H - 0.3;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2 + (z.key === 'C' ? -1.6 : 0);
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
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.48), 4), c.M.ink);
      w.position.set(sx, (top + sy + 0.48) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.5 })));
}

// ───────── 바닥: 나무 널빤지 + 구역 색 테두리 + 가운데 「생각 길」(모눈 도면 띠 + 화살표) ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const b = c.bright;
  const r = rng(23);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    // 널빤지(동서로 길게, 폭 0.18 m) — 밝은 단풍나무 빛
    const pw = 0.18 * PX;
    for (let row = 0; row * pw < D * PX; row++) {
      let x = -r() * 3 * PX;
      while (x < W * PX) {
        const len = (1.8 + r() * 2.2) * PX;
        const v = 0.88 + r() * 0.18;
        const base = b ? [214, 176, 128] : [98, 74, 50];
        g.fillStyle = `rgb(${Math.round(base[0]! * v)},${Math.round(base[1]! * v)},${Math.round(base[2]! * v)})`;
        g.fillRect(x, row * pw, len, pw);
        g.strokeStyle = b ? 'rgba(110,70,30,.15)' : 'rgba(0,0,0,.18)';
        g.lineWidth = 1;
        const yy = row * pw + 2 + r() * (pw - 4);
        g.beginPath();
        g.moveTo(x + 4, yy);
        g.bezierCurveTo(x + len * 0.3, yy + (r() - 0.5) * 3, x + len * 0.7, yy + (r() - 0.5) * 3, x + len - 4, yy);
        g.stroke();
        g.fillStyle = b ? 'rgba(80,45,15,.35)' : 'rgba(0,0,0,.5)';
        g.fillRect(x + len - 1, row * pw, 2, pw);
        x += len;
      }
      g.fillStyle = b ? 'rgba(80,45,15,.3)' : 'rgba(0,0,0,.45)';
      g.fillRect(0, row * pw + pw - 1, W * PX, 1.5);
    }
    // 들어가는 곳(옅은 살구빛 판)
    g.fillStyle = css(IV_2);
    g.globalAlpha = b ? 0.35 : 0.08;
    roundRect(g, toX(X_START) + 8, 14, toX(X_A) - toX(X_START) - 16, D * PX - 28, 36);
    g.fill();
    // 구역 색 테두리(전시대 두 줄)
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      for (const [za, zb] of [
        [-11.4, -AISLE - 0.25],
        [AISLE + 0.25, 11.4]
      ] as const) {
        g.globalAlpha = b ? 0.12 : 0.08;
        g.fillStyle = css(z.color);
        roundRect(g, x0, toZ(za), x1 - x0, toZ(zb) - toZ(za), 30);
        g.fill();
        g.globalAlpha = b ? 0.7 : 0.5;
        g.strokeStyle = css(z.color);
        g.lineWidth = 5;
        roundRect(g, x0 + 8, toZ(za) + 8, x1 - x0 - 16, toZ(zb) - toZ(za) - 16, 26);
        g.stroke();
      }
    }
    // 가운데 「생각 길」: 도면 파랑 띠 + 흰 모눈
    const ax0 = toX(X_A + 0.8);
    const ax1 = toX(X_END - 2.0);
    const az0 = toZ(-AISLE);
    const az1 = toZ(AISLE);
    g.globalAlpha = b ? 0.22 : 0.3;
    g.fillStyle = '#2d5b9a';
    g.fillRect(ax0, az0, ax1 - ax0, az1 - az0);
    g.globalAlpha = b ? 0.35 : 0.22;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1;
    for (let x = ax0; x <= ax1; x += 0.5 * PX) {
      g.beginPath();
      g.moveTo(x, az0);
      g.lineTo(x, az1);
      g.stroke();
    }
    for (let z = az0; z <= az1; z += 0.5 * PX) {
      g.beginPath();
      g.moveTo(ax0, z);
      g.lineTo(ax1, z);
      g.stroke();
    }
    g.globalAlpha = b ? 0.8 : 0.6;
    g.fillStyle = b ? '#5b4a38' : '#2b2622';
    for (const zz of [-AISLE, AISLE]) g.fillRect(ax0, toZ(zz) - 3, ax1 - ax0, 6);
    // 「생각 길 →」 화살표(서 → 동)
    g.globalAlpha = b ? 0.9 : 0.78;
    for (let x = X_A + 1.8; x < X_END - 2.4; x += 3.2) {
      if ([X_A, X_B, X_C, X_D].some((bx) => Math.abs(x - bx) < 1.3)) continue;
      const label = ZONES.some((z) => x > z.x0 && x - z.x0 < 3.2);
      const cx = toX(x);
      const cz = toZ(0);
      const L = 1.5 * PX;
      const w = 0.34 * PX;
      g.fillStyle = b ? '#b8571f' : '#f0a05a';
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
    // ★ 작업실 앞 주황 줄무늬(들어가는 자리)
    g.globalAlpha = b ? 0.75 : 0.6;
    const bx0 = toX(SHOP_X - SHOP_W / 2);
    const bx1 = toX(SHOP_X + SHOP_W / 2);
    const bz0 = toZ(-7.9);
    const bz1 = toZ(-7.6);
    g.save();
    g.beginPath();
    g.rect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    g.clip();
    for (let x = bx0 - 40; x < bx1 + 40; x += 28) {
      g.fillStyle = css(IV_COLOR);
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
  tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: b ? 0.74 : 0.68, metalness: 0 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  m.name = 'iv:floor';
  c.kit.root.add(m);
}

// ───────── 바닥 띠 넷(공용 yearBand) ─────────

function bands(c: Ctx): void {
  const list: [number, { text: string }, number][] = [
    [X_A, T.bands.A, A_COLOR],
    [X_B, T.bands.B, B_COLOR],
    [X_C, T.bands.C, C_COLOR],
    [X_D, T.bands.D, D_COLOR]
  ];
  for (const [x, bb, color] of list) c.kit.root.add(yearBand({ x, length: D - 1.4, width: 1.0, text: bb.text, color, bright: c.bright }));
}

// ───────── 벽: 징두리 판 + 손잡이 턱 + 코르크 판 + 구멍 판 ─────────

function corkTexture(): THREE.CanvasTexture {
  // 글자 없는 스케치 종이(전구·톱니·화살표·바퀴 선 그림)가 압정으로 꽂힌 코르크
  return canvasTex(1024, 512, (g) => {
    const r = rng(5);
    g.fillStyle = css(CORK);
    g.fillRect(0, 0, 1024, 512);
    for (let k = 0; k < 2600; k++) {
      g.fillStyle = r() < 0.5 ? 'rgba(90,55,25,.25)' : 'rgba(235,200,150,.22)';
      g.fillRect(r() * 1024, r() * 512, 2 + r() * 3, 2 + r() * 3);
    }
    g.strokeStyle = '#6b4626';
    g.lineWidth = 14;
    g.strokeRect(7, 7, 1010, 498);
    const papers: [number, number, number, number, number][] = [
      [40, 40, 220, 170, -0.05],
      [300, 60, 200, 260, 0.04],
      [540, 36, 260, 180, -0.02],
      [830, 70, 160, 200, 0.06],
      [70, 260, 210, 200, 0.05],
      [560, 260, 230, 210, -0.04],
      [820, 300, 170, 170, 0.02]
    ];
    papers.forEach(([x, y, w, h, a], i) => {
      g.save();
      g.translate(x + w / 2, y + h / 2);
      g.rotate(a);
      g.fillStyle = i % 3 === 1 ? '#fbe3a8' : i % 3 === 2 ? '#d8e8f6' : '#fbf6ea';
      g.fillRect(-w / 2, -h / 2, w, h);
      g.strokeStyle = 'rgba(40,40,60,.75)';
      g.lineWidth = 4;
      g.lineCap = 'round';
      const s = Math.min(w, h) * 0.32;
      g.beginPath();
      if (i % 4 === 0) {
        // 전구
        g.arc(0, -s * 0.2, s * 0.6, Math.PI * 0.8, Math.PI * 2.2);
        g.moveTo(-s * 0.3, s * 0.45);
        g.lineTo(s * 0.3, s * 0.45);
        g.moveTo(-s * 0.25, s * 0.65);
        g.lineTo(s * 0.25, s * 0.65);
      } else if (i % 4 === 1) {
        // 톱니바퀴
        for (let k = 0; k <= 16; k++) {
          const t = (k / 16) * Math.PI * 2;
          const rr = k % 2 ? s * 0.8 : s * 0.62;
          if (k === 0) g.moveTo(Math.cos(t) * rr, Math.sin(t) * rr);
          else g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr);
        }
        g.moveTo(s * 0.2, 0);
        g.arc(0, 0, s * 0.2, 0, Math.PI * 2);
      } else if (i % 4 === 2) {
        // 바퀴 달린 상자
        g.rect(-s, -s * 0.5, s * 2, s * 0.9);
        g.moveTo(-s * 0.4 + s * 0.22, s * 0.62);
        g.arc(-s * 0.4, s * 0.62, s * 0.22, 0, Math.PI * 2);
        g.moveTo(s * 0.6 + s * 0.22, s * 0.62);
        g.arc(s * 0.6, s * 0.62, s * 0.22, 0, Math.PI * 2);
      } else {
        // 꺾이는 화살표
        g.moveTo(-s, s * 0.5);
        g.lineTo(0, s * 0.5);
        g.lineTo(0, -s * 0.5);
        g.lineTo(s, -s * 0.5);
        g.moveTo(s * 0.7, -s * 0.8);
        g.lineTo(s, -s * 0.5);
        g.lineTo(s * 0.7, -s * 0.2);
      }
      g.stroke();
      // 줄 친 메모 선(글자 아님)
      g.strokeStyle = 'rgba(60,60,80,.3)';
      g.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(-w * 0.38, h * 0.28 + k * 12);
        g.lineTo(w * (0.38 - k * 0.12), h * 0.28 + k * 12);
        g.stroke();
      }
      // 압정
      g.fillStyle = ['#d8483a', '#3c6fb4', '#3f9a5c', '#e2a52c'][i % 4]!;
      g.beginPath();
      g.arc(0, -h / 2 + 14, 9, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
  });
}

function pegTexture(): THREE.CanvasTexture {
  // 구멍 판 + 공구 그림자(망치·자·가위·드라이버 꼴, 글자 없음)
  return canvasTex(512, 256, (g) => {
    g.fillStyle = '#c9a06c';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(60,35,15,.55)';
    for (let x = 12; x < 512; x += 24) for (let y = 12; y < 256; y += 24) {
      g.beginPath();
      g.arc(x, y, 3.2, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(40,30,25,.8)';
    // 망치
    g.fillRect(50, 60, 16, 140);
    g.fillRect(28, 46, 60, 26);
    // 자
    g.fillRect(130, 40, 26, 180);
    // 가위(고리 둘 + 날)
    g.beginPath();
    g.arc(230, 170, 18, 0, Math.PI * 2);
    g.arc(270, 170, 18, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(236, 152);
    g.lineTo(262, 50);
    g.lineTo(270, 54);
    g.lineTo(256, 152);
    g.fill();
    // 드라이버
    g.fillRect(340, 120, 26, 90);
    g.fillRect(349, 40, 8, 82);
    // 줄자(둥근 통)
    g.beginPath();
    g.arc(440, 120, 34, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6b4626';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 502, 246);
  });
}

function walls(c: Ctx): void {
  const M = c.M;
  const hw = W / 2;
  const hd = D / 2;
  // 징두리 판(네 벽, 문 자리는 건너뜀) + 손잡이 턱
  const strips: [number, number, number, number, number][] = []; // x, z, len, rotY, (unused)
  const seg = (a: number, b: number, z: number, along: 'x' | 'z', side: number): void => {
    if (b - a < 0.2) return;
    strips.push(along === 'x' ? [(a + b) / 2, z, b - a, 0, side] : [z, (a + b) / 2, b - a, Math.PI / 2, side]);
  };
  seg(-hw, hw, -hd + 0.03, 'x', 1);
  seg(-hw, hw, hd - 0.03, 'x', -1);
  seg(-hd, -1.6, -hw + 0.03, 'z', 1);
  seg(1.6, hd, -hw + 0.03, 'z', 1);
  seg(-hd, -1.6, hw - 0.03, 'z', -1);
  seg(1.6, hd, hw - 0.03, 'z', -1);
  for (const [x, z, len, ry] of strips) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(len, WAIN, 0.04), M.wood);
    p.position.set(x, WAIN / 2, z);
    p.rotation.y = ry;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.09), M.woodDark);
    rail.position.set(x, WAIN + 0.02, z);
    rail.rotation.y = ry;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.06), M.woodDark);
    foot.position.set(x, 0.06, z);
    foot.rotation.y = ry;
    c.statics.add(p, rail, foot);
  }
  // 코르크 판(북·남 벽) — 패널·작업실·문 자리를 비운다
  const corkM = c.P.get('iv:corkBoard', () => new THREE.MeshStandardMaterial({ map: corkTexture(), roughness: 0.92 }));
  const pegM = c.P.get('iv:pegBoard', () => new THREE.MeshStandardMaterial({ map: pegTexture(), roughness: 0.85 }));
  const boards: { x: number; z: number; ry: number; mat: THREE.Material; w: number; h: number; y: number }[] = [
    { x: -17.4, z: -hd + 0.06, ry: 0, mat: corkM, w: 3.0, h: 1.5, y: 2.35 },
    { x: 2.6, z: -hd + 0.06, ry: 0, mat: pegM, w: 2.4, h: 1.2, y: 2.2 },
    { x: 17.8, z: -hd + 0.06, ry: 0, mat: corkM, w: 3.0, h: 1.5, y: 2.35 },
    { x: -14.4, z: hd - 0.06, ry: Math.PI, mat: corkM, w: 3.0, h: 1.5, y: 2.35 },
    { x: -7.8, z: hd - 0.06, ry: Math.PI, mat: pegM, w: 2.6, h: 1.3, y: 2.25 },
    { x: 7.4, z: hd - 0.06, ry: Math.PI, mat: corkM, w: 3.0, h: 1.5, y: 2.35 },
    { x: -hw + 0.06, z: -7.2, ry: Math.PI / 2, mat: pegM, w: 2.4, h: 1.2, y: 2.2 },
    { x: hw - 0.06, z: 7.0, ry: -Math.PI / 2, mat: corkM, w: 3.0, h: 1.5, y: 2.35 }
  ];
  for (const bd of boards) {
    // 앞판(무늬)과 테(나무)로 나눠 정적 묶음에(재질마다 한 번에 합쳐진다)
    const face = new THREE.Mesh(new THREE.PlaneGeometry(bd.w - 0.08, bd.h - 0.08), bd.mat);
    face.position.set(0, 0, 0.022);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(bd.w, bd.h, 0.04), M.woodDark);
    const grp = new THREE.Group();
    grp.position.set(bd.x, bd.y, bd.z);
    grp.rotation.y = bd.ry;
    grp.add(rim, face);
    grp.updateMatrixWorld(true);
    for (const o of [rim, face]) {
      o.applyMatrix4(grp.matrix);
      c.statics.add(o);
    }
  }
}

// ───────── 소품(이름표 없음) ─────────

function props(c: Ctx): void {
  const M = c.M;
  const col = c.kit.collider;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    c.statics.add(m);
  };
  // 큰 전구 조형(들어가는 곳 북쪽 구석) — 받침 + 소켓 + 유리 알 + 안의 필라멘트
  {
    const x = -23.0;
    const z = -9.6;
    add(new THREE.CylinderGeometry(0.55, 0.62, 0.3, 24), M.woodDark, x, 0.15, z);
    add(new THREE.CylinderGeometry(0.28, 0.32, 0.6, 20), M.brass, x, 0.6, z);
    for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.3, 0.025, 6, 20), M.brass, x, 0.42 + k * 0.13, z);
    const glass = new THREE.SphereGeometry(0.72, 24, 18);
    glass.scale(1, 1.18, 1);
    add(glass, M.glass, x, 1.62, z);
    add(new THREE.TorusGeometry(0.18, 0.02, 6, 20, Math.PI), M.bulb, x, 1.62, z);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4), M.ink, x - 0.17, 1.25, z);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4), M.ink, x + 0.17, 1.25, z);
    col.addCircle(x, z, 0.75);
  }
  // 공구 작업대(둘째 구역 남쪽 벽 앞, 구멍 판 아래)
  {
    const x = -7.8;
    const z = 11.15;
    add(new THREE.BoxGeometry(2.4, 0.08, 0.7), M.wood, x, 0.9, z);
    for (const dx of [-1.1, 1.1]) for (const dz of [-0.28, 0.28]) add(new THREE.BoxGeometry(0.07, 0.86, 0.07), M.woodDark, x + dx, 0.43, z + dz);
    add(new THREE.BoxGeometry(2.3, 0.05, 0.62), M.woodDark, x, 0.25, z);
    // 위에 놓인 것: 나무 토막·종이 뭉치·공구 상자
    add(new THREE.BoxGeometry(0.4, 0.12, 0.2), M.woodLight, x - 0.7, 1.0, z - 0.05);
    add(new THREE.BoxGeometry(0.34, 0.04, 0.26), M.paper, x - 0.1, 0.96, z);
    add(new THREE.BoxGeometry(0.5, 0.22, 0.26), M.red, x + 0.65, 1.05, z - 0.05);
    add(new THREE.BoxGeometry(0.52, 0.03, 0.08), M.steelDark, x + 0.65, 1.18, z - 0.05);
    col.addBox(x, z, 1.25, 0.42);
  }
  // 종이 상자 더미(셋째 구역 북쪽 벽, 구멍 판 아래)
  {
    const x = 2.6;
    const z = -11.2;
    const box = c.P.get('iv:carton', () => new THREE.MeshStandardMaterial({ color: 0xc49a64, roughness: 0.9 }));
    add(new THREE.BoxGeometry(0.7, 0.5, 0.55), box, x - 0.45, 0.25, z);
    add(new THREE.BoxGeometry(0.6, 0.45, 0.5), box, x + 0.35, 0.225, z + 0.05, 0.2);
    add(new THREE.BoxGeometry(0.5, 0.4, 0.45), box, x - 0.3, 0.7, z, -0.15);
    col.addBox(x, z, 0.95, 0.45);
  }
  // 병·통 선반(첫째 구역 북쪽, 코르크 판 왼쪽)
  {
    const x = -13.0;
    const z = -11.45;
    for (const y of [0.4, 0.95, 1.5]) add(new THREE.BoxGeometry(1.6, 0.04, 0.4), M.wood, x, y, z);
    for (const dx of [-0.78, 0.78]) add(new THREE.BoxGeometry(0.04, 1.6, 0.4), M.woodDark, x + dx, 0.8, z);
    const jars: [number, number, THREE.Material][] = [
      [-0.5, 0.4, M.glass],
      [-0.15, 0.4, M.blue],
      [0.3, 0.4, M.yellow],
      [-0.45, 0.95, M.green],
      [0.1, 0.95, M.glass],
      [0.5, 0.95, M.orange],
      [-0.3, 1.5, M.red],
      [0.35, 1.5, M.glass]
    ];
    for (const [dx, y, m] of jars) add(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 12), m, x + dx, y + 0.15, z);
    col.addBox(x, z, 0.85, 0.3);
  }
  // 도면 탁자(넷째 구역 남동쪽 구석) — 비스듬한 판 위 도면(파랑)
  {
    const x = 23.0;
    const z = 10.4;
    for (const dx of [-0.6, 0.6]) add(new THREE.BoxGeometry(0.06, 0.9, 0.06), M.steelDark, x + dx, 0.45, z);
    const top = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.9), M.woodLight);
    const blue = c.P.get('iv:blueprint', () => new THREE.MeshStandardMaterial({ map: blueprintTexture(), roughness: 0.8 }));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.76), blue);
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = 0.022;
    top.add(plate, sheet);
    top.position.set(x, 0.98, z);
    top.rotation.x = -0.35;
    top.updateMatrixWorld(true);
    for (const o of [plate, sheet]) {
      o.applyMatrix4(top.matrix);
      c.statics.add(o);
    }
    col.addBox(x, z, 0.75, 0.5);
  }
}

function blueprintTexture(): THREE.CanvasTexture {
  return canvasTex(512, 320, (g) => {
    g.fillStyle = '#2d5b9a';
    g.fillRect(0, 0, 512, 320);
    g.strokeStyle = 'rgba(255,255,255,.18)';
    g.lineWidth = 1;
    for (let x = 0; x < 512; x += 16) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 320);
      g.stroke();
    }
    for (let y = 0; y < 320; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    g.strokeStyle = '#f4f8ff';
    g.lineWidth = 5;
    g.strokeRect(120, 90, 200, 120);
    g.beginPath();
    g.arc(170, 230, 28, 0, Math.PI * 2);
    g.moveTo(298, 230);
    g.arc(270, 230, 28, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(320, 100);
    g.lineTo(400, 60);
    g.moveTo(270, 258);
    g.lineTo(400, 290);
    g.stroke();
  });
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const pz = z + (s * w) / 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.6, 0.09), c.M.woodDark);
    post.position.set(x, 1.3, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.12), c.M.woodDark);
    foot.position.set(x, 0.025, pz);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const gz = 10.0;
  for (const z of ZONES) {
    const x = z.x0 + 0.85;
    const g = T.gates[z.key];
    stand(c, x, gz, 2.6);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.5, y: 1.6, ratio: 0.78 });
  }
}

// ───────── 들어가는 글(들어가는 곳 북쪽, 문을 본다) ─────────

function entrance(c: Ctx): void {
  const x = -21.9;
  const z = -5.0;
  stand(c, x, z, 2.7);
  c.kit.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: IV_COLOR, pos: [x - 0.07, z], rotY: -Math.PI / 2, width: 2.6, y: 1.62, ratio: 1.02 });
}

// ───────── 벽 패널: 일곱 가지 질문(둘째 구역 북쪽 벽) · 여섯 걸음(넷째 구역 남쪽 벽) ─────────

function wallPanels(c: Ctx): void {
  const k = c.kit;
  const nz = -D / 2 + OFF;
  const sz = D / 2 - OFF;
  const S7 = T.wallSeven;
  k.panel({
    title: S7.title,
    kicker: S7.kicker,
    color: B_COLOR,
    pos: [-4.6, nz],
    rotY: 0,
    width: 3.0,
    y: 2.4,
    ratio: 0.78,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const rh = Math.min(58, gh / S7.rows.length);
      S7.rows.forEach(([a, bb], i) => {
        const y = gy + i * rh;
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
        roundRect(g, gx, y + 3, gw, rh - 6, 10);
        g.fill();
        g.fillStyle = css(B_COLOR);
        g.font = `800 26px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(a, gx + 18, y + rh / 2);
        g.fillStyle = '#f6f0ea';
        let fs = 26;
        g.font = `700 ${fs}px ${FONT}`;
        while (fs > 15 && g.measureText(bb).width > gw * 0.68 - 14) g.font = `700 ${--fs}px ${FONT}`;
        g.fillText(bb, gx + gw * 0.3, y + rh / 2);
      });
    }
  });
  const ST = T.wallSteps;
  k.panel({
    title: ST.title,
    kicker: ST.kicker,
    color: D_COLOR,
    pos: [21.4, sz],
    rotY: Math.PI,
    width: 3.0,
    y: 2.45,
    ratio: 0.62,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const n = ST.steps.length;
      const cols = 3;
      const bw = (gw - (cols - 1) * 26) / cols;
      const bh = (gh - 70) / 2;
      ST.steps.forEach((s, i) => {
        const r = Math.floor(i / cols);
        const cI = i % cols;
        const x = gx + cI * (bw + 26);
        const y = gy + r * (bh + 16);
        g.fillStyle = 'rgba(255,255,255,0.1)';
        roundRect(g, x, y, bw, bh, 14);
        g.fill();
        g.fillStyle = css(D_COLOR);
        g.font = `900 24px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(String(i + 1), x + 12, y + 8);
        g.fillStyle = '#f6f2f0';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 24;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 14 && g.measureText(s).width > bw - 20) g.font = `800 ${--fs}px ${FONT}`;
        g.fillText(s, x + bw / 2, y + bh / 2 + 6);
        if (cI < cols - 1 && i < n - 1) {
          g.fillStyle = '#d8e2f4';
          g.font = `900 26px ${FONT}`;
          g.fillText('→', x + bw + 13, y + bh / 2);
        }
      });
      g.fillStyle = css(D_COLOR);
      g.font = `800 22px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`↺ ${ST.back}`, gx + gw / 2, gy + gh - 18);
    }
  });
}

// ───────── 나가는 길(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  const open = isInvHallOpen('story');
  const body = fill(E.body, { 문: open ? E.go : E.goLobby });
  c.kit.panel({ title: open ? E.title : E.titleLobby, body, kicker: E.kicker, color: 0x2f9e8f, pos: [W / 2 - OFF, -4.4], rotY: -Math.PI / 2, width: 2.6, y: 1.95, ratio: 0.8 });
}
