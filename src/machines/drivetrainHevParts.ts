// 하이브리드 자동차(HEV·PHEV·EREV) 전용 부품. 좌표는 drivetrainParts.ts 의 CAR 규약(root 로컬, 앞 = -Z, 오른쪽 = +X) 그대로.
// 바퀴·차체·엔진·변속기·전지 묶음·구동 모터 유닛은 기존 5종의 빌더를 쓰고, 여기에는 하이브리드에만 있는 것만 둔다.
//   buildInlineMotor      엔진과 변속기 사이(또는 엔진 옆 발전기)에 끼는 원통 모터
//   buildHybridInverter   그 모터 위에 얹는 인버터 상자
//   buildEngineExtras     엔진이 돌 때만 움직이는 것 — 앞쪽 풀리 원판, 실린더 네 곳의 점화 불빛
//   buildJunctionBox / buildCable / FlowLine   고전압 선·연료관과 그 위를 흐르는 화살 점
//   buildFuelSystem       연료통 + 주유구,  buildChargeInlet / buildChargePost  충전구와 차 밖 충전기
//   buildChargeGauge      전지 위 다섯 칸 충전 눈금
//   ActivityGlow          일하는 부품은 빛나고 쉬는 부품은 어둡게

import * as THREE from 'three';
import { aluminum, darkSteel, glow, paint, plastic, rubber, steel } from '../models/materials';
import { mesh, rodProfile, TAU, type V2 } from '../models/parts/geom';
import { barBetween, CAR, cylX, latheX, MeshBatch, rbox, tubeThrough } from './drivetrainParts';
import { HV_ORANGE } from './drivetrainEvParts';

/** 연료 쪽 색(연료통·연료관·주유구) — 주황(전기)과 뚜렷이 다르게 */
export const FUEL_COLOR = 0x2a7f86;
const CABLE_R = 0.014;

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ─────────────────────────── 모터·인버터 ───────────────────────────

/** 축이 X 방향인 원통 모터: 냉각 리브 몸통 + 양끝 어두운 플랜지 + 구리 코일 띠. x0~x1, 축 높이 y·z, 바깥 반지름 r */
export function buildInlineMotor(x0: number, x1: number, y: number, z: number, r: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'inlineMotor';
  const b = new MeshBatch();
  const bodyMat = aluminum({ color: 0xb9c1ca, roughness: 0.42 });
  const flangeMat = darkSteel({ color: 0x3c434b });
  const coilMat = steel({ color: 0xc27238, roughness: 0.38 });
  const fl = 0.014;
  const a = x0 + fl;
  const c = x1 - fl;
  // 몸통 리브
  const prof: V2[] = [[0, a - 0.002], [r * 0.9, a - 0.002]];
  const n = Math.max(3, Math.round((c - a) / 0.02));
  const p = (c - a) / n;
  for (let i = 0; i < n; i++) {
    const s = a + i * p;
    prof.push([r * 0.9, s + p * 0.2], [r * 0.985, s + p * 0.27], [r * 0.985, s + p * 0.73], [r * 0.9, s + p * 0.8]);
  }
  prof.push([r * 0.9, c + 0.002], [0, c + 0.002]);
  b.add(bodyMat, latheX(prof, 56).translate(0, y, z));
  b.add(flangeMat, latheX(rodProfile(r + 0.006, x0, a, 0.003, 0.003), 56).translate(0, y, z));
  b.add(flangeMat, latheX(rodProfile(r + 0.006, c, x1, 0.003, 0.003), 56).translate(0, y, z));
  // 플랜지 안쪽에 드러난 구리 코일 띠
  b.add(coilMat, latheX(rodProfile(r * 0.96, a - 0.001, a + 0.012, 0, 0.002), 56).translate(0, y, z));
  b.add(coilMat, latheX(rodProfile(r * 0.96, c - 0.012, c + 0.001, 0.002, 0), 56).translate(0, y, z));
  // 플랜지 볼트
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU + 0.2;
    b.add(bodyMat, cylX(0.006, x1 - fl - 0.004, x1 - fl, 6).translate(0, y + Math.sin(t) * (r - 0.001), z + Math.cos(t) * (r - 0.001)));
  }
  b.flush(g);
  return g;
}

/** 인버터 상자(중심 c, 크기 w×h×d)와 받침. 받침은 아래 모터 윗면 y = footY 까지 내려간다. 뒷면(+Z)에 주황 단자 하나 */
export function buildHybridInverter(c: THREE.Vector3, w: number, h: number, d: number, foot: { x: number; w: number; y: number; z: number }): { group: THREE.Group; port: THREE.Vector3 } {
  const g = new THREE.Group();
  g.name = 'hybridInverter';
  const b = new MeshBatch();
  const caseMat = aluminum({ color: 0x8e979f, roughness: 0.5 });
  const lidMat = aluminum({ color: 0xd5dae0, roughness: 0.35 });
  const black = plastic(0x22262b, { roughness: 0.5 });
  const orange = plastic(HV_ORANGE, { roughness: 0.65 });
  const bottom = c.y - h / 2;
  b.add(caseMat, rbox(w, h, d, 0.012).translate(c.x, c.y, c.z));
  b.add(lidMat, rbox(w - 0.022, 0.014, d - 0.022, 0.005).translate(c.x, c.y + h / 2 + 0.004, c.z));
  b.add(paint(0xf2c230, { roughness: 0.5 }), new THREE.BoxGeometry(0.05, 0.002, 0.036).translate(c.x - w * 0.22, c.y + h / 2 + 0.012, c.z));
  // 모터 위 받침 + 모터로 내려가는 짧은 주황 전선 셋
  const fh = bottom - foot.y + 0.012;
  for (const s of [-1, 1]) b.add(caseMat, rbox(foot.w, fh, 0.022, 0.004).translate(foot.x, foot.y + fh / 2 - 0.006, foot.z + s * 0.05));
  for (const s of [-1, 0, 1]) b.add(orange, new THREE.CylinderGeometry(0.008, 0.008, fh + 0.008, 12).translate(foot.x + s * 0.024, foot.y + fh / 2 - 0.008, foot.z));
  // 뒷면 단자
  const fz = c.z + d / 2;
  const px = c.x + w * 0.22;
  b.add(black, new THREE.CylinderGeometry(0.024, 0.024, 0.016, 24).rotateX(Math.PI / 2).translate(px, c.y, fz + 0.006));
  b.add(orange, new THREE.CylinderGeometry(0.019, 0.019, 0.03, 24).rotateX(Math.PI / 2).translate(px, c.y, fz + 0.026));
  b.flush(g);
  return { group: g, port: v(px, c.y, fz + 0.036) };
}

// ─────────────────────────── 엔진에서 움직이는 것 ───────────────────────────

export interface EngineExtras {
  group: THREE.Group;
  /** running=true 면 크랭크 각 angle 에 맞춰 풀리 원판이 돌고 1-3-4-2 차례로 점화 불빛이 켜진다 */
  set(angle: number, running: boolean): void;
}

/** buildInline4Engine 과 같은 로컬 좌표(같은 length·height)로 만든다 — 같은 자리에 얹으면 된다 */
export function buildEngineExtras(length: number, height: number): EngineExtras {
  const group = new THREE.Group();
  group.name = 'engineExtras';
  const s = height / 0.38;
  const yb = -height / 2;
  const disc = new THREE.Group();
  const b = new MeshBatch();
  b.add(steel({ roughness: 0.3 }), latheX([[0, -0.012], [0.036, -0.012], [0.04, -0.008], [0.04, 0.004], [0, 0.004]], 36));
  b.add(paint(0xf2f4f6, { roughness: 0.5 }), rbox(0.004, 0.06, 0.009, 0.001).translate(-0.0125, 0, 0));
  b.flush(disc);
  disc.position.set(-length / 2, yb + 0.12 * s, 0);
  group.add(disc);

  const x0 = -length / 2 + 0.04;
  const bl = length - 0.07;
  const lamps: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.017, 16, 10), glow(0xff8a3a, 2.2));
    m.scale.y = 0.6;
    m.position.set(x0 + bl * 0.1 + (bl * 0.8 * (i + 0.5)) / 4, yb + 0.35 * s + 0.044, -0.006);
    m.visible = false;
    m.userData.noAO = true;
    lamps.push(m);
    group.add(m);
  }
  const order = [0, 2, 3, 1];
  return {
    group,
    set(angle, running) {
      disc.rotation.x = -angle;
      const now = order[Math.floor((((angle / (2 * TAU)) % 1) + 1) * 4) % 4];
      lamps.forEach((m, i) => (m.visible = running && i === now));
    }
  };
}

// ─────────────────────────── 고전압 선·흐름 ───────────────────────────

/** 전지 윗면에 놓는 접속 상자. 선은 at 에서 dir 쪽 소켓 끝(돌려주는 점)에 물린다 */
export function buildJunctionBox(at: THREE.Vector3, dir: 'x' | '-z' | 'z'): { group: THREE.Group; socket: THREE.Vector3 } {
  const g = new THREE.Group();
  const b = new MeshBatch();
  const along = dir === 'x';
  b.add(plastic(0x1f2328, { roughness: 0.55 }), rbox(along ? 0.07 : 0.09, 0.045, along ? 0.09 : 0.07, 0.007).translate(at.x, at.y, at.z));
  const d = dir === 'x' ? v(1, 0, 0) : v(0, 0, dir === 'z' ? 1 : -1);
  const sock = new THREE.CylinderGeometry(0.019, 0.019, 0.026, 20);
  sock.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d));
  const c = at.clone().addScaledVector(d, 0.046);
  sock.translate(c.x, c.y, c.z);
  b.add(plastic(HV_ORANGE, { roughness: 0.65 }), sock);
  b.flush(g);
  return { group: g, socket: at.clone().addScaledVector(d, 0.055) };
}

/** 점들을 지나는 선(고전압 선·연료관). 흐름 표시는 같은 점들로 FlowLine 을 만든다. clips = 프레임에 붙잡는 클립 자리 */
export function buildCable(pts: THREE.Vector3[], color: number, r = CABLE_R, clips: THREE.Vector3[] = []): THREE.Group {
  const g = new THREE.Group();
  const b = new MeshBatch();
  b.add(plastic(color, { roughness: 0.7 }), tubeThrough(pts, r, Math.max(24, pts.length * 12), 12));
  const clipMat = plastic(0x22262b, { roughness: 0.6 });
  for (const c of clips) b.add(clipMat, rbox(r * 2 + 0.014, r * 2 + 0.012, 0.02, 0.004).translate(c.x, c.y - 0.003, c.z));
  b.flush(g);
  return g;
}

/** 선 위를 흐르는 화살 점. 방향 +1 = pts 차례대로, -1 = 거꾸로, 0 = 감춤 */
export class FlowLine {
  readonly mesh: THREE.InstancedMesh;
  private curve: THREE.CatmullRomCurve3;
  private len: number;
  private n: number;
  private phase = 0;
  private static readonly SPEED = 0.34;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = v(0, 1, 0);
  private sc = v(1, 1, 1);

  constructor(pts: THREE.Vector3[], color: number, size = 1) {
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.len = this.curve.getLength();
    this.n = Math.max(2, Math.round(this.len / (0.115 * size)));
    const geo = new THREE.ConeGeometry(0.029 * size, 0.07 * size, 14);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, toneMapped: false }), this.n);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noAO = true;
    this.mesh.visible = false;
  }

  update(dt: number, dir: number): void {
    this.mesh.visible = dir !== 0;
    if (dir === 0) return;
    this.phase = (((this.phase + (dir * dt * FlowLine.SPEED * this.n) / this.len) % 1) + 1) % 1;
    for (let i = 0; i < this.n; i++) {
      const u = (i + this.phase) / this.n;
      const t = this.curve.getTangentAt(u).multiplyScalar(dir);
      this.q.setFromUnitVectors(this.up, t);
      const edge = Math.min(u, 1 - u) * this.len;
      this.sc.setScalar(Math.max(0.01, Math.min(1, edge / 0.03)));
      this.m4.compose(this.curve.getPointAt(u), this.q, this.sc);
      this.mesh.setMatrixAt(i, this.m4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ─────────────────────────── 연료통·주유구·충전구 ───────────────────────────

/** 뒤쪽 연료통(프레임에 띠로 매닮) + 오른쪽 뒤 주유구까지 가는 관. 돌려주는 out = 연료관이 나가는 점(왼쪽 앞) */
export function buildFuelSystem(halfW: number, capPos: THREE.Vector3): { group: THREE.Group; out: THREE.Vector3 } {
  const g = new THREE.Group();
  g.name = 'fuelSystem';
  const b = new MeshBatch();
  const tankMat = paint(FUEL_COLOR, { roughness: 0.5, metalness: 0.15 });
  const strapMat = darkSteel({ color: 0x3d434a });
  const black = plastic(0x202429, { roughness: 0.55 });
  const top = 0.238;
  const zc = 0.9;
  b.add(tankMat, rbox(halfW * 2, 0.17, 0.3, 0.035, 4).translate(0, top - 0.085, zc));
  b.add(tankMat, rbox(halfW * 2 + 0.02, 0.014, 0.32, 0.006).translate(0, top - 0.085, zc)); // 위아래 통을 맞댄 테두리
  for (const z of [zc - 0.08, zc + 0.08]) b.add(strapMat, rbox(2 * CAR.railX + 0.03, 0.02, 0.035, 0.005).translate(0, top + 0.006, z));
  // 주유관: 통 윗면 → 레일 위로 넘어 → 차 옆 주유구
  b.add(black, new THREE.CylinderGeometry(0.03, 0.03, 0.024, 20).translate(halfW - 0.06, top + 0.006, zc));
  b.add(
    black,
    tubeThrough([v(halfW - 0.06, top - 0.005, zc), v(halfW - 0.05, top + 0.08, zc + 0.005), v(0.42, 0.38, zc + 0.02), v(0.6, capPos.y - 0.02, capPos.z), v(capPos.x - 0.01, capPos.y, capPos.z)], 0.019, 40, 14)
  );
  b.add(tankMat, latheX([[0, -0.012], [0.05, -0.012], [0.05, 0.004], [0.044, 0.008], [0, 0.008]], 36).translate(capPos.x, capPos.y, capPos.z));
  b.add(black, latheX(rodProfile(0.03, 0.004, 0.022, 0, 0.004), 24).translate(capPos.x, capPos.y, capPos.z));
  b.add(black, rbox(0.012, 0.012, 0.05, 0.004).translate(capPos.x + 0.026, capPos.y, capPos.z));
  b.flush(g);
  return { group: g, out: v(-halfW + 0.02, 0.19, zc - 0.13) };
}

/** 차 옆 충전구: 흰 테두리 + 검은 소켓 + 구멍. 안쪽으로 나가는 선은 back 에서 시작 */
export function buildChargeInlet(at: THREE.Vector3): { group: THREE.Group; back: THREE.Vector3 } {
  const g = new THREE.Group();
  g.name = 'chargeInlet';
  const b = new MeshBatch();
  const orange = plastic(HV_ORANGE, { roughness: 0.65 });
  const black = plastic(0x1d2025, { roughness: 0.5 });
  b.add(orange, latheX([[0, -0.03], [0.03, -0.03], [0.034, -0.01], [0, -0.01]], 28).translate(at.x, at.y, at.z));
  b.add(plastic(0xf1f3f5, { roughness: 0.4 }), latheX([[0, -0.012], [0.056, -0.012], [0.056, 0.002], [0.05, 0.007], [0, 0.007]], 40).translate(at.x, at.y, at.z));
  b.add(black, latheX(rodProfile(0.04, 0, 0.014, 0, 0.003), 32).translate(at.x, at.y, at.z));
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * TAU + Math.PI / 2;
    b.add(orange, cylX(0.006, 0.01, 0.016, 12).translate(at.x, at.y + Math.sin(t) * 0.022, at.z + Math.cos(t) * 0.022));
  }
  b.flush(g);
  return { group: g, back: v(at.x - 0.03, at.y, at.z) };
}

/** 차 밖 충전기(충전하는 동안만 보인다) — 기둥, 늘어진 선, 충전구에 꽂힌 손잡이. pts = 충전기에서 충전구까지의 선 */
export function buildChargePost(inlet: THREE.Vector3): { group: THREE.Group; pts: THREE.Vector3[] } {
  const g = new THREE.Group();
  g.name = 'chargePost';
  const b = new MeshBatch();
  const x = inlet.x + 0.42;
  const z = inlet.z;
  const y0 = CAR.groundY;
  const white = plastic(0xe9edf1, { roughness: 0.4 });
  const dark = plastic(0x2a3038, { roughness: 0.5 });
  b.add(dark, rbox(0.18, 0.03, 0.18, 0.008).translate(x, y0 + 0.015, z));
  b.add(white, rbox(0.11, 0.6, 0.12, 0.02, 3).translate(x, y0 + 0.325, z));
  b.add(glow(0x2ecc71, 0.9), rbox(0.006, 0.06, 0.075, 0.002).translate(x - 0.055, y0 + 0.54, z));
  // 충전구에 꽂힌 플러그
  b.add(dark, latheX(rodProfile(0.034, 0.012, 0.075, 0.003, 0.012), 28).translate(inlet.x, inlet.y, inlet.z));
  b.add(dark, barBetween(v(inlet.x + 0.055, inlet.y, z), v(inlet.x + 0.1, inlet.y - 0.05, z), 0.034, 0.03, 0.008));
  const pts = [v(x - 0.05, y0 + 0.4, z), v(x - 0.1, y0 + 0.37, z), v(x - 0.2, y0 + 0.24, z), v(x - 0.28, y0 + 0.36, z), v(inlet.x + 0.096, inlet.y - 0.046, z)];
  b.add(dark, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 20).rotateZ(Math.PI / 2).translate(x - 0.06, y0 + 0.4, z));
  b.add(plastic(HV_ORANGE, { roughness: 0.7 }), tubeThrough(pts, CABLE_R, 48, 12));
  b.flush(g);
  return { group: g, pts };
}

// ─────────────────────────── 충전 눈금·빛 ───────────────────────────

/** 전지 윗면의 다섯 칸 충전 눈금(초록 = 남은 전기). set(0~1) */
export function buildChargeGauge(at: THREE.Vector3, w: number): { group: THREE.Group; set(soc: number): void } {
  const g = new THREE.Group();
  g.name = 'chargeGauge';
  const d = w * 0.32;
  mesh(rbox(w, 0.022, d, 0.006), plastic(0x14181d, { roughness: 0.5 }), g).position.copy(at);
  const cells: THREE.MeshStandardMaterial[] = [];
  const cw = (w - 0.02) / 5;
  for (let i = 0; i < 5; i++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x2b333c, emissive: 0x35e07a, emissiveIntensity: 0, roughness: 0.5 });
    mesh(rbox(cw - 0.006, 0.006, d - 0.018, 0.002), m, g).position.set(at.x - w / 2 + 0.01 + cw * (i + 0.5), at.y + 0.012, at.z);
    cells.push(m);
  }
  return {
    group: g,
    set(soc) {
      cells.forEach((m, i) => {
        const k = THREE.MathUtils.clamp(soc * 5 - i, 0, 1);
        m.emissiveIntensity = k * 0.95;
      });
    }
  };
}

/** 고무 받침(엔진·발전기를 가로 막대 위에 얹는 자리) */
export function buildCradle(z: number, halfGap: number, feet: { x: number; y: number; dz: number }[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cradle';
  const b = new MeshBatch();
  const barMat = darkSteel({ color: 0x3d434a });
  const bush = rubber({ roughness: 0.8 });
  const y = CAR.railY;
  for (const s of [-1, 1]) {
    b.add(barMat, rbox(2 * CAR.railX + 0.03, 0.03, 0.034, 0.006).translate(0, y, z + s * halfGap));
    for (const f of feet) {
      b.add(bush, new THREE.CylinderGeometry(0.017, 0.017, 0.016, 18).translate(f.x, y + 0.021, z + s * halfGap));
      b.add(barMat, barBetween(v(f.x, y + 0.027, z + s * halfGap), v(f.x, f.y, z + s * f.dz), 0.022, 0.022, 0.004));
    }
  }
  b.flush(g);
  return g;
}

interface GlowMat {
  m: THREE.MeshStandardMaterial;
  color: THREE.Color;
  emissive: THREE.Color;
  intensity: number;
}

/** 부품 묶음의 밝기: 쉬면 어둡게, 일하면 제 색에 빛을 더한다. clear() = 원래대로 */
export class ActivityGlow {
  private mats: GlowMat[] = [];
  private level = 0;
  private tint = new THREE.Color();

  constructor(objs: THREE.Object3D[], private strength = 0.3) {
    const seen = new Set<THREE.Material>();
    for (const o of objs)
      o.traverse((c) => {
        const m = (c as THREE.Mesh).material;
        if (!(m instanceof THREE.MeshStandardMaterial) || seen.has(m)) return;
        seen.add(m);
        // 받침·호스 같은 어두운 부품은 제 색 그대로 — 받침대가 함께 빛나면 바퀴로 가는 축처럼 보인다
        if (m.color.r * 0.2126 + m.color.g * 0.7152 + m.color.b * 0.0722 < 0.08) return;
        this.mats.push({ m, color: m.color.clone(), emissive: m.emissive.clone(), intensity: m.emissiveIntensity });
      });
  }

  update(dt: number, on: boolean, tint: number): void {
    const k = 1 - Math.exp(-dt * 7);
    this.level += ((on ? 1 : 0) - this.level) * k;
    if (on) this.tint.lerp(new THREE.Color(tint), Math.max(k, this.level < 0.2 ? 1 : 0));
    for (const g of this.mats) {
      g.m.color.copy(g.color).multiplyScalar(0.5 + 0.5 * this.level);
      g.m.emissive.copy(this.tint);
      g.m.emissiveIntensity = this.strength * this.level;
    }
  }

  clear(): void {
    this.level = 0;
    for (const g of this.mats) {
      g.m.color.copy(g.color);
      g.m.emissive.copy(g.emissive);
      g.m.emissiveIntensity = g.intensity;
    }
  }
}
