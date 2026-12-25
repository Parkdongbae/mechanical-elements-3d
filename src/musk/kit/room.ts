// 방 만들기: 반사 바닥·벽·천장·띠 조명·벽 빛 번짐·문. 벽은 충돌 선분으로 등록된다.
// 네모 방(rect)은 가운데 center, x 방향 width, z 방향 depth. 북쪽 = -z 벽. 둥근 방(round)은 반지름 radius.

import * as THREE from 'three';
import type { HallKit } from './hallkit';
import type { HallId } from '../types';
import { ReflectiveFloor, backdrop, type BackdropName } from './env';
import { darkMetal, emissive, microNoise } from './mats';
import { css, textPlane } from './text';
import { lightPool } from './fx';
import { BRIGHT } from './theme';
import { mergeStatic } from './merge';
import { sfx } from './audio';

export type Wall = 'n' | 's' | 'e' | 'w';

export interface DoorSpec {
  /** 문 너머(관 id, 'lobby', 'home' = 홈 화면) */
  to: HallId | 'home';
  /** 문 위 글자 */
  label: string;
  /** 문 위 작은 윗글(예: 「EXIT」, 「관 1」) */
  kicker?: string;
  /** 문 조명 색(기본 방 주제색) */
  color?: number;
  /** 네모 방: 어느 벽에, 벽 가운데서 얼마나(m, 동쪽/남쪽이 +) */
  wall?: Wall;
  offset?: number;
  /** 둥근 방: 각도(rad, 0 = +x, π/2 = +z) */
  angle?: number;
  width?: number;
  height?: number;
  /** 말풍선 글(기본 「들어가기」) */
  verb?: string;
}

export interface RoomSpec {
  shape: 'rect' | 'round';
  center?: [number, number];
  width?: number;
  depth?: number;
  radius?: number;
  /** 벽 높이(기본 6) */
  height?: number;
  /** 주제색(띠 조명) */
  color: number;
  /** 두 번째 색(세로 띠) */
  color2?: number;
  floorColor?: number;
  wallColor?: number;
  /** 둥근 방 천장: 돔 높이(벽 위로, 기본 radius*0.35) */
  dome?: number;
  /** 세로 빛 띠 간격(m, 0 이면 없음, 기본 5) */
  pillarEvery?: number;
  doors?: DoorSpec[];
  /** 바닥 반사 세기(0~1, 기본 0.55) */
  reflect?: number;
  /** 바닥 타일 한 칸 크기 m(기본 1.5) */
  tile?: number;
  /** 둥근 방 돔 천장에 입힐 파노라마 그림(예: 'space' = 별 하늘 천장). 없으면 어두운 천장 */
  sky?: BackdropName;
  /** sky 밝기(기본 0.6) */
  skyBrightness?: number;
  /** 밝은 전시장에서의 벽·바닥 색(없으면 공통 회백색 — 관 분위기 때문에 조금 다르게 할 때만) */
  brightWall?: number;
  brightFloor?: number;
}

export interface Door {
  spec: DoorSpec;
  group: THREE.Group;
  /** 문 앞(방 안쪽 1.4 m) 평면 좌표와 방 안을 보는 방향 */
  front: { x: number; z: number; yaw: number };
  open: number;
}

export interface Room {
  spec: RoomSpec;
  group: THREE.Group;
  floor: ReflectiveFloor;
  doors: Door[];
  /** 둘레(미니 지도 외곽선) — 평면 점 목록 */
  outline: [number, number][];
}

/** 벽 장식(세로 빛 띠·아래위 띠 조명)이 벽면에서 나오는 최대 깊이(m). 벽에 붙이는 패널·벽화는 이보다 앞(0.04 m 이상)에 둔다 */
export const WALL_DECOR_FRONT = 0.035;

let tileTex: THREE.CanvasTexture | null = null;
let tileRough: THREE.CanvasTexture | null = null;
let tileTexB: THREE.CanvasTexture | null = null;
function floorTextures(bright = false): { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  if (bright) {
    // 밝은 전시장: 이음매를 옅고 가늘게(진한 격자가 바닥을 덮지 않게). 거칠기 지도는 같이 쓴다
    if (!tileTexB) {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const g = c.getContext('2d')!;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          const v = 238 + Math.random() * 14;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(x * 128, y * 128, 128, 128);
        }
      }
      g.strokeStyle = '#c4cad2';
      g.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        g.beginPath();
        g.moveTo(i * 128, 0);
        g.lineTo(i * 128, 512);
        g.moveTo(0, i * 128);
        g.lineTo(512, i * 128);
        g.stroke();
      }
      tileTexB = new THREE.CanvasTexture(c);
      tileTexB.wrapS = tileTexB.wrapT = THREE.RepeatWrapping;
      tileTexB.anisotropy = 8;
      tileTexB.colorSpace = THREE.SRGBColorSpace;
      tileTexB.userData.keep = true;
    }
    return { map: tileTexB, rough: floorTextures(false).rough };
  }
  if (tileTex && tileRough) return { map: tileTex, rough: tileRough };
  const mk = (rough: boolean): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = rough ? '#5a5a5a' : '#ffffff';
    g.fillRect(0, 0, 512, 512);
    // 타일마다 아주 살짝 다른 밝기
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const v = rough ? 80 + Math.random() * 30 : 232 + Math.random() * 23;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x * 128, y * 128, 128, 128);
      }
    }
    g.strokeStyle = rough ? '#e8e8e8' : '#7d8794';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(i * 128, 0);
      g.lineTo(i * 128, 512);
      g.moveTo(0, i * 128);
      g.lineTo(512, i * 128);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (!rough) t.colorSpace = THREE.SRGBColorSpace;
    t.userData.keep = true;
    return t;
  };
  tileTex = mk(false);
  tileRough = mk(true);
  return { map: tileTex, rough: tileRough };
}

let panelTex: THREE.CanvasTexture | null = null;
/** 벽 판넬 무늬(세로 홈 + 가로 이음매) — 1 장 = 가로 2.4 m × 세로 6 m */
function wallTexture(): THREE.CanvasTexture {
  if (panelTex) return panelTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 640;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 640);
  gr.addColorStop(0, '#b9bfca');
  gr.addColorStop(1, '#e8ecf2');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 640);
  g.fillStyle = '#50565f';
  g.fillRect(0, 0, 3, 640);
  g.fillRect(128, 0, 2, 640);
  g.fillRect(0, 368, 256, 3);
  panelTex = new THREE.CanvasTexture(c);
  panelTex.wrapS = panelTex.wrapT = THREE.RepeatWrapping;
  panelTex.colorSpace = THREE.SRGBColorSpace;
  panelTex.userData.keep = true;
  return panelTex;
}

let washTex: THREE.CanvasTexture | null = null;
/** 벽 빛 번짐(아래가 밝고 위로 사라짐) */
function washTexture(): THREE.CanvasTexture {
  if (washTex) return washTex;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.15, 'rgba(255,255,255,0.45)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 128);
  washTex = new THREE.CanvasTexture(c);
  washTex.userData.keep = true;
  return washTex;
}

function washMat(color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: washTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
}

/** 구간 [a, b] 에서 빈틈 목록(가운데, 반 너비)을 뺀 구간들 */
function cut(a: number, b: number, gaps: [number, number][]): [number, number][] {
  let parts: [number, number][] = [[a, b]];
  for (const [c, hw] of gaps) {
    const next: [number, number][] = [];
    for (const [s, e] of parts) {
      if (c + hw <= s || c - hw >= e) next.push([s, e]);
      else {
        if (c - hw > s) next.push([s, c - hw]);
        if (c + hw < e) next.push([c + hw, e]);
      }
    }
    parts = next;
  }
  return parts.filter(([s, e]) => e - s > 0.05);
}

export function buildRoom(kit: HallKit, spec: RoomSpec): Room {
  const group = new THREE.Group();
  group.name = 'room';
  const [cx, cz] = spec.center ?? [0, 0];
  group.position.set(cx, 0, cz);
  const H = spec.height ?? 6;
  const color = spec.color;
  const color2 = spec.color2 ?? color;
  const tile = spec.tile ?? 1.5;
  const tex = floorTextures(kit.bright);
  const doors: Door[] = [];
  const high = kit.quality === 'high';
  // 밝은 전시장: 회백색 무광 벽·밝은 타일 바닥·흰 천장, 벽 빛 번짐(가산)은 빼고 띠 조명은 가는 색 선으로만
  const bright = kit.bright;
  const wallMat = bright
    ? new THREE.MeshStandardMaterial({ color: spec.brightWall ?? BRIGHT.wall, map: wallTexture(), metalness: 0, roughness: 0.82 })
    : new THREE.MeshStandardMaterial({ color: spec.wallColor ?? 0x161a21, map: wallTexture(), metalness: 0.35, roughness: 0.55, roughnessMap: microNoise() });
  const stripMat = emissive(color, bright ? 1.6 : 3.2);
  const pillarMat = emissive(color2, bright ? 0.9 : 1.4);
  const floorColor = bright ? (spec.brightFloor ?? BRIGHT.floor) : undefined;
  const reflect = (v: number): number => (bright ? v * 0.35 : v);
  // 벽 장식(세로 빛 띠·아래위 띠)은 벽에서 WALL_DECOR_FRONT 안쪽에만 둔다 — 관이 벽에 붙이는 패널·벽화(보통 벽에서 0.04~0.07 m)가
  // 장식과 같은 깊이에 놓여 깜박이는 줄(z-fighting)이 생기지 않게, 패널이 장식을 가리도록
  const pillarGeo = new THREE.BoxGeometry(0.06, 1, WALL_DECOR_FRONT - 0.005);
  const washA = washMat(color, 0.55);
  const washB = washMat(color, 0.3);
  const pillars: THREE.Matrix4[] = [];
  let outline: [number, number][] = [];

  const map = tex.map.clone();
  const rough = tex.rough.clone();
  map.userData = {};
  rough.userData = {};

  if (spec.shape === 'rect') {
    const W = spec.width ?? 14;
    const D = spec.depth ?? 20;
    map.repeat.set(W / (tile * 4), D / (tile * 4));
    rough.repeat.copy(map.repeat);
    map.needsUpdate = rough.needsUpdate = true;
    const floor = new ReflectiveFloor(new THREE.PlaneGeometry(W, D), { color: floorColor ?? spec.floorColor ?? 0x0c0f15, roughness: bright ? 0.55 : undefined, map, roughnessMap: rough, strength: high ? reflect(spec.reflect ?? 0.4) : 0 });
    floor.mesh.rotation.x = -Math.PI / 2;
    group.add(floor.mesh);
    kit.floors.push(floor);

    // 천장 + 천장 띠 조명 3줄
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), bright ? new THREE.MeshStandardMaterial({ color: BRIGHT.ceiling, roughness: 0.95, metalness: 0, emissive: 0x3a3c40 }) : new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.9, metalness: 0.2 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = H;
    group.add(ceil);
    const ceilStrip = emissive(0xfff3e4, bright ? 1.6 : 2.4, bright ? 0xffffff : 0x000000);
    for (const fx of [-W / 4, 0, W / 4]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(bright ? 0.7 : 0.12, 0.03, D - 2), ceilStrip);
      s.position.set(fx, H - 0.02, 0);
      group.add(s);
    }

    const walls: { wall: Wall; len: number; pos: [number, number]; rotY: number }[] = [
      { wall: 'n', len: W, pos: [0, -D / 2], rotY: 0 },
      { wall: 's', len: W, pos: [0, D / 2], rotY: Math.PI },
      { wall: 'w', len: D, pos: [-W / 2, 0], rotY: Math.PI / 2 },
      { wall: 'e', len: D, pos: [W / 2, 0], rotY: -Math.PI / 2 }
    ];
    for (const w of walls) {
      const wg = new THREE.Group();
      wg.position.set(w.pos[0], 0, w.pos[1]);
      wg.rotation.y = w.rotY;
      group.add(wg);
      // 벽 면(+z 가 방 안쪽). 벽 무늬 1 장 = 2.4 m
      // 문 자리(벽 좌표: 왼→오 = -len/2 → +len/2). 벽 그룹의 +x 는 바깥에서 볼 때와 반대라 부호를 맞춘다
      const ds = (spec.doors ?? []).filter((d) => d.wall === w.wall);
      const gaps: [number, number][] = ds.map((d) => [localX(w.wall, d.offset ?? 0), (d.width ?? 2.6) / 2 + 0.45]);
      // 벽 면(+z 가 방 안쪽): 문 자리를 문틀 안쪽만큼 파낸 한 장(문 너머 통로가 보이게). 벽 무늬 1 장 = 2.4 m
      const wm = wallMat.clone();
      wm.map = wallMat.map!.clone();
      wm.map.userData = {}; // 복제에 따라온 keep 표시를 지워야 관을 나갈 때 버려진다
      wm.map.repeat.set(1 / 2.4, 1 / 6);
      wm.map.offset.set(w.len / 2 / 2.4, 0);
      wm.map.needsUpdate = true;
      const shape = new THREE.Shape();
      shape.moveTo(-w.len / 2, 0);
      const holes = ds
        .map((d) => ({ c: localX(w.wall, d.offset ?? 0), hw: doorHoleHalf(d), h: doorHoleHeight(d) }))
        .sort((a, b) => a.c - b.c);
      for (const o of holes) {
        shape.lineTo(o.c - o.hw, 0);
        shape.lineTo(o.c - o.hw, o.h);
        shape.lineTo(o.c + o.hw, o.h);
        shape.lineTo(o.c + o.hw, 0);
      }
      shape.lineTo(w.len / 2, 0);
      shape.lineTo(w.len / 2, H);
      shape.lineTo(-w.len / 2, H);
      shape.closePath();
      const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), wm);
      face.receiveShadow = true;
      wg.add(face);
      for (const [s, e] of cut(-w.len / 2 + 0.2, w.len / 2 - 0.2, gaps)) {
        const len = e - s;
        const mid = (s + e) / 2;
        const base = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, WALL_DECOR_FRONT - 0.005), stripMat);
        base.position.set(mid, 0.14, (WALL_DECOR_FRONT + 0.005) / 2);
        wg.add(base);
        const top = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, WALL_DECOR_FRONT - 0.005), stripMat);
        top.position.set(mid, H - 0.35, (WALL_DECOR_FRONT + 0.005) / 2);
        wg.add(top);
        if (bright) continue;
        const wash = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.6), washA);
        wash.position.set(mid, 0.14 + 0.8, 0.02);
        wash.userData.noAO = true;
        wg.add(wash);
        const wash2 = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.2), washB);
        wash2.position.set(mid, H - 0.35 - 0.6, 0.02);
        wash2.rotation.z = Math.PI;
        wash2.userData.noAO = true;
        wg.add(wash2);
      }
      const every = spec.pillarEvery ?? 5;
      if (every > 0) {
        const n = Math.max(1, Math.floor(w.len / every));
        for (let i = 1; i < n; i++) {
          const x = -w.len / 2 + (w.len / n) * i;
          if (gaps.some(([c, hw]) => Math.abs(x - c) < hw + 0.2)) continue;
          const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0.3 + (H - 0.95) / 2, (WALL_DECOR_FRONT + 0.005) / 2), new THREE.Quaternion(), new THREE.Vector3(1, H - 0.95, 1));
          m.premultiply(new THREE.Matrix4().makeRotationY(w.rotY)).premultiply(new THREE.Matrix4().makeTranslation(w.pos[0], 0, w.pos[1]));
          pillars.push(m);
        }
      }
    }
    // 충돌: 바깥 벽 4 면(방 좌표 → 월드)
    kit.collider.addPolygon([
      [cx - W / 2, cz - D / 2],
      [cx + W / 2, cz - D / 2],
      [cx + W / 2, cz + D / 2],
      [cx - W / 2, cz + D / 2]
    ]);
    outline = [
      [cx - W / 2, cz - D / 2],
      [cx + W / 2, cz - D / 2],
      [cx + W / 2, cz + D / 2],
      [cx - W / 2, cz + D / 2]
    ];
  } else {
    const R = spec.radius ?? 14;
    const seg = 96;
    map.repeat.set((2 * R) / (tile * 4), (2 * R) / (tile * 4));
    rough.repeat.copy(map.repeat);
    map.offset.set(-map.repeat.x / 2, -map.repeat.y / 2);
    rough.offset.copy(map.offset);
    map.needsUpdate = rough.needsUpdate = true;
    const floor = new ReflectiveFloor(new THREE.CircleGeometry(R + 0.1, seg), { color: floorColor ?? spec.floorColor ?? 0x0b0e14, roughness: bright ? 0.55 : undefined, map, roughnessMap: rough, strength: high ? reflect(spec.reflect ?? 0.4) : 0 });
    floor.mesh.rotation.x = -Math.PI / 2;
    group.add(floor.mesh);
    kit.floors.push(floor);

    const wm = wallMat.clone();
    wm.map = wallMat.map!.clone();
    wm.map.userData = {}; // 복제에 따라온 keep 표시를 지워야 관을 나갈 때 버려진다
    wm.map.needsUpdate = true;
    wm.side = THREE.BackSide;
    // 둥근 벽: 문 자리를 문틀 안쪽만큼 파낸 호 조각들 + 문 위 상인방 조각(무늬는 절대 각도로 이어지게 uv 를 직접 쓴다)
    const wallPiece = (t0: number, tl: number, y0: number, y1: number): void => {
      const n = Math.max(2, Math.round((tl / (Math.PI * 2)) * seg));
      const geo = new THREE.CylinderGeometry(R, R, y1 - y0, n, 1, true, t0, tl);
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ((t0 + uv.getX(i) * tl) * R) / 2.4, (y0 + uv.getY(i) * (y1 - y0)) / 6);
      const m = new THREE.Mesh(geo, wm);
      m.position.y = (y0 + y1) / 2;
      m.receiveShadow = true;
      group.add(m);
    };
    // 실린더 θ: x = R sin θ, z = R cos θ → 문 각도 a 는 θ = π/2 - a
    const holes = (spec.doors ?? [])
      .filter((d) => d.angle !== undefined)
      .map((d) => ({ c: Math.PI / 2 - d.angle!, hw: Math.asin(Math.min(0.9, doorHoleHalf(d) / R)), h: doorHoleHeight(d) }));
    for (const [s, e] of cutAngles(holes.map((o) => [o.c, o.hw]))) wallPiece(s, e - s, 0, H);
    for (const o of holes) wallPiece(o.c - o.hw, o.hw * 2, o.h, H);
    // 돔 천장
    const domeH = spec.dome ?? R * 0.35;
    const dome = spec.sky && !bright
      ? backdrop(spec.sky, { shape: 'dome', radius: R, brightness: spec.skyBrightness ?? 0.6 })
      : new THREE.Mesh(
          new THREE.SphereGeometry(R, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2),
          bright
            ? new THREE.MeshStandardMaterial({ color: BRIGHT.ceiling, roughness: 0.95, metalness: 0, side: THREE.BackSide })
            : new THREE.MeshStandardMaterial({ color: 0x06070a, roughness: 0.85, metalness: 0.2, side: THREE.BackSide })
        );
    dome.scale.y = domeH / R;
    dome.position.y = H;
    group.add(dome);
    // 돔 가운데 빛 고리
    const oculus = new THREE.Mesh(new THREE.TorusGeometry(R * 0.18, 0.06, 8, 96), emissive(0xffffff, 2.2));
    oculus.rotation.x = Math.PI / 2;
    oculus.position.y = H + domeH * 0.985;
    group.add(oculus);
    // 돔 갈비(가는 빛 선) 12 줄
    const ribMat = bright ? new THREE.MeshStandardMaterial({ color: 0xc3c9d2, roughness: 0.6 }) : emissive(color2, 0.7);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const curve = new THREE.EllipseCurve(0, 0, R * 0.995, domeH * 0.99, 0.18, Math.PI / 2 - 0.02, false, 0);
      const pts = curve.getPoints(24).map((p) => new THREE.Vector3(Math.cos(a) * p.x, H + p.y, Math.sin(a) * p.x));
      const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 5, false), ribMat);
      group.add(rib);
    }
    // 문 각도 빈틈
    const ds = (spec.doors ?? []).filter((d) => d.angle !== undefined);
    const gapA: [number, number][] = ds.map((d) => [d.angle!, ((d.width ?? 2.6) / 2 + 0.5) / R]);
    // 띠(아래·위): 문 사이 호
    const arcs = cutAngles(gapA);
    for (const [a0, a1] of arcs) {
      const arc = a1 - a0;
      const mkArc = (y: number, r: number, mat: THREE.Material): void => {
        const t = new THREE.Mesh(new THREE.TorusGeometry(R - 0.04, r, 6, Math.max(8, Math.round(arc * 30)), arc), mat);
        t.rotation.x = Math.PI / 2;
        t.rotation.z = a0;
        t.position.y = y;
        group.add(t);
      };
      mkArc(0.14, 0.03, stripMat);
      mkArc(H - 0.35, 0.025, stripMat);
      if (bright) continue;
      const wash = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.03, R - 0.03, 1.6, Math.max(8, Math.round(arc * 30)), 1, true, Math.PI / 2 - a1, arc), washA);
      wash.position.y = 0.14 + 0.8;
      wash.userData.noAO = true;
      group.add(wash);
    }
    const every = spec.pillarEvery ?? 5;
    if (every > 0) {
      const n = Math.max(6, Math.round((2 * Math.PI * R) / every));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        if (gapA.some(([c, hw]) => angDist(a, c) < hw + 0.12)) continue;
        const r = R - (WALL_DECOR_FRONT + 0.005) / 2;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(Math.cos(a) * r, 0.3 + (H - 0.95) / 2, Math.sin(a) * r),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2),
          new THREE.Vector3(1, H - 0.95, 1)
        );
        pillars.push(m);
      }
    }
    const pts: [number, number][] = [];
    const cn = 48;
    for (let i = 0; i < cn; i++) {
      const a = (i / cn) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * (R - 0.15), cz + Math.sin(a) * (R - 0.15)]);
    }
    kit.collider.addPolygon(pts);
    outline = pts;
  }

  if (pillars.length) {
    const inst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillars.length);
    pillars.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // 은은한 바탕빛(완전히 깜깜하지 않게). 밝은 전시장은 kit.finish() 가 관 전체에 한 번 넉넉한 빛을 단다
  if (!bright) {
    const hemi = new THREE.HemisphereLight(0x8fa6c8, 0x0a0b0e, 0.42);
    group.add(hemi);
  }

  mergeStatic(group);
  kit.root.add(group);
  const room: Room = { spec, group, floor: kit.floors[kit.floors.length - 1]!, doors, outline };
  for (const d of spec.doors ?? []) doors.push(buildDoor(kit, room, d));
  return room;
}

/** 벽에 파낼 문 구멍 반 너비(m) — 문틀(0.22 m) 안쪽에 숨는 만큼 */
function doorHoleHalf(d: DoorSpec): number {
  return (d.width ?? 2.6) / 2 + 0.12;
}
/** 벽에 파낼 문 구멍 높이(m) — 문틀 윗막대 안쪽 */
function doorHoleHeight(d: DoorSpec): number {
  return (d.height ?? 3.6) + 0.12;
}

/** 문 너머 통로 깊이(m) */
const TUNNEL_D = 2.6;

let tunnelTex: THREE.CanvasTexture | null = null;
/** 통로 안쪽 면: u = 0(입구) → 1(안쪽 끝)으로 갈수록 어두워지는 띠 + 가는 이음매 */
function tunnelTexture(): THREE.CanvasTexture {
  if (tunnelTex) return tunnelTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, '#9aa3b0');
  gr.addColorStop(0.35, '#4d5561');
  gr.addColorStop(0.8, '#1a1e25');
  gr.addColorStop(1, '#0d0f13');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (const x of [64, 128, 192]) g.fillRect(x, 0, 2, 64);
  tunnelTex = new THREE.CanvasTexture(c);
  tunnelTex.colorSpace = THREE.SRGBColorSpace;
  tunnelTex.userData.keep = true;
  return tunnelTex;
}

/** 통로(문 그룹 좌표, +z = 방 안쪽): 양 벽·바닥·천장 4 면을 한 지오메트리로. 입구 z0 → 끝 z1 */
function tunnelGeometry(hw: number, h: number, z0: number, z1: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uvs: number[] = [];
  // 사각형 하나(a,b = 입구 쪽 두 점, 깊이 방향으로 z1 까지), 법선 n
  const quad = (ax: number, ay: number, bx: number, by: number, n: [number, number, number]): void => {
    const p = [
      [ax, ay, z0],
      [bx, by, z0],
      [bx, by, z1],
      [ax, ay, z1]
    ];
    const u = [0, 0, 1, 1];
    const v = [0, 1, 1, 0];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...p[i]!);
      nrm.push(...n);
      uvs.push(u[i]!, v[i]!);
    }
  };
  quad(-hw, 0, -hw, h, [1, 0, 0]); // 왼벽(안쪽을 봄)
  quad(hw, h, hw, 0, [-1, 0, 0]); // 오른벽
  // 바닥은 2 mm 띄운다: 둥근 방 바닥 원(반지름 R + 0.1)이 통로 입구 안까지 들어와 같은 높이(0)면 문턱에 줄무늬로 깜박인다
  quad(hw, 0.002, -hw, 0.002, [0, 1, 0]); // 바닥
  quad(-hw, h, hw, h, [0, -1, 0]); // 천장
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function angDist(a: number, b: number): number {
  const d = Math.abs(((a - b) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.min(d, Math.PI * 2 - d);
}

/** 원 둘레에서 빈틈(가운데 각, 반 폭)을 뺀 호 [시작, 끝] 목록 */
function cutAngles(gaps: [number, number][]): [number, number][] {
  if (!gaps.length) return [[0, Math.PI * 2]];
  const g = gaps.map(([c, hw]) => [((c % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), hw] as [number, number]).sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (let i = 0; i < g.length; i++) {
    const [c, hw] = g[i]!;
    const [nc, nhw] = g[(i + 1) % g.length]!;
    const s = c + hw;
    let e = nc - nhw;
    if (i === g.length - 1) e += Math.PI * 2;
    if (e - s > 0.02) out.push([s, e]);
  }
  return out;
}

/** 벽 그룹 좌표의 x(벽 안쪽에서 볼 때 왼→오) ↔ 문 offset(동/남 +) */
function localX(wall: Wall, offset: number): number {
  // n 벽(rotY 0): 그룹 +x = 월드 +x. s 벽(π): 그룹 +x = 월드 -x. w 벽(π/2): 그룹 +x = 월드 -z. e 벽(-π/2): 그룹 +x = 월드 +z
  if (wall === 'n') return offset;
  if (wall === 's') return -offset;
  if (wall === 'w') return -offset;
  return offset;
}

let portalTex: THREE.CanvasTexture | null = null;
function portalTexture(): THREE.CanvasTexture {
  if (portalTex) return portalTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 250, 4, 64, 200, 220);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.25, '#a0a0a0');
  gr.addColorStop(0.7, '#202020');
  gr.addColorStop(1, '#000000');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 256);
  portalTex = new THREE.CanvasTexture(c);
  portalTex.userData.keep = true;
  return portalTex;
}

function buildDoor(kit: HallKit, room: Room, d: DoorSpec): Door {
  const spec = room.spec;
  const [cx, cz] = spec.center ?? [0, 0];
  const color = d.color ?? spec.color;
  const W = d.width ?? 2.6;
  const H = d.height ?? 3.6;
  const g = new THREE.Group();
  // 문 위치·방향(그룹 +z 가 방 안쪽)
  let x = 0;
  let z = 0;
  let rotY = 0;
  if (spec.shape === 'round') {
    const R = (spec.radius ?? 14) - 0.02;
    const a = d.angle ?? 0;
    x = Math.cos(a) * R;
    z = Math.sin(a) * R;
    rotY = Math.atan2(-x, -z);
  } else {
    const Wr = spec.width ?? 14;
    const Dr = spec.depth ?? 20;
    const o = d.offset ?? 0;
    const e = 0.02;
    if (d.wall === 'n') [x, z, rotY] = [o, -Dr / 2 + e, 0];
    else if (d.wall === 's') [x, z, rotY] = [o, Dr / 2 - e, Math.PI];
    else if (d.wall === 'w') [x, z, rotY] = [-Wr / 2 + e, o, Math.PI / 2];
    else [x, z, rotY] = [Wr / 2 - e, o, -Math.PI / 2];
  }
  g.position.set(cx + x, 0, cz + z);
  g.rotation.y = rotY;

  const frameMat = darkMetal({ color: 0x1b1f26, rough: 0.3 });
  const fw = 0.22;
  const depth = 0.34;
  const mk = (w: number, h: number, px: number, py: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), frameMat);
    m.position.set(px, py, depth / 2 - 0.05);
    m.castShadow = true;
    g.add(m);
  };
  mk(fw, H + fw, -W / 2 - fw / 2, (H + fw) / 2);
  mk(fw, H + fw, W / 2 + fw / 2, (H + fw) / 2);
  mk(W + fw * 2, fw, 0, H + fw / 2);
  // 빛 테두리
  const glowM = emissive(color, 4);
  const lineW = 0.035;
  const edge = (w: number, h: number, px: number, py: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), glowM);
    m.position.set(px, py, depth - 0.04);
    g.add(m);
  };
  edge(lineW, H, -W / 2 - 0.02, H / 2);
  edge(lineW, H, W / 2 + 0.02, H / 2);
  edge(W + 0.08, lineW, 0, H + 0.02);
  // 문 너머 통로(벽에 판 구멍 뒤): 안쪽으로 갈수록 어두워지는 짧은 복도 + 바닥 양쪽 빛 줄 + 끝의 주제색 빛.
  // 비스듬히 봐도 깊이가 보이게 판 한 장이 아니라 4 면 상자다(문 하나에 그리기 호출 +1)
  const thw = W / 2 + 0.16;
  const th = H + 0.16;
  const tunnelMat = new THREE.MeshBasicMaterial({ map: tunnelTexture(), color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55), side: THREE.DoubleSide });
  const tunnel = new THREE.Mesh(tunnelGeometry(thw, th, -0.04, -TUNNEL_D), tunnelMat);
  tunnel.userData.noAO = true;
  g.add(tunnel);
  for (const sx of [-1, 1]) {
    // 바닥 빛 줄 윗면(1.6 cm)은 문 앞 바닥 빛(lightPool, 높이 1.2 cm — 통로 안까지 1.3 m 들어온다)보다 높게: 같은 높이면 깜박인다
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, TUNNEL_D - 0.1), glowM);
    line.position.set(sx * (thw - 0.12), 0.008, -TUNNEL_D / 2 - 0.05);
    g.add(line);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, TUNNEL_D - 0.1), glowM);
    top.position.set(sx * (thw - 0.12), th - 0.006, -TUNNEL_D / 2 - 0.05);
    g.add(top);
  }
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(thw * 2, th), new THREE.MeshBasicMaterial({ map: portalTexture(), color: new THREE.Color(color).multiplyScalar(1.6), fog: false }));
  portal.position.set(0, th / 2, -TUNNEL_D + 0.01);
  g.add(portal);
  // 미닫이 두 짝(어두운 유리 + 가운데 빛 줄)
  const panelMat = new THREE.MeshPhysicalMaterial({ color: 0x2a313c, metalness: 0.85, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, roughnessMap: microNoise() });
  const seamMat = emissive(color, 2.5);
  const leaves: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    const p = new THREE.Mesh(new THREE.BoxGeometry(W / 2, H, 0.06), panelMat);
    p.position.set((side * W) / 4, H / 2, 0);
    p.castShadow = true;
    leaf.add(p);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, H * 0.8, 0.02), seamMat);
    seam.position.set(side * 0.06, H / 2, 0.04);
    leaf.add(seam);
    const hbar = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 0.3, 0.02, 0.02), seamMat);
    hbar.position.set((side * W) / 4, H * 0.5, 0.04);
    leaf.add(hbar);
    // 벽 면 뒤(통로 입구)에 둔다 — 열리면 통로 옆벽 속으로 밀려 들어가 숨는다(미닫이 주머니문)
    leaf.position.z = -0.12;
    g.add(leaf);
    leaves.push(leaf);
  }
  // 문 위 이름
  if (d.kicker) {
    const k = textPlane(d.kicker, 0.24, { size: 48, weight: 800, color: css(color), glow: css(color) });
    k.position.set(0, H + fw + 0.3, depth - 0.02);
    g.add(k);
  }
  // 이름판(어두운 판 + 빛 테두리 + 큰 글자)
  const sign = textPlane(d.label, 0.62, { size: 110, weight: 900, color: '#ffffff', glow: css(color) });
  const signW = (sign.geometry as THREE.PlaneGeometry).parameters.width;
  const plateY = H + fw + (d.kicker ? 0.95 : 0.62);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(Math.max(W + 0.4, signW + 0.5), 0.86, 0.08), frameMat);
  plate.position.set(0, plateY, depth - 0.1);
  g.add(plate);
  const plateEdge = new THREE.Mesh(new THREE.BoxGeometry(Math.max(W + 0.4, signW + 0.5), 0.025, 0.02), glowM);
  plateEdge.position.set(0, plateY - 0.43, depth - 0.05);
  g.add(plateEdge);
  sign.position.set(0, plateY, depth - 0.05);
  g.add(sign);
  // 문 앞 바닥 빛
  const pool = lightPool(W * 0.9, color, 0.4);
  pool.position.set(0, 0.012, 1.0);
  g.add(pool);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(W, 0.015, 0.06), glowM);
  sill.position.set(0, 0.008, 0.45);
  g.add(sill);
  if (kit.quality === 'high') {
    const pl = new THREE.PointLight(color, 6, 7, 2);
    pl.position.set(0, H * 0.6, 1.2);
    g.add(pl);
  }
  mergeStatic(g, leaves);
  kit.root.add(g);

  const fdist = 1.6;
  const front = { x: cx + x + Math.sin(rotY) * fdist, z: cz + z + Math.cos(rotY) * fdist, yaw: rotY };
  const door: Door = { spec: d, group: g, front, open: 0 };
  const bubble = new THREE.Vector3(cx + x + Math.sin(rotY) * 0.6, H * 0.62, cz + z + Math.cos(rotY) * 0.6);
  kit.addInteractable({
    id: `door:${d.to}`,
    kind: 'door',
    x: front.x,
    z: front.z,
    reach: 2.4,
    anchor: bubble,
    label: d.verb ?? (d.to === 'home' ? '나가기' : d.to === 'lobby' ? '로비로 나가기' : '들어가기'),
    action: () => kit.goTo(d.to)
  });
  let wasOpen = false;
  kit.onUpdate((dt) => {
    const p = kit.playerPos();
    const dist = Math.hypot(p.x - front.x, p.z - front.z);
    const want = dist < 3.2 ? 1 : 0;
    door.open += (want - door.open) * Math.min(1, dt * 4);
    leaves[0]!.position.x = -door.open * (W / 2 - 0.12);
    leaves[1]!.position.x = door.open * (W / 2 - 0.12);
    if (want && !wasOpen) sfx('door', 0.6);
    wasOpen = !!want;
  });
  kit.minimapMarks.push({ x: front.x, z: front.z, color, kind: 'door' });
  return door;
}
