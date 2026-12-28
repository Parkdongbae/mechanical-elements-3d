// 이동 통신·위성관 방 꾸밈(주인): 천장(A 해 질 녘 하늘 → B·C 별이 뜬 밤하늘 → D 거실·교실 천장과 판 조명), 천장 가까이 천천히 도는
// 큰 지구와 정지 궤도 고리(고리 위 위성 셋이 지구와 함께 돈다 — 정지 궤도의 뜻), 구역 표지 넷, 바닥 구획(구역 색·관람 방향)과
// 연도 띠 넷·「그래서 → 다음」 화살표, 구역 입구 패널 넷, 입구 글·관람 순서 패널, 벽 패널 넷, 시대 소품
// (A 옥상 난간·안테나 기둥·실외기, B 밤하늘 벽·지상국 접시, D 소파·탁자·책장·칠판), 나가는 패널.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, canvasTex, rod, rng, A_COLOR, B_COLOR, C_COLOR, D_COLOR, A_LAMP, B_LAMP, C_LAMP, D_LAMP, MOBILE_COLOR, CREAM, ORBIT } from './common';
import { TEXT } from './data';
import type { Zone } from './zone';
import { ROOM_W as W, ROOM_D as D, ROOM_H as H, X_A0, X_B, X_C, X_D, X_END, X_BAND_A, X_BAND_B, X_BAND_C, X_BAND_D, AISLE, BIG_EARTH } from './zone';
import { FONT, css, roundRect, textPlane } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics } from '../mergePanels';
import { yearBand, floorArrow } from '../../../shared/yearBand';
import { note3d } from '../../../shared/note';
import { LiteEarth } from '../../../../chung/halls/build/jubail/globe';

const T = TEXT.hall;
/** 벽에 붙이는 패널 가운데와 벽 사이 */
const OFF = 0.08;

const ZONES: { x0: number; x1: number; color: number; lamp: number }[] = [
  { x0: X_A0, x1: X_B, color: A_COLOR, lamp: A_LAMP },
  { x0: X_B, x1: X_C, color: B_COLOR, lamp: B_LAMP },
  { x0: X_C, x1: X_D, color: C_COLOR, lamp: C_LAMP },
  { x0: X_D, x1: X_END, color: D_COLOR, lamp: D_LAMP }
];

export function buildRoom(c: Ctx): Zone {
  ceiling(c);
  const earth = bigEarth(c);
  zoneSigns(c);
  floor(c);
  gates(c);
  entrance(c);
  walls(c);
  props(c);
  exit(c);
  return {
    stations: 0,
    update(dt) {
      earth(dt);
    },
    dispose() {}
  };
}

// ───────── 천장: 구역마다 하늘(그림 한 장을 네 칸으로) + D 판 조명 ─────────

function ceiling(c: Ctx): void {
  const ceil = new THREE.Group();
  ceil.name = 'mobile:ceiling';
  c.kit.root.add(ceil);
  const PX = 20;
  const r = rng(7);
  const tex = canvasTex(W * PX, D * PX, (g) => {
    const toX = (x: number): number => (x + W / 2) * PX;
    // A: 해 질 녘(서쪽 끝이 주황, 동쪽으로 갈수록 남색)
    const a = g.createLinearGradient(toX(X_A0), 0, toX(X_B), 0);
    a.addColorStop(0, c.bright ? '#f2b27a' : '#6a3a2a');
    a.addColorStop(0.55, c.bright ? '#c99ab0' : '#3a2a48');
    a.addColorStop(1, c.bright ? '#5a6fa8' : '#141c3a');
    g.fillStyle = a;
    g.fillRect(toX(X_A0), 0, toX(X_B) - toX(X_A0), D * PX);
    // B·C: 밤하늘(별)
    const b = g.createLinearGradient(toX(X_B), 0, toX(X_D), 0);
    b.addColorStop(0, c.bright ? '#2b3a6e' : '#0a1028');
    b.addColorStop(1, c.bright ? '#2a5a72' : '#08202a');
    g.fillStyle = b;
    g.fillRect(toX(X_B), 0, toX(X_D) - toX(X_B), D * PX);
    for (let i = 0; i < 900; i++) {
      const x = toX(X_B - 1.5) + r() * (toX(X_D) - toX(X_B - 1.5));
      const y = r() * D * PX;
      const s = r();
      g.globalAlpha = 0.35 + s * 0.65;
      g.fillStyle = s > 0.92 ? '#ffe9b0' : '#ffffff';
      g.beginPath();
      g.arc(x, y, 0.6 + s * 1.6, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // D: 거실·교실 흰 천장
    g.fillStyle = c.bright ? '#f4f1ea' : '#2a2824';
    g.fillRect(toX(X_D), 0, toX(X_END) - toX(X_D), D * PX);
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  sky.rotation.x = Math.PI / 2;
  sky.position.y = H - 0.02;
  ceil.add(sky);
  // D: 판 조명(네모 등) — 발광 판 + 테
  const lampMat = c.P.get('mo:lampD', () => emissive(D_LAMP, 2.4));
  const fixtures = new THREE.Group();
  for (let x = X_D + 2; x < X_END - 1; x += 3)
    for (const z of [-7, 0, 7]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 1.2), c.M.white);
      box.position.set(x, H - 0.06, z);
      const lit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), lampMat);
      lit.rotation.x = Math.PI / 2;
      lit.position.set(x, H - 0.09, z);
      fixtures.add(box, lit);
    }
  // A: 옥상 위 전깃줄에 매단 작은 전구(해 질 녘 거리 느낌)
  const bulbMat = c.P.get('mo:bulbA', () => emissive(A_LAMP, 3));
  for (const z of [-5, 5]) {
    fixtures.add(rod([X_A0 + 0.3, H - 0.9, z], [X_B - 0.5, H - 0.9, z], 0.006, c.M.rubber, 4));
    for (let x = X_A0 + 1.2; x < X_B - 0.5; x += 1.4) {
      const bb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bulbMat);
      bb.position.set(x, H - 1.0, z);
      fixtures.add(bb);
    }
  }
  ceil.add(fixtures);
  mergeStatic(fixtures);
  collapseStatics(fixtures);
  if (!c.bright) {
    const add = (col: number, k: number, x: number, z: number): void => {
      const p = new THREE.PointLight(col, k, 0, 1.4);
      p.position.set(x, H - 2.2, z);
      c.kit.root.add(p);
    };
    add(A_LAMP, 60, -19, 0);
    add(B_LAMP, 46, -1, 0);
    add(C_LAMP, 40, 13.5, 0);
    add(D_LAMP, 70, 21.5, 0);
  }
}

// ───────── 천장 가까이 천천히 도는 큰 지구 + 정지 궤도 고리(관의 볼거리) ─────────

function bigEarth(c: Ctx): (dt: number) => void {
  const g = new THREE.Group();
  g.name = 'mobile:ceiling-earth';
  g.position.set(...BIG_EARTH);
  c.kit.root.add(g);
  const R = 1.15;
  // 자전축 기울기(약 23.4°)는 단순히 그림으로 — 고리는 적도면에
  const tilt = new THREE.Group();
  tilt.rotation.z = THREE.MathUtils.degToRad(23.4);
  g.add(tilt);
  const spin = new THREE.Group();
  tilt.add(spin);
  const earth = new LiteEarth(R, 64, false);
  const sphere = earth.group.children[0] as THREE.Mesh;
  const sm = sphere.material as THREE.MeshStandardMaterial;
  sm.emissive.set(0xffffff);
  sm.emissiveMap = sm.map;
  sm.emissiveIntensity = c.bright ? 0.25 : 0.55;
  spin.add(earth.group);
  // 정지 궤도 고리(크기는 실제와 달라요 — 진짜 비율이면 지름 약 13배가 된다) + 고리 위 위성 셋(지구와 함께 돈다)
  const ringR = 2.6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.012, 6, 160), c.P.get('mo:ringBig', () => emissive(ORBIT, c.bright ? 1.4 : 2.2)));
  ring.rotation.x = Math.PI / 2;
  spin.add(ring);
  const satMat = c.M.foil;
  const panel = c.M.solar;
  const sats: THREE.BufferGeometry[] = [];
  const panels: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const x = Math.cos(a) * ringR;
    const z = Math.sin(a) * ringR;
    const body = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    body.translate(x, 0, z);
    sats.push(body);
    const wing = new THREE.BoxGeometry(0.42, 0.005, 0.1);
    // 날개는 고리에 접하는 쪽으로
    wing.rotateY(-a + Math.PI / 2);
    wing.translate(x, 0, z);
    panels.push(wing);
  }
  spin.add(new THREE.Mesh(mergeGeometries(sats)!, satMat), new THREE.Mesh(mergeGeometries(panels)!, panel));
  // 매단 줄 넷(천장에서)
  const wires = new THREE.Group();
  for (const [dx, dz] of [
    [-1.6, -1.6],
    [1.6, -1.6],
    [-1.6, 1.6],
    [1.6, 1.6]
  ] as const)
    wires.add(rod([dx * 0.6, R * 0.95, dz * 0.6], [dx * 0.6, H - BIG_EARTH[1], dz * 0.6], 0.004, c.M.alu, 4));
  g.add(wires);
  mergeStatic(wires);
  // 꼬리표(지구 아래 — 크기는 실제와 달라요)
  const tag = textPlane(T.bigEarth, 0.16, { size: 40, weight: 800, color: '#eef4ff', bg: 'rgba(10,20,48,0.85)', pad: 12, radius: 14 });
  tag.position.set(0, -R - 0.35, 0);
  tag.rotation.y = -Math.PI / 2;
  g.add(tag);
  const nt = note3d('size', c.bright, 0.1);
  nt.position.set(0, -R - 0.58, 0);
  nt.rotation.y = -Math.PI / 2;
  g.add(nt);
  // 앞·뒤 두 장: 양면 재질이면 반대쪽 판의 뒤집힌 글씨가 비쳐 보이므로 한쪽 면만 그리고 조금 띄운다
  for (const m of [tag, nt]) (m.material as THREE.Material).side = THREE.FrontSide;
  tag.position.x = -0.01;
  nt.position.x = -0.01;
  const tag2 = tag.clone();
  tag2.rotation.y = Math.PI / 2;
  tag2.position.x = 0.01;
  const nt2 = nt.clone();
  nt2.rotation.y = Math.PI / 2;
  nt2.position.x = 0.01;
  g.add(tag2, nt2);
  if (!c.bright) {
    const s = new THREE.PointLight(0xbfd8ff, 18, 6, 1.6);
    s.position.set(0, -R - 1.4, 0);
    g.add(s);
  }
  return (dt) => {
    spin.rotation.y += dt * 0.06;
  };
}

// ───────── 구역 표지(천장에 매단 판, 앞·뒤 두 면) ─────────

function zoneSigns(c: Ctx): void {
  const xs = [-19.5, -9.6, 12.2, 21.2];
  const cols = [A_COLOR, B_COLOR, C_COLOR, D_COLOR];
  const n = T.zones.length;
  const tex = canvasTex(1024, 256 * n, (g) => {
    T.zones.forEach((z, i) => {
      const y0 = i * 256;
      g.fillStyle = '#0e1424';
      roundRect(g, 0, y0, 1024, 256, 26);
      g.fill();
      g.fillStyle = css(cols[i]!);
      g.fillRect(0, y0, 18, 256);
      g.font = `800 50px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(z.k, 64, y0 + 36, 920);
      g.fillStyle = css(CREAM);
      g.font = `900 76px ${FONT}`;
      g.fillText(z.t, 64, y0 + 118, 920);
    });
  });
  const grp = new THREE.Group();
  grp.name = 'mobile:zoneSigns';
  c.kit.root.add(grp);
  const geos: THREE.BufferGeometry[] = [];
  const frame = new THREE.Group();
  const top = H - 0.05;
  const sy = 5.0;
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
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 4.26), c.M.frame);
    back.position.set(sx, sy, 0);
    frame.add(back);
    for (const dz of [-1.8, 1.8]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, top - (sy + 0.55), 4), c.M.alu);
      w.position.set(sx, (top + sy + 0.55) / 2, dz);
      frame.add(w);
    }
  });
  grp.add(frame);
  mergeStatic(frame);
  const signs = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7, roughness: 0.5 }));
  grp.add(signs);
}

// ───────── 바닥: 구역 색 구획 · 관람 방향 · 연도 띠 넷 · 화살표 ─────────

function floor(c: Ctx): void {
  const PX = 24;
  const bands = [X_BAND_A, X_BAND_B, X_BAND_C, X_BAND_D];
  const tint = canvasTex(W * PX, D * PX, (g) => {
    const toX = (x: number): number => (x + W / 2) * PX;
    const toZ = (z: number): number => (z + D / 2) * PX;
    for (const z of ZONES) {
      const x0 = toX(z.x0) + 6;
      const x1 = toX(z.x1) - 6;
      g.fillStyle = css(z.color);
      g.globalAlpha = c.bright ? 0.3 : 0.1;
      roundRect(g, x0, 10, x1 - x0, D * PX - 20, 30);
      g.fill();
      g.globalAlpha = c.bright ? 0.95 : 0.5;
      g.strokeStyle = css(z.color);
      g.lineWidth = 5;
      roundRect(g, x0 + 10, 20, x1 - x0 - 20, D * PX - 40, 26);
      g.stroke();
    }
    // A: 옥상 바닥 판 이음(콘크리트 판)
    g.globalAlpha = c.bright ? 0.22 : 0.16;
    g.strokeStyle = c.bright ? '#5a5048' : '#c9b8a6';
    g.lineWidth = 3;
    for (let x = X_A0 + 2; x < X_B; x += 2) {
      g.beginPath();
      g.moveTo(toX(x), 20);
      g.lineTo(toX(x), D * PX - 20);
      g.stroke();
    }
    for (let z = -D / 2 + 2; z < D / 2; z += 2) {
      g.beginPath();
      g.moveTo(toX(X_A0) + 20, toZ(z));
      g.lineTo(toX(X_B) - 20, toZ(z));
      g.stroke();
    }
    // C: 지도 격자(위도·경도처럼 가는 선)
    g.strokeStyle = css(C_COLOR);
    g.globalAlpha = c.bright ? 0.3 : 0.25;
    g.lineWidth = 2;
    for (let x = X_C + 1; x < X_D; x += 1) {
      g.beginPath();
      g.moveTo(toX(x), 20);
      g.lineTo(toX(x), D * PX - 20);
      g.stroke();
    }
    for (let z = -D / 2 + 1; z < D / 2; z += 1) {
      g.beginPath();
      g.moveTo(toX(X_C) + 20, toZ(z));
      g.lineTo(toX(X_D) - 20, toZ(z));
      g.stroke();
    }
    // 가운데 통로: 크림색 깔개(박물관 공통 — 전신 종이 띠 빛)
    g.globalAlpha = c.bright ? 0.3 : 0.12;
    g.fillStyle = css(CREAM);
    g.fillRect(toX(X_A0 + 1.2), toZ(-AISLE + 0.4), toX(X_END - 1.2) - toX(X_A0 + 1.2), (AISLE - 0.4) * 2 * PX);
    // 관람 방향 화살표(통로 가장자리 두 줄, 서 → 동)
    g.globalAlpha = c.bright ? 0.5 : 0.42;
    g.fillStyle = c.bright ? '#33465e' : '#d4e4f6';
    for (const zr of [toZ(-AISLE + 0.6), toZ(AISLE - 0.6)])
      for (let x = X_A0 + 3; x <= X_END - 3; x += 3) {
        if (bands.some((b) => Math.abs(x - b) < 1.3)) continue;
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
  tmesh.name = 'mobile:floorTint';
  c.kit.root.add(tmesh);

  const bc = [A_COLOR, B_COLOR, C_COLOR, D_COLOR];
  T.bands.forEach((b, i) => {
    const m = yearBand({ x: bands[i]!, length: D - 1.4, year: b.year, text: b.text, color: bc[i]!, bright: c.bright });
    m.name = 'mobile:band';
    c.kit.root.add(m);
  });

  // 「그래서 → 다음」 바닥 화살표: A → B, B → C, C → D, D → 로비 문
  const arrows: [number, number, number, number, number][] = [
    [X_B - 3.2, 0, X_B - 0.8, 0, B_COLOR],
    [X_C - 3.2, 0, X_C - 0.8, 0, C_COLOR],
    [X_D - 3.0, 0, X_D - 0.8, 0, D_COLOR],
    [X_END - 4.4, 0, X_END - 1.8, 0, MOBILE_COLOR]
  ];
  for (const [ax, az, bx2, bz, col] of arrows) c.kit.root.add(floorArrow([ax, az], [bx2, bz], { color: col, bright: c.bright }));
}

// ───────── 구역 입구 패널(서쪽을 봄 — 동쪽으로 걸어오는 사람이 읽음) ─────────

function stand(c: Ctx, x: number, z: number, w: number): void {
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), c.M.alu);
    post.position.set(x, 1.25, z + (s * w) / 2);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.12), c.M.frame);
    foot.position.set(x, 0.025, z + (s * w) / 2);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(x, z, 0.18, w / 2 + 0.1);
}

function gates(c: Ctx): void {
  const spots: [number, number][] = [
    // A 구역 패널은 「손에 드는 전화」(x −19.4) 앞을 가리지 않게 그 동쪽에 둔다(입구에서 보면 전화 뒤 오른쪽)
    [X_BAND_A + 7.0, AISLE + 1.45],
    [X_B + 0.9, AISLE + 1.45],
    [X_C + 0.9, AISLE + 1.45],
    [X_D + 0.9, AISLE + 1.45]
  ];
  const cols = [A_COLOR, B_COLOR, C_COLOR, D_COLOR];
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
  k.panel({ title: T.intro.title, body: T.intro.body, kicker: T.intro.kicker, color: MOBILE_COLOR, pos: [x, -4.6], rotY: Math.PI / 2, width: 3.2, y: 1.9, ratio: 0.62 });
  // 관람 순서 지도(구역 넷)
  k.panel({
    title: T.walk,
    color: MOBILE_COLOR,
    pos: [x, 4.6],
    rotY: Math.PI / 2,
    width: 3.2,
    y: 1.9,
    ratio: 0.5,
    drawAt: 'bottom',
    draw: (g, px, py, pw, ph) => {
      const cols = [A_COLOR, B_COLOR, C_COLOR, D_COLOR];
      const xs = [X_A0, X_B, X_C, X_D, X_END];
      const toX = (v: number): number => px + ((v - X_A0) / (X_END - X_A0)) * pw;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = css(cols[i]!);
        g.globalAlpha = 0.88;
        roundRect(g, toX(xs[i]!) + 3, py + 8, toX(xs[i + 1]!) - toX(xs[i]!) - 6, ph - 16, 14);
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = '#0e1424';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const cx = (toX(xs[i]!) + toX(xs[i + 1]!)) / 2;
        const mw = toX(xs[i + 1]!) - toX(xs[i]!) - 16;
        g.font = `900 26px ${FONT}`;
        g.fillText(T.zones[i]!.t, cx, py + ph / 2 - 16, mw);
        g.font = `700 18px ${FONT}`;
        g.fillText(T.bands[i]!.year, cx, py + ph / 2 + 20, mw);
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
  k.panel({ title: Wl.clarke.title, body: Wl.clarke.body, kicker: Wl.clarke.kicker, color: B_COLOR, pos: [-4.4, zs], rotY: Math.PI, width: 3.0, y: 2.4, ratio: 0.55 });
  k.panel({ title: Wl.relay.title, body: Wl.relay.body, kicker: Wl.relay.kicker, color: B_COLOR, pos: [3.9, zn], rotY: 0, width: 2.5, y: 2.5, ratio: 0.55 });
  k.panel({ title: Wl.gnss.title, body: Wl.gnss.body, kicker: Wl.gnss.kicker, color: C_COLOR, pos: [11.8, zn], rotY: 0, width: 2.9, y: 2.3, ratio: 0.58 });
  k.panel({ title: Wl.sa.title, body: Wl.sa.body, kicker: Wl.sa.kicker, color: C_COLOR, pos: [15.1, zn], rotY: 0, width: 2.4, y: 2.3, ratio: 0.5 });
}

// ───────── 시대 소품(움직이지 않음, 모두 정적 묶음) ─────────

function props(c: Ctx): void {
  const S = c.statics;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    S.add(m);
    return m;
  };
  const zn = -D / 2;
  const zs = D / 2;
  // ── 구역 A: 도시 옥상 — 벽을 따라 낮은 난간(콘크리트 + 쇠 손잡이), 안테나 기둥, 실외기 ──
  for (const zz of [zn + 0.25, zs - 0.25]) {
    add(new THREE.BoxGeometry(X_B - X_A0 - 1.2, 0.9, 0.3), c.M.concrete, (X_A0 + X_B) / 2 + 0.2, 0.45, zz);
    add(new THREE.BoxGeometry(X_B - X_A0 - 1.2, 0.04, 0.06), c.M.alu, (X_A0 + X_B) / 2 + 0.2, 1.12, zz + (zz < 0 ? 0.1 : -0.1));
    for (let x = X_A0 + 1.2; x < X_B - 0.4; x += 1.6)
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 6), c.M.alu, x, 1.0, zz + (zz < 0 ? 0.1 : -0.1));
  }
  // 안테나 기둥 둘(쇠 세 다리 + 가로대 + 위의 막대 안테나 셋)
  for (const [ax, az] of [
    [-24.2, -9.6],
    [-13.6, 9.8]
  ] as const) {
    const hgt = 4.4;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      S.add(rod([ax + Math.cos(a) * 0.32, 0, az + Math.sin(a) * 0.32], [ax + Math.cos(a) * 0.08, hgt, az + Math.sin(a) * 0.08], 0.02, c.M.alu, 6));
    }
    for (let y = 0.6; y < hgt; y += 0.7) {
      const rr = 0.32 - (y / hgt) * 0.24;
      add(new THREE.TorusGeometry(rr, 0.01, 4, 12), c.M.alu, ax, y, az).rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      add(new THREE.BoxGeometry(0.12, 0.9, 0.05), c.M.white, ax + Math.cos(a) * 0.22, hgt - 0.3, az + Math.sin(a) * 0.22, -a);
    }
    add(new THREE.CylinderGeometry(0.3, 0.36, 0.12, 12), c.M.concrete, ax, 0.06, az);
    c.kit.collider.addCircle(ax, az, 0.5);
  }
  // 실외기(옥상 상자 + 팬 덮개)
  for (const [bx, bz] of [
    [-23.6, 9.9],
    [-12.8, -10.0]
  ] as const) {
    add(new THREE.BoxGeometry(0.9, 0.7, 0.5), c.M.white, bx, 0.35, bz);
    add(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 20), c.M.frame, bx, 0.36, bz + (bz < 0 ? 0.26 : -0.26)).rotation.x = Math.PI / 2;
    c.kit.collider.addBox(bx, bz, 0.5, 0.3);
  }
  // ── 구역 B: 남쪽 벽 앞 지상국 접시 안테나(흰 칠 접시 + 받침대) ──
  {
    const dx = 7.6;
    const dz = 9.8;
    add(new THREE.CylinderGeometry(0.35, 0.5, 1.4, 14), c.M.concrete, dx, 0.7, dz);
    add(new THREE.BoxGeometry(0.3, 0.5, 0.3), c.M.alu, dx, 1.6, dz);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 10, 0, Math.PI * 2, 0, 0.62), c.M.white);
    dish.geometry.translate(0, -1.25, 0);
    dish.rotation.x = -0.9;
    dish.position.set(dx, 2.35, dz - 0.15);
    S.add(dish);
    S.add(rod([dx, 2.2, dz - 0.3], [dx, 3.1, dz - 1.2], 0.025, c.M.alu, 6));
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 10), c.M.frame, dx, 3.12, dz - 1.24);
    c.kit.collider.addCircle(dx, dz, 1.0);
  }
  // ── 구역 D: 거실·교실 — 소파 + 낮은 탁자 + 깔개(남쪽 벽), 책장(북쪽 벽), 칠판(남쪽 벽) ──
  const fabric = c.P.get('mo:fabric', () => new THREE.MeshStandardMaterial({ color: 0x6f8fae, roughness: 0.9 }));
  const rug = c.P.get('mo:rug', () => new THREE.MeshStandardMaterial({ color: 0xd9c9a8, roughness: 0.95 }));
  add(new THREE.BoxGeometry(2.4, 0.4, 0.9), fabric, 23.4, 0.3, zs - 0.65);
  add(new THREE.BoxGeometry(2.4, 0.5, 0.22), fabric, 23.4, 0.7, zs - 0.2);
  for (const sx of [-1.3, 1.3]) add(new THREE.BoxGeometry(0.2, 0.6, 0.9), fabric, 23.4 + sx, 0.4, zs - 0.65);
  add(new THREE.BoxGeometry(1.2, 0.05, 0.6), c.M.woodLight, 23.4, 0.42, zs - 1.75);
  for (const [dx, dz] of [
    [-0.55, -0.25],
    [0.55, -0.25],
    [-0.55, 0.25],
    [0.55, 0.25]
  ] as const)
    add(new THREE.BoxGeometry(0.04, 0.4, 0.04), c.M.wood, 23.4 + dx, 0.2, zs - 1.75 + dz);
  add(new THREE.BoxGeometry(3.2, 0.01, 2.0), rug, 23.4, 0.008, zs - 1.4);
  c.kit.collider.addBox(23.4, zs - 1.1, 1.5, 1.0);
  // 책장
  add(new THREE.BoxGeometry(2.2, 2.0, 0.36), c.M.woodLight, 21.8, 1.0, zn + 0.2);
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.06 + (i % 3) * 0.02, 0.3, 0.24), i % 2 ? c.M.paper : fabric, 21.0 + i * 0.22, 0.38 + r * 0.46, zn + 0.36);
  c.kit.collider.addBox(21.8, zn + 0.2, 1.15, 0.3);
  // 칠판(교실) — 초록 판 + 나무 테
  const chalk = c.P.get('mo:chalk', () => new THREE.MeshStandardMaterial({ color: 0x2f5a46, roughness: 0.85 }));
  add(new THREE.BoxGeometry(2.6, 1.2, 0.04), chalk, 18.6, 1.7, zs - 0.06);
  add(new THREE.BoxGeometry(2.7, 0.06, 0.1), c.M.woodLight, 18.6, 1.08, zs - 0.08);
  // 칠판 글씨: 「지금과 앞으로」 전시대에서 읽는 교과서 낱말 넷(빈 칠판으로 두지 않는다)
  const chalkTex = canvasTex(1040, 480, (g) => {
    g.fillStyle = '#2f5a46';
    g.fillRect(0, 0, 1040, 480);
    g.fillStyle = 'rgba(246,244,232,0.94)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 64px ${FONT}`;
    g.fillText(T.chalk.title, 520, 92);
    g.fillStyle = 'rgba(246,244,232,0.35)';
    g.fillRect(170, 146, 700, 4);
    g.fillStyle = 'rgba(246,244,232,0.94)';
    g.font = `700 50px ${FONT}`;
    T.chalk.words.forEach((w, i) => g.fillText(w, i % 2 ? 750 : 290, 248 + Math.floor(i / 2) * 110));
  });
  const chalkMat = new THREE.MeshBasicMaterial({ map: chalkTex, toneMapped: false });
  const chalkText = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.1), chalkMat);
  chalkText.position.set(18.6, 1.7, zs - 0.085);
  chalkText.rotation.y = Math.PI;
  c.kit.root.add(chalkText);
}

// ───────── 나가는 패널(동쪽 벽, 서쪽을 봄) ─────────

function exit(c: Ctx): void {
  const E = T.exit;
  c.kit.panel({ title: E.title, body: E.body, kicker: E.kicker, color: MOBILE_COLOR, pos: [W / 2 - OFF, -4.8], rotY: -Math.PI / 2, width: 3.2, y: 1.95, ratio: 0.66 });
}
