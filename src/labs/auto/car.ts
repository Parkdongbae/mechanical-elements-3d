// 자율주행 실험 — 차·사람 3D 모델.
// 차체는 풍동 실험의 로프트 세단(BodyShape·buildBody)을 그대로 깎아 쓰고, 삼각형을 부위별로 나눠 재질을 입힌다.
// 내 차: 유리 지붕(실내가 보임) + 운전석(운전대·페달·계기판) + 운전자 인형(손은 2관절 역기구학으로 운전대/무릎/휴대폰).
// 차 좌표: 앞 = +X, 위 = +Y, 오른쪽 = +Z, 1 단위 = 1 m.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BodyShape, buildBody, WHEEL_X, WHEEL_Z, WHEEL_R } from '../wind/carModel';
import { buildWheel, rbox } from '../../machines/drivetrainParts';
import { paint, plastic, chrome, rubber, aluminum, darkSteel } from '../../models/materials';

const U = 1.3; // 풍동 모델 1 단위 = 1.3 m
export const WR = WHEEL_R * U; // 0.39
export const AXLE_F = -WHEEL_X[0] * U; // +1.56
export const AXLE_R = -WHEEL_X[1] * U; // −1.52
export const TRACK_Z = WHEEL_Z * U; // 0.78

type Part = 'paint' | 'glass' | 'trim' | 'head' | 'tail' | 'arch';
const PARTS: Part[] = ['paint', 'glass', 'trim', 'head', 'tail', 'arch'];

/** 차체를 부위별 그룹을 가진 지오메트리로 */
function splitBody(sh: BodyShape, glassRoof: boolean): { geo: THREE.BufferGeometry; paintOnly: THREE.BufferGeometry } {
  const body = buildBody(sh, new THREE.MeshBasicMaterial());
  const g = body.mesh.geometry;
  (body.mesh.material as THREE.Material).dispose();
  g.deleteAttribute('color');
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const idx = g.getIndex()!;
  const reg = body.region;
  const cls = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = reg[i]!;
    let c = 0;
    if (r === 1) c = 1;
    else if (r === 5) c = glassRoof ? 0 : 2;
    else if (r === 3 || r === 4) c = y > sh.yM(x) + (r === 4 ? 0.025 : -0.015) && y < sh.yS(x) - 0.02 && (r === 3 || Math.abs(z) > 0.3 || Math.abs(x) > 1.8) ? r : 0;
    else if (r === 2) c = 5;
    if (glassRoof && r === 0 && sh.cabin(x) > 0.85 && y > sh.yS(x) + 0.12 && Math.abs(z) < sh.wR(x) - 0.07 && x > -0.12 && x < 1.0) c = 1;
    cls[i] = c;
  }
  // 바깥을 향하도록 감기 방향 확인
  g.computeVertexNormals();
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  let top = 0;
  let topY = -1;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getZ(i)) < 0.02 && pos.getY(i) > topY) {
      topY = pos.getY(i);
      top = i;
    }
  }
  const flip = nor.getY(top) < 0;
  const buckets: number[][] = PARTS.map(() => []);
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t);
    const b = idx.getX(t + 1);
    const c = idx.getX(t + 2);
    const ca = cls[a]!;
    const cb = cls[b]!;
    const cc = cls[c]!;
    let k: number;
    if (ca === cb && cb === cc) k = ca;
    else if (ca === 1 || cb === 1 || cc === 1) k = ca === 2 || cb === 2 || cc === 2 ? 2 : 0; // 유리 경계는 도장(틀)
    else k = ca === cb ? ca : cb === cc ? cb : ca === cc ? ca : 0;
    const bk = buckets[k]!;
    if (flip) bk.push(a, c, b);
    else bk.push(a, b, c);
  }
  const all: number[] = [];
  const geo = g.clone();
  geo.clearGroups();
  let start = 0;
  buckets.forEach((bk, k) => {
    all.push(...bk);
    geo.addGroup(start, bk.length, k);
    start += bk.length;
  });
  geo.setIndex(all);
  geo.computeVertexNormals();
  const paintOnly = g.clone();
  paintOnly.setIndex([...buckets[0]!, ...buckets[5]!]);
  paintOnly.computeVertexNormals();
  g.dispose();
  return { geo, paintOnly };
}

function emissive(color: number, intensity: number, base = 0x111111): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: intensity, roughness: 0.3, metalness: 0.1 });
}

/** 공유 재질·지오메트리 묶음(차 여러 대가 같이 쓴다) */
export class CarKit {
  readonly shapes: BodyShape[] = [new BodyShape(0, 0), new BodyShape(1, 0)];
  readonly bodies: { geo: THREE.BufferGeometry; paintOnly: THREE.BufferGeometry }[];
  readonly egoBody: { geo: THREE.BufferGeometry; paintOnly: THREE.BufferGeometry };
  readonly darkGlass = new THREE.MeshPhysicalMaterial({ color: 0x0d141c, roughness: 0.08, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 });
  readonly egoGlass = new THREE.MeshPhysicalMaterial({ color: 0x3f6078, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.42, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });
  readonly trim = plastic(0x0b0d10, { roughness: 0.35 });
  readonly arch = plastic(0x111316, { roughness: 0.9 });
  readonly head = emissive(0xf4f8ff, 0.6, 0xdde6f0);
  readonly amberOff = new THREE.MeshStandardMaterial({ color: 0x8a5a12, roughness: 0.35, metalness: 0.1 });
  readonly amberOn = emissive(0xffa21a, 3.2, 0x8a5a12);
  readonly tire = rubber({ roughness: 0.92 });
  readonly rim = aluminum({ color: 0xc4cad3, roughness: 0.28 });
  readonly hubDark = darkSteel();
  readonly chromeM = chrome();
  readonly tireGeo: THREE.BufferGeometry;
  readonly rimGeo: THREE.BufferGeometry;
  readonly lampGeo: THREE.BufferGeometry;
  readonly mirrorGeo: THREE.BufferGeometry;
  private mats: THREE.Material[] = [];

  constructor() {
    this.bodies = this.shapes.map((sh) => splitBody(sh, false));
    this.egoBody = splitBody(this.shapes[1]!, true);
    // 단순 바퀴(다른 차): 둥근 타이어 + 5갈래 림
    const R = WR;
    const hw = 0.118;
    const prof: THREE.Vector2[] = [];
    const N = 14;
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / N;
      prof.push(new THREE.Vector2(R - 0.075 + Math.cos(a) * 0.075, Math.sin(a) * hw));
    }
    prof.unshift(new THREE.Vector2(R - 0.13, -hw * 0.9));
    prof.push(new THREE.Vector2(R - 0.13, hw * 0.9));
    this.tireGeo = new THREE.LatheGeometry(prof, 40).rotateX(Math.PI / 2);
    const parts: THREE.BufferGeometry[] = [];
    const disc = new THREE.CylinderGeometry(R - 0.12, R - 0.12, 0.03, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.07);
    parts.push(disc);
    for (let k = 0; k < 5; k++) {
      const sp = new THREE.BoxGeometry(0.05, R - 0.15, 0.035).translate(0, (R - 0.15) / 2 + 0.03, 0.085);
      sp.rotateZ((k / 5) * Math.PI * 2);
      parts.push(sp);
    }
    parts.push(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 20).rotateX(Math.PI / 2).translate(0, 0, 0.085));
    this.rimGeo = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
    parts.forEach((p) => p.dispose());
    this.lampGeo = rbox(0.06, 0.05, 0.16, 0.018);
    this.mirrorGeo = rbox(0.14, 0.11, 0.2, 0.04);
    this.mats.push(this.darkGlass, this.egoGlass, this.trim, this.arch, this.head, this.amberOff, this.amberOn, this.tire, this.rim, this.hubDark, this.chromeM);
  }

  /** 다른 차 한 대 */
  makeNpc(color: number, shape: 0 | 1): NpcCar {
    return new NpcCar(this, color, shape);
  }

  dispose(): void {
    for (const b of [...this.bodies, this.egoBody]) {
      b.geo.dispose();
      b.paintOnly.dispose();
    }
    this.tireGeo.dispose();
    this.rimGeo.dispose();
    this.lampGeo.dispose();
    this.mirrorGeo.dispose();
    for (const m of this.mats) m.dispose();
  }
}

/** 깜빡이 4개(앞·뒤 좌우) */
function addBlinkers(kit: CarKit, sh: BodyShape, parent: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const spots: [number, number][] = [
    [-1.74, -1],
    [-1.74, 1],
    [1.77, -1],
    [1.77, 1]
  ];
  for (const [xm, side] of spots) {
    const m = new THREE.Mesh(kit.lampGeo, kit.amberOff);
    const y = (sh.yM(xm) - 0.06) * U;
    const zz = (sh.w(xm) - 0.07) * U;
    // 차 좌표: x = −xm·U, 왼쪽(−Z)·오른쪽(+Z)
    m.position.set(-xm * U, y, side * zz);
    m.userData.side = side;
    parent.add(m);
    out.push(m);
  }
  return out;
}

function addMirrors(kit: CarKit, sh: BodyShape, parent: THREE.Object3D, mat: THREE.Material): void {
  const xm = -0.56;
  for (const side of [-1, 1]) {
    const y = (sh.yS(xm) + 0.035) * U;
    const z = side * (sh.w(xm) * U + 0.06);
    const arm = new THREE.Mesh(rbox(0.08, 0.04, 0.14, 0.015), kit.trim);
    arm.position.set(-xm * U - 0.02, y - 0.03, z - side * 0.06);
    parent.add(arm);
    const m = new THREE.Mesh(kit.mirrorGeo, mat);
    m.position.set(-xm * U - 0.04, y + 0.02, z + side * 0.05);
    m.castShadow = true;
    parent.add(m);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.085), kit.chromeM);
    gl.position.set(-xm * U - 0.112, y + 0.02, z + side * 0.05);
    gl.rotation.y = -Math.PI / 2;
    parent.add(gl);
  }
}

export interface WheelSet {
  holders: THREE.Group[]; // 0,1 = 앞(왼·오), 2,3 = 뒤
  spins: THREE.Group[];
  sides: number[];
}

function simpleWheels(kit: CarKit, parent: THREE.Object3D): WheelSet {
  const holders: THREE.Group[] = [];
  const spins: THREE.Group[] = [];
  const sides: number[] = [];
  for (const [x, side] of [
    [AXLE_F, -1],
    [AXLE_F, 1],
    [AXLE_R, -1],
    [AXLE_R, 1]
  ] as const) {
    const h = new THREE.Group();
    h.position.set(x, WR, side * TRACK_Z);
    const sp = new THREE.Group();
    const t = new THREE.Mesh(kit.tireGeo, kit.tire);
    t.castShadow = true;
    const r = new THREE.Mesh(kit.rimGeo, kit.rim);
    if (side < 0) r.rotation.y = Math.PI; // 림 면이 바깥(−Z)을 보게
    sp.add(t, r);
    h.add(sp);
    parent.add(h);
    holders.push(h);
    spins.push(sp);
    sides.push(side);
  }
  return { holders, spins, sides };
}

export class NpcCar {
  readonly group = new THREE.Group();
  readonly wheels: WheelSet;
  private tailMat: THREE.MeshStandardMaterial;
  private paintMat: THREE.MeshPhysicalMaterial;
  private blinkers: THREE.Mesh[];
  private kit: CarKit;

  constructor(kit: CarKit, color: number, shape: 0 | 1) {
    this.kit = kit;
    const sh = kit.shapes[shape]!;
    const body = kit.bodies[shape]!;
    this.paintMat = paint(color, { roughness: 0.3 });
    this.tailMat = emissive(0xff2230, 0.5, 0x5a0d12);
    const shell = new THREE.Group();
    shell.rotation.y = Math.PI;
    shell.scale.setScalar(U);
    const mesh = new THREE.Mesh(body.geo, [this.paintMat, kit.darkGlass, kit.trim, kit.head, this.tailMat, kit.arch]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    shell.add(mesh);
    this.group.add(shell);
    this.wheels = simpleWheels(kit, this.group);
    this.blinkers = addBlinkers(kit, sh, this.group);
    addMirrors(kit, sh, this.group, this.paintMat);
  }

  setPose(x: number, z: number, h: number, spin: number, steer: number): void {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = h;
    poseWheels(this.wheels, spin, steer);
  }

  setLights(brake: boolean, blink: -1 | 0 | 1, hazard: boolean, t: number): void {
    this.tailMat.emissiveIntensity = brake ? 3.2 : 0.55;
    setBlinkers(this.blinkers, this.kit, blink, hazard, t);
  }

  dispose(): void {
    this.paintMat.dispose();
    this.tailMat.dispose();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.geometry.type === 'RoundedBoxGeometry' || m.geometry.type === 'PlaneGeometry')) m.geometry.dispose();
    });
  }
}

function poseWheels(w: WheelSet, spin: number, steer: number): void {
  for (let i = 0; i < 4; i++) {
    w.spins[i]!.rotation.z = -spin;
    if (i < 2) w.holders[i]!.rotation.y = steer;
  }
}

function setBlinkers(list: THREE.Mesh[], kit: CarKit, blink: -1 | 0 | 1, hazard: boolean, t: number): void {
  const on = (t * 1.6) % 1 < 0.5;
  for (const m of list) {
    const side = m.userData.side as number;
    const want = on && (hazard || (blink !== 0 && side === blink));
    m.material = want ? kit.amberOn : kit.amberOff;
  }
}

// ───────────────────────── 사람 ─────────────────────────

const SKIN = [0xf0c8a6, 0xd9a27b, 0xb57b54, 0xf3d2b6];
const HAIR = [0x2a1d16, 0x15120f, 0x6b4a2c, 0x3b2a1e];

function capsuleUnit(r: number): THREE.BufferGeometry {
  // 길이 1(원점 → +Y)짜리 둥근 막대 — y 방향 크기만 바꿔 길이를 맞춘다(끝 둥근 부분은 따로)
  return new THREE.CylinderGeometry(r, r, 1, 14, 1, true).translate(0, 0.5, 0);
}

/** 막대 메시를 a→b 사이에 놓는다 */
const UPV = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();
function placeLimb(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  tmpV.subVectors(b, a);
  const len = tmpV.length();
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(UPV, tmpV.normalize());
  m.scale.set(1, Math.max(0.001, len), 1);
}

/** 서서 걷는 사람(보행자) — 앞 = +X */
export class Person {
  readonly group = new THREE.Group();
  private legs: THREE.Group[] = [];
  private shins: THREE.Group[] = [];
  private arms: THREE.Group[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  constructor(shirt: number, pants: number, seed: number) {
    const skinM = plastic(SKIN[seed % SKIN.length]!, { roughness: 0.7 });
    const shirtM = plastic(shirt, { roughness: 0.85 });
    const pantsM = plastic(pants, { roughness: 0.85 });
    const hairM = plastic(HAIR[seed % HAIR.length]!, { roughness: 0.9 });
    const shoeM = plastic(0x202226, { roughness: 0.6 });
    this.mats.push(skinM, shirtM, pantsM, hairM, shoeM);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh => {
      this.geos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const hipY = 0.9;
    // 몸통
    add(new THREE.CapsuleGeometry(0.15, 0.36, 4, 12).scale(0.8, 1, 1.15), shirtM, this.group, 0, hipY + 0.3, 0);
    add(new THREE.CapsuleGeometry(0.13, 0.1, 4, 12).scale(0.85, 1, 1.2), pantsM, this.group, 0, hipY + 0.02, 0);
    add(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), skinM, this.group, 0, hipY + 0.6, 0);
    const head = new THREE.Group();
    head.position.set(0, hipY + 0.75, 0);
    this.group.add(head);
    add(new THREE.SphereGeometry(0.105, 20, 16).scale(0.95, 1.08, 0.9), skinM, head);
    add(new THREE.SphereGeometry(0.112, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.05, 0.95), hairM, head, -0.012, 0.012, 0);
    // 다리
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(0, hipY, side * 0.085);
      this.group.add(hip);
      add(new THREE.CapsuleGeometry(0.06, 0.34, 4, 10), pantsM, hip, 0, -0.21, 0);
      const knee = new THREE.Group();
      knee.position.set(0, -0.43, 0);
      hip.add(knee);
      add(new THREE.CapsuleGeometry(0.05, 0.34, 4, 10), pantsM, knee, 0, -0.2, 0);
      add(rbox(0.22, 0.07, 0.1, 0.03), shoeM, knee, 0.04, -0.43, 0);
      this.legs.push(hip);
      this.shins.push(knee);
      const sh = new THREE.Group();
      sh.position.set(0, hipY + 0.5, side * 0.2);
      this.group.add(sh);
      add(new THREE.CapsuleGeometry(0.045, 0.24, 4, 10), shirtM, sh, 0, -0.15, 0);
      add(new THREE.CapsuleGeometry(0.04, 0.22, 4, 10), skinM, sh, 0, -0.42, 0);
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
    for (const m of this.mats) m.dispose();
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

export class EgoCar {
  readonly group = new THREE.Group();
  readonly wheels: WheelSet;
  readonly anchors: EgoAnchors;
  /** 운전석 눈 위치(차 좌표) */
  readonly eye = new THREE.Vector3(-0.46, 1.27, -0.37);
  readonly lidarSpin = new THREE.Group();
  private kit: CarKit;
  private paintMat: THREE.MeshPhysicalMaterial;
  private tailMat: THREE.MeshStandardMaterial;
  private blinkers: THREE.Mesh[];
  private wheelProto: THREE.Group;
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
  private phone: THREE.Group;
  private gaze: THREE.Mesh;
  private gazeMat: THREE.MeshBasicMaterial;
  private headYaw = 0;
  private headPitch = 0;
  private wheelRad = 0;
  private noWheel = false;

  constructor(kit: CarKit) {
    this.kit = kit;
    const sh = kit.shapes[1]!;
    this.paintMat = paint(0x2f6fd6, { roughness: 0.26 });
    this.tailMat = emissive(0xff2230, 0.6, 0x5a0d12);
    const interiorM = plastic(0x2c3138, { roughness: 0.9 });
    this.mats.push(this.paintMat, this.tailMat, interiorM);
    const shell = new THREE.Group();
    shell.rotation.y = Math.PI;
    shell.scale.setScalar(U);
    const body = new THREE.Mesh(kit.egoBody.geo, [this.paintMat, kit.egoGlass, kit.trim, kit.head, this.tailMat, kit.arch]);
    body.castShadow = true;
    body.receiveShadow = true;
    shell.add(body);
    // 안쪽 면(실내 내장재)
    const inner = new THREE.Mesh(kit.egoBody.paintOnly, interiorM);
    interiorM.side = THREE.BackSide;
    shell.add(inner);
    this.group.add(shell);

    // 바퀴(자세한 휠)
    this.wheelProto = buildWheel(1);
    this.wheelProto.scale.setScalar(WR / 0.25);
    const holders: THREE.Group[] = [];
    const spins: THREE.Group[] = [];
    const sides: number[] = [];
    for (const [x, side] of [
      [AXLE_F, -1],
      [AXLE_F, 1],
      [AXLE_R, -1],
      [AXLE_R, 1]
    ] as const) {
      const hd = new THREE.Group();
      hd.position.set(x, WR, side * TRACK_Z);
      const turn = new THREE.Group();
      turn.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      const sp = new THREE.Group();
      sp.add(this.wheelProto.clone(true));
      turn.add(sp);
      hd.add(turn);
      this.group.add(hd);
      holders.push(hd);
      spins.push(sp);
      sides.push(side);
    }
    this.wheels = { holders, spins, sides };
    this.blinkers = addBlinkers(kit, sh, this.group);
    addMirrors(kit, sh, this.group, this.paintMat);

    // ── 센서 ──
    const sensM = plastic(0x15181c, { roughness: 0.3 });
    const lensM = new THREE.MeshPhysicalMaterial({ color: 0x0a1a2a, roughness: 0.05, metalness: 0.5, clearcoat: 1 });
    this.mats.push(sensM, lensM);
    const roofY = sh.yT(0.3) * U;
    // 라이다(지붕 위 둥근 통 + 도는 머리)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.04, 28), sensM);
    base.position.set(-0.3, roofY + 0.02, 0);
    this.group.add(base);
    this.lidarSpin.position.set(-0.3, roofY + 0.065, 0);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.06, 28), sensM);
    const win = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.067, 0.026, 28, 1, true, 0, 1.4), lensM);
    this.lidarSpin.add(head, win);
    this.group.add(this.lidarSpin);
    // 앞유리 위 카메라
    const camBox = new THREE.Mesh(rbox(0.12, 0.06, 0.16, 0.02), sensM);
    const xm = -0.06;
    camBox.position.set(-xm * U - 0.05, sh.yT(xm) * U - 0.07, 0);
    this.group.add(camBox);
    // 앞 범퍼 레이더(검은 판)
    const radar = new THREE.Mesh(rbox(0.03, 0.1, 0.16, 0.015), sensM);
    radar.position.set(-(-1.83) * U + 0.005, 0.42, 0);
    this.group.add(radar);
    // 초음파(범퍼 동그라미)
    const dotG = new THREE.CylinderGeometry(0.018, 0.018, 0.01, 14).rotateZ(Math.PI / 2);
    this.geos.push(dotG);
    for (const fr of [1, -1]) {
      for (const zz of [-0.55, -0.2, 0.2, 0.55]) {
        const xmB = fr > 0 ? -1.8 : 1.8;
        const zr = zz * U * 0.9;
        const d = new THREE.Mesh(dotG, sensM);
        d.position.set(-xmB * U + fr * 0.004, 0.5, zr);
        if (Math.abs(zz) > 0.5) d.rotation.y = fr * Math.sign(zz) * -0.6;
        this.group.add(d);
      }
    }
    this.anchors = {
      cam: new THREE.Vector3(-xm * U - 0.05, sh.yT(xm) * U - 0.02, 0),
      radar: new THREE.Vector3(2.4, 0.42, 0),
      lidar: new THREE.Vector3(-0.3, roofY + 0.1, 0),
      sonar: new THREE.Vector3(-2.37, 0.5, 0.6),
      wheel: new THREE.Vector3(0.05, 0.98, -0.37),
      head: new THREE.Vector3(-0.47, 1.32, -0.37)
    };

    // ── 실내 ──
    const seatM = plastic(0x3a4048, { roughness: 0.85 });
    const seatDark = plastic(0x23272d, { roughness: 0.8 });
    const dashM = plastic(0x1c2025, { roughness: 0.6 });
    const trimLight = plastic(0x9aa3ad, { roughness: 0.4 });
    const screenM = emissive(0x3f8fe0, 0.9, 0x0b1622);
    const floorM = plastic(0x1a1d21, { roughness: 0.95 });
    this.mats.push(seatM, seatDark, dashM, trimLight, screenM, floorM);
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.group): THREE.Mesh => {
      this.geos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    put(new THREE.BoxGeometry(2.7, 0.04, 1.55), floorM, -0.45, 0.33, 0);
    // 계기판(대시보드)
    const dash = put(rbox(0.5, 0.24, 1.62, 0.08), dashM, 0.66, 0.93, 0);
    dash.rotation.z = 0.12;
    put(rbox(0.06, 0.03, 1.4, 0.012), trimLight, 0.43, 0.88, 0);
    // 가운데 화면
    const scr = put(rbox(0.02, 0.17, 0.3, 0.012), screenM, 0.45, 1.06, 0.02);
    scr.rotation.z = -0.35;
    // 가운데 콘솔
    put(rbox(0.9, 0.2, 0.24, 0.05), seatDark, -0.12, 0.52, 0);
    // 좌석
    const seat = (x: number, z: number, w: number): void => {
      put(rbox(0.52, 0.14, w, 0.05), seatM, x, 0.56, z);
      const back = put(rbox(0.14, 0.66, w, 0.06), seatM, x - 0.3, 0.92, z);
      back.rotation.z = 0.32;
      const hr = put(rbox(0.1, 0.17, w * 0.55, 0.04), seatDark, x - 0.43, 1.33, z);
      hr.rotation.z = 0.25;
    };
    seat(-0.42, -0.37, 0.5);
    seat(-0.42, 0.37, 0.5);
    put(rbox(0.5, 0.15, 1.3, 0.06), seatM, -1.35, 0.55, 0);
    const rb = put(rbox(0.14, 0.6, 1.3, 0.06), seatM, -1.62, 0.88, 0);
    rb.rotation.z = 0.3;

    // 운전대·기둥·페달·계기 화면(5단계에서 숨김)
    this.group.add(this.controls);
    this.steerRoot.position.copy(this.anchors.wheel);
    this.steerRoot.rotation.z = -0.42;
    this.controls.add(this.steerRoot);
    this.steerRoot.add(this.steerSpin);
    const wheelM = plastic(0x15181c, { roughness: 0.5 });
    this.mats.push(wheelM);
    put(new THREE.TorusGeometry(0.185, 0.022, 12, 48).rotateY(Math.PI / 2), wheelM, 0, 0, 0, this.steerSpin);
    put(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 24).rotateZ(Math.PI / 2), wheelM, 0.02, 0, 0, this.steerSpin);
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const sp = put(new THREE.BoxGeometry(0.02, 0.16, 0.035).translate(0, 0.09, 0), wheelM, 0.015, 0, 0, this.steerSpin);
      sp.rotation.x = a;
    }
    // 운전대 위 표시(돌아간 각도가 보이게)
    put(new THREE.BoxGeometry(0.012, 0.03, 0.028), trimLight, -0.005, 0.185, 0, this.steerSpin);
    const col = put(new THREE.CylinderGeometry(0.035, 0.045, 0.34, 14).rotateZ(Math.PI / 2 - 0.42), dashM, 0.2, 0.92, -0.37, this.controls);
    void col;
    const cluster = put(rbox(0.03, 0.1, 0.26, 0.015), screenM, 0.42, 1.04, -0.37, this.controls);
    cluster.rotation.z = -0.3;
    for (const dz of [-0.47, -0.3]) put(rbox(0.04, 0.12, 0.08, 0.015), trimLight, 0.86, 0.43, dz, this.controls);
    // 5단계: 운전대 대신 넓은 화면
    this.screenL5 = put(rbox(0.03, 0.2, 1.2, 0.02), screenM, 0.47, 1.06, 0);
    this.screenL5.rotation.z = -0.3;
    this.screenL5.visible = false;

    // ── 운전자 ──
    const skinM = plastic(SKIN[0]!, { roughness: 0.7 });
    const shirtM = plastic(0xe9eef4, { roughness: 0.85 });
    const jacketM = plastic(0x2e7d6b, { roughness: 0.8 });
    const pantsM = plastic(0x2b3340, { roughness: 0.85 });
    const hairM = plastic(HAIR[0]!, { roughness: 0.9 });
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });
    this.mats.push(skinM, shirtM, jacketM, pantsM, hairM, eyeM);
    const zD = -0.37;
    const hip = new THREE.Vector3(-0.5, 0.66, zD);
    const torso = put(new THREE.CapsuleGeometry(0.14, 0.3, 4, 14).scale(0.85, 1, 1.25), jacketM, hip.x - 0.06, hip.y + 0.25, zD);
    torso.rotation.z = 0.24;
    put(new THREE.CapsuleGeometry(0.13, 0.08, 4, 12).scale(1, 0.8, 1.3), pantsM, hip.x, hip.y, zD);
    // 다리(앉은 자세)
    for (const dz of [-0.1, 0.1]) {
      const knee = new THREE.Vector3(hip.x + 0.43, hip.y + 0.04, zD + dz);
      const foot = new THREE.Vector3(knee.x + 0.2, 0.42, zD + dz * 0.9);
      const th = put(capsuleUnit(0.065), pantsM, 0, 0, 0);
      placeLimb(th, new THREE.Vector3(hip.x, hip.y, zD + dz), knee);
      const sn = put(capsuleUnit(0.05), pantsM, 0, 0, 0);
      placeLimb(sn, knee, foot);
      put(new THREE.SphereGeometry(0.065, 12, 10), pantsM, knee.x, knee.y, knee.z);
      const shoe = put(rbox(0.2, 0.07, 0.1, 0.03), plastic(0x202226), foot.x + 0.05, foot.y - 0.02, foot.z);
      this.mats.push(shoe.material as THREE.Material);
    }
    // 어깨
    const sc = new THREE.Vector3(hip.x - 0.15, hip.y + 0.46, zD);
    this.shoulder[0]!.set(sc.x, sc.y, zD - 0.19);
    this.shoulder[1]!.set(sc.x, sc.y, zD + 0.19);
    for (let i = 0; i < 2; i++) {
      put(new THREE.SphereGeometry(0.06, 12, 10), jacketM, this.shoulder[i]!.x, this.shoulder[i]!.y, this.shoulder[i]!.z);
      this.upper.push(put(capsuleUnit(0.05), jacketM, 0, 0, 0));
      this.fore.push(put(capsuleUnit(0.042), jacketM, 0, 0, 0));
      this.elbowJ.push(put(new THREE.SphereGeometry(0.05, 10, 8), jacketM, 0, 0, 0));
      this.hand.push(put(new THREE.SphereGeometry(0.045, 12, 10).scale(1.1, 0.8, 0.9), skinM, 0, 0, 0));
    }
    // 머리
    this.headPivot.position.set(sc.x + 0.02, sc.y + 0.08, zD);
    this.group.add(this.headPivot);
    const neck = put(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12), skinM, 0, 0.03, 0, this.headPivot);
    const hd = put(new THREE.SphereGeometry(0.105, 24, 18).scale(0.95, 1.08, 0.9), skinM, 0.02, 0.15, 0, this.headPivot);
    const hair = put(new THREE.SphereGeometry(0.113, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.05, 0.95), hairM, 0.005, 0.165, 0, this.headPivot);
    hair.rotation.z = 0.35;
    const eyes: THREE.Mesh[] = [];
    for (const ez of [-0.035, 0.035]) eyes.push(put(new THREE.SphereGeometry(0.014, 10, 8), eyeM, 0.112, 0.16, ez, this.headPivot));
    const nose = put(new THREE.ConeGeometry(0.016, 0.04, 8).rotateZ(-Math.PI / 2), skinM, 0.125, 0.13, 0, this.headPivot);
    this.headMeshes.push(neck, hd, hair, ...eyes, nose);
    // 시선(눈길) — 얇은 반투명 원뿔
    this.gazeMat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.22, depthWrite: false });
    this.mats.push(this.gazeMat);
    const gz = new THREE.ConeGeometry(0.09, 1.0, 18, 1, true).rotateZ(Math.PI / 2).translate(0.5 + 0.12, 0, 0);
    this.geos.push(gz);
    this.gaze = new THREE.Mesh(gz, this.gazeMat);
    this.gaze.position.set(0, 0.16, 0);
    this.gaze.userData.noAO = true;
    this.headPivot.add(this.gaze);
    // 휴대폰
    this.phone = new THREE.Group();
    const phM = plastic(0x1a1c20, { roughness: 0.4 });
    const phS = emissive(0x8fd0ff, 1.4, 0x0a1622);
    this.mats.push(phM, phS);
    put(rbox(0.012, 0.15, 0.075, 0.01), phM, 0, 0, 0, this.phone);
    put(new THREE.PlaneGeometry(0.066, 0.135).rotateY(-Math.PI / 2), phS, -0.0065, 0, 0, this.phone);
    this.group.add(this.phone);
    this.phone.visible = false;
    // 처음 손 자리
    this.handPos[0]!.set(0.02, 0.98, zD - 0.17);
    this.handPos[1]!.set(0.02, 0.98, zD + 0.17);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material !== kit.egoGlass) m.castShadow = true;
    });
    this.gaze.castShadow = false;
  }

  setPose(x: number, z: number, h: number, spin: number, steer: number): void {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = h;
    for (let i = 0; i < 4; i++) {
      const side = this.wheels.sides[i]!;
      this.wheels.spins[i]!.rotation.x = side > 0 ? -spin : spin;
      if (i < 2) this.wheels.holders[i]!.rotation.y = steer;
    }
  }

  setLights(brake: boolean, blink: -1 | 0 | 1, hazard: boolean, t: number): void {
    this.tailMat.emissiveIntensity = brake ? 3.4 : 0.6;
    setBlinkers(this.blinkers, this.kit, blink, hazard, t);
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
    // 운전대 테 위의 점(차 좌표) — 운전대가 돌면 손도 따라 돈다
    const rimPoint = (angle: number, out: THREE.Vector3): THREE.Vector3 => {
      // 운전대 평면: 기울인 steerRoot의 로컬 (0, cos, sin)
      const a = angle - this.wheelRad;
      const ly = Math.cos(a) * 0.185;
      const lz = Math.sin(a) * 0.185;
      out.set(0, ly, lz);
      out.applyEuler(new THREE.Euler(0, 0, -0.42));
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
      target[0]!.set(-0.12, 0.74, zD - 0.13);
      target[1]!.set(-0.12, 0.74, zD + 0.13);
      if (hands === 'phone') target[1]!.set(-0.16, 1.0, zD + 0.1);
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
    this.wheelProto.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        const mm = m.material;
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
        else mm.dispose();
      }
    });
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.geometry.type === 'RoundedBoxGeometry' || m.geometry.type === 'CylinderGeometry' || m.geometry.type === 'PlaneGeometry')) m.geometry.dispose();
    });
  }
}
