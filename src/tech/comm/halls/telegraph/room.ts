// 전신관 방 꾸밈(주인): 나무 천장 보와 구역별 기름등(A 구리빛 · B 황동 · C 바다빛 · D 따뜻한 빛), 천장 구역 표지,
// 바닥 구획(구역 색)과 가운데 통로의 「그래서 → 다음」 화살표, 연도 띠 넷(1800·1840·1850·1849), 아래 벽 나무 판자,
// 북·남 벽을 따라 걸린 전신 기둥과 전선, 구역 입구 패널 넷, 들어가는 글·관람 순서 지도, 나가는 길 「다음 관으로」 패널.

import * as THREE from 'three';
import { type Ctx, canvasTex, A_COLOR, B_COLOR, C_COLOR, D_COLOR, TG_COLOR, TG_CREAM, OIL, WARM, SEA, wire, tagSheet } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_A, X_B, X_C, X_D, X_END, AISLE } from './zone';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../mergePanels';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { yearBand } from '../../../shared/yearBand';

const T = TEXT;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.08;

/** 구역 x 범위·색·등빛 */
const ZONES: { key: 'A' | 'B' | 'C' | 'D'; x0: number; x1: number; color: number; lamp: number }[] = [
  { key: 'A', x0: X_A, x1: X_B, color: A_COLOR, lamp: OIL },
  { key: 'B', x0: X_B, x1: X_C, color: B_COLOR, lamp: OIL },
  { key: 'C', x0: X_C, x1: X_D, color: C_COLOR, lamp: SEA },
  { key: 'D', x0: X_D, x1: X_END, color: D_COLOR, lamp: WARM }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  bands(c);
  walls(c);
  gates(c);
  entrance(c);
  exitPanel(c);
  return { stations: 0, update() {}, dispose() {} };
}

// ───────── 천장: 나무 보 + 구역별 매단 등 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'telegraph:ceiling';
  c.kit.root.add(ceil);
  const beam = c.P.get('tg:beam', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9a7650 : 0x3a2818, roughness: 0.7 }));
  const metal = c.P.get('tg:lampMetal', () => new THREE.MeshStandardMaterial({ color: 0x6b5328, metalness: 0.8, roughness: 0.4 }));
  const lampMats = ZONES.map((z, i) => c.P.get(`tg:lamp${i}`, () => emissive(z.lamp, 3.2)));
  const y = H - 0.2;
  // 가로 보(남북으로 걸친 굵은 보, 4 m 마다)
  for (let x = -W / 2 + 4; x < W / 2; x += 4) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, D - 0.2), beam);
    b.position.set(x, y, 0);
    ceil.add(b);
  }
  for (const z of [-D / 4, D / 4]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.18, 0.16), beam);
    b.position.set(0, y - 0.2, z);
    ceil.add(b);
  }
  // 매단 등(줄 + 갓 + 유리 등불)
  for (let x = -W / 2 + 2; x < W / 2; x += 4) {
    const zi = Math.max(0, ZONES.findIndex((z) => x >= z.x0 && x < z.x1));
    for (const z of [-D / 4 - 1.5, D / 4 + 1.5, 0]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.0, 4), metal);
      cable.position.set(x, y - 0.5, z);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 14, 1, true), metal);
      shade.position.set(x, y - 1.05, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), lampMats[zi]!);
      bulb.position.set(x, y - 1.2, z);
      ceil.add(cable, shade, bulb);
    }
  }
  mergeStatic(ceil);
  collapseStatics(ceil);
  if (!c.bright) {
    const add = (col: number, k: number, x: number): void => {
      // 어두운 모드: 센 점광원이 반사 바닥에 하얀 줄무늬를 만들어 세기를 낮춘다
      const p = new THREE.PointLight(col, k * 0.45, 0, 1.4);
      p.position.set(x, H - 1.8, 0);
      c.kit.root.add(p);
    };
    add(WARM, 220, -29.5);
    add(OIL, 300, (X_A + X_B) / 2);
    add(OIL, 320, -6);
    add(OIL, 300, 5);
    add(SEA, 280, (X_C + X_D) / 2);
    add(WARM, 280, (X_D + X_END) / 2);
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
      g.fillStyle = '#1a140c';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 54px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36);
      g.fillStyle = '#fff6e0';
      g.font = `900 72px ${FONT}`;
      g.fillText(z.t, 64, y0 + 120);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'telegraph:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const top = H - 0.2;
  const sy = 5.75;
  ZONES.forEach((z, i) => {
    const sx = (z.x0 + z.x1) / 2;
    const sz = 0;
    // 서쪽에서 오는 사람이 읽게 판은 서쪽(−x)을 보게, 뒷면(동쪽)에도 글
    for (const face of [0, 1]) {
      const geo = new THREE.PlaneGeometry(4.0, 1.0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
      geo.rotateY(face ? Math.PI / 2 : -Math.PI / 2);
      geo.translate(face ? sx + 0.03 : sx - 0.03, sy, sz);
      geos.push(geo);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.06, 4.06), c.M.brassDark);
    back.position.set(sx, sy, sz);
    frame.add(back);
    for (const dz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - (sy + 0.53), 4), c.M.brassDark);
      w.position.set(sx, (top + sy + 0.53) / 2, sz + dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  grp.add(new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.4 })));
}

// ───────── 바닥: 구역 색 구획 · 가운데 통로 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 40;
  const toX = (x: number): number => (x + W / 2) * PX;
  const toZ = (z: number): number => (z + D / 2) * PX;
  const tint = canvasTex(W * PX, D * PX, (g) => {
    // 들어가는 곳(크림)
    g.fillStyle = css(TG_CREAM);
    g.globalAlpha = c.bright ? 0.2 : 0.07;
    roundRect(g, toX(-W / 2) + 8, 14, toX(X_A) - toX(-W / 2) - 16, D * PX - 28, 36);
    g.fill();
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 30;
      const x1 = toX(z.x1) - (z.key === 'D' ? 8 : 30);
      g.fillStyle = css(z.color);
      g.globalAlpha = c.bright ? 0.17 : 0.09;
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
    g.strokeStyle = c.bright ? '#6b5328' : '#d8c08e';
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
    const arrows: [number, number, boolean][] = [];
    for (let x = X_A + 1.6; x < X_END - 2.6; x += 3.4) {
      if ([X_A, X_B, X_C, X_D].some((b) => Math.abs(x - b) < 1.3)) continue;
      const nearStart = ZONES.some((z) => x > z.x0 && x - z.x0 < 3.4);
      arrows.push([x, 0, nearStart]);
    }
    g.globalAlpha = c.bright ? 0.75 : 0.6;
    for (const [x, z, label] of arrows) {
      const cx = toX(x);
      const cz = toZ(z);
      const L = 1.6 * PX;
      const w = 0.36 * PX;
      g.fillStyle = css(TG_COLOR);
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
        g.fillStyle = c.bright ? '#3a2c10' : '#f3e6c4';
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
  tmesh.name = 'telegraph:floorTint';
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
  for (const [x, b, color] of list) {
    const m = yearBand({ x, length: D - 1.4, width: 1.0, year: b.year, text: b.text, color, bright: c.bright });
    c.kit.root.add(m);
  }
}

// ───────── 벽: 아래 나무 판자 + 전신 기둥과 전선 ─────────

function walls(c: Ctx): void {
  const g = new THREE.Group();
  // 아래 벽 판자(북·남 벽)와 위 테두리
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.03);
    const pan = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 1.05, 0.05), c.M.woodDark);
    pan.position.set(0, 0.525, z);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.06, 0.09), c.M.wood);
    rail.position.set(0, 1.08, z - s * 0.02);
    g.add(pan, rail);
    for (let x = -W / 2 + 1; x < W / 2; x += 2) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, 0.03), c.M.wood);
      strip.position.set(x, 0.5, z - s * 0.035);
      g.add(strip);
    }
  }
  // 서·동 벽 판자(문 자리는 비움)
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.03);
    for (const s of [-1, 1]) {
      const len = D / 2 - 2.0;
      const pan = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, len), c.M.woodDark);
      pan.position.set(x, 0.525, s * (2.0 + len / 2));
      g.add(pan);
    }
  }
  // 전신 기둥(북·남 벽 앞 0.4 m, 8 m 마다) + 가로대 + 유리 애자 + 기둥 사이 늘어진 전선 두 줄
  const pole = c.M.woodDark;
  const glassIns = c.P.get('tg:insulator', () => new THREE.MeshStandardMaterial({ color: 0x7fb3a8, metalness: 0.1, roughness: 0.15 }));
  const wireMat = c.P.get('tg:lineWire', () => new THREE.MeshStandardMaterial({ color: 0x2c2620, metalness: 0.6, roughness: 0.5 }));
  const xs: number[] = [];
  for (let x = -W / 2 + 2.5; x <= W / 2 - 2.4; x += 8) xs.push(x);
  for (const s of [-1, 1]) {
    const z = s * (D / 2 - 0.4);
    for (const x of xs) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 10), pole);
      p.position.set(x, 2.7, z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.1), pole);
      arm.position.set(x, 5.0, z);
      g.add(p, arm);
      for (const dx of [-0.36, 0.36]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.12, 10), glassIns);
        ins.position.set(x + dx, 5.1, z);
        g.add(ins);
      }
    }
    for (let i = 0; i < xs.length - 1; i++)
      for (const dx of [-0.36, 0.36]) g.add(wire([xs[i]! + dx, 5.17, z], [xs[i + 1]! + dx, 5.17, z], 0.008, wireMat, 0.18, 12));
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).updateMatrix();
  });
  c.statics.add(g);
  // 이름표 하나(북쪽 벽 기둥 곁)
  const t = tagSheet([{ text: T.wireTag, pos: [X_B + 3.5, 4.35, -D / 2 + 0.5], color: B_COLOR }], 0.13);
  t.name = 'telegraph:wireTag';
  c.kit.root.add(t);
}

// ───────── 구역 입구 패널(남쪽, 서쪽을 본다) ─────────

function stand(c: Ctx, x: number, z: number, axis: 'x' | 'z', w: number): void {
  for (const s of [-1, 1]) {
    const px = axis === 'x' ? x : x + (s * w) / 2;
    const pz = axis === 'x' ? z + (s * w) / 2 : z;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.08), c.M.brassDark);
    post.position.set(px, 1.35, pz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.6 : 0.12, 0.05, axis === 'x' ? 0.12 : 0.6), c.M.woodDark);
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
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: z.color, pos: [x - 0.07, gz], rotY: -Math.PI / 2, width: 2.7, y: 1.6, ratio: 0.66 });
  }
}

// ───────── 들어가는 글 + 관람 순서 지도 ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -25.9;
  stand(c, x, 0, 'x', 3.3);
  // 서쪽(들어오는 사람)을 본다
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: TG_COLOR, pos: [x - 0.07, 0], rotY: -Math.PI / 2, width: 3.2, y: 1.65, ratio: 0.6 });
  // 뒷면(동쪽에서 돌아오는 사람): 관람 순서 지도
  k.panel({
    title: T.walk,
    color: TG_COLOR,
    pos: [x + 0.07, 0],
    rotY: Math.PI / 2,
    width: 3.2,
    y: 1.65,
    ratio: 0.56,
    drawAt: 'bottom',
    draw: (g, gx, gy, gw, gh) => {
      const xs = [X_A, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => gx + ((v - X_A) / (X_END - X_A)) * gw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(ZONES[i]!.color);
        g.globalAlpha = 0.88;
        roundRect(g, toX(xs[i]!) + 3, gy + 10, toX(xs[i + 1]!) - toX(xs[i]!) - 6, gh - 20, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#17110a';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const colW = toX(xs[i + 1]!) - toX(xs[i]!) - 16;
        let fs = 24;
        g.font = `800 ${fs}px ${FONT}`;
        while (fs > 13 && g.measureText(T.zones[i]!.t).width > colW) g.font = `800 ${--fs}px ${FONT}`;
        g.fillText(T.zones[i]!.t, cx, gy + gh / 2 - 16);
        g.font = `700 20px ${FONT}`;
        g.fillText(T.zones[i]!.k, cx, gy + gh / 2 + 16);
      }
    }
  });
  // 들어가는 곳 양옆 벽(서쪽 벽, 동쪽을 본다): 관 이름 판
  const t = tagSheet(
    [
      { text: T.name, pos: [-W / 2 + 0.06, 3.3, -3.4], yaw: Math.PI / 2, color: TG_COLOR },
      { text: T.line, pos: [-W / 2 + 0.06, 3.3, 3.6], yaw: Math.PI / 2, color: TG_COLOR }
    ],
    0.2
  );
  t.name = 'telegraph:entryTags';
  k.root.add(t);
}

// ───────── 나가는 길: 「다음 관으로 — 전화관」(동쪽 벽, 문 북쪽) ─────────

function exitPanel(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: 0xb8653a, pos: [W / 2 - OFF, -4.3], rotY: -Math.PI / 2, width: 2.9, y: 1.85, ratio: 0.72 });
}
