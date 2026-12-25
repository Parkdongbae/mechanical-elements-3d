// ★ 태양 전지판 맞추기 — 모형(Rig)과 전용 장면(들판). 방의 마당에도 같은 Rig 를 조금 작게 세운다.
// 축: 남 = −x(왼쪽), 동 = +z(보는 쪽), 북 = +x, 서 = −z. 해는 보는 쪽(동)에서 떠서 왼쪽 위(남)를 지나 뒤(서)로 진다.
// 햇빛은 나란한 줄기 스무 가닥 — 판의 앞면에 맞으면 밝은 노랑, 빗나가면 흐린 줄로 땅까지, 그늘막·구름에 걸리면 거기서 끝난다.
// 노란 점은 전기 에너지가 가는 쪽(판 → 전선 → 전구 셋).

import * as THREE from 'three';
import { type Ctx, Board, TagBag, canvasTex, clamp01, ease, rng, A_COLOR, ELEC } from '../common';
import { PV, STATIONS } from '../data';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { FlowDots, type LampSet, type Pt, boxG, cylG, houseG, mergeGeos, rodG, shift, tubeG, v3 } from '../kit';
import { bulbParts, pvMat } from '../power';
import { BEST, DUST, GOAL, HOURS, SHADE, WEATHER, facing, normalOf, sunDir } from './sim';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
const L = STATIONS['renew-pv'].labels;
/** 판 가운데 높이, 판 반 크기(길이 방향·폭 방향), 하늘길 반지름 */
export const PY = 1.05;
const HA = 0.5;
const HB = 0.75;
const SKY_R = 2.6;
const NR = 20;
const UP = v3(0, 1, 0);
const BULBS: Pt[] = [
  [1.45, 0.72, 0.5],
  [1.85, 0.72, 0.5],
  [2.25, 0.72, 0.5]
];
const WIRE: Pt[] = [
  [0.02, PY - 0.12, 0.05],
  [0.1, 0.2, 0.1],
  [0.3, 0.05, 0.3],
  [1.2, 0.05, 0.5],
  [1.24, 0.76, 0.5],
  [1.45, 0.76, 0.5],
  [2.25, 0.76, 0.5]
];
/** 전선 한 가닥이 가운데 길에서 떨어진 거리 */
const WOFF: Pt = [0, 0, 0.045];

export interface RigState {
  season: number;
  hour: number;
  tilt: number;
  dir: number;
  /** 0 맑음 · 1 구름 조금 · 2 흐림 */
  weather: number;
  shade: boolean;
  dust: boolean;
}

export const powerOf = (o: RigState): number => facing(sunDir(o.season, o.hour), o.tilt, o.dir) * WEATHER[o.weather]! * (o.shade ? SHADE : 1) * (o.dust ? DUST : 1);

export class Rig {
  readonly group = new THREE.Group();
  readonly fixed = new THREE.Group();
  private turn = new THREE.Group();
  private tiltG = new THREE.Group();
  private sun: THREE.Mesh;
  private paths: THREE.Mesh[] = [];
  private rays: THREE.InstancedMesh;
  private dots: THREE.InstancedMesh;
  private fil: LampSet;
  private globe: LampSet;
  private elec: FlowDots;
  private dustM: THREE.Mesh;
  private canopy: THREE.Mesh | null = null;
  private pole: THREE.Mesh | null = null;
  private clouds: THREE.Mesh[] = [];
  private canK = 0;
  private dustK = 0;
  private wK = 0;
  private ang = 0;
  private yaw = 0;
  private hourK = 12;
  private glow = 0;
  private flow = 0;
  /** 지금 해 쪽(단위 벡터) */
  readonly s = v3(0, 1, 0);

  constructor(c: Ctx, shadow: boolean, full: boolean) {
    const M = c.M;
    const g = this.group;
    const put = (to: THREE.Object3D, geos: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
      const m = new THREE.Mesh(mergeGeos(geos), mat);
      m.castShadow = m.receiveShadow = shadow;
      to.add(m);
      return m;
    };
    g.add(this.fixed);
    const F = this.fixed;
    // 기둥과 나침반 판, 전구 대
    put(F, [cylG(0.05, PY - 0.12, 'y', 0, (PY - 0.12) / 2, 0, 18), cylG(0.24, 0.06, 'y', 0, 0.03, 0, 28)], M.steelDark);
    const ring = new THREE.TorusGeometry(1.35, 0.018, 8, 72);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, 0.03, 0);
    const marks: THREE.BufferGeometry[] = [ring];
    for (let i = 0; i < 4; i++) {
      const b = boxG(0.24, 0.02, 0.05, 1.35, 0.03, 0);
      b.rotateY((i * Math.PI) / 2);
      marks.push(b);
    }
    put(F, marks, M.light);
    put(F, [boxG(1.2, 0.06, 0.34, 1.85, 0.69, 0.5), ...[1.32, 2.38].flatMap((x) => [0.38, 0.62].map((z) => boxG(0.06, 0.66, 0.06, x, 0.33, z)))], M.wood);
    put(F, BULBS.flatMap(([x, y, z]) => [cylG(0.075, 0.05, 'y', x, y + 0.025, z, 18), cylG(0.055, 0.11, 'y', x, y + 0.08, z, 18)]), M.brass);
    // 전선은 두 가닥(판에서 나가 전구를 거쳐 되돌아오는 닫힌 길)
    put(
      F,
      [-1, 1].flatMap((k) => {
        const q = shift(WIRE, WOFF, k);
        return [tubeG(q.slice(0, 4), 0.012, 40, 0.3), ...q.slice(4).map((p, i) => rodG(q[i + 3]!, p, 0.012, 8))];
      }),
      M.copper
    );

    // 판: turn(방향) → tiltG(기울기). 폭은 z(동서), 길이는 x
    this.turn.position.y = PY;
    this.turn.add(this.tiltG);
    g.add(this.turn);
    put(this.turn, [cylG(0.06, 0.16, 'y', 0, -0.1, 0, 18), cylG(0.045, 0.3, 'z', 0, 0, 0, 18)], M.steelDark);
    // 판이 보는 쪽 화살(기둥 위 고리에서 남쪽으로)
    const arrow = new THREE.ConeGeometry(0.06, 0.16, 4);
    arrow.rotateZ(Math.PI / 2);
    arrow.translate(-1.12, -PY + 0.05, 0);
    put(this.turn, [arrow, boxG(0.8, 0.02, 0.04, -0.66, -PY + 0.05, 0)], M.elec);
    const cells = boxG(HA * 2, 0.03, HB * 2, 0, 0.075, 0);
    put(this.tiltG, [cells], pvMat(c));
    put(this.tiltG, [boxG(HA * 2 + 0.05, 0.035, HB * 2 + 0.05, 0, 0.055, 0), boxG(0.08, 0.04, HB * 1.6, 0, 0.02, 0)], M.steel);
    const r = rng(11);
    const dustT = canvasTex(256, 256, (q) => {
      q.fillStyle = 'rgba(150,120,80,.45)';
      q.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        q.fillStyle = `rgba(${120 + r() * 50},${95 + r() * 40},60,${0.25 + r() * 0.5})`;
        q.beginPath();
        q.arc(r() * 256, r() * 256, 1 + r() * 5, 0, 7);
        q.fill();
      }
    });
    this.dustM = new THREE.Mesh(new THREE.PlaneGeometry(HA * 2, HB * 2).rotateX(-Math.PI / 2).translate(0, 0.093, 0), new THREE.MeshStandardMaterial({ map: dustT, transparent: true, roughness: 1, depthWrite: false }));
    this.dustM.visible = false;
    if (full) this.tiltG.add(this.dustM);

    // 해와 하늘길
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), c.P.get('rn:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
    g.add(this.sun);
    for (const k of full ? [0, 1, 2] : [1]) {
      const pts: Pt[] = [];
      for (let h = 4; h <= 20.01; h += 0.25) {
        const d = sunDir(k, h);
        if (d[1] > 0) pts.push([d[0] * SKY_R, PY + d[1] * SKY_R, d[2] * SKY_R]);
      }
      const m = new THREE.Mesh(tubeG(pts, 0.012, 80), new THREE.MeshBasicMaterial({ color: 0xf0b040, transparent: true, opacity: 0.8, toneMapped: false }));
      this.paths[k] = m;
      g.add(m);
    }
    // 햇빛 줄기와 그 위를 달리는 점
    this.rays = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, toneMapped: false, depthWrite: false }), NR);
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff2b0, toneMapped: false }), NR * 2);
    this.rays.frustumCulled = this.dots.frustumCulled = false;
    this.rays.renderOrder = 3;
    for (let i = 0; i < NR; i++) this.rays.setColorAt(i, new THREE.Color(0xffd23f));
    g.add(this.rays, this.dots);
    // 전구 셋
    const b = bulbParts(c, BULBS.map(([x, y, z]) => [x, y, z] as Pt), 0.13);
    this.fil = b.fil;
    this.globe = b.globe;
    g.add(b.globe.mesh, b.fil.mesh);
    this.elec = new FlowDots(shift(WIRE, WOFF), 26, 0.026, M.elec);
    g.add(this.elec.mesh);

    if (full) {
      // 그늘막: 기둥 + 접히는 천(해와 판 사이)
      const poleM = c.P.get('rn:shadePole', () => new THREE.MeshStandardMaterial({ color: 0x6a4526, roughness: 0.7 }));
      this.pole = put(g, [rodG([-0.73, 0, -0.95], [-0.73, 2.05, -0.95], 0.03, 10), rodG([-0.73, 2.02, -0.98], [-0.73, 2.02, 0.85], 0.02, 8)], poleM);
      const cv = boxG(1.35, 0.02, 1.75, 0, 0, 0.875);
      cv.rotateZ(0.655);
      this.canopy = new THREE.Mesh(cv, new THREE.MeshStandardMaterial({ color: 0xc8574a, roughness: 0.9, side: THREE.DoubleSide }));
      this.canopy.castShadow = shadow;
      this.canopy.position.set(-0.73, 1.98, -0.9);
      g.add(this.canopy);
      // 구름 둘(조금 = 하나, 흐림 = 둘)
      const cg = (): THREE.BufferGeometry =>
        mergeGeos(
          [[0, 0, 0, 0.3], [0.05, -0.03, 0.34, 0.24], [0, -0.03, -0.34, 0.24], [0.02, 0.12, 0.15, 0.24], [0, 0.1, -0.16, 0.22], [0, -0.05, 0.58, 0.16], [0, -0.05, -0.58, 0.16]].map(([x, y, z, q]) => {
            const e = new THREE.SphereGeometry(q!, 20, 14);
            e.scale(0.85, 0.7, 1);
            e.translate(x!, y!, z!);
            return e;
          })
        );
      for (let i = 0; i < 2; i++) {
        const m = new THREE.Mesh(cg(), c.P.get(`rn:cloudBig${i}`, () => new THREE.MeshStandardMaterial({ color: i ? 0xb9c1ca : 0xe9eef2, emissive: 0x9aa6b2, emissiveIntensity: 0.3, roughness: 1 })));
        this.clouds.push(m);
        g.add(m);
      }
    }
    this.update(0, { season: 1, hour: 12, tilt: 35, dir: 0, weather: 0, shade: false, dust: false }, 0, true);
  }

  /** o 로 부드럽게 맞춘다. 돌려주는 값 = 지금 전기(화면에 보이는 몫) */
  update(dt: number, o: RigState, t: number, snap = false): number {
    const e = (v: number, to: number, k: number): number => (snap ? to : ease(v, to, dt, k));
    this.ang = e(this.ang, o.tilt, 7);
    let dy = o.dir * 90 - this.yaw;
    dy = ((((dy + 180) % 360) + 360) % 360) - 180;
    this.yaw = snap ? o.dir * 90 : this.yaw + dy * (1 - Math.exp(-6 * dt));
    this.turn.rotation.y = (this.yaw * Math.PI) / 180;
    this.tiltG.rotation.z = (this.ang * Math.PI) / 180;
    this.hourK = e(this.hourK, o.hour, 9);
    const sd = sunDir(o.season, this.hourK);
    this.s.set(...sd);
    const day = sd[1] > 0.01;
    this.sun.position.set(sd[0] * SKY_R, PY + sd[1] * SKY_R, sd[2] * SKY_R);
    this.sun.visible = day;
    this.paths.forEach((m, i) => (m.visible = i === o.season));
    // 그늘막·먼지·구름
    this.canK = e(this.canK, o.shade ? 1 : 0, 5);
    this.dustK = e(this.dustK, o.dust ? 1 : 0, 4);
    this.wK = e(this.wK, o.weather, 4);
    if (this.canopy) this.canopy.scale.z = 0.05 + 0.95 * this.canK;
    this.dustM.visible = this.dustK > 0.03;
    (this.dustM.material as THREE.MeshStandardMaterial).opacity = this.dustK;
    this.clouds.forEach((m, i) => {
      const k = clamp01(this.wK - i);
      m.visible = k > 0.02;
      const q = i ? -0.42 : 0.42;
      m.position.set(sd[0] * 2.05, PY + sd[1] * 2.05, sd[2] * 2.05 + q * (this.wK > 1 ? 1 : 0.7) + (1 - k) * 0.8);
      m.scale.setScalar(Math.max(0.01, k));
    });
    this.lay(o, day, t);
    const live = facing(sd, this.ang, this.yaw / 90) * (day ? 1 : 0);
    const w = this.wK <= 1 ? 1 + (WEATHER[1]! - 1) * this.wK : WEATHER[1]! + (WEATHER[2]! - WEATHER[1]!) * (this.wK - 1);
    const p = live * w * (1 + (SHADE - 1) * this.canK) * (1 + (DUST - 1) * this.dustK);
    this.glow = e(this.glow, p, 10);
    for (let i = 0; i < 3; i++) {
      const k = clamp01(this.glow * 3.12 - i);
      const q = k < 0.03 ? 0 : Math.round(k * 25) / 25;
      this.fil.set(i, q);
      this.globe.set(i, q);
    }
    this.flow = this.glow;
    this.elec.update(dt, this.flow > 0.03 ? 0.25 + this.flow * 1.1 : 0);
    return this.glow;
  }

  private o = new THREE.Object3D();
  private col = new THREE.Color();
  /** 햇빛 줄기 놓기 */
  private lay(st: RigState, day: boolean, t: number): void {
    this.rays.visible = this.dots.visible = day;
    if (!day) return;
    const s = this.s;
    const C = v3(0, PY, 0);
    const n = v3(...normalOf(this.ang, this.yaw / 90));
    const bT = v3(1, 0, 0).applyAxisAngle(v3(0, 0, 1), this.tiltG.rotation.z).applyAxisAngle(UP, this.turn.rotation.y);
    const bZ = v3(0, 0, 1).applyAxisAngle(UP, this.turn.rotation.y);
    // 햇빛에 곧은 면의 두 축
    const u = v3(0, 0, 1).cross(s);
    if (u.lengthSq() < 0.05) u.set(1, 0, 0).cross(s);
    u.normalize();
    const w = s.clone().cross(u).normalize();
    const den = n.dot(s);
    const canopyOn = this.canK > 0.5;
    const pass = this.wK < 0.5 ? NR : this.wK < 1.5 ? Math.round(NR * 0.6) : Math.round(NR * 0.2);
    for (let i = 0; i < NR; i++) {
      const a = ((i % 5) - 2) * 0.24;
      const b = (Math.floor(i / 5) - 1.5) * 0.4;
      const p0 = C.clone().addScaledVector(u, a).addScaledVector(w, b);
      const from = p0.clone().addScaledVector(s, 2.2);
      let len = 3.4;
      let hit = false;
      // 땅
      if (s.y > 0.02) len = Math.min(len, (from.y - 0.02) / s.y);
      // 판
      if (Math.abs(den) > 0.02) {
        const k = C.clone().addScaledVector(n, 0.09).sub(from).dot(n) / -den;
        const q = from.clone().addScaledVector(s, -k).sub(C);
        if (k > 0 && k < len && Math.abs(q.dot(bT)) < HA && Math.abs(q.dot(bZ)) < HB) {
          len = k;
          hit = den > 0;
        }
      }
      // 그늘막: 해와 판 사이 면(해에 곧은 면, 판에서 1.2 m)
      if (canopyOn && st.season === 1) {
        const k = 2.2 - 1.17;
        const q = from.clone().addScaledVector(s, -k);
        if (Math.abs(q.z) < 0.85 && Math.abs(a) < 0.68) {
          len = Math.min(len, k);
          hit = false;
        }
      }
      // 구름: 흐릴수록 여러 가닥이 구름에서 끝난다
      if ((i * 7) % NR >= pass) {
        len = 0.15;
        hit = false;
      }
      const to = from.clone().addScaledVector(s, -len);
      this.o.position.copy(from).add(to).multiplyScalar(0.5);
      this.o.quaternion.setFromUnitVectors(UP, s);
      const r = hit ? 0.0085 : 0.004;
      this.o.scale.set(r, len, r);
      this.o.updateMatrix();
      this.rays.setMatrixAt(i, this.o.matrix);
      this.rays.setColorAt(i, this.col.set(hit ? 0xffc21a : 0xd9c98a));
      for (let j = 0; j < 2; j++) {
        const f = (t * 0.55 + i * 0.137 + j * 0.5) % 1;
        this.o.position.copy(from).addScaledVector(s, -len * f);
        this.o.scale.setScalar(len < 0.3 ? 1e-4 : hit ? 0.02 : 0.011);
        this.o.updateMatrix();
        this.dots.setMatrixAt(i * 2 + j, this.o.matrix);
      }
    }
    this.rays.instanceMatrix.needsUpdate = this.dots.instanceMatrix.needsUpdate = true;
    if (this.rays.instanceColor) this.rays.instanceColor.needsUpdate = true;
  }

  /** 그늘막(기둥까지)을 보일까 */
  stand(on: boolean): void {
    if (this.pole) this.pole.visible = on;
    if (this.canopy) this.canopy.visible = on;
  }
}

export interface BoardState {
  stage: number;
  easy: boolean;
  /** 지금 전기 0~1 */
  now: number;
  season: number;
  /** 시각마다 만든 전기(하루 보내기 — 아직 안 지난 시각은 −1) */
  rows: number[];
  hour: number;
}

export interface PvScene {
  group: THREE.Group;
  rig: Rig;
  show(o: BoardState): void;
  sky(sunY: number, weather: number): void;
}

export function buildPvScene(c: Ctx): PvScene {
  const M = c.M;
  const g = new THREE.Group();
  g.name = 'renew:pvScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  // 하늘(둥근 지붕): 위는 짙고 아래는 옅은 그림에 시각의 색을 곱한다
  const skyT = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#7fbfe8');
    gr.addColorStop(0.42, '#bfe2f5');
    gr.addColorStop(0.52, '#e9f5fb');
    gr.addColorStop(1, '#e9f5fb');
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  const skyM = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, toneMapped: false, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), skyM);
  g.add(dome);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(17.9, 48).rotateX(-Math.PI / 2), M.grass);
  ground.receiveShadow = true;
  g.add(ground);
  // 멀리 언덕과 집
  const hills: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + 0.15 + (i / 8) * (Math.PI - 0.3);
    const h = new THREE.SphereGeometry(2.6 + (i % 3) * 0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    h.scale(1.3, 0.34 + (i % 2) * 0.1, 0.8);
    h.translate(Math.cos(a) * 14, -0.05, Math.sin(a) * 13);
    hills.push(h);
  }
  g.add(new THREE.Mesh(mergeGeos(hills), c.P.get('rn:hill', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x6f9c5a : 0x5a8049, roughness: 1 }))));
  const hs = [[-5.4, -7.2], [-4.2, -7.8], [4.4, -7.4], [5.6, -6.8], [6.4, -7.9]].map(([x, z]) => houseG(0.8, 0.7, 0.7, x!, 0, z!));
  g.add(new THREE.Mesh(mergeGeos(hs.map((h) => h.wall)), M.wall), new THREE.Mesh(mergeGeos(hs.map((h) => h.roof)), M.roof));
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9fb48a, c.bright ? 1.7 : 1.25);
  g.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0d0, 2.2);
  key.target.position.set(0, 0.9, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const k = key.shadow.camera;
    k.left = k.bottom = -3.4;
    k.right = k.top = 3.4;
    k.near = 1;
    k.far = 18;
  }
  g.add(key, key.target);

  const rig = new Rig(c, true, true);
  g.add(rig.group);

  const bag = new TagBag(0.1);
  bag.add(L.s!, [-1.62, 0.12, 0.05], { color: A_COLOR });
  bag.add(L.n!, [1.62, 0.12, 0.05], { color: A_COLOR });
  bag.add(L.e!, [0, 0.12, 1.55], { color: A_COLOR });
  bag.add(L.w!, [0.36, 0.12, -1.7], { color: A_COLOR });
  bag.add(L.wire!, [0.86, 0.17, 0.62], { color: ELEC });
  bag.add(L.bulb!, [1.85, 0.52, 0.72], { color: ELEC });
  bag.flush(g, 'renew:pvTags');

  // ── 뒤 판: 지금 전기 / 시각마다 만든 전기 + 하루 막대 ──
  let st: BoardState | null = null;
  const board = new Board(1000, 620, 2.3, 1.426, (q, w, h) => {
    q.fillStyle = '#1d2f27';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    if (!st) return;
    q.textBaseline = 'middle';
    q.textAlign = 'left';
    q.fillStyle = '#ffffff';
    if (st.stage === 1) {
      q.font = `900 44px ${FONT}`;
      q.fillText(PV.dayTitle, 40, 52);
      const bw = 68;
      const base = 380;
      const H = 270;
      HOURS.forEach((hr, i) => {
        const x = 46 + i * 70.5;
        q.fillStyle = 'rgba(255,255,255,.08)';
        q.fillRect(x, base - H, bw - 12, H);
        const v = st!.rows[i]!;
        if (v > 0) {
          q.fillStyle = css(ELEC);
          q.fillRect(x, base - H * v, bw - 12, H * v);
        }
        q.fillStyle = '#d6e6dc';
        q.font = `800 28px ${FONT}`;
        q.textAlign = 'center';
        if (i % 3 === 0) q.fillText(`${hr}시`, x + (bw - 12) / 2, base + 26);
      });
      q.textAlign = 'left';
      const sum = st.rows.reduce((a, b) => a + Math.max(0, b), 0) / BEST[st.season]!.total;
      const X = 250;
      const W = 690;
      const full = W / 1.02;
      q.fillStyle = '#ffffff';
      q.font = `900 40px ${FONT}`;
      q.fillText(PV.day, 40, 500);
      q.fillStyle = 'rgba(255,255,255,.12)';
      roundRect(q, X, 466, W, 68, 12);
      q.fill();
      q.fillStyle = sum >= GOAL ? '#4fd07c' : css(ELEC);
      if (sum > 0.01) q.fillRect(X, 466, full * Math.min(1.02, sum), 68);
      q.fillStyle = '#4fd07c';
      q.fillRect(X + full * GOAL - 4, 450, 8, 100);
      q.font = `900 36px ${FONT}`;
      q.textAlign = 'center';
      q.fillText(PV.goal, X + full * GOAL - 8, 580);
      return;
    }
    q.font = `900 52px ${FONT}`;
    q.fillText(PV.now, 50, 74);
    q.fillStyle = 'rgba(255,255,255,.12)';
    roundRect(q, 50, 130, 900, 120, 18);
    q.fill();
    q.fillStyle = css(ELEC);
    if (st.now > 0.01) q.fillRect(50, 130, 900 * st.now, 120);
    q.fillStyle = '#ffffff';
    if (st.easy) {
      q.textAlign = 'right';
      q.font = `900 60px ${FONT}`;
      q.fillText(`${Math.round(st.now * 100)} / 100`, 950, 74);
    }
    q.textAlign = 'center';
    q.font = `800 40px ${FONT}`;
    q.fillStyle = '#dcebe2';
    const words = [L.sun!, L.panel!, L.wire!, L.bulb!];
    const wd = [130, 300, 150, 150];
    let x = 50;
    words.forEach((s, i) => {
      const on = i === 0 ? st!.hour >= 6 && st!.hour <= 18 : st!.now > 0.02;
      q.fillStyle = on ? '#8a6410' : '#33463c';
      roundRect(q, x, 330, wd[i]!, 96, 16);
      q.fill();
      q.fillStyle = on ? '#ffffff' : '#9db3a6';
      q.fillText(s, x + wd[i]! / 2, 379);
      x += wd[i]!;
      if (i < 3) {
        q.fillStyle = on ? '#ffd54a' : '#5f7569';
        q.fillText('→', x + 28, 379);
        x += 56;
      }
    });
    q.fillStyle = '#cfe0d6';
    q.font = `800 36px ${FONT}`;
    q.fillText(PV.flow, w / 2, 520);
  });
  board.mesh.position.set(2.15, 2.55, -1.6);
  board.mesh.rotation.y = -0.18;
  g.add(board.mesh);
  const fr = new THREE.Mesh(mergeGeos([boxG(2.4, 1.52, 0.05, 0, 0, -0.03), rodG([-0.85, -2.55, -0.05], [-0.85, -0.7, -0.05], 0.035), rodG([0.85, -2.55, -0.05], [0.85, -0.7, -0.05], 0.035)]), M.woodDark);
  fr.position.copy(board.mesh.position);
  fr.rotation.copy(board.mesh.rotation);
  fr.castShadow = true;
  g.add(fr);

  let key0 = '';
  const dayC = new THREE.Color(1, 1, 1);
  const duskC = new THREE.Color(1.0, 0.76, 0.6);
  const nightC = new THREE.Color(0.09, 0.12, 0.25);
  const grayC = new THREE.Color(0.72, 0.75, 0.79);
  return {
    group: g,
    rig,
    show(o) {
      const k = [o.stage, o.easy, Math.round(o.now * 100), o.season, o.rows.map((v) => v.toFixed(2)).join(), o.hour >= 6 && o.hour <= 18].join('|');
      if (k === key0) return;
      key0 = k;
      st = o;
      board.redraw();
    },
    sky(sunY, weather) {
      const lit = clamp01(sunY * 3.2);
      skyM.color.copy(nightC).lerp(duskC, clamp01(sunY * 6 + 0.75)).lerp(dayC, lit);
      if (weather > 0) skyM.color.lerp(grayC, (weather / 2) * 0.8 * lit);
      const cloudy = [1, 0.75, 0.45][weather]!;
      key.intensity = 2.2 * clamp01(sunY * 5) * cloudy;
      hemi.intensity = (c.bright ? 1.7 : 1.25) * (0.28 + 0.72 * lit) * (weather === 2 ? 0.8 : 1);
      const s = rig.s;
      key.position.set(s.x * 9, 0.9 + Math.max(0.4, s.y * 9), s.z * 9);
    }
  };
}
