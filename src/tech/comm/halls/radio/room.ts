// 전파관 방 꾸밈(주인): 천장 등(첫째 구역 실험실 황동 갓등 → 둘째 바닷가 무선국의 철망 등 → 셋째 1920년대 거실의 둥근 유리 등 → 넷째 형광등),
// 구역 표지 넷, 바닥 구획(구역 색·관람 방향)과 띠 넷(연도 「1864」「1896」, 주제 「소리를 싣다」「그림을 싣다」)·「그래서 → 다음」 화살표,
// 전파 물결 무늬(남·북 벽 위 띠와 가운데 통로 깔개 — 천천히 흐름), 구역 입구 패널 넷, 입구 글·관람 순서 패널, 벽 패널 여섯,
// 시대 소품(실험 책상·책장 / 바닷가 무선국 판자벽·높은 안테나 탑·닻 / 라디오 장과 안락의자 / 촬영 조명), 나가는 패널.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, waveTex, rod, A_COLOR, B_COLOR, C_COLOR, D_COLOR, A_LAMP, B_LAMP, C_LAMP, D_LAMP, RADIO_COLOR, CREAM, WAVE } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_A0, X_B, X_C, X_D, X_END, X_1864, X_1896, X_SOUND, X_PICTURE, AISLE } from './zone';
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
  { x0: X_C, x1: X_D, color: C_COLOR, lamp: C_LAMP },
  { x0: X_D, x1: X_END, color: D_COLOR, lamp: D_LAMP }
];
const COLS = ZONES.map((z) => z.color);

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  zoneSigns(c);
  floor(c);
  const flow = waves(c);
  gates(c);
  entrance(c);
  walls(c);
  props(c);
  exit(c);
  return {
    stations: 0,
    update(dt) {
      flow(dt);
    },
    dispose() {}
  };
}

// ───────── 천장 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'radio:ceiling';
  c.kit.root.add(ceil);
  const beam = c.P.get('rd:beam', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a6a4c : 0x2a2018, roughness: 0.7 }));
  const lampMats = ZONES.map((z, i) => c.P.get(`rd:lamp${i}`, () => emissive(z.lamp, i === 3 ? 3.2 : 2.8)));
  const y = H - 0.2;
  for (let x = X_A0 + 4; x < X_END; x += 4) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, D - 0.3), beam);
    b.position.set(x, y, 0);
    ceil.add(b);
  }
  for (let x = X_A0 + 2; x < X_END; x += 4) {
    const zi = ZONES.findIndex((z) => x >= z.x0 && x < z.x1);
    for (let z = -D / 2 + 3.2; z < D / 2; z += 4.9) {
      if (zi === 0) {
        // 1880년대 실험실: 줄 + 황동 갓 + 빛
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.3, 4), c.M.frame);
        cable.position.set(x, y - 0.65, z);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 16, 1, true), c.M.brass);
        shade.position.set(x, y - 1.4, z);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), lampMats[0]!);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(x, y - 1.52, z);
        ceil.add(cable, shade, bulb);
      } else if (zi === 1) {
        // 바닷가 무선국: 철망을 씌운 배 등(쇠 갓 + 둥근 유리)
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4), c.M.rust);
        cable.position.set(x, y - 0.5, z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.08, 10), c.M.rust);
        cap.position.set(x, y - 1.04, z);
        const glass = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lampMats[1]!);
        glass.position.set(x, y - 1.16, z);
        const cage = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.008, 4, 16), c.M.rust);
        cage.position.set(x, y - 1.16, z);
        ceil.add(cable, cap, glass, cage);
      } else if (zi === 2) {
        // 1920년대 거실: 둥근 젖빛 유리 등
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.5, 4), c.M.cord);
        cable.position.set(x, y - 0.75, z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 12), c.M.brass);
        cap.position.set(x, y - 1.52, z);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), lampMats[2]!);
        globe.position.set(x, y - 1.72, z);
        ceil.add(cable, cap, globe);
      } else {
        // 1930년대 뒤 실험실: 형광등 두 줄
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.34), c.M.frame);
        box.position.set(x, y - 0.18, z);
        ceil.add(box);
        for (const dz of [-0.08, 0.08]) {
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), lampMats[3]!);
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
    add(A_LAMP, 260, -21, 0);
    add(B_LAMP, 240, -5, 0);
    add(C_LAMP, 260, 10.5, 0);
    add(D_LAMP, 220, 24, 0);
  }
}

// ───────── 구역 표지(천장에 매단 판, 앞·뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const xs = ZONES.map((z, i) => (i === 0 ? (z.x0 + z.x1) / 2 + 2 : (z.x0 + z.x1) / 2));
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#1c140e';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(COLS[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 52px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36, 920);
      g.fillStyle = css(CREAM);
      g.font = `900 76px ${FONT}`;
      g.fillText(z.t, 64, y0 + 118, 920);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'radio:zoneSigns';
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

// ───────── 바닥: 구역 색 구획 · 관람 방향 · 띠 넷 · 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 20;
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
    // 관람 방향 화살표(통로 가장자리 두 줄, 서 → 동)
    g.globalAlpha = c.bright ? 0.55 : 0.45;
    g.fillStyle = c.bright ? '#5a4330' : '#e8d6b4';
    for (const zr of [toZ(-AISLE + 0.3), toZ(AISLE - 0.3)])
      for (let x = X_A0 + 3; x <= X_END - 3; x += 3) {
        if ([X_1864, X_1896, X_SOUND, X_PICTURE].some((b) => Math.abs(x - b) < 1.3)) continue;
        const cx = toX(x);
        g.beginPath();
        g.moveTo(cx + 14, zr);
        g.lineTo(cx - 9, zr - 11);
        g.lineTo(cx - 9, zr + 11);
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
  tmesh.name = 'radio:floorTint';
  c.kit.root.add(tmesh);

  // 띠 넷(방을 가로지름, 서쪽에서 걸어오며 읽힘): 연도 띠 둘 + 주제 띠 둘(판정)
  const bx = [X_1864, X_1896, X_SOUND, X_PICTURE];
  T.bands.forEach((b, i) => {
    const m = yearBand({ x: bx[i]!, length: D - 1.4, year: b.year, text: b.text, color: COLS[i]!, bright: c.bright });
    m.name = 'radio:band';
    c.kit.root.add(m);
  });
  // 시간이 겹치는 경계 둘(셋째·넷째 띠 옆): 「여기서부터는 이야기 줄기가 달라져요」
  // 같은 글 두 장은 한 메시로(그리기 1번)
  const kn = textPlane(T.storyTurn, 0.17, { size: 40, weight: 700, color: c.bright ? '#3a2a1a' : '#f0e2c4', bg: c.bright ? 'rgba(246,236,214,0.9)' : 'rgba(30,22,16,0.8)', pad: 12, radius: 14 });
  const knGeos = [X_SOUND, X_PICTURE].map((x) => {
    const g = kn.geometry.clone();
    g.rotateX(-Math.PI / 2);
    g.translate(x + 1.6, 0.02, AISLE + 0.5);
    return g;
  });
  const knMesh = new THREE.Mesh(mergeGeometries(knGeos, false)!, kn.material);
  kn.geometry.dispose();
  knMesh.renderOrder = 2;
  knMesh.name = 'radio:storyTurn';
  c.kit.root.add(knMesh);

  // 「그래서 → 다음」 바닥 화살표: 구역 사이 셋 + 넷째 구역 → 다음 관 문
  const arrows: [number, number, number, number, number][] = [
    [X_B - 3.2, 0, X_B - 0.8, 0, B_COLOR],
    [X_C - 3.2, 0, X_C - 0.8, 0, C_COLOR],
    [X_D - 3.2, 0, X_D - 0.8, 0, D_COLOR],
    [X_END - 4.4, 0, X_END - 1.8, 0, RADIO_COLOR]
  ];
  const arrowG = new THREE.Group();
  arrowG.name = 'radio:arrows';
  for (const [ax, az, bx2, bz, col] of arrows) arrowG.add(floorArrow([ax, az], [bx2, bz], { color: col, bright: c.bright }));
  c.kit.root.add(arrowG);
  mergeStatic(arrowG);
}

// ───────── 전파 물결 무늬(벽 위 띠·통로 깔개) — 천천히 흐른다 ─────────

function waves(c: Ctx): (dt: number) => void {
  // 남·북 벽 위쪽 띠(한 메시): 서쪽에서 동쪽으로 흐르는 보랏빛 물결 줄
  const wt = waveTex(WAVE, c.bright, 3, 1024, 128);
  wt.repeat.set(W / 8, 1);
  const wy = 4.35;
  const hgt = 0.7;
  const gN = new THREE.PlaneGeometry(W - 0.4, hgt);
  gN.translate(0, wy, -D / 2 + 0.05);
  const gS = new THREE.PlaneGeometry(W - 0.4, hgt);
  gS.rotateY(Math.PI);
  gS.translate(0, wy, D / 2 - 0.05);
  // 남쪽 벽은 판을 돌렸으므로 u 를 뒤집어 같은 쪽(동쪽)으로 흐르게
  const uvS = gS.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uvS.count; k++) uvS.setX(k, 1 - uvS.getX(k));
  const wallWaves = new THREE.Mesh(mergeGeometries([gN, gS], false)!, new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, opacity: c.bright ? 0.8 : 0.9 }));
  wallWaves.name = 'radio:wallWaves';
  wallWaves.renderOrder = 2;
  c.kit.root.add(wallWaves);
  // 가운데 통로 깔개: 크림색 바탕 위 물결 두 줄
  const ft = waveTex(c.bright ? 0x8a64d8 : WAVE, c.bright, 2, 1024, 128);
  ft.repeat.set((W - 3) / 6, 1);
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(W - 3, (AISLE - 0.6) * 2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, opacity: c.bright ? 0.5 : 0.45 }));
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.009, 0);
  runner.renderOrder = 1;
  runner.name = 'radio:runner';
  c.kit.root.add(runner);
  return (dt) => {
    wt.offset.x -= dt * 0.05;
    ft.offset.x -= dt * 0.08;
  };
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
  // 남쪽 줄 전시물과 겹치지 않는 자리(통로 바로 바깥, 띠 조금 동쪽)
  const spots: [number, number][] = [
    [X_1864 + 1.4, AISLE + 1.45],
    [X_B + 0.9, AISLE + 1.45],
    [X_C + 0.9, AISLE + 1.45],
    [X_D + 0.9, AISLE + 1.45]
  ];
  T.gates.forEach((g, i) => {
    const [x, z] = spots[i]!;
    stand(c, x, z, 2.4);
    c.kit.panel({ title: g.title, body: g.body, kicker: g.kicker, color: COLS[i]!, pos: [x - 0.06, z], rotY: -Math.PI / 2, width: 2.3, y: 1.55, ratio: 0.6 });
  });
}

// ───────── 입구(서쪽 벽, 문 양옆 — 동쪽을 봄) ─────────

function entrance(c: Ctx): void {
  const k = c.kit;
  const x = -W / 2 + OFF;
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: RADIO_COLOR, pos: [x, -4.8], rotY: Math.PI / 2, width: 3.2, y: 1.9, ratio: 0.66 });
  const xs = [X_A0, X_B, X_C, X_D, X_END];
  k.panel({
    title: T.walk,
    color: RADIO_COLOR,
    pos: [x, 4.8],
    rotY: Math.PI / 2,
    width: 3.2,
    y: 1.9,
    ratio: 0.5,
    drawAt: 'bottom',
    draw: (g, px, py, pw, ph) => {
      const toX = (v: number): number => px + ((v - X_A0) / (X_END - X_A0)) * pw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(COLS[i]!);
        g.globalAlpha = 0.88;
        roundRect(g, toX(xs[i]!) + 3, py + 8, toX(xs[i + 1]!) - toX(xs[i]!) - 6, ph - 16, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#1a120c';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const mw = toX(xs[i + 1]!) - toX(xs[i]!) - 14;
        g.font = `900 26px ${FONT}`;
        g.fillText(T.zones[i]!.t, cx, py + ph / 2 - 16, mw);
        g.font = `700 18px ${FONT}`;
        g.fillText(T.zones[i]!.k.split(' · ')[1] ?? '', cx, py + ph / 2 + 18, mw);
      }
    }
  });
}

// ───────── 벽 패널 여섯 ─────────

function walls(c: Ctx): void {
  const k = c.kit;
  const Wl = T.walls;
  const zn = -D / 2 + OFF;
  const zs = D / 2 - OFF;
  k.panel({ title: Wl.maxwell.title, body: Wl.maxwell.body, kicker: Wl.maxwell.kicker, color: A_COLOR, pos: [-26.4, zn], rotY: 0, width: 2.8, y: 2.4, ratio: 0.52 });
  k.panel({ title: Wl.hertz.title, body: Wl.hertz.body, kicker: Wl.hertz.kicker, color: A_COLOR, pos: [-24.2, zs], rotY: Math.PI, width: 2.8, y: 2.4, ratio: 0.52 });
  k.panel({ title: Wl.sea.title, body: Wl.sea.body, kicker: Wl.sea.kicker, color: B_COLOR, pos: [-12.0, zn], rotY: 0, width: 2.6, y: 2.4, ratio: 0.55 });
  k.panel({ title: Wl.many.title, body: Wl.many.body, kicker: Wl.many.kicker, color: B_COLOR, pos: [-10.0, zs], rotY: Math.PI, width: 2.8, y: 2.4, ratio: 0.52 });
  k.panel({ title: Wl.tune.title, body: Wl.tune.body, kicker: Wl.tune.kicker, color: C_COLOR, pos: [15.8, zs], rotY: Math.PI, width: 2.6, y: 2.4, ratio: 0.55 });
  k.panel({ title: Wl.lines.title, body: Wl.lines.body, kicker: Wl.lines.kicker, color: D_COLOR, pos: [18.8, zn], rotY: 0, width: 2.4, y: 2.4, ratio: 0.6 });
}

// ───────── 시대 소품(움직이지 않음, 모두 정적 묶음) ─────────

function props(c: Ctx): void {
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
  // ── 첫째 구역: 북쪽 벽 아래 실험 책상(나무 상판 + 다리, 위에 유리병 전지·코일 감개·황동 공 받침·책)
  const bx = -19.6;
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
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 16), c.M.coil, bx + 0.15, 1.04, zn + 0.6, 0, 0).rotation.z = Math.PI / 2;
  for (const dx of [0.55, 0.85]) {
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), c.M.brass, bx + dx, 0.99, zn + 0.6);
    add(new THREE.SphereGeometry(0.045, 14, 10), c.M.brass, bx + dx, 1.11, zn + 0.6);
  }
  add(new THREE.BoxGeometry(0.34, 0.06, 0.24), c.M.paper, bx - 0.2, 0.92, zn + 0.75, 0.2);
  c.kit.collider.addBox(bx, zn + 0.6, 1.3, 0.5);
  // 첫째 구역 남쪽 벽: 책장
  add(new THREE.BoxGeometry(2.0, 2.0, 0.36), c.M.wood, -27.4, 1.0, zs - 0.2);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(0.06 + (i % 3) * 0.02, 0.3, 0.24), i % 2 ? c.M.paper : c.M.copper, -28.2 + i * 0.24, 0.38 + r * 0.46, zs - 0.36);
  c.kit.collider.addBox(-27.4, zs - 0.2, 1.05, 0.3);

  // ── 둘째 구역: 바닷가 무선국 — 남·북 벽 아래쪽 판자벽(바랜 회색 나무), 북쪽 벽 앞 높은 안테나 탑(쇠 기둥 + 버팀줄 + 꼭대기 금속판)
  for (const z of [zn + 0.06, zs - 0.06]) {
    for (let x = X_B + 0.4; x < X_C - 0.2; x += 0.32) add(new THREE.BoxGeometry(0.3, 1.5, 0.03), c.M.woodSea, x, 0.75, z);
    add(new THREE.BoxGeometry(X_C - X_B - 0.4, 0.06, 0.06), c.M.wood, (X_B + X_C) / 2, 1.53, z);
  }
  const mx = -6.6;
  const mz = zn + 0.9;
  add(new THREE.CylinderGeometry(0.05, 0.08, 6.2, 8), c.M.rust, mx, 3.1, mz);
  for (let i = 1; i <= 5; i++) add(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 8), c.M.rust, mx, i * 1.1, mz);
  add(new THREE.BoxGeometry(1.1, 0.5, 0.02), c.M.copper, mx, 6.0, mz + 0.05);
  for (const [dx, dz] of [
    [-1.6, 0.5],
    [1.6, 0.5]
  ] as const)
    S.add(rod([mx, 5.6, mz], [mx + dx, 0.02, mz + dz], 0.006, c.M.cord, 4));
  add(new THREE.BoxGeometry(0.5, 0.12, 0.5), c.M.iron, mx, 0.06, mz);
  c.kit.collider.addCircle(mx, mz, 0.35);
  // 둘째 구역 남쪽 벽 앞: 닻과 둥글게 감은 밧줄
  const anchorX = 3.0 - 1.2;
  add(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), c.M.rust, anchorX, 0.75, zs - 0.35);
  add(new THREE.TorusGeometry(0.32, 0.04, 6, 18, Math.PI), c.M.rust, anchorX, 0.32, zs - 0.35, 0, Math.PI);
  add(new THREE.TorusGeometry(0.08, 0.025, 6, 14), c.M.rust, anchorX, 1.35, zs - 0.35);
  add(new THREE.TorusGeometry(0.3, 0.06, 6, 20), c.P.get('rd:rope', () => new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 0.9 })), anchorX - 0.8, 0.07, zs - 0.5, 0, Math.PI / 2);
  c.kit.collider.addBox(anchorX - 0.4, zs - 0.45, 0.8, 0.45);

  // ── 셋째 구역: 남쪽 벽 1920년대 거실 — 라디오 장(호두나무 상자 + 천 스피커 면 + 손잡이)과 안락의자
  const rx = 13.6;
  add(new THREE.BoxGeometry(0.9, 1.1, 0.42), c.M.wood, rx, 0.55, zs - 0.3);
  add(new THREE.PlaneGeometry(0.62, 0.42), c.P.get('rd:cloth', () => new THREE.MeshStandardMaterial({ color: 0xa88a5a, roughness: 0.95 })), rx, 0.78, zs - 0.515, Math.PI);
  for (const dx of [-0.2, 0, 0.2]) add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), c.M.ebonite, rx + dx, 0.36, zs - 0.52, 0, Math.PI / 2);
  const chair = c.P.get('rd:chair', () => new THREE.MeshStandardMaterial({ color: 0x6b3a2a, roughness: 0.85 }));
  add(new THREE.BoxGeometry(0.8, 0.4, 0.75), chair, rx + 1.4, 0.3, zs - 0.75);
  add(new THREE.BoxGeometry(0.8, 0.7, 0.16), chair, rx + 1.4, 0.75, zs - 0.42);
  c.kit.collider.addBox(rx + 0.7, zs - 0.5, 1.3, 0.55);

  // ── 넷째 구역: 남쪽 벽 촬영 조명(삼발이 + 둥근 갓)
  const lx = 28.4;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    S.add(rod([lx, 1.4, zs - 0.9], [lx + Math.cos(a) * 0.4, 0.02, zs - 0.9 + Math.sin(a) * 0.4], 0.012, c.M.frame, 5));
  }
  add(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6), c.M.frame, lx, 1.7, zs - 0.9);
  const can = add(new THREE.CylinderGeometry(0.22, 0.16, 0.3, 16, 1, true), c.M.frame, lx, 2.05, zs - 1.0);
  can.rotation.x = -0.5;
  c.kit.collider.addCircle(lx, zs - 0.9, 0.45);
}

// ───────── 나가는 패널(동쪽 벽, 서쪽을 봄) ─────────

function exit(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: RADIO_COLOR, pos: [W / 2 - OFF, -4.9], rotY: -Math.PI / 2, width: 3.2, y: 1.95, ratio: 0.68 });
}
