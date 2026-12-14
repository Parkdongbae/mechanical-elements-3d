// 자율주행 실험 — 차·사람 3D 모델.
// 차체는 carBody.ts 의 코드 로프트 세단/소형 SUV. 차 한 대 = 몸통 그리기 1번(정점 색 공용 재질),
// 바퀴는 모든 차가 InstancedMesh 3개(타이어·휠·안쪽)를 같이 쓴다.
// 내 차: 유리 지붕(틀이 있는 옅은 색 유리, 실내가 보임) + 운전석(운전대·페달·계기판) + 운전자 인형(손은 2관절 역기구학으로 운전대/무릎/휴대폰).
// 차 좌표: 앞 = +X, 위 = +Y, 오른쪽 = +Z, 1 단위 = 1 m, 원점 = 앞뒤 차축 가운데.

import * as THREE from 'three';
import { rbox } from '../../machines/drivetrainParts';
import { SEDAN, CROSSOVER, buildTemplate, bodyGeometry, setGlow, vcMaterial, wheelGeometries, Merger, GLASS, ROOFGLASS, TAIL, AMBL, AMBR, NCLS, type BodyTemplate, type BodySpec } from './carBody';

const SPECS: BodySpec[] = [SEDAN, CROSSOVER];
export const WR = SEDAN.wr;
export const AXLE_F = SEDAN.axF;
export const AXLE_R = SEDAN.axR;
export const TRACK_Z = 0.8;
const WHEEL_R0 = 0.36; // 바퀴 지오메트리 기준 반지름(차마다 크기만 바꾼다)
const MAX_WHEELS = 4 * 40;

const tmpM = new THREE.Matrix4();
const tmpL = new THREE.Matrix4();
const tmpR = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const AX_Y = new THREE.Vector3(0, 1, 0);
const AX_Z = new THREE.Vector3(0, 0, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** 공유 재질·지오메트리 묶음(차 여러 대가 같이 쓴다) */
export class CarKit {
  /** 장면에 넣을 것(모든 차의 바퀴) */
  readonly group = new THREE.Group();
  readonly tpl: BodyTemplate[];
  readonly egoTpl: BodyTemplate;
  readonly vc = vcMaterial();
  readonly glass = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    roughness: 0.04,
    metalness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.8,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  readonly interior = new THREE.MeshStandardMaterial({ color: 0x30353c, roughness: 0.92, side: THREE.BackSide });
  private tireIM: THREE.InstancedMesh;
  private rimIM: THREE.InstancedMesh;
  private darkIM: THREE.InstancedMesh;
  private blobIM: THREE.InstancedMesh;
  private blobTex: THREE.CanvasTexture;
  private used = 0;
  private dirty = false;
  private geos: THREE.BufferGeometry[] = [];

  constructor() {
    this.tpl = SPECS.map((s) => buildTemplate(s, { detail: 0, glassRoof: false, open: false }));
    this.egoTpl = buildTemplate(SEDAN, { detail: 1, glassRoof: true, open: true });
    const w = wheelGeometries(WHEEL_R0, 0);
    this.geos.push(w.tire, w.rim, w.dark);
    const tireM = new THREE.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.88, metalness: 0 });
    const rimM = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.26, metalness: 0.85, side: THREE.DoubleSide });
    const darkM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean): THREE.InstancedMesh => {
      const im = new THREE.InstancedMesh(g, m, MAX_WHEELS);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = cast;
      im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(im);
      return im;
    };
    this.tireIM = mk(w.tire, tireM, false);
    this.rimIM = mk(w.rim, rimM, false);
    this.darkIM = mk(w.dark, darkM, false);
    // 차 밑 부드러운 그림자(땅에 붙어 보이게) — 모든 차가 한 번에
    this.blobTex = blobTexture();
    const blobG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.geos.push(blobG);
    const blobM = new THREE.MeshBasicMaterial({ map: this.blobTex, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.blobIM = new THREE.InstancedMesh(blobG, blobM, MAX_WHEELS / 4);
    this.blobIM.count = 0;
    this.blobIM.frustumCulled = false;
    this.blobIM.renderOrder = 1;
    this.blobIM.userData.noAO = true;
    this.blobIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.blobIM);
  }

  /** 바퀴 4개 자리 */
  allocWheels(): number {
    const i = this.used;
    this.used = Math.min(MAX_WHEELS, this.used + 4);
    this.tireIM.count = this.rimIM.count = this.darkIM.count = this.used;
    this.blobIM.count = this.used / 4;
    return i;
  }

  /** 차 한 대의 바퀴 4개 놓기. visible = false 면 숨김 */
  poseWheels(slot: number, visible: boolean, x: number, z: number, h: number, spin: number, steer: number, spec: BodySpec): void {
    if (slot + 3 >= MAX_WHEELS) return;
    if (!visible) {
      for (let i = 0; i < 4; i++) this.setW(slot + i, ZERO);
      this.blobIM.setMatrixAt(slot / 4, ZERO);
    } else {
      tmpM.makeRotationY(h).setPosition(x, 0, z);
      tmpL.makeScale(spec.xf - spec.xr + 0.5, 1, spec.W * 2 + 0.45).setPosition((spec.xf + spec.xr) / 2, 0.012, 0);
      this.blobIM.setMatrixAt(slot / 4, tmpL.premultiply(tmpM));
      const sc = spec.wr / WHEEL_R0;
      for (let i = 0; i < 4; i++) {
        const front = i < 2;
        const side = i % 2 === 0 ? -1 : 1;
        tmpQ.setFromAxisAngle(AX_Y, (front ? steer : 0) + (side < 0 ? Math.PI : 0));
        tmpR.makeRotationAxis(AX_Z, side < 0 ? spin : -spin);
        tmpL.compose(tmpV.set(front ? spec.axF : spec.axR, spec.wr, side * TRACK_Z), tmpQ, tmpS.set(sc, sc, sc)).multiply(tmpR);
        this.setW(slot + i, tmpL.premultiply(tmpM));
      }
    }
  }

  private setW(i: number, m: THREE.Matrix4): void {
    this.tireIM.setMatrixAt(i, m);
    this.rimIM.setMatrixAt(i, m);
    this.darkIM.setMatrixAt(i, m);
    this.dirty = true;
  }

  /** 프레임마다 한 번 */
  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.tireIM.instanceMatrix.needsUpdate = true;
    this.rimIM.instanceMatrix.needsUpdate = true;
    this.darkIM.instanceMatrix.needsUpdate = true;
    this.blobIM.instanceMatrix.needsUpdate = true;
  }

  /** 다른 차 한 대 */
  makeNpc(color: number, shape: 0 | 1): NpcCar {
    return new NpcCar(this, color, shape);
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    this.blobTex.dispose();
    for (const im of [this.tireIM, this.rimIM, this.darkIM, this.blobIM]) {
      (im.material as THREE.Material).dispose();
      im.dispose();
    }
    this.vc.dispose();
    this.glass.dispose();
    this.interior.dispose();
  }
}

/** 차 밑 그림자 무늬: 가운데 진하고 가장자리로 부드럽게 옅어지는 둥근 사각형 */
function blobTexture(): THREE.CanvasTexture {
  const W = 128;
  const H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = Math.abs((x + 0.5) / W - 0.5) * 2;
      const v = Math.abs((y + 0.5) / H - 0.5) * 2;
      const d = Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25);
      const a = Math.max(0, Math.min(1, (1 - d) / 0.45));
      const k = (y * W + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(a * a * 255);
    }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  return t;
}

/** 불빛 상태(바뀔 때만 정점 값을 고친다) */
class Lights {
  private key = '';
  constructor(
    private geo: THREE.BufferGeometry,
    private tpl: BodyTemplate
  ) {}

  set(brake: boolean, blink: -1 | 0 | 1, hazard: boolean, t: number): void {
    const on = (t * 1.6) % 1 < 0.5;
    const l = on && (hazard || blink === -1);
    const r = on && (hazard || blink === 1);
    const k = `${brake ? 1 : 0}${l ? 1 : 0}${r ? 1 : 0}`;
    if (k === this.key) return;
    const prev = this.key;
    this.key = k;
    if (prev[0] !== k[0]) setGlow(this.geo, this.tpl, TAIL, brake ? 2.6 : 0.35);
    if (prev[1] !== k[1]) setGlow(this.geo, this.tpl, AMBL, l ? 3.0 : 0);
    if (prev[2] !== k[2]) setGlow(this.geo, this.tpl, AMBR, r ? 3.0 : 0);
  }
}

export class NpcCar {
  readonly group = new THREE.Group();
  private geo: THREE.BufferGeometry;
  private lights: Lights;
  private kit: CarKit;
  private slot: number;
  private spec: BodySpec;

  constructor(kit: CarKit, color: number, shape: 0 | 1) {
    this.kit = kit;
    this.spec = SPECS[shape]!;
    const tpl = kit.tpl[shape]!;
    this.geo = bodyGeometry(tpl, color);
    const mesh = new THREE.Mesh(this.geo, kit.vc);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.lights = new Lights(this.geo, tpl);
    this.slot = kit.allocWheels();
  }

  setPose(x: number, z: number, h: number, spin: number, steer: number): void {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = h;
    this.kit.poseWheels(this.slot, true, x, z, h, spin, steer, this.spec);
  }

  hideWheels(): void {
    this.kit.poseWheels(this.slot, false, 0, 0, 0, 0, 0, this.spec);
  }

  setLights(brake: boolean, blink: -1 | 0 | 1, hazard: boolean, t: number): void {
    this.lights.set(brake, blink, hazard, t);
  }

  dispose(): void {
    this.geo.dispose();
  }
}

// ───────────────────────── 사람 ─────────────────────────

const SKIN = [0xf0c8a6, 0xd9a27b, 0xb57b54, 0xf3d2b6];
const HAIR = [0x2a1d16, 0x15120f, 0x6b4a2c, 0x3b2a1e];

function capsuleUnit(r: number): THREE.BufferGeometry {
  // 길이 1(원점 → +Y)짜리 둥근 막대 — y 방향 크기만 바꿔 길이를 맞춘다
  return new THREE.CylinderGeometry(r, r, 1, 14, 1, true).translate(0, 0.5, 0);
}

/** 막대 메시를 a→b 사이에 놓는다 */
const UPV = new THREE.Vector3(0, 1, 0);
const tmpD = new THREE.Vector3();
function placeLimb(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  tmpD.subVectors(b, a);
  const len = tmpD.length();
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(UPV, tmpD.normalize());
  m.scale.set(1, Math.max(0.001, len), 1);
}

/** a→b 막대 변환 행렬(정적 합치기용) */
function limbMatrix(a: THREE.Vector3, b: THREE.Vector3): THREE.Matrix4 {
  const o = new THREE.Object3D();
  placeLimb(o, a, b);
  o.updateMatrix();
  return o.matrix.clone();
}

function vcMesh(g: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(g, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** 서서 걷는 사람(보행자) — 앞 = +X. 몸 1 + 다리 4 + 팔 2 = 그리기 7번 */
export class Person {
  readonly group = new THREE.Group();
  private legs: THREE.Group[] = [];
  private shins: THREE.Group[] = [];
  private arms: THREE.Group[] = [];
  private geos: THREE.BufferGeometry[] = [];

  constructor(kit: CarKit, shirt: number, pants: number, seed: number) {
    const skin = SKIN[seed % SKIN.length]!;
    const hair = HAIR[seed % HAIR.length]!;
    const mat = kit.vc;
    const hipY = 0.9;
    const body = new Merger()
      .put(new THREE.CapsuleGeometry(0.15, 0.36, 4, 12).scale(0.8, 1, 1.15), shirt, 0, hipY + 0.3, 0, 0, 0, 0, 0, 0.8)
      .put(new THREE.CapsuleGeometry(0.13, 0.1, 4, 12).scale(0.85, 1, 1.2), pants, 0, hipY + 0.02, 0, 0, 0, 0, 0, 0.8)
      .put(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), skin, 0, hipY + 0.6, 0, 0, 0, 0, 0, 0.6)
      .put(new THREE.SphereGeometry(0.105, 18, 14).scale(0.95, 1.08, 0.9), skin, 0, hipY + 0.75, 0, 0, 0, 0, 0, 0.6)
      .put(new THREE.SphereGeometry(0.112, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.05, 0.95), hair, -0.012, hipY + 0.762, 0, 0, 0, 0, 0, 0.9)
      .build();
    this.geos.push(body);
    vcMesh(body, mat, this.group);
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(0, hipY, side * 0.085);
      this.group.add(hip);
      const th = new Merger().put(new THREE.CapsuleGeometry(0.06, 0.34, 4, 10), pants, 0, -0.21, 0, 0, 0, 0, 0, 0.8).build();
      this.geos.push(th);
      vcMesh(th, mat, hip);
      const knee = new THREE.Group();
      knee.position.set(0, -0.43, 0);
      hip.add(knee);
      const sn = new Merger()
        .put(new THREE.CapsuleGeometry(0.05, 0.34, 4, 10), pants, 0, -0.2, 0, 0, 0, 0, 0, 0.8)
        .put(rbox(0.22, 0.07, 0.1, 0.03), 0x202226, 0.04, -0.43, 0, 0, 0, 0, 0, 0.5)
        .build();
      this.geos.push(sn);
      vcMesh(sn, mat, knee);
      this.legs.push(hip);
      this.shins.push(knee);
      const sh = new THREE.Group();
      sh.position.set(0, hipY + 0.5, side * 0.2);
      this.group.add(sh);
      const arm = new Merger()
        .put(new THREE.CapsuleGeometry(0.045, 0.24, 4, 10), shirt, 0, -0.15, 0, 0, 0, 0, 0, 0.8)
        .put(new THREE.CapsuleGeometry(0.04, 0.22, 4, 10), skin, 0, -0.42, 0, 0, 0, 0, 0, 0.6)
        .build();
      this.geos.push(arm);
      vcMesh(arm, mat, sh);
      this.arms.push(sh);
    }
  }

  pose(x: number, z: number, h: number, phase: number, walking: boolean): void {
    this.group.position.set(x, 0.0, z);
    this.group.rotation.y = h;
    const a = walking ? Math.sin(phase) : 0;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      this.legs[i]!.rotation.z = s * a * 0.45;
      this.shins[i]!.rotation.z = -Math.max(0, -s * a) * 0.5 - (walking ? 0.08 : 0);
      this.arms[i]!.rotation.z = -s * a * 0.4;
    }
    this.group.position.y = walking ? Math.abs(Math.cos(phase)) * 0.025 : 0;
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
  }
}

// ───────────────────────── 내 차 ─────────────────────────

export interface EgoAnchors {
  cam: THREE.Vector3;
  radar: THREE.Vector3;
  lidar: THREE.Vector3;
  sonar: THREE.Vector3;
  wheel: THREE.Vector3;
  head: THREE.Vector3;
}

const STEER_TILT = -0.42;

export class EgoCar {
  readonly group = new THREE.Group();
  readonly anchors: EgoAnchors;
  /** 운전석 눈 위치(차 좌표) */
  readonly eye = new THREE.Vector3(-0.5, 1.22, -0.37);
  readonly lidarSpin = new THREE.Group();
  private kit: CarKit;
  private slot: number;
  private bodyGeo: THREE.BufferGeometry;
  private glassGeo: THREE.BufferGeometry;
  private lights: Lights;
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  // 실내
  private steerRoot = new THREE.Group(); // 운전대 기울기
  private steerSpin = new THREE.Group(); // 운전대 회전
  private controls = new THREE.Group(); // 운전대·기둥·페달·계기판(5단계에서 숨김)
  private screenL5: THREE.Mesh;
  // 운전자
  private headPivot = new THREE.Group();
  private headMeshes: THREE.Object3D[] = [];
  private upper: THREE.Mesh[] = [];
  private fore: THREE.Mesh[] = [];
  private hand: THREE.Mesh[] = [];
  private elbowJ: THREE.Mesh[] = [];
  private shoulder = [new THREE.Vector3(), new THREE.Vector3()];
  private handPos = [new THREE.Vector3(), new THREE.Vector3()];
  private phone: THREE.Mesh;
  private gaze: THREE.Mesh;
  private gazeMat: THREE.MeshBasicMaterial;
  private headYaw = 0;
  private headPitch = 0;
  private wheelRad = 0;
  private noWheel = false;

  constructor(kit: CarKit) {
    this.kit = kit;
    const tpl = kit.egoTpl;
    const sh = tpl.shape;
    const s = SEDAN;
    const opaque = Array.from({ length: NCLS }, (_, c) => c).filter((c) => c !== GLASS && c !== ROOFGLASS);
    this.bodyGeo = bodyGeometry(tpl, 0x2459c4, { classes: opaque });
    this.glassGeo = bodyGeometry(tpl, 0, { classes: [GLASS, ROOFGLASS], glass: true });
    this.geos.push(this.bodyGeo, this.glassGeo);
    const body = vcMesh(this.bodyGeo, kit.vc, this.group);
    body.name = 'ego-body';
    const inner = new THREE.Mesh(this.bodyGeo, kit.interior);
    this.group.add(inner);
    const glass = new THREE.Mesh(this.glassGeo, kit.glass);
    glass.renderOrder = 1;
    this.group.add(glass);
    this.lights = new Lights(this.bodyGeo, tpl);
    this.slot = kit.allocWheels();

    // ── 센서·실내(움직이지 않는 것은 한 덩어리) ──
    const roofY = sh.roofTop(-0.06);
    const camP = new THREE.Vector3(0.05, sh.roofY(0.05) - 0.06, 0);
    const radarP = sh.face(true, 0, sh.yb(s.xf) + 0.1, new THREE.Vector3());
    const rearSonar = sh.face(false, 0.6, 0.52, new THREE.Vector3());
    this.anchors = {
      cam: camP.clone().setY(camP.y + 0.03),
      radar: radarP.clone(),
      lidar: new THREE.Vector3(-0.06, roofY + 0.12, 0),
      sonar: rearSonar.clone(),
      wheel: new THREE.Vector3(-0.12, 0.9, -0.37),
      head: new THREE.Vector3(-0.61, 1.24, -0.37)
    };
    const SENS = 0x15181c;
    const cab = new Merger();
    // 라이다 받침(지붕 앞 테 위)
    cab.put(new THREE.CylinderGeometry(0.085, 0.1, 0.045, 28), SENS, -0.06, roofY + 0.02, 0, 0, 0, 0, 0, 0.3);
    // 앞 유리 위 카메라
    cab.put(rbox(0.12, 0.05, 0.16, 0.02), SENS, camP.x, camP.y, 0);
    // 앞 범퍼 레이더(흡기구 안 검은 판)
    cab.put(rbox(0.03, 0.08, 0.15, 0.012), 0x23262b, radarP.x + 0.006, radarP.y, 0);
    // 초음파(범퍼 동그라미)
    for (const front of [true, false]) {
      for (const zz of [-0.62, -0.25, 0.25, 0.62]) {
        const p = sh.face(front, zz, front ? sh.yb(s.xf) + 0.21 : 0.52, new THREE.Vector3());
        cab.put(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 14).rotateZ(Math.PI / 2), 0x3a3f46, p.x + (front ? 0.004 : -0.004), p.y, p.z, 0, front ? -zz * 0.5 : Math.PI - zz * 0.5, 0);
      }
    }
    // 실내
    const FLOOR = 0x1b1e22;
    const DASH = 0x1d2126;
    const SEAT = 0x3b4149;
    const SEATD = 0x262a30;
    const TRIML = 0x9aa3ad;
    cab.put(new THREE.BoxGeometry(2.6, 0.03, 1.5), FLOOR, -0.4, 0.235, 0, 0, 0, 0, 0, 1);
    cab.put(rbox(0.5, 0.2, 1.58, 0.07), DASH, 0.6, 0.87, 0, 0, 0, 0.12, 0, 0.4);
    cab.put(rbox(0.05, 0.025, 1.4, 0.01), TRIML, 0.35, 0.83, 0);
    cab.put(rbox(0.02, 0.17, 0.3, 0.01), 0x3f8fe0, 0.36, 0.99, 0.02, 0, 0, -0.35, 0.9);
    cab.put(rbox(0.9, 0.2, 0.24, 0.05), SEATD, -0.18, 0.4, 0, 0, 0, 0, 0, 0.6);
    for (const z of [-0.37, 0.37]) {
      cab.put(rbox(0.52, 0.13, 0.5, 0.05), SEAT, -0.45, 0.45, z, 0, 0, 0, 0, 0.8);
      cab.put(rbox(0.14, 0.64, 0.5, 0.06), SEAT, -0.76, 0.8, z, 0, 0, 0.3, 0, 0.8);
      cab.put(rbox(0.1, 0.17, 0.27, 0.04), SEATD, -0.87, 1.2, z, 0, 0, 0.25, 0, 0.7);
    }
    cab.put(rbox(0.5, 0.14, 1.3, 0.06), SEAT, -1.15, 0.44, 0, 0, 0, 0, 0, 0.8);
    cab.put(rbox(0.14, 0.52, 1.3, 0.06), SEAT, -1.42, 0.74, 0, 0, 0, 0.28, 0, 0.8);
    const cabGeo = cab.build();
    this.geos.push(cabGeo);
    vcMesh(cabGeo, kit.vc, this.group);
    // 라이다 머리(돈다)
    this.lidarSpin.position.set(-0.06, roofY + 0.068, 0);
    const lg = new Merger()
      .put(new THREE.CylinderGeometry(0.062, 0.068, 0.06, 28), SENS, 0, 0, 0, 0, 0, 0, 0, 0.3)
      .put(new THREE.CylinderGeometry(0.064, 0.07, 0.026, 28, 1, true, 0, 1.4), 0x0a2a44, 0, 0, 0)
      .build();
    this.geos.push(lg);
    vcMesh(lg, kit.vc, this.lidarSpin);
    this.group.add(this.lidarSpin);

    // 운전대·기둥·페달·계기 화면(5단계에서 숨김)
    this.group.add(this.controls);
    this.steerRoot.position.copy(this.anchors.wheel);
    this.steerRoot.rotation.z = STEER_TILT;
    this.controls.add(this.steerRoot);
    this.steerRoot.add(this.steerSpin);
    const WHEEL = 0x15181c;
    const sw = new Merger().put(new THREE.TorusGeometry(0.185, 0.022, 12, 48).rotateY(Math.PI / 2), WHEEL, 0, 0, 0, 0, 0, 0, 0, 0.5).put(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 24).rotateZ(Math.PI / 2), WHEEL, 0.02, 0, 0);
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) sw.put(new THREE.BoxGeometry(0.02, 0.16, 0.035).translate(0, 0.09, 0), WHEEL, 0.015, 0, 0, a, 0, 0);
    sw.put(new THREE.BoxGeometry(0.012, 0.03, 0.028), 0xf0a020, -0.005, 0.185, 0); // 돌아간 각도가 보이는 표시
    const swGeo = sw.build();
    this.geos.push(swGeo);
    vcMesh(swGeo, kit.vc, this.steerSpin);
    const W = this.anchors.wheel;
    const D = new THREE.Vector3(0.28, 0.76, -0.37);
    const ctl = new Merger();
    const colLen = W.distanceTo(D);
    ctl.add(new THREE.CylinderGeometry(0.035, 0.045, 1, 14), DASH, new THREE.Matrix4().multiplyMatrices(limbMatrix(W, D), new THREE.Matrix4().makeTranslation(0, 0.5, 0)), 0, 0.4);
    void colLen;
    ctl.put(rbox(0.03, 0.09, 0.26, 0.015), 0x3f8fe0, 0.26, 0.96, -0.37, 0, 0, -0.3, 0.9);
    for (const dz of [-0.47, -0.3]) ctl.put(rbox(0.04, 0.12, 0.08, 0.015), TRIML, 0.36, 0.3, dz, 0, 0, 0.5);
    const ctlGeo = ctl.build();
    this.geos.push(ctlGeo);
    vcMesh(ctlGeo, kit.vc, this.controls);
    // 5단계: 운전대 대신 넓은 화면
    const l5 = new Merger().put(rbox(0.03, 0.2, 1.2, 0.02), 0x3f8fe0, 0.36, 0.99, 0, 0, 0, -0.3, 0.9).build();
    this.geos.push(l5);
    this.screenL5 = vcMesh(l5, kit.vc, this.group);
    this.screenL5.visible = false;

    // ── 운전자 ──
    const SKINC = SKIN[0]!;
    const JACKET = 0x2e7d6b;
    const PANTS = 0x2b3340;
    const zD = -0.37;
    const hip = new THREE.Vector3(-0.5, 0.54, zD);
    const drv = new Merger();
    drv.put(new THREE.CapsuleGeometry(0.14, 0.3, 4, 14).scale(0.85, 1, 1.25), JACKET, hip.x - 0.06, hip.y + 0.25, zD, 0, 0, 0.24, 0, 0.8);
    drv.put(new THREE.CapsuleGeometry(0.13, 0.08, 4, 12).scale(1, 0.8, 1.3), PANTS, hip.x, hip.y, zD, 0, 0, 0, 0, 0.8);
    for (const dz of [-0.1, 0.1]) {
      const h0 = new THREE.Vector3(hip.x, hip.y, zD + dz);
      const knee = new THREE.Vector3(hip.x + 0.42, hip.y + 0.07, zD + dz);
      const foot = new THREE.Vector3(0.26, 0.3, zD + dz * 0.9);
      drv.add(capsuleUnit(0.065), PANTS, limbMatrix(h0, knee), 0, 0.8);
      drv.add(capsuleUnit(0.05), PANTS, limbMatrix(knee, foot), 0, 0.8);
      drv.put(new THREE.SphereGeometry(0.065, 12, 10), PANTS, knee.x, knee.y, knee.z, 0, 0, 0, 0, 0.8);
      drv.put(rbox(0.2, 0.07, 0.1, 0.03), 0x202226, foot.x + 0.05, foot.y - 0.02, foot.z, 0, 0, 0, 0, 0.5);
    }
    const sc = new THREE.Vector3(hip.x - 0.15, hip.y + 0.46, zD);
    this.shoulder[0]!.set(sc.x, sc.y, zD - 0.19);
    this.shoulder[1]!.set(sc.x, sc.y, zD + 0.19);
    for (let i = 0; i < 2; i++) drv.put(new THREE.SphereGeometry(0.06, 12, 10), JACKET, this.shoulder[i]!.x, this.shoulder[i]!.y, this.shoulder[i]!.z, 0, 0, 0, 0, 0.8);
    const drvGeo = drv.build();
    this.geos.push(drvGeo);
    vcMesh(drvGeo, kit.vc, this.group);
    // 팔(움직임)
    const one = (g: THREE.BufferGeometry, c: number, matte: number): THREE.BufferGeometry => {
      const r = new Merger().add(g, c, undefined, 0, matte).build();
      this.geos.push(r);
      return r;
    };
    const upG = one(capsuleUnit(0.05), JACKET, 0.8);
    const foG = one(capsuleUnit(0.042), JACKET, 0.8);
    const elG = one(new THREE.SphereGeometry(0.05, 10, 8), JACKET, 0.8);
    const haG = one(new THREE.SphereGeometry(0.045, 12, 10).scale(1.1, 0.8, 0.9), SKINC, 0.6);
    for (let i = 0; i < 2; i++) {
      this.upper.push(vcMesh(upG, kit.vc, this.group));
      this.fore.push(vcMesh(foG, kit.vc, this.group));
      this.elbowJ.push(vcMesh(elG, kit.vc, this.group));
      this.hand.push(vcMesh(haG, kit.vc, this.group));
    }
    // 머리
    this.headPivot.position.set(sc.x + 0.02, sc.y + 0.08, zD);
    this.group.add(this.headPivot);
    const hd = new Merger()
      .put(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12), SKINC, 0, 0.03, 0, 0, 0, 0, 0, 0.6)
      .put(new THREE.SphereGeometry(0.105, 22, 16).scale(0.95, 1.08, 0.9), SKINC, 0.02, 0.15, 0, 0, 0, 0, 0, 0.6)
      .put(new THREE.SphereGeometry(0.113, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.05, 0.95), HAIR[0]!, 0.005, 0.165, 0, 0, 0, 0.35, 0, 0.9)
      .put(new THREE.SphereGeometry(0.014, 10, 8), 0x111111, 0.112, 0.16, -0.035)
      .put(new THREE.SphereGeometry(0.014, 10, 8), 0x111111, 0.112, 0.16, 0.035)
      .put(new THREE.ConeGeometry(0.016, 0.04, 8).rotateZ(-Math.PI / 2), SKINC, 0.125, 0.13, 0, 0, 0, 0, 0, 0.6)
      .build();
    this.geos.push(hd);
    this.headMeshes.push(vcMesh(hd, kit.vc, this.headPivot));
    // 시선(눈길) — 얇은 반투명 원뿔
    this.gazeMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.22, depthWrite: false });
    this.mats.push(this.gazeMat);
    const gz = new THREE.ConeGeometry(0.09, 1.0, 18, 1, true).rotateZ(Math.PI / 2).translate(0.5 + 0.12, 0, 0);
    this.geos.push(gz);
    this.gaze = new THREE.Mesh(gz, this.gazeMat);
    this.gaze.position.set(0, 0.16, 0);
    this.gaze.userData.noAO = true;
    this.gaze.renderOrder = 2;
    this.headPivot.add(this.gaze);
    // 휴대폰
    const ph = new Merger()
      .put(rbox(0.012, 0.15, 0.075, 0.01), 0x1a1c20, 0, 0, 0)
      .put(new THREE.PlaneGeometry(0.066, 0.135).rotateY(-Math.PI / 2), 0x8fd0ff, -0.0065, 0, 0, 0, 0, 0, 1.4)
      .build();
    this.geos.push(ph);
    this.phone = vcMesh(ph, kit.vc, this.group, false);
    this.phone.visible = false;
    // 처음 손 자리
    this.handPos[0]!.set(W.x, W.y, zD - 0.17);
    this.handPos[1]!.set(W.x, W.y, zD + 0.17);
  }

  setPose(x: number, z: number, h: number, spin: number, steer: number): void {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = h;
    this.kit.poseWheels(this.slot, true, x, z, h, spin, steer, SEDAN);
  }

  setLights(brake: boolean, blink: -1 | 0 | 1, hazard: boolean, t: number): void {
    this.lights.set(brake, blink, hazard, t);
  }

  /** 5단계: 운전대·페달이 없는 실내 */
  setNoWheel(on: boolean): void {
    this.noWheel = on;
    this.controls.visible = !on;
    this.screenL5.visible = on;
  }

  /** 운전석 시점에서는 머리를 숨긴다 */
  setHeadVisible(v: boolean): void {
    for (const m of this.headMeshes) m.visible = v;
    this.gaze.visible = v;
  }

  /** 운전자 자세: 손(운전대/무릎/휴대폰)·눈길(앞/휴대폰)·운전대 각 */
  updateDriver(dt: number, wheelDeg: number, hands: 'wheel' | 'lap' | 'phone', t: number): void {
    this.wheelRad = (wheelDeg * Math.PI) / 180;
    this.steerSpin.rotation.x = -this.wheelRad;
    const k = Math.min(1, dt * 6);
    const zD = -0.37;
    const W = this.anchors.wheel;
    const tilt = new THREE.Euler(0, 0, STEER_TILT);
    // 운전대 테 위의 점(차 좌표) — 운전대가 돌면 손도 따라 돈다
    const rimPoint = (angle: number, out: THREE.Vector3): THREE.Vector3 => {
      const a = angle - this.wheelRad;
      out.set(0, Math.cos(a) * 0.185, Math.sin(a) * 0.185);
      out.applyEuler(tilt);
      out.add(W);
      out.x -= 0.02;
      return out;
    };
    const target = [new THREE.Vector3(), new THREE.Vector3()];
    if (hands === 'wheel' && !this.noWheel) {
      // 왼손 9시, 오른손 3시(운전석에서 볼 때) — 로컬 z 가 −면 왼쪽
      rimPoint(-Math.PI / 2 + 0.25, target[0]!);
      rimPoint(Math.PI / 2 - 0.25, target[1]!);
    } else {
      target[0]!.set(-0.26, 0.66, zD - 0.13);
      target[1]!.set(-0.26, 0.66, zD + 0.13);
      if (hands === 'phone') target[1]!.set(-0.3, 0.9, zD + 0.1);
    }
    for (let i = 0; i < 2; i++) {
      const hp = this.handPos[i]!;
      hp.lerp(target[i]!, k);
      this.solveArm(i, hp);
    }
    // 휴대폰
    this.phone.visible = hands === 'phone';
    if (this.phone.visible) {
      const hp = this.handPos[1]!;
      this.phone.position.set(hp.x + 0.015, hp.y + 0.07, hp.z - 0.02);
      this.phone.rotation.set(0, 0, 1.0);
    }
    // 머리: 앞 보기 / 휴대폰 내려다보기
    const look = hands === 'phone';
    const yawT = look ? -0.35 : 0;
    const pitchT = look ? -0.62 : 0.02;
    this.headYaw += (yawT - this.headYaw) * k;
    this.headPitch += (pitchT - this.headPitch) * k;
    this.headPivot.rotation.set(0, this.headYaw, this.headPitch, 'YXZ');
    this.gazeMat.color.set(look ? 0xff8a3d : 0xffe066);
    this.gazeMat.opacity = 0.16 + 0.06 * Math.sin(t * 4) * (look ? 1 : 0);
    this.gaze.scale.set(look ? 0.55 : 1.0, 1, 1);
  }

  private solveArm(i: number, target: THREE.Vector3): void {
    const S = this.shoulder[i]!;
    const a = 0.3;
    const b = 0.29;
    const d0 = S.distanceTo(target);
    const d = Math.min(a + b - 0.01, Math.max(0.12, d0));
    const u = target.clone().sub(S).normalize();
    const T = S.clone().addScaledVector(u, d);
    // 팔꿈치는 아래·바깥쪽으로
    const pole = new THREE.Vector3(-0.2, -1, i === 0 ? -0.6 : 0.6);
    const v = pole.sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
    const cosA = (a * a + d * d - b * b) / (2 * a * d);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const E = S.clone().addScaledVector(u, a * cosA).addScaledVector(v, a * sinA);
    placeLimb(this.upper[i]!, S, E);
    placeLimb(this.fore[i]!, E, T);
    this.elbowJ[i]!.position.copy(E);
    this.hand[i]!.position.copy(T);
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}
