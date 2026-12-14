// 자율주행 실험 — 센서 시야 보이기(카메라 부채꼴·레이더 긴 부채꼴·라이다 점 고리·초음파 둥근 범위)와 감지 상자.
// 시야 도형은 내 차에 붙어 같이 움직이고(차 좌표), 감지 상자는 월드에 놓는다.

import * as THREE from 'three';

export type SensorId = 'cam' | 'radar' | 'lidar' | 'sonar';

export interface Target {
  x: number;
  z: number;
  h: number;
  len: number;
  wid: number;
  hgt: number;
  kind: 'car' | 'ped' | 'work';
}

const DEG = Math.PI / 180;

/** 부채꼴 시야(띠 여러 겹을 정점 투명도로 한 덩어리) + 가장자리 선. r0 안쪽은 비운다(차 밑을 덮지 않게) */
function fan(r1: number, half: number, color: number, bands: number[], mats: THREE.Material[], geos: THREE.BufferGeometry[], r0 = 0.01): THREE.Group {
  const g = new THREE.Group();
  const n = bands.length;
  const c = new THREE.Color(color);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const seg = 48;
  for (let i = 0; i < n; i++) {
    const a = r0 + ((r1 - r0) * i) / n;
    const b = r0 + ((r1 - r0) * (i + 1)) / n;
    const al = bands[i]!;
    const o = pos.length / 3;
    for (let k = 0; k <= seg; k++) {
      const t = -half + (2 * half * k) / seg;
      // 가장자리로 갈수록 옅게
      const edge = 1 - 0.55 * Math.pow(Math.abs(t) / half, 2);
      for (const r of [a, b]) {
        pos.push(Math.cos(t) * r, 0, -Math.sin(t) * r);
        col.push(c.r, c.g, c.b, al * edge);
      }
    }
    for (let k = 0; k < seg; k++) {
      const q = o + k * 2;
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  geos.push(geo);
  mats.push(m);
  const me = new THREE.Mesh(geo, m);
  me.renderOrder = 2;
  me.userData.noAO = true;
  g.add(me);
  // 가장자리 선
  const pts: THREE.Vector3[] = [new THREE.Vector3(Math.cos(-half) * r0, 0, Math.sin(half) * r0)];
  for (let k = 0; k <= 40; k++) {
    const t = -half + (2 * half * k) / 40;
    pts.push(new THREE.Vector3(Math.cos(t) * r1, 0, -Math.sin(t) * r1));
  }
  pts.push(new THREE.Vector3(Math.cos(half) * r0, 0, -Math.sin(half) * r0));
  const lg = new THREE.BufferGeometry().setFromPoints(pts);
  const lm = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false });
  geos.push(lg);
  mats.push(lm);
  const line = new THREE.Line(lg, lm);
  line.renderOrder = 3;
  g.add(line);
  return g;
}

export class Sensors {
  /** 차에 붙는 시야 도형 */
  readonly car = new THREE.Group();
  /** 월드에 놓는 감지 상자 */
  readonly world = new THREE.Group();
  readonly on: Record<SensorId, boolean> = { cam: true, radar: true, lidar: true, sonar: true };
  visible = true;
  private cam: THREE.Group;
  private radar: THREE.Group;
  private sonar: THREE.Group;
  private lidarPts: THREE.Points;
  private lidarCol: Float32Array;
  private lidarAng: Float32Array;
  private lidarRad: Float32Array;
  private lidarBase: Float32Array;
  private hitPts: THREE.Points;
  private hitPos: Float32Array;
  private hitCol: Float32Array;
  private boxes: THREE.LineSegments[] = [];
  private boxMats: Record<Target['kind'], THREE.LineBasicMaterial>;
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private sweep = 0;
  private range = 1;
  private readonly LIDAR_O = new THREE.Vector3(-0.06, 0.06, 0);

  constructor() {
    this.car.name = 'auto-sensors';
    this.cam = fan(60, 28 * DEG, 0x3d9bff, [0.13, 0.09, 0.06, 0.03], this.mats, this.geos, 2.2);
    this.cam.position.set(0.9, 0.07, 0);
    this.radar = fan(150, 9 * DEG, 0xb06bff, [0.1, 0.07, 0.045, 0.02], this.mats, this.geos, 1.0);
    this.radar.position.set(2.4, 0.075, 0);
    this.sonar = new THREE.Group();
    const f = fan(4.5, 62 * DEG, 0xf0a020, [0.16, 0.08], this.mats, this.geos, 0.15);
    f.position.set(2.35, 0.08, 0);
    const r = fan(4.5, 62 * DEG, 0xf0a020, [0.16, 0.08], this.mats, this.geos, 0.15);
    r.position.set(-2.35, 0.08, 0);
    r.rotation.y = Math.PI;
    this.sonar.add(f, r);
    this.car.add(this.cam, this.radar, this.sonar);

    // 라이다: 땅에 찍히는 점 고리
    const radii = [3.5, 5, 6.8, 8.8, 11.2, 14, 17.5, 21.5, 26, 31, 36];
    const per = 220;
    const N = radii.length * per;
    const pos = new Float32Array(N * 3);
    this.lidarCol = new Float32Array(N * 3);
    this.lidarAng = new Float32Array(N);
    this.lidarRad = new Float32Array(N);
    this.lidarBase = new Float32Array(N);
    let k = 0;
    radii.forEach((R, ri) => {
      for (let i = 0; i < per; i++) {
        const a = (i / per) * Math.PI * 2 + ri * 0.013;
        pos[k * 3] = this.LIDAR_O.x + Math.cos(a) * R;
        pos[k * 3 + 1] = this.LIDAR_O.y;
        pos[k * 3 + 2] = this.LIDAR_O.z - Math.sin(a) * R;
        this.lidarAng[k] = a;
        this.lidarRad[k] = R;
        this.lidarBase[k] = 0.45 + 0.55 * (1 - ri / radii.length);
        k++;
      }
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    lg.setAttribute('color', new THREE.BufferAttribute(this.lidarCol, 3));
    const pm = new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.geos.push(lg);
    this.mats.push(pm);
    this.lidarPts = new THREE.Points(lg, pm);
    this.lidarPts.frustumCulled = false;
    this.car.add(this.lidarPts);
    // 물체에 맞은 점
    const HN = 1400;
    this.hitPos = new Float32Array(HN * 3);
    this.hitCol = new Float32Array(HN * 3);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(this.hitPos, 3));
    hg.setAttribute('color', new THREE.BufferAttribute(this.hitCol, 3));
    const hm = new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.geos.push(hg);
    this.mats.push(hm);
    this.hitPts = new THREE.Points(hg, hm);
    this.hitPts.frustumCulled = false;
    this.world.add(this.hitPts);

    // 감지 상자
    this.boxMats = {
      car: new THREE.LineBasicMaterial({ color: 0x3ee8ff, transparent: true, opacity: 0.95 }),
      ped: new THREE.LineBasicMaterial({ color: 0xffe04a, transparent: true, opacity: 0.95 }),
      work: new THREE.LineBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.95 })
    };
    this.mats.push(this.boxMats.car, this.boxMats.ped, this.boxMats.work);
    const eg = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    this.geos.push(eg);
    for (let i = 0; i < 28; i++) {
      const b = new THREE.LineSegments(eg, this.boxMats.car);
      b.visible = false;
      b.renderOrder = 4;
      this.boxes.push(b);
      this.world.add(b);
    }
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.applyVis();
  }

  toggle(id: SensorId): void {
    this.on[id] = !this.on[id];
    this.applyVis();
  }

  private applyVis(): void {
    const v = this.visible;
    this.cam.visible = v && this.on.cam;
    this.radar.visible = v && this.on.radar;
    this.lidarPts.visible = v && this.on.lidar;
    this.hitPts.visible = v && this.on.lidar;
    this.sonar.visible = v && this.on.sonar;
  }

  /** 매 프레임: 라이다 회전·가림, 감지 상자 */
  update(dt: number, ex: number, ez: number, eh: number, weather: number, targets: Target[], spin: THREE.Object3D): void {
    this.sweep = (this.sweep + dt * Math.PI * 2 * 1.6) % (Math.PI * 2);
    spin.rotation.y = this.sweep;
    // 날씨: 카메라·라이다가 멀리 못 본다(레이더는 그대로)
    this.range = 1 - weather * 0.6;
    this.cam.scale.set(this.range, 1, this.range);
    for (const b of this.boxes) b.visible = false;
    const hitN = this.hitPos.length / 3;
    if (!this.visible) {
      this.hitPts.geometry.setDrawRange(0, 0);
      return;
    }
    const c = Math.cos(eh);
    const s = Math.sin(eh);
    // 차 좌표로
    const local = targets.map((t) => {
      const dx = t.x - ex;
      const dz = t.z - ez;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const dist = Math.hypot(lx - this.LIDAR_O.x, lz);
      const ang = Math.atan2(-lz, lx - this.LIDAR_O.x);
      const r = Math.max(t.len, t.wid) * 0.5;
      return { t, lx, lz, dist, ang, r, half: dist > r ? Math.asin(Math.min(1, r / dist)) : Math.PI };
    });
    const lidarR = 36 * this.range;
    // 라이다 바닥 점: 가려진 곳은 끈다
    const N = this.lidarAng.length;
    const col = this.lidarCol;
    for (let i = 0; i < N; i++) {
      const a = this.lidarAng[i]!;
      const R = this.lidarRad[i]!;
      let v = 0;
      if (R <= lidarR) {
        let da = (this.sweep - a) % (Math.PI * 2);
        if (da < 0) da += Math.PI * 2;
        v = this.lidarBase[i]! * (0.22 + 0.78 * Math.exp(-da * 1.6));
        for (const o of local) {
          if (o.dist > 40 || R < o.dist - o.r * 0.6) continue;
          let d = Math.abs(a - o.ang) % (Math.PI * 2);
          if (d > Math.PI) d = Math.PI * 2 - d;
          if (d < o.half) {
            v = 0;
            break;
          }
        }
      }
      col[i * 3] = 0.08 * v;
      col[i * 3 + 1] = 0.5 * v;
      col[i * 3 + 2] = 0.45 * v;
    }
    (this.lidarPts.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    // 물체에 맞은 점(월드)
    let h = 0;
    const hp = this.hitPos;
    const hc = this.hitCol;
    if (this.on.lidar) {
      for (const o of local) {
        if (o.dist > lidarR || o.dist < 1) continue;
        const ys = o.t.kind === 'ped' ? [0.3, 0.6, 0.9, 1.2, 1.5] : o.t.kind === 'work' ? [0.2, 0.45, 0.7] : [0.35, 0.6, 0.85, 1.1, 1.35];
        const step = Math.max(0.6 * DEG, 0.35 / o.dist);
        for (let a = o.ang - o.half * 0.85; a <= o.ang + o.half * 0.85; a += step) {
          const rr = o.dist - o.r * Math.cos(((a - o.ang) / Math.max(1e-3, o.half)) * (Math.PI / 2)) * 0.7;
          const lx = this.LIDAR_O.x + Math.cos(a) * rr;
          const lz = -Math.sin(a) * rr;
          let da = (this.sweep - a) % (Math.PI * 2);
          if (da < 0) da += Math.PI * 2;
          const v = 0.35 + 0.65 * Math.exp(-da * 1.4);
          for (const y of ys) {
            if (h >= hitN) break;
            hp[h * 3] = ex + lx * c + lz * s;
            hp[h * 3 + 1] = y;
            hp[h * 3 + 2] = ez - lx * s + lz * c;
            hc[h * 3] = 0.25 * v;
            hc[h * 3 + 1] = 1.0 * v;
            hc[h * 3 + 2] = 0.85 * v;
            h++;
          }
        }
      }
    }
    this.hitPts.geometry.setDrawRange(0, h);
    (this.hitPts.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.hitPts.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

    // 감지 상자: 어느 한 센서라도 보면
    let b = 0;
    const sorted = local.filter((o) => o.dist < 155).sort((p, q) => p.dist - q.dist);
    for (const o of sorted) {
      if (b >= this.boxes.length) break;
      const fwdAng = Math.atan2(-o.lz, o.lx - 0.9);
      const dCam = Math.hypot(o.lx - 0.9, o.lz);
      const seenCam = this.on.cam && dCam < 60 * this.range && Math.abs(fwdAng) < 30 * DEG;
      const radAng = Math.atan2(-o.lz, o.lx - 2.4);
      const seenRad = this.on.radar && o.t.kind !== 'ped' && Math.hypot(o.lx - 2.4, o.lz) < 150 && Math.abs(radAng) < 10 * DEG;
      const seenLid = this.on.lidar && o.dist < lidarR;
      const seenSon = this.on.sonar && (Math.hypot(o.lx - 2.35, o.lz) < 4.5 + o.r || Math.hypot(o.lx + 2.35, o.lz) < 4.5 + o.r);
      if (!(seenCam || seenRad || seenLid || seenSon)) continue;
      const box = this.boxes[b++]!;
      box.visible = true;
      box.material = this.boxMats[o.t.kind];
      box.position.set(o.t.x, 0.02, o.t.z);
      box.rotation.y = o.t.h;
      box.scale.set(o.t.len + 0.3, o.t.hgt + 0.15, o.t.wid + 0.3);
    }
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}
