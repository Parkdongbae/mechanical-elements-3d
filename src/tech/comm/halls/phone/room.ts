// 전화관 방 꾸밈(주인): 천장 등(A 실험실 갓등 → B 1900년 무렵 교환국의 맨 전구 → C 1960년대 형광등), 구역 표지,
// 바닥 구획(구역 색·관람 방향)과 연도 띠 셋(1861·1878·1963)·「그래서 → 다음」 화살표, 구역 입구 패널 셋,
// 입구 글·관람 순서 패널, 벽 패널 넷, 시대 소품(실험 책상·교환대 장·벽걸이 전화 상자·1960년대 탁자), 나가는 패널.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, A_COLOR, B_COLOR, C_COLOR, A_LAMP, B_LAMP, C_LAMP, PHONE_COLOR, CREAM } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_A0, X_B, X_C, X_END, X_1861, X_1878, X_1963, AISLE } from './zone';
import { FONT, css, roundRect, textPlane } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../mergePanels';
import { yearBand, floorArrow } from '../../../shared/yearBand';

const T = TEXT.hall;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.08;

const ZONES: { x0: number; x1: number; color: number; lamp: number }[] = [
  { x0: X_A0, x1: X_B, color: A_COLOR, lamp: A_LAMP },
  { x0: X_B, x1: X_C, color: B_COLOR, lamp: B_LAMP },
  { x0: X_C, x1: X_END, color: C_COLOR, lamp: C_LAMP }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  gates(c);
  entrance(c);
  walls(c);
  props(c);
  exit(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'phone:ceiling';
  c.kit.root.add(ceil);
  const beam = c.P.get('ph:beam', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a6a4c : 0x2a2018, roughness: 0.7 }));
  const lampMats = ZONES.map((z, i) => c.P.get(`ph:lamp${i}`, () => emissive(z.lamp, i === 2 ? 3.2 : 2.8)));
  const y = H - 0.2;
  // 나무 들보(서 → 동으로 가로지름)
  for (let x = X_A0 + 4; x < X_END; x += 4) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, D - 0.3), beam);
    b.position.set(x, y, 0);
    ceil.add(b);
  }
  for (let x = X_A0 + 2; x < X_END; x += 4) {
    const zi = ZONES.findIndex((z) => x >= z.x0 && x < z.x1);
    for (let z = -D / 2 + 3; z < D / 2; z += 4.5) {
      if (zi === 0) {
        // 실험실 갓등: 줄 + 황동 갓 + 빛
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.3, 4), c.M.frame);
        cable.position.set(x, y - 0.65, z);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 16, 1, true), c.M.brass);
        shade.position.set(x, y - 1.4, z);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), lampMats[0]!);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, y - 1.52, z);
        ceil.add(cable, shade, bulb);
      } else if (zi === 1) {
        // 1900년 무렵 교환국: 긴 줄에 매단 맨 전구
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.8, 4), c.M.cord);
        cable.position.set(x, y - 0.9, z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), c.M.brass);
        cap.position.set(x, y - 1.84, z);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), lampMats[1]!);
        bulb.position.set(x, y - 1.94, z);
        ceil.add(cable, cap, bulb);
      } else {
        // 1960년대: 형광등 두 줄
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.34), c.M.frame);
        box.position.set(x, y - 0.18, z);
        ceil.add(box);
        for (const dz of [-0.08, 0.08]) {
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), lampMats[2]!);
          tube.rotation.z = Math.PI / 2;
          tube.position.set(x, y - 0.23, z + dz);
          ceil.add(tube);
        }
      }
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z: number): void => {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, H - 1.8, z);
      c.kit.root.add(p);
    };
    // 어두운 모드 바탕빛. 예전 값(260·280·220)은 거리 제한 없이 방 전체를 크림·주황빛으로 덮어 짙은 나무(교환대)가 주황으로 떴다 → 약 1/4 로
    add(A_LAMP, 58, -15, 0);
    add(B_LAMP, 62, 4, 0);
    add(C_LAMP, 50, 19, 0);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞·뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const xs = [(X_A0 + X_B) / 2 + 1, (X_B + X_C) / 2, (X_C + X_END) / 2];
  const cols = [A_COLOR, B_COLOR, C_COLOR];
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#1c140e';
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
  grp.name = 'phone:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const top = H - 0.2;
  const sy = 5.3;
  // 판은 동서로 걷는 사람을 보도록 x 축에 수직(서쪽을 보는 면 + 동쪽을 보는 면)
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
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 4.26), c.M.wood);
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

// ───────── 바닥: 구역 색 구획 · 관람 방향 · 연도 띠 셋 · 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 24;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    const toX = (x: number): number => (x + W / 2) * PX;
    const toZ = (z: number): number => (z + D / 2) * PX;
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
    // 가운데 통로: 크림색 깔개(전신 종이 띠 빛)
    g.globalAlpha = c.bright ? 0.32 : 0.14;
    g.fillStyle = css(CREAM);
    g.fillRect(toX(X_A0 + 1.2), toZ(-AISLE + 0.4), toX(X_END - 1.2) - toX(X_A0 + 1.2), (AISLE - 0.4) * 2 * PX);
    // 관람 방향 화살표(통로 가장자리 두 줄, 서 → 동)
    g.globalAlpha = c.bright ? 0.55 : 0.45;
    g.fillStyle = c.bright ? '#5a4330' : '#e8d6b4';
    for (const zr of [toZ(-AISLE + 0.6), toZ(AISLE - 0.6)])
      for (let x = X_A0 + 3; x <= X_END - 3; x += 3) {
        if ([X_1861, X_1878, X_1963].some((b) => Math.abs(x - b) < 1.3)) continue;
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
  tmesh.renderOrder = -1;
  tmesh.name = 'phone:floorTint';
  c.kit.root.add(tmesh);

  // 연도 띠 셋(방을 가로지름, 서쪽에서 걸어오며 읽힘)
  const bx = [X_1861, X_1878, X_1963];
  const bc = [A_COLOR, B_COLOR, C_COLOR];
  T.bands.forEach((b, i) => {
    const m = yearBand({ x: bx[i]!, length: D - 1.4, year: b.year, text: b.text, color: bc[i]!, bright: c.bright });
    m.name = 'phone:band';
    c.kit.root.add(m);
  });
  // 1878 띠 아래 작은 글(우리나라 전시대 쪽, 남쪽 줄 앞 바닥)
  const kn = textPlane(T.koreaBand, 0.17, { size: 40, weight: 700, color: c.bright ? '#3a2a1a' : '#f0e2c4', bg: c.bright ? 'rgba(246,236,214,0.9)' : 'rgba(30,22,16,0.8)', pad: 12, radius: 14 });
  kn.rotation.x = -Math.PI / 2;
  kn.position.set(X_1878 + 3.4, 0.02, AISLE + 0.45);
  kn.renderOrder = 2;
  c.kit.root.add(kn);

  // 「그래서 → 다음」 바닥 화살표: 구역 A → B, B → C, C → 전파관 문
  const arrows: [number, number, number, number, number][] = [
    [X_B - 3.2, 0, X_B - 0.8, 0, B_COLOR],
    [X_C - 3.2, 0, X_C - 0.8, 0, C_COLOR],
    [X_END - 4.4, 0, X_END - 1.8, 0, PHONE_COLOR]
  ];
  for (const [ax, az, bx2, bz, col] of arrows) {
    const a = floorArrow([ax, az], [bx2, bz], { color: col, bright: c.bright });
    c.kit.root.add(a);
  }
}

// ───────── 구역 입구 패널(서쪽을 봄 — 동쪽으로 걸어오는 사람이 읽음) ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), c.M.wood);
    post.position.set(x, 1.25, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.12), c.M.brass);
    foot.position.set(x, 0.025, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const spots: [number, number][] = [
    [X_1861 + 1.2, AISLE + 1.45],
    [X_B + 0.9, AISLE + 1.45],
    [X_C + 0.9, AISLE + 1.45]
  ];
  const cols = [A_COLOR, B_COLOR, C_COLOR];
  T.gates.forEach((g, i) => {
    const [x, z] = spots[i]!;
    stand(c, x, z, 2.4);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: cols[i]!, pos: [x - 0.06, z], rotY: -Math.PI / 2, width: 2.3, y: 1.55, ratio: 0.6 });
  });
}

// ───────── 입구(서쪽 벽, 문 양옆 — 동쪽을 봄) ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -W / 2 + OFF;
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: PHONE_COLOR, pos: [x, -4.6], rotY: Math.PI / 2, width: 3.2, y: 1.9, ratio: 0.62 });
  // 관람 순서 지도(구역 셋)
  k.panel({
    title: T.walk,
    color: PHONE_COLOR,
    pos: [x, 4.6],
    rotY: Math.PI / 2,
    width: 3.2,
    y: 1.9,
    ratio: 0.5,
    drawAt: 'bottom',
    draw: (g, px, py, pw, ph) => {
      const cols = [A_COLOR, B_COLOR, C_COLOR];
      const xs = [X_A0, X_B, X_C, X_END];
      const toX = (v: number): number => px + ((v - X_A0) / (X_END - X_A0)) * pw;
      for (let i = 0; i < 3; i++) {
        g.fillStyle = css(cols[i]!);
        g.globalAlpha = 0.88;
        roundRect(g, toX(xs[i]!) + 3, py + 8, toX(xs[i + 1]!) - toX(xs[i]!) - 6, ph - 16, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#1a120c';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        g.font = `900 30px ${FONT}`;
        g.fillText(T.zones[i]!.t, cx, py + ph / 2 - 18, toX(xs[i + 1]!) - toX(xs[i]!) - 16);
        g.font = `700 22px ${FONT}`;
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
  k.panel({ title: Wl.shake.title, body: Wl.shake.body, kicker: Wl.shake.kicker, color: A_COLOR, pos: [-17.0, zn], rotY: 0, width: 2.8, y: 2.3, ratio: 0.5 });
  k.panel({ title: Wl.oneLine.title, body: Wl.oneLine.body, kicker: Wl.oneLine.kicker, color: A_COLOR, pos: [-14.2, zs], rotY: Math.PI, width: 2.8, y: 2.3, ratio: 0.5 });
  k.panel({ title: Wl.book.title, body: Wl.book.body, kicker: Wl.book.kicker, color: B_COLOR, pos: [3.0, zn], rotY: 0, width: 2.2, y: 2.4, ratio: 0.6 });
  k.panel({ title: Wl.exchange.title, body: Wl.exchange.body, kicker: Wl.exchange.kicker, color: B_COLOR, pos: [3.4, zs], rotY: Math.PI, width: 2.8, y: 2.3, ratio: 0.5 });
}

// ───────── 시대 소품(움직이지 않음, 모두 정적 묶음) ─────────

function props(c: Ctx): void {
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    S.add(m);
  };
  const zn = -D / 2;
  const zs = D / 2;
  // 구역 A: 북쪽 벽 아래 실험 책상 둘(나무 상판 + 다리, 위에 유리병 전지·코일 감개·책)
  for (const bx of [-21.6, -11.6]) {
    add(new THREE.BoxGeometry(2.4, 0.06, 0.8), c.M.woodLight, bx, 0.86, zn + 0.6);
    for (const [dx, dz] of [
      [-1.1, -0.32],
      [1.1, -0.32],
      [-1.1, 0.32],
      [1.1, 0.32]
    ] as const)
      add(new THREE.BoxGeometry(0.06, 0.84, 0.06), c.M.wood, bx + dx, 0.42, zn + 0.6 + dz);
    for (let i = 0; i < 3; i++) {
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 12), c.M.glass, bx - 0.8 + i * 0.2, 0.98, zn + 0.5);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), c.M.copper, bx - 0.8 + i * 0.2, 1.1, zn + 0.5);
    }
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), c.M.coil, bx + 0.2, 0.97, zn + 0.6);
    add(new THREE.BoxGeometry(0.34, 0.06, 0.24), c.M.paper, bx + 0.75, 0.92, zn + 0.6, 0.2);
  }
  c.kit.collider.addBox(-21.6, zn + 0.6, 1.3, 0.5);
  c.kit.collider.addBox(-11.6, zn + 0.6, 1.3, 0.5);
  // 구역 A 남쪽 벽: 책장
  add(new THREE.BoxGeometry(2.0, 2.0, 0.36), c.M.wood, -20.0, 1.0, zs - 0.2);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(0.06 + (i % 3) * 0.02, 0.3, 0.24), i % 2 ? c.M.paper : c.M.copper, -20.8 + i * 0.24, 0.38 + r * 0.46, zs - 0.36);
  c.kit.collider.addBox(-20.0, zs - 0.2, 1.05, 0.3);
  // 구역 B: 북쪽 벽에 기대 선 교환대 장 둘(주인공 교환대 양옆 뒤 — 짙은 나무 + 황동 잭 줄)
  const jackDots = c.P.get('ph:jackDots', () => {
    const t = canvasTex(256, 512, (g) => {
      g.fillStyle = '#3a2416';
      g.fillRect(0, 0, 256, 512);
      for (let r = 0; r < 12; r++)
        for (let i = 0; i < 6; i++) {
          g.fillStyle = '#c9a24a';
          g.beginPath();
          g.arc(24 + i * 42, 28 + r * 40, 9, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#0d0907';
          g.beginPath();
          g.arc(24 + i * 42, 28 + r * 40, 4, 0, Math.PI * 2);
          g.fill();
        }
    });
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.2 });
  });
  for (const bx of [-6.2, 7.2]) {
    add(new THREE.BoxGeometry(1.4, 2.4, 0.6), c.M.wood, bx, 1.2, zn + 0.35);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3), jackDots);
    face.position.set(bx, 1.75, zn + 0.66);
    S.add(face);
    add(new THREE.BoxGeometry(1.5, 0.08, 0.7), c.M.brass, bx, 2.44, zn + 0.38);
    add(new THREE.BoxGeometry(1.36, 0.05, 0.5), c.M.woodLight, bx, 0.95, zn + 0.85);
    c.kit.collider.addBox(bx, zn + 0.5, 0.75, 0.55);
  }
  // 구역 B 남쪽 벽: 벽걸이 전화 상자 넷(나무 상자 + 종 두 개 + 송화기 팔 + 수화기)
  for (const bx of [-4.6, 0.6, 6.8, 10.6]) {
    const zz = zs - 0.12;
    add(new THREE.BoxGeometry(0.34, 0.6, 0.16), c.M.wood, bx, 1.55, zz);
    for (const dx of [-0.07, 0.07]) {
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), c.M.brass);
      bell.rotation.x = Math.PI / 2;
      bell.position.set(bx + dx, 1.76, zz - 0.09);
      S.add(bell);
    }
    add(new THREE.CylinderGeometry(0.045, 0.03, 0.08, 10), c.M.ebonite, bx, 1.5, zz - 0.13);
    add(new THREE.CylinderGeometry(0.025, 0.035, 0.2, 10), c.M.ebonite, bx + 0.22, 1.5, zz - 0.08);
    add(new THREE.BoxGeometry(0.3, 0.12, 0.2), c.M.woodLight, bx, 1.2, zz - 0.04);
  }
  // 구역 C: 1960년대 낮은 탁자 + 의자 둘(남쪽 벽), 북쪽 벽의 시계
  const plastic = c.P.get('ph:plastic60', () => new THREE.MeshStandardMaterial({ color: 0xd9cfbd, roughness: 0.4 }));
  const teal = c.P.get('ph:teal60', () => new THREE.MeshStandardMaterial({ color: 0x4f8f97, roughness: 0.5 }));
  add(new THREE.BoxGeometry(1.4, 0.05, 0.6), plastic, 16.0, 0.55, zs - 0.8);
  for (const dx of [-0.6, 0.6]) add(new THREE.CylinderGeometry(0.025, 0.025, 0.53, 6), c.M.frame, 16.0 + dx, 0.27, zs - 0.8);
  for (const dx of [-1.4, 1.4]) {
    add(new THREE.BoxGeometry(0.6, 0.12, 0.55), teal, 16.0 + dx, 0.45, zs - 0.8);
    add(new THREE.BoxGeometry(0.6, 0.5, 0.1), teal, 16.0 + dx, 0.75, zs - 0.5);
  }
  c.kit.collider.addBox(16.0, zs - 0.8, 2.0, 0.45);
  add(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 32), plastic, 21.0, 3.2, zn + 0.05);
  S.children[S.children.length - 1]!.rotation.x = Math.PI / 2;
}

// ───────── 나가는 패널(동쪽 벽, 서쪽을 봄) ─────────

function exit(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: PHONE_COLOR, pos: [W / 2 - OFF, -4.8], rotY: -Math.PI / 2, width: 3.2, y: 1.95, ratio: 0.66 });
}
