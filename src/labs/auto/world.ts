// 자율주행 실험 — 도시 한 구역(순환 도로·교차로·건물·나무·가로등·신호등·공사 구간·작동 구역 표시).
// 길은 track.ts 의 중심선을 따라 띠(리본)로 깎고, 차선·횡단보도·정지선은 그 위에 얇은 띠로 칠한다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  Track,
  LANE_IN,
  LANE2_OUT,
  INTERSECTIONS,
  CROSS_X,
  CITY_Z,
  CROSS_HALF,
  STOP_OFF,
  CW_NEAR,
  CW_FAR,
  ODD3,
  GEOFENCE,
  TAPER,
  S_HW_END,
  S_CURVE_END,
  S_CITY_END,
  S_W1,
  WALK_OUT,
  sectionOf,
  limitKmh,
  lane3,
  outerEdge,
  shoulderW,
  type Pose
} from './track';
import type { Sim, Work, Lamp } from './sim';
import { rbox } from '../../machines/drivetrainParts';

const FONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif";

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable');
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = 8;
  return t;
}

/** 결정적 난수(매번 같은 도시) */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class Geo {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, uv: [number, number, number, number] = [0, 0, 1, 1]): void {
    const i = this.pos.length / 3;
    for (const p of [a, b, c, d]) this.pos.push(p.x, p.y, p.z);
    for (let k = 0; k < 4; k++) this.nor.push(n.x, n.y, n.z);
    const [u0, v0, u1, v1] = uv;
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}

interface SignalHead {
  mats: Record<Lamp, THREE.MeshStandardMaterial>;
  cross: boolean;
  i: number;
}

export class World {
  readonly group = new THREE.Group();
  private T: Track;
  private P: Pose = { x: 0, z: 0, h: 0 };
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];
  private roadMat!: THREE.MeshStandardMaterial;
  private signals: SignalHead[] = [];
  private oddGroup = new THREE.Group();
  private fenceGroup = new THREE.Group();
  private worksGroup = new THREE.Group();
  private worksVersion = -1;
  private arrowMats: THREE.MeshStandardMaterial[] = [];
  private coneGeos: { body: THREE.BufferGeometry; band: THREE.BufferGeometry; base: THREE.BufferGeometry } | null = null;
  private coneMats: { body: THREE.Material; band: THREE.Material; base: THREE.Material } | null = null;
  private workParts: { geo: THREE.BufferGeometry[]; mat: THREE.Material[] } = { geo: [], mat: [] };
  readonly fenceAnchor = new THREE.Vector3(CROSS_X[1], 2.5, GEOFENCE.z0);
  readonly oddAnchor = new THREE.Vector3();

  constructor(track: Track) {
    this.T = track;
    this.group.name = 'auto-world';
    this.buildGround();
    this.buildRoads();
    this.buildMarkings();
    this.buildSidewalks();
    this.buildBarriers();
    this.buildLights();
    this.buildBuildings();
    this.buildTrees();
    this.buildSignals();
    this.buildSigns();
    this.buildZones();
    this.group.add(this.oddGroup, this.fenceGroup, this.worksGroup);
    const P = track.pose(ODD3[1] - 6, outerEdge(ODD3[1] - 6) + 2.2, this.P);
    this.oddAnchor.set(P.x, 2.6, P.z);
  }

  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow: 'cast' | 'recv' | 'both' | 'none' = 'recv'): THREE.Mesh {
    this.geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow === 'cast' || shadow === 'both';
    m.receiveShadow = shadow === 'recv' || shadow === 'both';
    this.group.add(m);
    return m;
  }

  private mat<M extends THREE.Material>(m: M): M {
    this.mats.push(m);
    return m;
  }

  private tex(t: THREE.Texture): THREE.Texture {
    this.texs.push(t);
    return t;
  }

  // ───────────────────────── 땅 ─────────────────────────

  private buildGround(): void {
    const grass = this.tex(
      canvasTex(256, 256, (g) => {
        g.fillStyle = '#6f9a4e';
        g.fillRect(0, 0, 256, 256);
        const r = rng(7);
        for (let i = 0; i < 2600; i++) {
          const v = r();
          g.fillStyle = v < 0.5 ? 'rgba(60,98,40,0.35)' : v < 0.85 ? 'rgba(140,175,90,0.3)' : 'rgba(170,160,95,0.25)';
          g.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
        }
      })
    );
    grass.repeat.set(220, 220);
    const gm = this.mat(new THREE.MeshStandardMaterial({ map: grass, roughness: 0.97, metalness: 0 }));
    const g = this.mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2).translate(0, -0.03, -80), gm);
    g.receiveShadow = true;
    // 시내 바닥(포장)
    const pave = this.mat(new THREE.MeshStandardMaterial({ color: 0xb7b9b6, roughness: 0.92 }));
    const geo = new THREE.PlaneGeometry(470, 110).rotateX(-Math.PI / 2).translate(0, -0.02, CITY_Z - 0);
    this.mesh(geo, pave);
    // 먼 언덕(지평선)
    const hillM = this.mat(new THREE.MeshStandardMaterial({ color: 0x5f8a55, roughness: 1 }));
    const r = rng(11);
    const hills: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const R = 520 + r() * 160;
      const s = 120 + r() * 140;
      hills.push(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(s, 40 + r() * 70, s * (0.7 + r() * 0.5)).translate(Math.cos(a) * R, -2, -80 + Math.sin(a) * R * 0.8));
    }
    this.mesh(mergeGeometries(hills)!, hillM, 'none');
    hills.forEach((h) => h.dispose());
  }

  // ───────────────────────── 도로 ─────────────────────────

  private roadHalf(s: number): number {
    return outerEdge(s) + shoulderW(s, this.T.L);
  }

  private buildRoads(): void {
    const asphalt = this.tex(
      canvasTex(512, 512, (g) => {
        g.fillStyle = '#3e4247';
        g.fillRect(0, 0, 512, 512);
        const r = rng(3);
        for (let i = 0; i < 26000; i++) {
          const v = 48 + r() * 52;
          g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.25 + r() * 0.35})`;
          g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
        }
        // 바퀴 자국(살짝 어두운 띠)
        g.fillStyle = 'rgba(20,22,26,0.06)';
        for (const x of [80, 180, 330, 430]) g.fillRect(x, 0, 46, 512);
      })
    );
    asphalt.repeat.set(1, 1);
    this.roadMat = this.mat(new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92, metalness: 0.0, color: 0xffffff }));
    const T = this.T;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const step = 1;
    const n = Math.ceil(T.L / step);
    for (let i = 0; i <= n; i++) {
      const s = Math.min(T.L, i * step);
      const w = this.roadHalf(s % T.L);
      for (const d of [-w, w]) {
        const P = T.pose(s, d, this.P);
        pos.push(P.x, 0, P.z);
        uv.push(d / 7, s / 7);
      }
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.fixUp(g);
    this.mesh(g, this.roadMat);
    // 교차 도로
    for (const x of CROSS_X) {
      for (const [z0, z1] of [
        [-440, CITY_Z - CROSS_HALF],
        [CITY_Z + CROSS_HALF, -108]
      ] as const) {
        const len = z1 - z0;
        const pg = new THREE.PlaneGeometry(CROSS_HALF * 2, len).rotateX(-Math.PI / 2).translate(x, 0.001, (z0 + z1) / 2);
        const uva = pg.getAttribute('uv') as THREE.BufferAttribute;
        for (let k = 0; k < uva.count; k++) uva.setXY(k, uva.getX(k) * 2, uva.getY(k) * (len / 7));
        this.mesh(pg, this.roadMat);
      }
    }
  }

  /** 띠 지오메트리의 면이 위를 보도록(감기 방향 보정) */
  private fixUp(g: THREE.BufferGeometry): void {
    const n = g.getAttribute('normal') as THREE.BufferAttribute;
    if (n.getY(0) < 0) {
      const id = g.getIndex()!;
      for (let i = 0; i < id.count; i += 3) {
        const b = id.getX(i + 1);
        id.setX(i + 1, id.getX(i + 2));
        id.setX(i + 2, b);
      }
      g.computeVertexNormals();
    }
  }

  // ───────────────────────── 노면 표시 ─────────────────────────

  private buildMarkings(): void {
    const T = this.T;
    const white = new Geo();
    const yellow = new Geo();
    const up = new THREE.Vector3(0, 1, 0);
    const Y = 0.014;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const d = new THREE.Vector3();
    /** s0~s1 을 따라 d 위치에 폭 w 띠 */
    const strip = (gg: Geo, s0: number, s1: number, dd: number | ((s: number) => number), w: number): void => {
      const step = 1;
      const f = typeof dd === 'number' ? (): number => dd : dd;
      for (let s = s0; s < s1 - 1e-6; s += step) {
        const e = Math.min(s1, s + step);
        const p0 = T.pose(s, f(s) - w / 2, this.P);
        a.set(p0.x, Y, p0.z);
        const p1 = T.pose(s, f(s) + w / 2, this.P);
        b.set(p1.x, Y, p1.z);
        const p2 = T.pose(e, f(e) + w / 2, this.P);
        c.set(p2.x, Y, p2.z);
        const p3 = T.pose(e, f(e) - w / 2, this.P);
        d.set(p3.x, Y, p3.z);
        gg.quad(a, b, c, d, up);
      }
    };
    const dashed = (gg: Geo, s0: number, s1: number, dd: number | ((s: number) => number), w: number, on: number, off: number, skip?: (s: number) => boolean): void => {
      for (let s = s0; s < s1; s += on + off) {
        const e = Math.min(s1, s + on);
        if (skip && (skip(s) || skip(e))) continue;
        strip(gg, s, e, dd, w);
      }
    };
    const inI = (s: number): boolean => INTERSECTIONS.some((si) => Math.abs(s - si) < CW_FAR + 0.5);
    for (const sg of [1, -1]) {
      // 고속 구간: 분리대 옆 실선, 차선(파선), 바깥 실선
      strip(white, 0, S_HW_END, sg * 0.5, 0.15);
      dashed(white, 0, S_HW_END, sg * 3.65, 0.15, 8, 12);
      dashed(white, 60, 400, sg * LANE2_OUT, 0.15, 8, 12);
      strip(white, 0, S_HW_END, (s) => sg * (outerEdge(s) + 0.05), 0.2);
      // 굽은 길·서쪽 길: 차선(파선), 바깥 실선
      for (const [s0, s1] of [
        [S_HW_END, S_CURVE_END],
        [S_CITY_END, T.L]
      ] as const) {
        dashed(white, s0, s1, sg * 3.65, 0.14, 4, 6);
        strip(white, s0, s1, sg * (LANE2_OUT + 0.05), 0.18);
      }
      // 시내: 차선(파선, 교차로 안은 비움), 연석 옆 실선
      dashed(white, S_CURVE_END, S_CITY_END, sg * 3.65, 0.14, 3, 5, inI);
      // 노란 중앙선(겹선)
      for (const off of [0.12, -0.12]) {
        if (sg < 0) continue;
        strip(yellow, S_HW_END, S_CURVE_END, off, 0.12);
        strip(yellow, S_CITY_END, T.L, off, 0.12);
        for (const [s0, s1] of [
          [S_CURVE_END, INTERSECTIONS[0] - CW_FAR - 0.5],
          [INTERSECTIONS[0] + CW_FAR + 0.5, INTERSECTIONS[1] - CW_FAR - 0.5],
          [INTERSECTIONS[1] + CW_FAR + 0.5, S_CITY_END]
        ] as const)
          strip(yellow, s0, s1, off, 0.12);
      }
    }
    // 정지선·횡단보도(큰길)
    for (const si of INTERSECTIONS) {
      strip(white, si - STOP_OFF - 0.25, si - STOP_OFF + 0.25, (LANE_IN + LANE2_OUT) / 2, LANE2_OUT - LANE_IN);
      strip(white, si + STOP_OFF - 0.25, si + STOP_OFF + 0.25, -(LANE_IN + LANE2_OUT) / 2, LANE2_OUT - LANE_IN);
      for (const sgn of [-1, 1]) {
        const s0 = si + sgn * CW_NEAR;
        const s1 = si + sgn * CW_FAR;
        for (let dd = -6.6; dd <= 6.7; dd += 0.95) strip(white, Math.min(s0, s1), Math.max(s0, s1), dd, 0.48);
      }
    }
    // 교차 도로: 중앙선, 정지선, 횡단보도
    const box = (gg: Geo, x0: number, x1: number, z0: number, z1: number): void => {
      a.set(x0, Y, z1);
      b.set(x1, Y, z1);
      c.set(x1, Y, z0);
      d.set(x0, Y, z0);
      gg.quad(a, b, c, d, up);
    };
    for (const x of CROSS_X) {
      for (const off of [0.12, -0.12]) {
        box(yellow, x + off - 0.06, x + off + 0.06, -440, CITY_Z - CW_FAR - 0.5);
        box(yellow, x + off - 0.06, x + off + 0.06, CITY_Z + CW_FAR + 0.5, -108);
      }
      box(white, x - 7.15, x - 0.15, CITY_Z - STOP_OFF - 0.25, CITY_Z - STOP_OFF + 0.25);
      box(white, x + 0.15, x + 7.15, CITY_Z + STOP_OFF - 0.25, CITY_Z + STOP_OFF + 0.25);
      for (const sgn of [-1, 1]) {
        const z0 = CITY_Z + sgn * CW_NEAR;
        const z1 = CITY_Z + sgn * CW_FAR;
        for (let dx = -6.6; dx <= 6.7; dx += 0.95) box(white, x + dx - 0.24, x + dx + 0.24, Math.min(z0, z1), Math.max(z0, z1));
      }
      // 차로 파선
      for (const sx of [-3.65, 3.65]) for (let z = -440; z < CITY_Z - CW_FAR - 3; z += 8) box(white, x + sx - 0.07, x + sx + 0.07, z, z + 3);
    }
    const wm = this.mat(new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    const ym = this.mat(new THREE.MeshStandardMaterial({ color: 0xf0b92b, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    this.mesh(white.build(), wm);
    this.mesh(yellow.build(), ym);
  }

  // ───────────────────────── 보도 ─────────────────────────

  private buildSidewalks(): void {
    const tile = this.tex(
      canvasTex(256, 256, (g) => {
        g.fillStyle = '#c9c4ba';
        g.fillRect(0, 0, 256, 256);
        const r = rng(5);
        for (let y = 0; y < 4; y++)
          for (let x = 0; x < 4; x++) {
            const v = 190 + r() * 30;
            g.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
            g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
          }
        g.fillStyle = 'rgba(0,0,0,0.05)';
        for (let i = 0; i < 1500; i++) g.fillRect(r() * 256, r() * 256, 1.5, 1.5);
      })
    );
    const sm = this.mat(new THREE.MeshStandardMaterial({ map: tile, roughness: 0.9 }));
    const curbM = this.mat(new THREE.MeshStandardMaterial({ color: 0xd9dbdc, roughness: 0.7 }));
    const T = this.T;
    const H = 0.15;
    const top = new Geo();
    const curb = new Geo();
    const up = new THREE.Vector3(0, 1, 0);
    const runs: [number, number][] = [];
    let s = S_CURVE_END - 8;
    for (const si of INTERSECTIONS) {
      runs.push([s, si - CROSS_HALF]);
      s = si + CROSS_HALF;
    }
    runs.push([s, S_CITY_END + 8]);
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const n = new THREE.Vector3();
    for (const sg of [1, -1]) {
      for (const [s0, s1] of runs) {
        for (let x = s0; x < s1 - 1e-6; x += 1) {
          const e = Math.min(s1, x + 1);
          const d0 = sg * LANE2_OUT;
          const d1 = sg * WALK_OUT;
          const p = (ss: number, dd: number, y: number, o: THREE.Vector3): THREE.Vector3 => {
            const P = T.pose(ss, dd, this.P);
            return o.set(P.x, y, P.z);
          };
          p(x, d0, H, v[0]!);
          p(x, d1, H, v[1]!);
          p(e, d1, H, v[2]!);
          p(e, d0, H, v[3]!);
          if (sg > 0) top.quad(v[0]!, v[1]!, v[2]!, v[3]!, up, [d0 / 3, x / 3, d1 / 3, e / 3]);
          else top.quad(v[3]!, v[2]!, v[1]!, v[0]!, up, [d0 / 3, e / 3, d1 / 3, x / 3]);
          // 연석 앞면
          const P = T.pose(x, d0, this.P);
          n.set(-Math.sin(P.h) * sg, 0, -Math.cos(P.h) * sg);
          p(x, d0, 0, v[0]!);
          p(e, d0, 0, v[1]!);
          p(e, d0, H, v[2]!);
          p(x, d0, H, v[3]!);
          if (sg > 0) curb.quad(v[0]!, v[1]!, v[2]!, v[3]!, n);
          else curb.quad(v[1]!, v[0]!, v[3]!, v[2]!, n);
        }
      }
    }
    const tg = top.build();
    this.fixUp(tg);
    this.mesh(tg, sm);
    this.mesh(curb.build(), curbM);
    // 교차 도로 보도(상자)
    const boxes: THREE.BufferGeometry[] = [];
    for (const x of CROSS_X) {
      for (const sx of [-1, 1]) {
        const cx = x + sx * (CROSS_HALF + WALK_OUT) / 2 + sx * 0;
        const w = WALK_OUT - CROSS_HALF;
        const xc = x + sx * (CROSS_HALF + w / 2);
        void cx;
        boxes.push(new THREE.BoxGeometry(w, H, -440 - (CITY_Z - WALK_OUT)).translate(xc, H / 2, (-440 + CITY_Z - WALK_OUT) / 2));
        boxes.push(new THREE.BoxGeometry(w, H, -108 - (CITY_Z + WALK_OUT)).translate(xc, H / 2, (-108 + CITY_Z + WALK_OUT) / 2));
      }
    }
    for (const b of boxes) {
      const uva = b.getAttribute('uv') as THREE.BufferAttribute;
      for (let k = 0; k < uva.count; k++) uva.setXY(k, uva.getX(k) * 1.5, uva.getY(k) * 90);
    }
    this.mesh(mergeGeometries(boxes.map((b) => b.toNonIndexed()))!, sm);
    boxes.forEach((b) => b.dispose());
  }

  // ───────────────────────── 분리대·가드레일 ─────────────────────────

  /** 단면(d, y)을 길을 따라 쓸어 만든 지오메트리 */
  private sweep(profile: [number, number][], s0: number, s1: number, dBase: (s: number) => number, step = 1): THREE.BufferGeometry {
    const T = this.T;
    const pos: number[] = [];
    const idx: number[] = [];
    const np = profile.length;
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      const db = dBase(s);
      for (const [dd, y] of profile) {
        const P = T.pose(s, db + dd, this.P);
        pos.push(P.x, y, P.z);
      }
      if (i > 0) {
        const a = (i - 1) * np;
        for (let k = 0; k < np - 1; k++) idx.push(a + k, a + k + np, a + k + 1, a + k + 1, a + k + np, a + k + 1 + np);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  private buildBarriers(): void {
    const conc = this.mat(new THREE.MeshStandardMaterial({ color: 0xc8c9c6, roughness: 0.85, side: THREE.DoubleSide }));
    const jersey: [number, number][] = [
      [-0.32, 0],
      [-0.27, 0.08],
      [-0.16, 0.28],
      [-0.1, 0.86],
      [0.1, 0.86],
      [0.16, 0.28],
      [0.27, 0.08],
      [0.32, 0]
    ];
    this.mesh(this.sweep(jersey, 0, S_HW_END, () => 0, 2), conc, 'both');
    // 가드레일: 판 + 기둥
    const railM = this.mat(new THREE.MeshStandardMaterial({ color: 0xb9c1c9, roughness: 0.35, metalness: 0.8, side: THREE.DoubleSide }));
    const wbeam: [number, number][] = [
      [0, 0.56],
      [0.05, 0.62],
      [0.0, 0.7],
      [0.05, 0.78],
      [0, 0.84]
    ];
    const runs: [number, number, number][] = [
      [0, S_HW_END, 1],
      [0, S_HW_END, -1],
      [S_HW_END, S_CURVE_END, 1],
      [S_HW_END, S_CURVE_END, -1],
      [S_CITY_END + 4, this.T.L, 1],
      [S_CITY_END + 4, this.T.L, -1]
    ];
    const posts: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    for (const [s0, s1, sg] of runs) {
      const dB = (s: number): number => sg * (this.roadHalf(this.T.wrap(s)) + 0.45);
      const prof = wbeam.map(([dd, y]) => [sg * dd, y] as [number, number]);
      this.mesh(this.sweep(prof, s0, s1, dB, 2), railM, 'both');
      for (let s = s0; s < s1; s += 4) {
        const P = this.T.pose(s, dB(s) + sg * 0.12, this.P);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), P.h);
        posts.push(new THREE.Matrix4().compose(new THREE.Vector3(P.x, 0.42, P.z), q, one));
      }
    }
    const postGeo = new THREE.BoxGeometry(0.12, 0.84, 0.15);
    this.geos.push(postGeo);
    const pm = this.mat(new THREE.MeshStandardMaterial({ color: 0x8e979f, roughness: 0.5, metalness: 0.6 }));
    const inst = new THREE.InstancedMesh(postGeo, pm, posts.length);
    posts.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.castShadow = true;
    inst.receiveShadow = true;
    this.group.add(inst);
  }

  // ───────────────────────── 가로등 ─────────────────────────

  private buildLights(): void {
    const T = this.T;
    const spots: { x: number; z: number; a: number; h: number }[] = [];
    const add = (s: number, d: number, side: number, h: number): void => {
      const P = T.pose(s, d, this.P);
      spots.push({ x: P.x, z: P.z, a: P.h + (side > 0 ? Math.PI / 2 : -Math.PI / 2), h });
    };
    for (let s = 10; s < S_HW_END; s += 42) {
      add(s, this.roadHalf(s) + 1.1, 1, 9);
      add(s + 21, -(this.roadHalf(s + 21) + 1.1), -1, 9);
    }
    for (let s = S_HW_END + 15; s < S_CURVE_END; s += 32) add(s, this.roadHalf(s) + 1.1, 1, 8);
    for (let s = S_CURVE_END + 12; s < S_CITY_END; s += 28) {
      if (INTERSECTIONS.some((si) => Math.abs(s - si) < 16)) continue;
      add(s, LANE2_OUT + 0.9, 1, 7.5);
      add(s + 14, -(LANE2_OUT + 0.9), -1, 7.5);
    }
    for (let s = S_CITY_END + 15; s < T.L; s += 34) add(s, this.roadHalf(s) + 1.1, 1, 8);
    const poleM = this.mat(new THREE.MeshStandardMaterial({ color: 0x6f7780, roughness: 0.45, metalness: 0.7 }));
    const lampM = this.mat(new THREE.MeshStandardMaterial({ color: 0xf6f4ea, emissive: 0xfff4d6, emissiveIntensity: 0.35, roughness: 0.3 }));
    const H = 1; // 단위 높이 — 인스턴스 크기로 맞춘다
    void H;
    const pole = new THREE.CylinderGeometry(0.07, 0.11, 1, 10).translate(0, 0.5, 0);
    const arm = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8).rotateZ(Math.PI / 2).translate(1.05, 0.985, 0);
    const poleGeo = mergeGeometries([pole.toNonIndexed(), arm.toNonIndexed()])!;
    pole.dispose();
    arm.dispose();
    const head = rbox(0.75, 0.1, 0.32, 0.04).translate(2.15, 0.965, 0);
    this.geos.push(poleGeo, head);
    const ip = new THREE.InstancedMesh(poleGeo, poleM, spots.length);
    const ih = new THREE.InstancedMesh(head, lampM, spots.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach((sp, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.a);
      // 높이만 늘린다(팔 길이는 그대로) — 세로 크기 = 높이
      m.compose(new THREE.Vector3(sp.x, 0, sp.z), q, new THREE.Vector3(1, sp.h, 1));
      ip.setMatrixAt(i, m);
      ih.setMatrixAt(i, m);
    });
    ip.castShadow = true;
    ih.castShadow = true;
    this.group.add(ip, ih);
  }

  // ───────────────────────── 건물 ─────────────────────────

  private facade(kind: number): THREE.CanvasTexture {
    return canvasTex(256, 256, (g) => {
      const wall = ['#d8d2c6', '#b9c3cc', '#9c5a46', '#e9e6df', '#7d8a96'][kind] ?? '#d8d2c6';
      g.fillStyle = wall;
      g.fillRect(0, 0, 256, 256);
      const r = rng(20 + kind);
      // 2층 × 2칸
      for (let fy = 0; fy < 2; fy++) {
        for (let fx = 0; fx < 2; fx++) {
          const x0 = fx * 128;
          const y0 = fy * 128;
          if (kind === 1 || kind === 4) {
            // 유리 커튼월
            const gr = g.createLinearGradient(0, y0, 0, y0 + 128);
            gr.addColorStop(0, kind === 1 ? '#5f7f9c' : '#3e5568');
            gr.addColorStop(1, kind === 1 ? '#a9c2d6' : '#6f8aa0');
            g.fillStyle = gr;
            g.fillRect(x0 + 4, y0 + 10, 120, 108);
            g.fillStyle = 'rgba(255,255,255,0.18)';
            g.fillRect(x0 + 4, y0 + 10, 120, 6);
            g.fillStyle = wall;
            g.fillRect(x0 + 62, y0 + 10, 4, 108);
          } else {
            for (const wx of [14, 70]) {
              const lit = r() < 0.15;
              const gr = g.createLinearGradient(0, y0 + 26, 0, y0 + 96);
              gr.addColorStop(0, lit ? '#e8d9a8' : '#4c5a66');
              gr.addColorStop(1, lit ? '#c9b884' : '#7b8d9b');
              g.fillStyle = 'rgba(0,0,0,0.25)';
              g.fillRect(x0 + wx - 2, y0 + 24, 48, 76);
              g.fillStyle = gr;
              g.fillRect(x0 + wx, y0 + 26, 44, 70);
              g.fillStyle = 'rgba(255,255,255,0.5)';
              g.fillRect(x0 + wx - 3, y0 + 96, 50, 4);
              g.fillStyle = wall;
              g.fillRect(x0 + wx + 20, y0 + 26, 3, 70);
            }
          }
        }
      }
      if (kind === 2) {
        g.strokeStyle = 'rgba(60,25,15,0.18)';
        for (let y = 0; y < 256; y += 8) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(256, y);
          g.stroke();
        }
      }
    });
  }

  private buildBuildings(): void {
    const facM: THREE.MeshStandardMaterial[] = [];
    for (let k = 0; k < 5; k++) {
      const t = this.tex(this.facade(k));
      facM.push(this.mat(new THREE.MeshStandardMaterial({ map: t, roughness: k === 1 || k === 4 ? 0.25 : 0.75, metalness: k === 1 || k === 4 ? 0.35 : 0.02 })));
    }
    const roofM = this.mat(new THREE.MeshStandardMaterial({ color: 0x8c9096, roughness: 0.9 }));
    const sides: Geo[] = facM.map(() => new Geo());
    const roof = new Geo();
    const det: THREE.BufferGeometry[] = [];
    const r = rng(42);
    const TW = 7;
    const TH = 6.8;
    const box = (cx: number, cz: number, w: number, dpt: number, h: number, kind: number, rot = 0): void => {
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const P = (lx: number, y: number, lz: number): THREE.Vector3 => new THREE.Vector3(cx + lx * c + lz * s, y, cz - lx * s + lz * c);
      const hw = w / 2;
      const hd = dpt / 2;
      const g = sides[kind]!;
      const faces: [number, number, number, number, number][] = [
        // 앞(+z), 뒤(−z), 오른(+x), 왼(−x): [x0,z0,x1,z1,len]
        [-hw, hd, hw, hd, w],
        [hw, -hd, -hw, -hd, w],
        [hw, hd, hw, -hd, dpt],
        [-hw, -hd, -hw, hd, dpt]
      ];
      for (const [x0, z0, x1, z1, len] of faces) {
        const nx = (z1 - z0) / len;
        const nz = -(x1 - x0) / len;
        const n = new THREE.Vector3(nx * c + nz * s, 0, -nx * s + nz * c);
        const u1 = Math.max(1, Math.round(len / TW));
        const v1 = h / TH;
        g.quad(P(x0, 0, z0), P(x1, 0, z1), P(x1, h, z1), P(x0, h, z0), n, [0, 0, u1, v1]);
      }
      roof.quad(P(-hw, h, hd), P(hw, h, hd), P(hw, h, -hd), P(-hw, h, -hd), new THREE.Vector3(0, 1, 0));
      // 옥상 설비
      if (h > 14) {
        const n = 1 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          const bw = 2 + r() * 4;
          const bd = 2 + r() * 3;
          const bh = 1 + r() * 2.5;
          const lx = (r() - 0.5) * (w - bw - 2);
          const lz = (r() - 0.5) * (dpt - bd - 2);
          det.push(new THREE.BoxGeometry(bw, bh, bd).rotateY(rot).translate(cx + lx * c + lz * s, h + bh / 2, cz - lx * s + lz * c));
        }
        // 난간
        det.push(new THREE.BoxGeometry(w, 0.8, 0.3).translate(0, h + 0.4, hd - 0.15).rotateY(rot).translate(cx, 0, cz));
        det.push(new THREE.BoxGeometry(w, 0.8, 0.3).translate(0, h + 0.4, -hd + 0.15).rotateY(rot).translate(cx, 0, cz));
      }
    };
    // 시내 큰길 양쪽
    const rowAt = (zFront: number, dir: number, x0: number, x1: number, tall: boolean): void => {
      let x = x0;
      while (x < x1) {
        const w = 14 + r() * 16;
        if (x + w > x1) break;
        const nearCross = CROSS_X.some((cx) => x + w > cx - 19 && x < cx + 19);
        if (nearCross) {
          x += 4;
          continue;
        }
        const dpt = 16 + r() * 12;
        const h = tall ? 16 + r() * 40 : 9 + r() * 14;
        const kind = Math.floor(r() * 5);
        box(x + w / 2, zFront + (dir * dpt) / 2, w, dpt, h, kind);
        x += w + 2 + r() * 4;
      }
    };
    rowAt(CITY_Z - WALK_OUT - 1.5, -1, -232, 232, true);
    rowAt(CITY_Z + WALK_OUT + 1.5, 1, -232, 232, false);
    // 뒷줄(높은 건물)
    for (let i = 0; i < 12; i++) {
      const x = -210 + i * 38 + r() * 10;
      if (CROSS_X.some((cx) => Math.abs(x - cx) < 26)) continue;
      box(x, -230 - r() * 30, 22 + r() * 10, 22 + r() * 10, 35 + r() * 50, Math.floor(r() * 5));
    }
    // 주차 건물(교차 도로 남쪽 끝)
    for (const cx of CROSS_X) box(cx, -96, 34, 22, 11, 0);
    // 서쪽 창고
    for (let i = 0; i < 3; i++) box(-300, -110 + i * 30, 28, 22, 8 + r() * 3, 3);
    // 동쪽(굽은 길 바깥) 작은 집
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i / 5) * Math.PI;
      const R = 75 + 30 + r() * 10;
      box(220 + Math.cos(a) * R, -75 - Math.sin(a) * R, 10 + r() * 4, 9 + r() * 3, 6 + r() * 3, 3, a);
    }
    sides.forEach((g, k) => {
      if (g.pos.length) this.mesh(g.build(), facM[k]!, 'both');
    });
    this.mesh(roof.build(), roofM, 'both');
    const dm = this.mat(new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.8 }));
    if (det.length) {
      this.mesh(mergeGeometries(det.map((d) => d.toNonIndexed()))!, dm, 'both');
      det.forEach((d) => d.dispose());
    }
    // 주차 건물 입구(어두운 구멍)
    const holeM = this.mat(new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 1 }));
    const sign = this.mat(new THREE.MeshStandardMaterial({ map: this.tex(this.label('P 주차장', '#1f5fbf', '#ffffff', 256, 64)), roughness: 0.6 }));
    for (const cx of CROSS_X) {
      this.mesh(new THREE.BoxGeometry(14.2, 4.6, 0.4).translate(cx, 2.3, -106.9), holeM, 'none');
      this.mesh(new THREE.PlaneGeometry(6, 1.5).rotateY(Math.PI).translate(cx, 5.8, -107.25), sign, 'none');
    }
  }

  private label(text: string, bg: string, fg: string, w: number, h: number, border?: string): THREE.CanvasTexture {
    return canvasTex(
      w,
      h,
      (g) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
        if (border) {
          g.strokeStyle = border;
          g.lineWidth = h * 0.08;
          g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
        }
        g.fillStyle = fg;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const lines = text.split('\n');
        const fs = Math.min(h / (lines.length + 0.6), (w / Math.max(...lines.map((l) => l.length))) * 1.15);
        g.font = `700 ${fs}px ${FONT}`;
        lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.1));
      },
      false
    );
  }

  // ───────────────────────── 나무 ─────────────────────────

  private buildTrees(): void {
    const T = this.T;
    const r = rng(99);
    const pts: { x: number; z: number; s: number }[] = [];
    const clear = (x: number, z: number, m: number): boolean => {
      const pr = T.projectGlobal(x, z);
      const half = isCityS(pr.s) ? WALK_OUT : this.roadHalf(pr.s) + 1.2;
      if (Math.abs(pr.d) < half + m) return false;
      for (const cx of CROSS_X) if (Math.abs(x - cx) < 13 + m && z < -100 && z > -450) return false;
      // 건물 자리
      if (z < CITY_Z + WALK_OUT + 30 && z > CITY_Z - WALK_OUT - 32 && x > -235 && x < 235) return false;
      if (z < -205 && z > -275 && x > -230 && x < 230) return false;
      for (const cx of CROSS_X) if (Math.abs(x - cx) < 20 && z > -110 && z < -82) return false;
      return true;
    };
    const isCityS = (s: number): boolean => s >= S_CURVE_END && s < S_CITY_END;
    // 길가 가로수
    for (let s = 6; s < T.L; s += 13) {
      for (const sg of [1, -1]) {
        const sec = sectionOf(s);
        const d = sg * (sec === 'city' ? WALK_OUT - 1.2 : this.roadHalf(s) + 5 + r() * 6);
        if (sec === 'city' && INTERSECTIONS.some((si) => Math.abs(s - si) < 16)) continue;
        const P = T.pose(s + r() * 4, d, this.P);
        if (sec === 'city' || clear(P.x, P.z, 1)) pts.push({ x: P.x, z: P.z, s: sec === 'city' ? 0.75 : 0.9 + r() * 0.5 });
      }
    }
    // 고리 안쪽 공원 + 바깥 들판
    for (let i = 0; i < 900; i++) {
      const x = -330 + r() * 700;
      const z = -300 + r() * 380;
      const park = z > -112 && z < -25 && x > -230 && x < 200;
      if (!park && r() < 0.55) continue;
      if (clear(x, z, 3)) pts.push({ x, z, s: 0.8 + r() * 0.8 });
    }
    const trunk = new THREE.CylinderGeometry(0.16, 0.24, 2.6, 7).translate(0, 1.3, 0);
    // 나뭇잎 덩어리 셋(가운데 큰 것 + 옆 둘). 아래쪽·안쪽은 정점 색으로 어둡게(입체감)
    const rr = rng(5);
    const lumps: THREE.BufferGeometry[] = [];
    for (const [ox, oy, oz, sc] of [
      [0, 4.5, 0, 2.3],
      [1.1, 3.6, 0.5, 1.6],
      [-0.9, 3.7, -0.7, 1.55],
      [0.2, 5.6, -0.3, 1.5]
    ] as const) {
      const l = new THREE.IcosahedronGeometry(1, 1);
      const p = l.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const k = 1 + (rr() - 0.5) * 0.25;
        p.setXYZ(i, p.getX(i) * k * sc + ox, p.getY(i) * k * sc * 0.92 + oy, p.getZ(i) * k * sc + oz);
      }
      lumps.push(l);
    }
    const crown = mergeGeometries(lumps)!;
    lumps.forEach((l) => l.dispose());
    crown.computeVertexNormals();
    {
      const p = crown.getAttribute('position') as THREE.BufferAttribute;
      const col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const rad = Math.hypot(p.getX(i), p.getZ(i));
        const v = Math.min(1, 0.55 + (y - 2.2) * 0.12 + rad * 0.05 + (rr() - 0.5) * 0.08);
        col[i * 3] = v;
        col[i * 3 + 1] = v;
        col[i * 3 + 2] = v * 0.95;
      }
      crown.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    this.geos.push(trunk, crown);
    const tm = this.mat(new THREE.MeshStandardMaterial({ color: 0x6b4f37, roughness: 0.95 }));
    const cm = this.mat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true, vertexColors: true }));
    const it = new THREE.InstancedMesh(trunk, tm, pts.length);
    const ic = new THREE.InstancedMesh(crown, cm, pts.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    pts.forEach((pt, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28);
      m.compose(new THREE.Vector3(pt.x, 0, pt.z), q, new THREE.Vector3(pt.s, pt.s * (0.9 + r() * 0.3), pt.s));
      it.setMatrixAt(i, m);
      ic.setMatrixAt(i, m);
      col.setHSL(0.25 + r() * 0.09, 0.45 + r() * 0.2, 0.33 + r() * 0.12);
      ic.setColorAt(i, col);
    });
    it.castShadow = true;
    ic.castShadow = true;
    ic.receiveShadow = true;
    this.group.add(it, ic);
  }

  // ───────────────────────── 신호등 ─────────────────────────

  private buildSignals(): void {
    const poleM = this.mat(new THREE.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.5, metalness: 0.6 }));
    const boxM = this.mat(new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.6 }));
    const lampG = new THREE.CircleGeometry(0.15, 24).rotateY(Math.PI / 2);
    const visorG = new THREE.CylinderGeometry(0.19, 0.19, 0.22, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2);
    const housing = rbox(0.28, 0.42, 1.36, 0.06);
    this.geos.push(lampG, visorG, housing);
    const makeMats = (): Record<Lamp, THREE.MeshStandardMaterial> => ({
      R: this.mat(new THREE.MeshStandardMaterial({ color: 0x2a0a0a, emissive: 0xff2a1a, emissiveIntensity: 0, roughness: 0.3 })),
      Y: this.mat(new THREE.MeshStandardMaterial({ color: 0x2a200a, emissive: 0xffb21a, emissiveIntensity: 0, roughness: 0.3 })),
      G: this.mat(new THREE.MeshStandardMaterial({ color: 0x0a2a1a, emissive: 0x1aff8a, emissiveIntensity: 0, roughness: 0.3 }))
    });
    // 신호등 기둥·상자는 모두 한 덩어리로, 불은 같은 재질끼리 합친다(그리기 호출 줄이기)
    const poleParts: THREE.BufferGeometry[] = [];
    const boxParts: THREE.BufferGeometry[] = [];
    const lampParts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const head = (x: number, z: number, a: number, arm: number, mats: Record<Lamp, THREE.MeshStandardMaterial>): void => {
      const M = new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z);
      const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number): void => {
        const ng = (g.index ? g.toNonIndexed() : g.clone()).translate(lx, ly, lz).applyMatrix4(M);
        ng.deleteAttribute('uv');
        list.push(ng);
      };
      put(poleParts, new THREE.CylinderGeometry(0.13, 0.16, 6.2, 12).translate(0, 3.1, 0), 0, 0, 0);
      put(poleParts, new THREE.CylinderGeometry(0.08, 0.08, arm, 10).rotateX(Math.PI / 2).translate(0, 5.9, arm / 2), 0, 0, 0);
      const hz = arm - 0.9;
      put(boxParts, housing, 0, 5.55, hz);
      // 운전자에게서 보아 왼쪽부터 빨강·노랑·초록(로컬 +Z 가 왼쪽)
      const order: Lamp[] = ['R', 'Y', 'G'];
      order.forEach((k, i) => {
        const lz = hz + 0.42 - i * 0.42;
        const list = lampParts.get(mats[k]) ?? [];
        lampParts.set(mats[k], list);
        put(list, lampG, 0.145, 5.55, lz);
        put(boxParts, visorG, 0.2, 5.6, lz);
      });
    };
    const T = this.T;
    INTERSECTIONS.forEach((si, i) => {
      const main = makeMats();
      const cross = makeMats();
      this.signals.push({ mats: main, cross: false, i }, { mats: cross, cross: true, i });
      // 우리 방향(건너편 오른쪽 모서리)
      let P = T.pose(si + STOP_OFF + 1.5, 9.2, this.P);
      head(P.x, P.z, P.h + Math.PI, 5.6, main);
      P = T.pose(si - STOP_OFF - 1.5, -9.2, this.P);
      head(P.x, P.z, P.h, 5.6, main);
      const x = CROSS_X[i]!;
      head(x - 9.2, CITY_Z + STOP_OFF + 1.5, Math.PI / 2, 5.6, cross);
      head(x + 9.2, CITY_Z - STOP_OFF - 1.5, -Math.PI / 2, 5.6, cross);
    });
    const merged = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
      const g = mergeGeometries(list)!;
      list.forEach((x) => x.dispose());
      return g;
    };
    this.mesh(merged(poleParts), poleM, 'both');
    this.mesh(merged(boxParts), boxM, 'both');
    for (const [m, list] of lampParts) this.mesh(merged(list), m, 'none');
  }

  setLamps(sim: Sim): void {
    for (const s of this.signals) {
      const on = s.cross ? sim.crossLamp(s.i) : sim.mainLamp(s.i);
      for (const k of ['R', 'Y', 'G'] as Lamp[]) s.mats[k].emissiveIntensity = k === on ? 4.2 : 0.0;
    }
  }

  // ───────────────────────── 표지판 ─────────────────────────

  private sign(x: number, z: number, a: number, tex: THREE.Texture, w: number, h: number, y: number, round = false, parent: THREE.Object3D = this.group): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = a;
    const poleM = this.mat(new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.5, metalness: 0.6 }));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, y, 8).translate(0, y / 2, 0), poleM);
    const fm = this.mat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
    const face = new THREE.Mesh(round ? new THREE.CircleGeometry(w / 2, 32) : new THREE.PlaneGeometry(w, h), fm);
    face.position.set(0, y + h / 2 - 0.1, 0.04);
    const back = new THREE.Mesh(round ? new THREE.CircleGeometry(w / 2, 32) : new THREE.PlaneGeometry(w, h), poleM);
    back.position.set(0, y + h / 2 - 0.1, 0.03);
    back.rotation.y = Math.PI;
    this.geos.push(pole.geometry, face.geometry, back.geometry);
    pole.castShadow = true;
    face.castShadow = true;
    g.add(pole, face, back);
    parent.add(g);
  }

  private speedTex(n: number): THREE.CanvasTexture {
    return canvasTex(
      256,
      256,
      (g) => {
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(128, 128, 126, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#d42020';
        g.lineWidth = 26;
        g.beginPath();
        g.arc(128, 128, 110, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#111';
        g.font = `800 104px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(n), 128, 136);
      },
      false
    );
  }

  private buildSigns(): void {
    const T = this.T;
    // 표지판은 다가오는 차를 본다(앞면 = 로컬 +Z) → 진행 방향 반대
    const faceA = (h: number): number => h - Math.PI / 2;
    for (const s of [8, S_HW_END + 6, S_CURVE_END + 6, S_CITY_END + 6]) {
      const n = limitKmh(T.wrap(s + 1));
      const P = T.pose(s, (sectionOf(s) === 'city' ? LANE2_OUT + 1.4 : this.roadHalf(s) + 1.6), this.P);
      this.sign(P.x, P.z, faceA(P.h), this.tex(this.speedTex(n)), 0.9, 0.9, 2.2, true);
    }
    // 3단계 작동 구역 시작·끝
    const blue = (t: string): THREE.Texture => this.tex(this.label(t, '#1d5fb8', '#ffffff', 512, 256, '#ffffff'));
    let P = T.pose(ODD3[0] + 4, this.roadHalf(ODD3[0]) + 1.8, this.P);
    this.sign(P.x, P.z, faceA(P.h), blue('자율주행\n작동 구역 시작'), 2.4, 1.2, 2.4);
    P = T.pose(ODD3[1] - 14, this.roadHalf(ODD3[1] - 14) + 1.8, this.P);
    this.sign(P.x, P.z, faceA(P.h), blue('자율주행\n작동 구역 끝'), 2.4, 1.2, 2.4);
    // 교차로 이름 표지
    const green = (t: string): THREE.Texture => this.tex(this.label(t, '#1e7a4a', '#ffffff', 512, 160, '#ffffff'));
    P = T.pose(INTERSECTIONS[0] - 40, LANE2_OUT + 1.6, this.P);
    this.sign(P.x, P.z, faceA(P.h), green('전망대 ↗  (허가 구역 밖)'), 2.8, 0.85, 2.6);
    P = T.pose(INTERSECTIONS[1] - 40, LANE2_OUT + 1.6, this.P);
    this.sign(P.x, P.z, faceA(P.h), green('공항 ↗  (허가 구역 밖)'), 2.8, 0.85, 2.6);
  }

  // ───────────────────────── 작동 구역 ─────────────────────────

  private buildZones(): void {
    const T = this.T;
    // 3단계: 고속 직선 구간 차로 위 청록 띠 + 가장자리 빛선
    const fill = this.mat(new THREE.MeshBasicMaterial({ color: 0x18c4b0, transparent: true, opacity: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    const edge = this.mat(new THREE.MeshBasicMaterial({ color: 0x2ef2dc, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    const strip = (s0: number, s1: number, f0: (s: number) => number, f1: (s: number) => number, y: number): THREE.BufferGeometry => {
      const pos: number[] = [];
      const idx: number[] = [];
      const n = Math.ceil((s1 - s0) / 2);
      for (let i = 0; i <= n; i++) {
        const s = s0 + ((s1 - s0) * i) / n;
        for (const d of [f0(s), f1(s)]) {
          const P = T.pose(s, d, this.P);
          pos.push(P.x, y, P.z);
        }
        if (i > 0) {
          const a = (i - 1) * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      this.fixUp(g);
      this.geos.push(g);
      return g;
    };
    this.oddGroup.add(new THREE.Mesh(strip(ODD3[0], ODD3[1], () => 0.45, (s) => outerEdge(s), 0.02), fill));
    this.oddGroup.add(new THREE.Mesh(strip(ODD3[0], ODD3[1], () => 0.62, () => 0.82, 0.022), edge));
    this.oddGroup.add(new THREE.Mesh(strip(ODD3[0], ODD3[1], (s) => outerEdge(s) + 0.3, (s) => outerEdge(s) + 0.5, 0.022), edge));
    // 끝선
    this.oddGroup.add(new THREE.Mesh(strip(ODD3[1] - 1.2, ODD3[1], () => 0.45, (s) => outerEdge(s), 0.023), edge));
    this.oddGroup.children.forEach((o) => (o.userData.noAO = true));
    this.oddGroup.visible = false;

    // 4단계: 허가 구역 테두리(초록 벽 + 바닥 띠)
    const wallTex = this.tex(
      canvasTex(
        4,
        128,
        (g) => {
          const gr = g.createLinearGradient(0, 0, 0, 128);
          gr.addColorStop(0, 'rgba(46,214,120,0)');
          gr.addColorStop(1, 'rgba(46,214,120,0.75)');
          g.fillStyle = gr;
          g.fillRect(0, 0, 4, 128);
        },
        false
      )
    );
    const wallM = this.mat(new THREE.MeshBasicMaterial({ map: wallTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const bandM = this.mat(new THREE.MeshBasicMaterial({ color: 0x2ed678, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    const { x0, x1, z0, z1 } = GEOFENCE;
    const edges: [number, number, number, number][] = [
      [x0, z0, x1, z0],
      [x1, z0, x1, z1],
      [x1, z1, x0, z1],
      [x0, z1, x0, z0]
    ];
    for (const [ax, az, bx, bz] of edges) {
      const len = Math.hypot(bx - ax, bz - az);
      const wall = new THREE.PlaneGeometry(len, 7).translate(0, 3.5, 0);
      const ang = Math.atan2(-(bz - az), bx - ax);
      wall.rotateY(ang).translate((ax + bx) / 2, 0, (az + bz) / 2);
      const band = new THREE.PlaneGeometry(len, 1.6).rotateX(-Math.PI / 2).rotateY(ang).translate((ax + bx) / 2, 0.03, (az + bz) / 2);
      this.geos.push(wall, band);
      const wm = new THREE.Mesh(wall, wallM);
      wm.userData.noAO = true;
      const bm = new THREE.Mesh(band, bandM);
      bm.userData.noAO = true;
      this.fenceGroup.add(wm, bm);
    }
    const fTex = this.tex(this.label('자율주행 허가 구역 끝\n(4단계는 여기서 더 못 가요)', '#178a4c', '#ffffff', 640, 256, '#ffffff'));
    for (const cx of CROSS_X) this.sign(cx + 9.5, GEOFENCE.z0 + 2, 0, fTex, 3.2, 1.28, 2.6, false, this.fenceGroup);
    this.fenceGroup.visible = false;
  }

  setLevelZones(level: number): void {
    this.oddGroup.visible = level === 3;
    this.fenceGroup.visible = level === 4;
  }

  setWet(w: number): void {
    this.roadMat.roughness = 0.92 - w * 0.55;
    this.roadMat.color.setScalar(1 - w * 0.35);
  }

  // ───────────────────────── 공사 구간 ─────────────────────────

  private ensureConeKit(): void {
    if (this.coneGeos) return;
    const body = new THREE.LatheGeometry(
      [
        [0.17, 0.05],
        [0.135, 0.22],
        [0.1, 0.4],
        [0.07, 0.6],
        [0.035, 0.74],
        [0.0, 0.75]
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      20
    );
    const band = new THREE.CylinderGeometry(0.083, 0.106, 0.16, 20, 1, true).translate(0, 0.43, 0);
    const base = new THREE.BoxGeometry(0.42, 0.05, 0.42).translate(0, 0.025, 0);
    this.coneGeos = { body, band, base };
    this.coneMats = {
      body: new THREE.MeshStandardMaterial({ color: 0xff6a14, roughness: 0.55 }),
      band: new THREE.MeshStandardMaterial({ color: 0xf4f4f4, emissive: 0x555555, roughness: 0.3 }),
      base: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.8 })
    };
  }

  syncWorks(sim: Sim): void {
    if (sim.worksVersion === this.worksVersion) return;
    this.worksVersion = sim.worksVersion;
    this.ensureConeKit();
    for (const c of [...this.worksGroup.children]) this.worksGroup.remove(c);
    for (const g of this.workParts.geo) g.dispose();
    for (const m of this.workParts.mat) m.dispose();
    this.workParts = { geo: [], mat: [] };
    this.arrowMats = [];
    for (const w of sim.works) this.buildWork(sim, w);
  }

  private buildWork(sim: Sim, w: Work): void {
    const T = this.T;
    const kit = this.coneGeos!;
    const km = this.coneMats!;
    const spots: { x: number; z: number }[] = [];
    const sA = w.s0 - TAPER;
    const total = T.diff(sA, w.s1 + 15);
    for (let k = 0; k <= total; k += k < TAPER || k > total - 15 ? 3 : 6) {
      const s = sA + k;
      const d = sim.coneLine(w, T.wrap(s));
      if (d === null) continue;
      const P = T.pose(s, d - 0.15, this.P);
      spots.push({ x: P.x, z: P.z });
    }
    const m = new THREE.Matrix4();
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material): void => {
      const im = new THREE.InstancedMesh(geo, mat, spots.length);
      spots.forEach((sp, i) => {
        m.makeTranslation(sp.x, 0, sp.z);
        im.setMatrixAt(i, m);
      });
      im.castShadow = true;
      this.worksGroup.add(im);
    };
    mk(kit.body, km.body);
    mk(kit.band, km.band);
    mk(kit.base, km.base);
    // 화살표 차(막힌 차로 시작점) + 작업 트럭 + 바리케이드 + 공사 표지
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, a: number): THREE.Mesh => {
      this.workParts.geo.push(geo);
      const me = new THREE.Mesh(geo, mat);
      me.position.set(x, y, z);
      me.rotation.y = a;
      me.castShadow = true;
      me.receiveShadow = true;
      this.worksGroup.add(me);
      return me;
    };
    const matOf = <M extends THREE.Material>(mm: M): M => {
      this.workParts.mat.push(mm);
      return mm;
    };
    const yellowM = matOf(new THREE.MeshStandardMaterial({ color: 0xf2b619, roughness: 0.45 }));
    const darkM = matOf(new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.7 }));
    const whiteM = matOf(new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.5 }));
    const arrowTex = canvasTex(
      256,
      128,
      (g) => {
        g.fillStyle = '#111';
        g.fillRect(0, 0, 256, 128);
        g.fillStyle = '#ffb21a';
        for (let y = 16; y < 120; y += 16)
          for (let x = 16; x < 244; x += 16) {
            const inArrow = (x > 30 && x < 170 && y > 48 && y < 80) || (x >= 150 && x < 232 && Math.abs(y - 64) < (232 - x) * 0.62);
            if (inArrow) {
              g.beginPath();
              g.arc(x, y, 5, 0, Math.PI * 2);
              g.fill();
            }
          }
      },
      false
    );
    this.workParts.mat.push(new THREE.MeshBasicMaterial({ map: arrowTex })); // 텍스처 해제용 자리
    const arrowM = matOf(new THREE.MeshStandardMaterial({ map: arrowTex, emissiveMap: arrowTex, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.4 }));
    this.arrowMats.push(arrowM);
    // 화살표 판 트레일러: 막힌 차로 가운데, 시작점 조금 뒤
    let P = T.pose(w.s0 + 4, 5.6, this.P);
    const a = P.h;
    add(rbox(2.4, 0.5, 1.6, 0.1), yellowM, P.x, 0.55, P.z, a);
    for (const sz of [-0.7, 0.7]) {
      const wl = add(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16).rotateX(Math.PI / 2), darkM, 0, 0, 0, a);
      wl.position.set(P.x + Math.sin(a) * sz, 0.28, P.z + Math.cos(a) * sz);
    }
    const post = add(new THREE.BoxGeometry(0.12, 1.8, 0.12), darkM, P.x, 1.6, P.z, a);
    void post;
    // 판(뒤쪽 = −앞 방향을 본다)
    const board = add(new THREE.PlaneGeometry(2.2, 1.1), arrowM, 0, 0, 0, 0);
    board.position.set(P.x - Math.cos(a) * 0.08, 2.65, P.z + Math.sin(a) * 0.08);
    board.rotation.y = a - Math.PI / 2;
    const frame = add(rbox(0.1, 1.25, 2.35, 0.03), darkM, P.x - Math.cos(a) * 0.02, 2.65, P.z + Math.sin(a) * 0.02, a);
    void frame;
    // 작업 트럭
    P = T.pose(w.s0 + 26, 5.5, this.P);
    add(rbox(5.4, 1.9, 2.2, 0.15), whiteM, P.x, 1.35, P.z, P.h);
    const cab = add(rbox(1.8, 1.6, 2.2, 0.2), yellowM, 0, 0, 0, P.h);
    cab.position.set(P.x + Math.cos(P.h) * 3.4, 1.2, P.z - Math.sin(P.h) * 3.4);
    for (const off of [-1.6, 2.6]) {
      for (const sz of [-1, 1]) {
        const wl = add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16).rotateX(Math.PI / 2), darkM, 0, 0, 0, P.h);
        wl.position.set(P.x + Math.cos(P.h) * off + Math.sin(P.h) * sz, 0.45, P.z - Math.sin(P.h) * off + Math.cos(P.h) * sz);
      }
    }
    // 바리케이드(줄무늬 판)
    const stripeTex = canvasTex(
      256,
      64,
      (g) => {
        g.fillStyle = '#f5f5f5';
        g.fillRect(0, 0, 256, 64);
        g.fillStyle = '#ff5a14';
        for (let x = -64; x < 256; x += 48) {
          g.beginPath();
          g.moveTo(x, 64);
          g.lineTo(x + 24, 64);
          g.lineTo(x + 88, 0);
          g.lineTo(x + 64, 0);
          g.fill();
        }
      },
      false
    );
    this.workParts.mat.push(new THREE.MeshBasicMaterial({ map: stripeTex }));
    const stripeM = matOf(new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.5, side: THREE.DoubleSide }));
    for (const ds of [10, 50]) {
      P = T.pose(w.s0 + ds, 5.4, this.P);
      const b = add(new THREE.PlaneGeometry(3.0, 0.42), stripeM, P.x, 1.0, P.z, P.h + Math.PI / 2);
      void b;
      for (const sz of [-1.3, 1.3]) {
        const lg = add(new THREE.BoxGeometry(0.08, 1.1, 0.5), darkM, 0, 0, 0, P.h);
        lg.position.set(P.x + Math.sin(P.h) * sz, 0.55, P.z + Math.cos(P.h) * sz);
      }
    }
    // 공사 표지(마름모)
    const warnTex = canvasTex(
      256,
      256,
      (g) => {
        g.translate(128, 128);
        g.rotate(Math.PI / 4);
        g.fillStyle = '#ff8a00';
        g.fillRect(-88, -88, 176, 176);
        g.strokeStyle = '#111';
        g.lineWidth = 8;
        g.strokeRect(-80, -80, 160, 160);
        g.rotate(-Math.PI / 4);
        g.fillStyle = '#111';
        g.font = `800 46px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('공사 중', 0, 4);
      },
      false
    );
    this.workParts.mat.push(new THREE.MeshBasicMaterial({ map: warnTex }));
    const sP = T.pose(w.s0 - TAPER - 70, this.roadHalf(T.wrap(w.s0 - TAPER - 70)) + 1.6, this.P);
    const sg = new THREE.Group();
    this.sign(sP.x, sP.z, sP.h - Math.PI / 2, warnTex, 1.4, 1.4, 2.0, false, sg);
    this.worksGroup.add(sg);
  }

  update(t: number): void {
    const on = (t * 1.3) % 1 < 0.55;
    for (const m of this.arrowMats) m.emissiveIntensity = on ? 1.6 : 0.15;
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    for (const g of this.workParts.geo) g.dispose();
    for (const m of this.workParts.mat) {
      const mm = m as THREE.MeshBasicMaterial;
      mm.map?.dispose();
      m.dispose();
    }
    if (this.coneGeos) {
      this.coneGeos.body.dispose();
      this.coneGeos.band.dispose();
      this.coneGeos.base.dispose();
    }
    if (this.coneMats) {
      this.coneMats.body.dispose();
      this.coneMats.band.dispose();
      this.coneMats.base.dispose();
    }
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
  }
}

export { S_W1, lane3 };
