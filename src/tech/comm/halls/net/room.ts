// 컴퓨터·인터넷관 방 꾸밈(주인): 천장(첫째·둘째 구역 1960~70년대 전산실의 격자 형광등과 케이블 받침 → 셋째 구역 밝은 유리 빛 띠),
// 구역 표지, 바닥 구획(전산실 바닥판 줄눈·구역 색·관람 방향)과 연도 띠 둘(1946·1982)·「그래서 → 다음」 화살표, 구역 입구 패널 셋,
// 입구 글·관람 순서 패널, 벽 패널 넷, 시대 소품(전산실 캐비닛·자기 테이프 장치·초록 글자 단말기 → 유리 칸막이와 빛줄기), 나가는 패널,
// 패킷 교환 네 전시대를 덮는 지붕(「패킷 교환」 표지판 — 위 시점에서는 천장과 함께 숨김).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, BITS_COLOR, GRID_COLOR, WEB_COLOR, BITS_LAMP, GRID_LAMP, WEB_LAMP, NET_COLOR, CREAM, PHOSPHOR, LIGHT } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_START, X_GRID, X_WEB, X_END, X_1946, X_1982, AISLE, SLOTS } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../mergePanels';
import { yearBand, floorArrow } from '../../../shared/yearBand';

const T = TEXT.hall;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.08;

const ZONES: { x0: number; x1: number; color: number; lamp: number }[] = [
  { x0: X_START, x1: X_GRID, color: BITS_COLOR, lamp: BITS_LAMP },
  { x0: X_GRID, x1: X_WEB, color: GRID_COLOR, lamp: GRID_LAMP },
  { x0: X_WEB, x1: X_END, color: WEB_COLOR, lamp: WEB_LAMP }
];

export function buildRoom(c: Ctx): Zone {
  const blink = ceiling(c);
  zoneSigns(c);
  floor(c);
  gates(c);
  entrance(c);
  walls(c);
  const lamps = props(c);
  roof(c);
  exit(c);
  return {
    stations: 0,
    update(_dt, t) {
      blink(t);
      lamps(t);
    },
    dispose() {}
  };
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): (t: number) => void {
  const ceil = new THREE.Group();
  ceil.name = 'net:ceiling';
  c.kit.root.add(ceil);
  const grid = c.P.get('net:ceilGrid', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xc9ccc6 : 0x262a27, roughness: 0.7, metalness: 0.2 }));
  const tray = c.P.get('net:tray', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a8f88 : 0x3a3f3b, roughness: 0.5, metalness: 0.6 }));
  const lampOld = c.P.get('net:lampOld', () => emissive(GRID_LAMP, 2.6));
  const lampNew = c.P.get('net:lampNew', () => emissive(WEB_LAMP, 3.4));
  const y = H - 0.2;
  // 격자 천장 틀(동서·남북 들보)
  for (let x = X_START + 4; x < X_WEB; x += 4) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, D - 0.3), grid);
    b.position.set(x, y, 0);
    ceil.add(b);
  }
  for (const z of [-D / 4, D / 4]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(X_WEB - X_START, 0.14, 0.12), grid);
    b.position.set((X_START + X_WEB) / 2, y, z);
    ceil.add(b);
  }
  // 전산실: 네모난 형광등 판(1960~70년대) + 남북으로 가는 케이블 받침
  for (let x = X_START + 2; x < X_WEB; x += 4) {
    for (let z = -D / 2 + 3; z < D / 2; z += 4.5) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.6), c.M.frame);
      box.position.set(x, y - 0.1, z);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), lampOld);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(x, y - 0.13, z);
      ceil.add(box, glow);
    }
  }
  for (const z of [-AISLE - 1.2, AISLE + 1.2]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(X_WEB - X_START - 1, 0.05, 0.4), tray);
    t.position.set((X_START + X_WEB) / 2, y - 0.6, z);
    ceil.add(t);
    for (let x = X_START + 3; x < X_WEB; x += 6) {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), tray);
      h.position.set(x, y - 0.35, z);
      ceil.add(h);
    }
  }
  // 셋째 구역: 밝은 유리 천장 — 동서로 가는 빛 띠(광섬유 빛)
  const glassCeil = new THREE.Mesh(new THREE.BoxGeometry(X_END - X_WEB, 0.04, D - 0.4), c.M.glass);
  glassCeil.position.set((X_WEB + X_END) / 2, y - 0.02, 0);
  ceil.add(glassCeil);
  for (let z = -D / 2 + 2; z < D / 2 - 1; z += 2.5) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(X_END - X_WEB - 0.6, 0.03, 0.08), lampNew);
    s.position.set((X_WEB + X_END) / 2, y - 0.08, z);
    ceil.add(s);
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z: number): void => {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, H - 1.8, z);
      c.kit.root.add(p);
    };
    add(BITS_LAMP, Math.round(240 * 0.3), -18, 0);
    add(GRID_LAMP, Math.round(260 * 0.3), 0, 0);
    add(WEB_LAMP, Math.round(280 * 0.3), 18, 0);
  }
  return () => {};
}

// ───────── 구역 표지(천장에 매단 판, 앞·뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const xs = [(X_START + X_GRID) / 2 + 1.5, (X_GRID + X_WEB) / 2 - 3, (X_WEB + X_END) / 2];
  const cols = [BITS_COLOR, GRID_COLOR, WEB_COLOR];
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#0d1410';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 52px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = css(CREAM);
      g.font = `900 76px ${FONT}`;
      g.fillText(z.t, 64, y0 + 118);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'net:zoneSigns:ceiling';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const top = H - 0.2;
  const sy = 5.3;
  T.zones.forEach((_z, i) => {
    const sx = xs[i]!;
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.2, 1.05);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, 0);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 4.26), c.M.steel);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.8, 1.8]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.55), 4), c.M.brass);
      w.position.set(sx, (top + sy + 0.55) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  const signs = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.5 }));
  grp.add(signs);
}

// ───────── 바닥: 전산실 바닥판 · 구역 색 구획 · 관람 방향 · 연도 띠 둘 · 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 24;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    const toX = (x: number): number => (x + W / 2) * PX;
    const toZ = (z: number): number => (z + D / 2) * PX;
    // 첫째·둘째 구역: 60 cm 들어 올린 전산실 바닥판 줄눈
    g.globalAlpha = c.bright ? 0.22 : 0.16;
    g.strokeStyle = c.bright ? '#6d756e' : '#8fa597';
    g.lineWidth = 2;
    for (let x = X_START; x <= X_WEB; x += 0.6) {
      g.beginPath();
      g.moveTo(toX(x), 0);
      g.lineTo(toX(x), D * PX);
      g.stroke();
    }
    for (let z = -D / 2; z <= D / 2; z += 0.6) {
      g.beginPath();
      g.moveTo(toX(X_START), toZ(z));
      g.lineTo(toX(X_WEB), toZ(z));
      g.stroke();
    }
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 6;
      const x1 = toX(z.x1) - 6;
      g.fillStyle = css(z.color);
      g.globalAlpha = c.bright ? 0.16 : 0.1;
      roundRect(g, x0, 10, x1 - x0, D * PX - 20, 30);
      g.fill();
      g.globalAlpha = c.bright ? 0.7 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 20, x1 - x0 - 20, D * PX - 40, 26);
      g.stroke();
    }
    // 가운데 통로: 크림색 깔개
    g.globalAlpha = c.bright ? 0.3 : 0.12;
    g.fillStyle = css(CREAM);
    g.fillRect(toX(X_START + 1.2), toZ(-AISLE + 0.4), toX(X_END - 1.2) - toX(X_START + 1.2), (AISLE - 0.4) * 2 * PX);
    // 셋째 구역 바닥: 동서로 가는 가는 빛줄기 여섯(광섬유)
    g.globalAlpha = c.bright ? 0.45 : 0.6;
    g.strokeStyle = css(LIGHT);
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const zz = toZ(-AISLE + 0.5 + i * 0.64);
      g.beginPath();
      g.moveTo(toX(X_WEB + 0.6), zz);
      g.lineTo(toX(X_END - 0.8), zz);
      g.stroke();
    }
    // 관람 방향 화살표(통로 가장자리 두 줄, 서 → 동)
    g.globalAlpha = c.bright ? 0.55 : 0.45;
    g.fillStyle = c.bright ? '#3c5a48' : '#d6f0de';
    for (const zr of [toZ(-AISLE + 0.6), toZ(AISLE - 0.6)])
      for (let x = X_START + 3; x <= X_END - 3; x += 3) {
        if ([X_1946, X_1982].some((b) => Math.abs(x - b) < 1.3)) continue;
        const cx = toX(x);
        g.beginPath();
        g.moveTo(cx + 16, zr);
        g.lineTo(cx - 10, zr - 13);
        g.lineTo(cx - 10, zr + 13);
        g.closePath();
        g.fill();
      }
    g.globalAlpha = 1;
  });
  tint.anisotropy = 4;
  const tmesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tint, transparent: true, depthWrite: false }));
  tmesh.rotation.x = -Math.PI / 2;
  tmesh.position.y = 0.006;
  tmesh.renderOrder = 1;
  tmesh.name = 'net:floorTint';
  c.kit.root.add(tmesh);

  // 연도 띠 둘(방을 가로지름)
  const bx = [X_1946, X_1982];
  const bc = [GRID_COLOR, WEB_COLOR];
  T.bands.forEach((b, i) => {
    const m = yearBand({ x: bx[i]!, length: D - 1.4, year: b.year, text: b.text, color: bc[i]!, bright: c.bright });
    m.name = 'net:band';
    c.kit.root.add(m);
  });

  // 「그래서 → 다음」 바닥 화살표: 첫째 → 둘째, 둘째 → 셋째, 셋째 → 다음 관 문
  const arrows: [number, number, number, number, number][] = [
    [X_GRID - 3.2, 0, X_GRID - 0.8, 0, GRID_COLOR],
    [X_WEB - 3.2, 0, X_WEB - 0.8, 0, WEB_COLOR],
    [X_END - 4.4, 0, X_END - 1.8, 0, NET_COLOR]
  ];
  for (const [ax, az, bx2, bz, col] of arrows) c.kit.root.add(floorArrow([ax, az], [bx2, bz], { color: col, bright: c.bright }));
}

// ───────── 구역 입구 패널(서쪽을 봄 — 동쪽으로 걸어오는 사람이 읽음) ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), c.M.steel);
    post.position.set(x, 1.25, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.12), c.M.brass);
    foot.position.set(x, 0.025, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const spots: [number, number][] = [
    [X_START + 4.6, AISLE + 1.45],
    [X_GRID + 0.9, AISLE + 1.45],
    [X_WEB + 0.9, -AISLE - 1.45]
  ];
  const cols = [BITS_COLOR, GRID_COLOR, WEB_COLOR];
  T.gates.forEach((g, i) => {
    const [x, z] = spots[i]!;
    stand(c, x, z, 2.4);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: cols[i]!, pos: [x - 0.06, z], rotY: -Math.PI / 2, width: 2.3, y: 1.55, ratio: 0.62 });
  });
}

// ───────── 입구(서쪽 벽, 문 양옆 — 동쪽을 봄) ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -W / 2 + OFF;
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: NET_COLOR, pos: [x, -4.6], rotY: Math.PI / 2, width: 3.2, y: 1.9, ratio: 0.62 });
  k.panel({
    title: T.walk,
    color: NET_COLOR,
    pos: [x, 4.6],
    rotY: Math.PI / 2,
    width: 3.2,
    y: 1.9,
    ratio: 0.5,
    drawAt: 'bottom',
    draw: (g, px, py, pw, ph) => {
      const cols = [BITS_COLOR, GRID_COLOR, WEB_COLOR];
      const xs = [X_START, X_GRID, X_WEB, X_END];
      const toX = (v: number): number => px + ((v - X_START) / (X_END - X_START)) * pw;
      for (let i = 0; i < 3; i++) {
        g.fillStyle = css(cols[i]!);
        g.globalAlpha = 0.88;
        roundRect(g, toX(xs[i]!) + 3, py + 8, toX(xs[i + 1]!) - toX(xs[i]!) - 6, ph - 16, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#0c140f';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        g.font = `900 30px ${FONT}`;
        g.fillText(T.zones[i]!.t, cx, py + ph / 2 - 18, toX(xs[i + 1]!) - toX(xs[i]!) - 16);
        g.font = `700 20px ${FONT}`;
        g.fillText(T.zones[i]!.k, cx, py + ph / 2 + 20, toX(xs[i + 1]!) - toX(xs[i]!) - 16);
      }
    }
  });
}

// ───────── 벽 패널 넷 ─────────

function walls(c: Ctx): void {
  const k = c.kit;
  const Wl = T.walls;
  const zn = -D / 2 + OFF;
  const zs = D / 2 - OFF;
  k.panel({ title: Wl.bit.title, body: Wl.bit.body, kicker: Wl.bit.kicker, color: BITS_COLOR, pos: [-16.2, zn], rotY: 0, width: 2.8, y: 2.4, ratio: 0.5 });
  k.panel({ title: Wl.ascii.title, body: Wl.ascii.body, kicker: Wl.ascii.kicker, color: BITS_COLOR, pos: [-19.8, zs], rotY: Math.PI, width: 2.8, y: 2.4, ratio: 0.5 });
  k.panel({ title: Wl.room.title, body: Wl.room.body, kicker: Wl.room.kicker, color: GRID_COLOR, pos: [-1.0, zs], rotY: Math.PI, width: 2.8, y: 2.4, ratio: 0.5 });
  k.panel({ title: Wl.light.title, body: Wl.light.body, kicker: Wl.light.kicker, color: WEB_COLOR, pos: [16.4, zn], rotY: 0, width: 2.6, y: 2.4, ratio: 0.5 });
}

// ───────── 시대 소품(움직이지 않음 — 불빛만 깜박임) ─────────

function props(c: Ctx): (t: number) => void {
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    S.add(m);
    return m;
  };
  const zn = -D / 2;
  const zs = D / 2;
  // 깜박이는 앞면 불빛 판(캔버스 하나 — 열 개 줄 불빛이 보이는 앞판). 판들은 같은 재질 하나라 합쳐진다
  const lampTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#1a1f1b';
    g.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++)
      for (let i = 0; i < 8; i++) {
        const on = (r * 7 + i * 3) % 5 < 2;
        g.fillStyle = on ? '#ffd36a' : '#4a3a20';
        g.beginPath();
        g.arc(20 + i * 31, 20 + r * 30, 6, 0, Math.PI * 2);
        g.fill();
      }
  });
  const lampMat = c.P.get('net:lampFace', () => new THREE.MeshStandardMaterial({ map: lampTex, emissive: 0xffffff, emissiveMap: lampTex, emissiveIntensity: 0.9, roughness: 0.4 }));
  const reelTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#9aa29b';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#3a2416';
    g.beginPath();
    g.arc(128, 128, 112, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c8cec8';
    g.beginPath();
    g.arc(128, 128, 40, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1a1a1a';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      g.beginPath();
      g.arc(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70, 18, 0, Math.PI * 2);
      g.fill();
    }
  });
  const reelMat = c.P.get('net:reel', () => new THREE.MeshStandardMaterial({ map: reelTex, roughness: 0.4, metalness: 0.3, transparent: true, alphaTest: 0.5 }));
  const scrTex = canvasTex(512, 320, (g) => {
    g.fillStyle = '#04110a';
    g.fillRect(0, 0, 512, 320);
    g.fillStyle = css(PHOSPHOR);
    g.font = `700 26px ui-monospace, Consolas, monospace`;
    const rows = ['0100 0001', '0100 1000', '0100 1001', '0110 1100', '0110 1111', '> _'];
    rows.forEach((r, i) => g.fillText(r, 30, 50 + i * 44));
  });
  const scrMat = c.P.get('net:scr', () => new THREE.MeshStandardMaterial({ map: scrTex, emissive: 0xffffff, emissiveMap: scrTex, emissiveIntensity: 1.1, roughness: 0.2 }));

  /** 전산실 캐비닛 한 대: 회색 강판 + 앞면 불빛 판 */
  const cabinet = (x: number, z: number, face: 1 | -1, w = 0.9): void => {
    add(new THREE.BoxGeometry(w, 2.0, 0.7), c.M.cabinet, x, 1.0, z);
    add(new THREE.BoxGeometry(w + 0.02, 0.08, 0.72), c.M.steel, x, 2.04, z);
    const f = add(new THREE.PlaneGeometry(w * 0.7, 0.7), lampMat, x, 1.4, z + face * 0.355);
    f.rotation.y = face > 0 ? 0 : Math.PI;
  };
  /** 자기 테이프 장치: 캐비닛 + 릴 두 개 + 유리 문 */
  const tapeDrive = (x: number, z: number, face: 1 | -1): void => {
    add(new THREE.BoxGeometry(0.8, 1.9, 0.7), c.M.cabinet, x, 0.95, z);
    for (const dy of [1.55, 1.05]) {
      const r = add(new THREE.CircleGeometry(0.2, 24), reelMat, x, dy, z + face * 0.356);
      r.rotation.y = face > 0 ? 0 : Math.PI;
    }
    const gl = add(new THREE.PlaneGeometry(0.62, 1.1), c.M.glass, x, 1.3, z + face * 0.37);
    gl.rotation.y = face > 0 ? 0 : Math.PI;
    add(new THREE.BoxGeometry(0.7, 0.3, 0.02), c.M.steel, x, 0.45, z + face * 0.36);
  };
  // 첫째 구역: 북쪽 벽 캐비닛 줄(벽 패널 양옆), 남쪽 벽 단말기 책상
  for (const x of [-23.6, -22.6, -9.0 - 3.0]) cabinet(x, zn + 0.45, 1);
  c.kit.collider.addBox(-23.1, zn + 0.45, 1.0, 0.45);
  c.kit.collider.addBox(-12.0, zn + 0.45, 0.5, 0.45);
  // 단말기 책상(초록 글자 화면)
  const desk = (x: number, z: number, face: 1 | -1): void => {
    add(new THREE.BoxGeometry(1.6, 0.05, 0.7), c.M.woodLight, x, 0.74, z);
    for (const dx of [-0.74, 0.74]) add(new THREE.BoxGeometry(0.05, 0.72, 0.64), c.M.steel, x + dx, 0.36, z);
    add(new THREE.BoxGeometry(0.5, 0.42, 0.45), c.M.cabinet, x, 0.98, z - face * 0.05);
    const s = add(new THREE.PlaneGeometry(0.4, 0.28), scrMat, x, 1.0, z + face * 0.18);
    s.rotation.y = face > 0 ? 0 : Math.PI;
    add(new THREE.BoxGeometry(0.5, 0.03, 0.18), c.M.ebonite, x, 0.78, z + face * 0.25);
  };
  desk(-23.2, zs - 0.5, -1);
  desk(-14.0, zs - 0.5, -1);
  c.kit.collider.addBox(-23.2, zs - 0.5, 0.85, 0.42);
  c.kit.collider.addBox(-14.0, zs - 0.5, 0.85, 0.42);
  // 둘째 구역: 남쪽 벽 자기 테이프 장치 줄 + 캐비닛(에니악 전시대 뒤 동쪽), 북쪽 벽(패킷 지붕 뒤) 캐비닛 줄
  for (const x of [3.0, 3.9, 4.8]) tapeDrive(x, zs - 0.45, -1);
  for (const x of [6.0, 6.95]) cabinet(x, zs - 0.45, -1);
  c.kit.collider.addBox(4.95, zs - 0.45, 2.5, 0.45);
  for (const x of [-8.6, 9.0]) cabinet(x, zn + 0.45, 1);
  c.kit.collider.addBox(-8.6, zn + 0.45, 0.5, 0.45);
  c.kit.collider.addBox(9.0, zn + 0.45, 0.5, 0.45);
  // 셋째 구역: 벽 앞 유리 칸막이와 빛줄기(광섬유 다발)
  const fiberMat = c.M.light;
  for (const [x, z, f] of [
    [12.0, zn + 0.3, 1],
    [21.8, zn + 0.3, 1],
    [16.0, zs - 0.3, -1],
    [20.4, zs - 0.3, -1]
  ] as const) {
    add(new THREE.BoxGeometry(2.2, 2.4, 0.04), c.M.glass, x, 1.2, z);
    for (let i = 0; i < 5; i++) {
      const y = 0.5 + i * 0.4;
      add(new THREE.BoxGeometry(2.0, 0.015, 0.015), fiberMat, x, y, z + f * 0.03);
    }
    add(new THREE.BoxGeometry(2.24, 0.06, 0.1), c.M.steel, x, 0.03, z);
  }
  void SLOTS;
  // 깜박임: 앞면 불빛 판 밝기를 천천히 흔든다(재질 하나라 그리기 호출은 그대로)
  return (t: number) => {
    lampMat.emissiveIntensity = 0.75 + 0.25 * Math.sin(t * 3.1) * Math.sin(t * 1.7);
  };
}

// ───────── 패킷 교환 지붕(네 전시대 위, 위 시점에서는 천장과 함께 숨김) ─────────

function roof(c: Ctx): void {
  const g = new THREE.Group();
  g.name = 'net:roof:ceiling';
  c.kit.root.add(g);
  const x0 = SLOTS['net-packet-why']!.pos[0] - 1.6;
  const x1 = SLOTS['net-arpanet-first']!.pos[0] + 1.6;
  const z0 = -10.4;
  const z1 = -3.9;
  const y = 3.6;
  const beam = (w: number, h: number, d: number, x: number, yy: number, z: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c.M.steel);
    m.position.set(x, yy, z);
    g.add(m);
  };
  beam(x1 - x0, 0.12, 0.12, (x0 + x1) / 2, y, z1);
  beam(x1 - x0, 0.12, 0.12, (x0 + x1) / 2, y, z0);
  for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 5) beam(0.1, 0.1, z1 - z0, x, y + 0.05, (z0 + z1) / 2);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, z1 - z0), c.M.glass);
  glass.position.set((x0 + x1) / 2, y + 0.12, (z0 + z1) / 2);
  g.add(glass);
  // 기둥 둘(앞쪽 끝) — 통로를 막지 않게 z1 줄
  for (const x of [x0, x1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, y, 0.1), c.M.steel);
    p.position.set(x, y / 2, z1);
    g.add(p);
    c.kit.collider.addCircle(x, z1, 0.12);
  }
  // 그물 빛줄(지붕 앞 가장자리를 따라가는 초록 빛)
  const strip = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.04, 0.04), c.M.glowGrid);
  strip.position.set((x0 + x1) / 2, y - 0.08, z1 + 0.07);
  g.add(strip);
  mergeStatic(g);
  // 표지판(앞 가장자리 위, 남쪽을 봄 — 통로에서 읽힘)
  const tex = canvasTex(1024, 220, (x) => {
    x.fillStyle = '#0b1510';
    roundRect(x, 0, 0, 1024, 220, 26);
    x.fill();
    x.strokeStyle = css(GRID_COLOR);
    x.lineWidth = 8;
    roundRect(x, 8, 8, 1008, 204, 20);
    x.stroke();
    x.fillStyle = css(CREAM);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `900 92px ${FONT}`;
    x.fillText(T.roofSign, 512, 92);
    x.fillStyle = css(GRID_COLOR);
    x.font = `700 32px ${FONT}`;
    x.fillText(T.roofSub, 512, 172, 980);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.86), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.5 }));
  sign.position.set((x0 + x1) / 2, y + 0.55, z1 + 0.02);
  g.add(sign);
}

// ───────── 나가는 패널(동쪽 벽, 서쪽을 봄) ─────────

function exit(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: NET_COLOR, pos: [W / 2 - OFF, -4.8], rotY: -Math.PI / 2, width: 3.2, y: 1.95, ratio: 0.66 });
}
