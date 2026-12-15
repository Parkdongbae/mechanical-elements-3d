// 관절을 움직이는 두 방식의 단면 모형(크게 키운 모형, 앞쪽 반을 잘라 속이 보인다).
// ① 전동식: 전동기(고정자 코일 + 자석 회전자) → 유성 기어 감속기(해 기어·행성 기어 셋·안쪽 이 링 기어·캐리어) → 출력 판 → 관절 팔.
//    회전자는 빠르게, 출력은 느리게 돈다(감속비 = 1 + 링 이 수 / 해 이 수 = 5).
// ② 유압식: 탱크 → 펌프(맞물린 두 기어)가 기름을 밀어 → 밸브(길 바꿈) → 실린더 속 피스톤을 밀고 당김 → 건너편 칸 기름은 밸브 → 탱크로 돌아온다. 막대가 관절 팔을 돌린다.
//    기름 흐름은 빛 점으로(피스톤이 나갈 때와 들어올 때 흐름 방향이 바뀐다).
// 모형 좌표: 앞(관람객) = +z, 길이 방향 = x. 원점은 탁자 윗면 가운데.

import * as THREE from 'three';
import { FlowDots } from '../../../../musk/kit/fx';
import { mergeStatic } from '../../../../musk/kit/merge';
import type { Ctx } from '../common';

const Z_RING = 48;
const Z_SUN = 12;
const Z_PLANET = (Z_RING - Z_SUN) / 2;
const RATIO = 1 + Z_RING / Z_SUN;

/** 바깥 이 기어 모양 */
function gearShape(z: number, r: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const n = z * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = i % 4;
    const rr = k === 1 || k === 2 ? r + h / 2 : r - h / 2;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return s;
}

/** 안쪽 이 링 기어 모양(바깥 원 + 이가 안을 보는 구멍) */
function ringShape(z: number, r: number, h: number, rOut: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  const n = z * 4;
  for (let i = 0; i <= n; i++) {
    const a = -(i / n) * Math.PI * 2;
    const k = i % 4;
    const rr = k === 1 || k === 2 ? r - h / 2 : r + h / 2;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  s.holes.push(hole);
  return s;
}

function extrude(shape: THREE.Shape, depth: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** 축이 x 인 반쪽 원통 껍데기(앞 +z 쪽을 잘라 냄) */
function halfShell(r: number, len: number, seg = 32): THREE.BufferGeometry {
  // thetaStart/Length 는 y 축 둘레 — 축을 x 로 눕힌 뒤 열린 쪽이 +z 를 보게
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true, Math.PI / 2, Math.PI);
  g.rotateZ(Math.PI / 2);
  return g;
}

function halfDisk(r: number, seg = 32): THREE.BufferGeometry {
  // 축 x 를 보는 반원판(뒤쪽 반)
  const g = new THREE.CircleGeometry(r, seg, Math.PI, Math.PI);
  g.rotateY(Math.PI / 2);
  // 회전 뒤 반원이 -z 쪽에 오게
  g.rotateX(-Math.PI / 2);
  return g;
}

export interface Actuators {
  group: THREE.Group;
  /** 전동식 가운데·유압식 가운데(모형 좌표) */
  elecAt: THREE.Vector3;
  hydroAt: THREE.Vector3;
  /** 움직이기(0 멈춤) */
  run: { elec: number; hydro: number };
  update(dt: number): void;
}

export function buildActuators(c: Ctx): Actuators {
  const P = c.P;
  const group = new THREE.Group();
  group.name = 'robot:actuators';
  const statics = new THREE.Group();
  group.add(statics);
  const housing = P.get('act:housing', () => new THREE.MeshStandardMaterial({ color: 0x5a6470, metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide }));
  const cutFace = P.get('act:cut', () => new THREE.MeshStandardMaterial({ color: 0xe06a3a, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide }));
  const copper = P.get('act:copper', () => new THREE.MeshStandardMaterial({ color: 0xc8743a, metalness: 0.8, roughness: 0.3 }));
  const steel = P.get('act:steel', () => new THREE.MeshStandardMaterial({ color: 0xc8d0d8, metalness: 0.85, roughness: 0.25 }));
  const magN = P.get('act:magN', () => new THREE.MeshStandardMaterial({ color: 0xd04848, metalness: 0.3, roughness: 0.4 }));
  const magS = P.get('act:magS', () => new THREE.MeshStandardMaterial({ color: 0x3f6fd0, metalness: 0.3, roughness: 0.4 }));
  const gearM = P.get('act:gear', () => new THREE.MeshStandardMaterial({ color: 0xd9b04a, metalness: 0.8, roughness: 0.3 }));
  const dark = P.get('act:dark', () => new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.5, roughness: 0.5 }));
  const oilM = P.get('act:oil', () => new THREE.MeshStandardMaterial({ color: 0xd99a20, metalness: 0.1, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false }));
  const linkM = P.get('act:link', () => new THREE.MeshStandardMaterial({ color: 0x8fb3d9, metalness: 0.5, roughness: 0.35 }));
  const hoseM = P.get('act:hose', () => new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.7 }));

  // ───── ① 전동식(왼쪽, x −1.45 ~ −0.15) ─────
  const E = new THREE.Vector3(-0.85, 0.32, 0);
  const R = 0.24;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], parent: THREE.Object3D = statics): THREE.Mesh => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...p);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  // 받침 다리 둘
  for (const dx of [-0.35, 0.35]) add(new THREE.BoxGeometry(0.08, E.y - R + 0.04, 0.3), dark, [E.x + dx, (E.y - R + 0.04) / 2, -0.02]);
  // 하우징(뒤 반쪽) + 잘린 면 띠
  add(halfShell(R, 0.95), housing, [E.x, E.y, 0]);
  add(halfShell(R + 0.012, 0.95), housing, [E.x, E.y, -0.0005]);
  for (const dx of [-0.475, 0.475]) {
    const cap = add(halfDisk(R + 0.012), housing, [E.x + dx, E.y, 0]);
    cap.rotation.set(0, 0, 0);
  }
  // 잘린 면(주황 띠): 하우징 두께 단면
  for (const sy of [-1, 1]) add(new THREE.BoxGeometry(0.94, 0.014, 0.004), cutFace, [E.x, E.y + sy * (R + 0.006), 0.001]);
  // 고정자: 뒤쪽 반원에 코일 9개 + 철심 띠
  const stX = E.x - 0.22;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i + 0.5) * (Math.PI / 9);
    const coil = add(new THREE.BoxGeometry(0.3, 0.05, 0.07), copper, [stX, E.y + Math.cos(a) * 0.165, Math.sin(a) * 0.165]);
    coil.rotation.x = -a;
  }
  const yoke = new THREE.CylinderGeometry(0.215, 0.215, 0.32, 32, 1, true, Math.PI / 2, Math.PI);
  yoke.rotateZ(Math.PI / 2);
  add(yoke, steel, [stX, E.y, 0]);
  // 회전자(자석 줄무늬) + 축 + 해 기어 — 빠르게 돈다
  const rotor = new THREE.Group();
  rotor.position.set(E.x, E.y, 0);
  group.add(rotor);
  const rotorCore = new THREE.CylinderGeometry(0.105, 0.105, 0.3, 24);
  rotorCore.rotateZ(Math.PI / 2);
  add(rotorCore, steel, [-0.22, 0, 0], rotor);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = add(new THREE.BoxGeometry(0.29, 0.02, 0.06), i % 2 ? magN : magS, [-0.22, Math.cos(a) * 0.112, Math.sin(a) * 0.112], rotor);
    m.rotation.x = -a;
  }
  const shaft = new THREE.CylinderGeometry(0.025, 0.025, 0.75, 14);
  shaft.rotateZ(Math.PI / 2);
  add(shaft, steel, [0.0, 0, 0], rotor);
  const sun = extrude(gearShape(Z_SUN, 0.05, 0.016), 0.06);
  sun.rotateY(Math.PI / 2);
  add(sun, gearM, [0.22, 0, 0], rotor);
  // 링 기어(고정, 안쪽 이) — 뒤 반쪽만 보이게 단면이 아니라 통째로 두고 앞을 얇게
  const ringG = extrude(ringShape(Z_RING, 0.2, 0.016, 0.228), 0.06);
  ringG.rotateY(Math.PI / 2);
  add(ringG, gearM, [E.x + 0.22, E.y, 0]);
  // 행성 기어 셋 + 캐리어(출력과 함께 느리게 돈다)
  const carrier = new THREE.Group();
  carrier.position.set(E.x + 0.22, E.y, 0);
  group.add(carrier);
  const orbit = 0.05 + 0.075;
  const planets: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const pg = extrude(gearShape(Z_PLANET, 0.074, 0.016), 0.06);
    pg.rotateY(Math.PI / 2);
    const a = (i / 3) * Math.PI * 2;
    const m = add(pg, gearM, [0, Math.cos(a) * orbit, Math.sin(a) * orbit], carrier);
    planets.push(m);
    const pin = new THREE.CylinderGeometry(0.012, 0.012, 0.11, 10);
    pin.rotateZ(Math.PI / 2);
    add(pin, steel, [0.03, Math.cos(a) * orbit, Math.sin(a) * orbit], carrier);
  }
  const plate = new THREE.CylinderGeometry(0.17, 0.17, 0.025, 32);
  plate.rotateZ(Math.PI / 2);
  add(plate, steel, [0.055, 0, 0], carrier);
  const outShaft = new THREE.CylinderGeometry(0.04, 0.04, 0.32, 16);
  outShaft.rotateZ(Math.PI / 2);
  add(outShaft, steel, [0.22, 0, 0], carrier);
  // 출력 쪽 관절 팔(하우징 밖)
  const arm = new THREE.Group();
  arm.position.set(0.39, 0, 0);
  carrier.add(arm);
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 24).rotateZ(Math.PI / 2), linkM, [0, 0, 0], arm);
  add(new THREE.BoxGeometry(0.04, 0.34, 0.06), linkM, [0.0, 0.17, 0], arm);
  add(new THREE.SphereGeometry(0.035, 12, 10), linkM, [0, 0.34, 0], arm);

  // ───── ② 유압식(오른쪽, x 0.25 ~ 1.5) ─────
  const H = new THREE.Vector3(0.85, 0.36, 0);
  // 실린더 통(뒤 반쪽) + 끝판
  add(halfShell(0.1, 0.62), housing, [H.x, H.y, 0]);
  for (const dx of [-0.31, 0.31]) add(halfDisk(0.1), housing, [H.x + dx, H.y, 0]);
  for (const sy of [-1, 1]) add(new THREE.BoxGeometry(0.61, 0.01, 0.004), cutFace, [H.x, H.y + sy * 0.1, 0.001]);
  for (const dx of [-0.2, 0.2]) add(new THREE.BoxGeometry(0.08, H.y - 0.1, 0.18), dark, [H.x + dx, (H.y - 0.1) / 2, -0.02]);
  // 기름(피스톤 양쪽 칸) — 반투명 반원통 두 개, 피스톤에 따라 길이가 바뀐다
  const oilA = add(halfShell(0.094, 1, 24), oilM, [0, H.y, 0]);
  const oilB = add(halfShell(0.094, 1, 24), oilM, [0, H.y, 0]);
  oilA.castShadow = oilB.castShadow = false;
  // 피스톤 + 막대(움직임)
  const piston = new THREE.Group();
  piston.position.set(H.x, H.y, 0);
  group.add(piston);
  const pd = new THREE.CylinderGeometry(0.092, 0.092, 0.05, 24);
  pd.rotateZ(Math.PI / 2);
  add(pd, steel, [0, 0, 0], piston);
  const rod = new THREE.CylinderGeometry(0.025, 0.025, 0.62, 14);
  rod.rotateZ(Math.PI / 2);
  add(rod, steel, [0.31, 0, 0], piston);
  add(new THREE.SphereGeometry(0.035, 12, 10), steel, [0.62, 0, 0], piston);
  // 관절 팔(받침 기둥 위 중심축에 매달려 돈다)
  const pivot = new THREE.Vector3(H.x + 0.62 + 0.36, H.y - 0.18, 0);
  add(new THREE.BoxGeometry(0.08, pivot.y, 0.12), dark, [pivot.x, pivot.y / 2, -0.04]);
  const hArm = new THREE.Group();
  hArm.position.copy(pivot);
  group.add(hArm);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 20).rotateX(Math.PI / 2), linkM, [0, 0, 0.02], hArm);
  // 팔: 위로 0.36 뻗고 끝에 홈(막대 끝 핀이 홈을 따라 미끄러진다)
  add(new THREE.BoxGeometry(0.05, 0.42, 0.04), linkM, [0, 0.2, 0.03], hArm);
  // 펌프·탱크·밸브(실린더 뒤 아래)
  const pumpX = H.x - 0.25;
  add(new THREE.BoxGeometry(0.34, 0.16, 0.2), dark, [pumpX, 0.08, -0.25]);
  add(new THREE.BoxGeometry(0.22, 0.12, 0.16), housing, [pumpX - 0.36, 0.06, -0.25]);
  add(new THREE.BoxGeometry(0.16, 0.12, 0.14), linkM, [H.x + 0.12, 0.17, -0.25]);
  const pumpGears = new THREE.Group();
  pumpGears.position.set(pumpX, 0.1, -0.14);
  group.add(pumpGears);
  const g1 = add(extrude(gearShape(10, 0.04, 0.014), 0.03), gearM, [-0.043, 0, 0], pumpGears);
  const g2 = add(extrude(gearShape(10, 0.04, 0.014), 0.03), gearM, [0.043, 0, 0], pumpGears);
  g2.rotation.z = Math.PI / 10;
  // 호스: 밸브 → 실린더 왼쪽 끝, 밸브 → 실린더 오른쪽 끝, 펌프 → 밸브
  const v0 = new THREE.Vector3(H.x + 0.12, 0.23, -0.25);
  const hoseA = new THREE.CatmullRomCurve3([v0.clone().add(new THREE.Vector3(-0.05, 0, 0)), new THREE.Vector3(H.x - 0.2, 0.3, -0.2), new THREE.Vector3(H.x - 0.33, H.y - 0.02, -0.06)]);
  const hoseB = new THREE.CatmullRomCurve3([v0.clone().add(new THREE.Vector3(0.05, 0, 0)), new THREE.Vector3(H.x + 0.28, 0.3, -0.2), new THREE.Vector3(H.x + 0.33, H.y - 0.02, -0.06)]);
  const hoseP = new THREE.CatmullRomCurve3([new THREE.Vector3(pumpX + 0.17, 0.1, -0.25), new THREE.Vector3(pumpX + 0.3, 0.12, -0.3), v0.clone().add(new THREE.Vector3(0, -0.06, 0))]);
  // 되돌아오는 길: 밸브 → 탱크(피스톤 건너편 칸에서 밀려 나온 기름), 탱크 → 펌프(빨아들임) — 흐름이 한 바퀴로 이어진다
  const tankX = pumpX - 0.36;
  const hoseR = new THREE.CatmullRomCurve3([v0.clone().add(new THREE.Vector3(0, -0.06, -0.07)), new THREE.Vector3(H.x - 0.1, 0.2, -0.4), new THREE.Vector3(tankX + 0.2, 0.22, -0.4), new THREE.Vector3(tankX, 0.12, -0.27)]);
  const hoseS = new THREE.CatmullRomCurve3([new THREE.Vector3(tankX + 0.11, 0.05, -0.25), new THREE.Vector3(tankX + 0.15, 0.04, -0.25), new THREE.Vector3(pumpX - 0.17, 0.05, -0.25)]);
  for (const cv of [hoseA, hoseB, hoseP, hoseR, hoseS]) add(new THREE.TubeGeometry(cv, 24, 0.016, 8, false), hoseM, [0, 0, 0]);
  const dotsA = new FlowDots(hoseA, { count: 14, color: 0xffb020, size: 0.05, speed: 0.4 });
  const dotsB = new FlowDots(hoseB, { count: 14, color: 0xffb020, size: 0.05, speed: -0.4 });
  const dotsP = new FlowDots(hoseP, { count: 10, color: 0xffb020, size: 0.05, speed: 0.4 });
  const dotsR = new FlowDots(hoseR, { count: 14, color: 0xffb020, size: 0.05, speed: 0.4 });
  const dotsS = new FlowDots(hoseS, { count: 4, color: 0xffb020, size: 0.05, speed: 0.4 });
  group.add(dotsA, dotsB, dotsP, dotsR, dotsS);

  const run = { elec: 1, hydro: 1 };
  let ang = 0;
  let ht = 0;
  let pumpA = 0;
  const update = (dt: number): void => {
    // 전동식: 회전자 빠르게, 캐리어(출력) = 회전자 / 감속비
    const w = 6 * run.elec;
    ang += w * dt;
    rotor.rotation.x = ang;
    // 출력 팔은 앞뒤로 흔들리게(관절처럼) — 회전자는 방향을 바꾸며 돈다
    const out = Math.sin(ang / RATIO / 1.6) * 1.1;
    const rotorAng = out * RATIO * 1.6;
    rotor.rotation.x = rotorAng;
    carrier.rotation.x = out;
    // 행성 기어 자전(캐리어 기준): -(해/행성) × (해 - 캐리어)
    for (const p of planets) p.rotation.x = -(Z_SUN / Z_PLANET) * (rotorAng - out);
    // 유압식: 피스톤 왕복
    ht += dt * run.hydro;
    const d = Math.sin(ht * 0.9) * 0.2;
    const vd = Math.cos(ht * 0.9);
    piston.position.x = H.x + d;
    // 피스톤 왼쪽 칸(A)·오른쪽 칸(B) 기름 길이
    const left = H.x - 0.31;
    const right = H.x + 0.31;
    const px = H.x + d;
    oilA.scale.set(Math.max(0.01, px - 0.025 - left), 1, 1);
    oilA.position.x = (left + px - 0.025) / 2;
    oilB.scale.set(Math.max(0.01, right - px - 0.025), 1, 1);
    oilB.position.x = (px + 0.025 + right) / 2;
    // 팔: 막대 끝(px + 0.62)을 홈이 따라간다
    const tip = px + 0.62;
    hArm.rotation.z = -Math.asin(THREE.MathUtils.clamp((tip - pivot.x) / 0.36, -0.95, 0.95));
    // 기름 흐름: 피스톤이 오른쪽으로 갈 때 A 로 들어가고 B 에서 나온다
    const k = run.hydro ? Math.sign(vd) * (0.3 + Math.abs(vd) * 0.5) : 0;
    dotsA.speed = k;
    dotsB.speed = -k;
    dotsP.speed = run.hydro ? 0.5 : 0;
    dotsR.speed = run.hydro ? 0.5 : 0;
    dotsS.speed = run.hydro ? 0.5 : 0;
    dotsA.update(dt);
    dotsB.update(dt);
    dotsP.update(dt);
    dotsR.update(dt);
    dotsS.update(dt);
    pumpA += dt * 8 * run.hydro;
    g1.rotation.z = pumpA;
    g2.rotation.z = -pumpA + Math.PI / 10;
  };
  // 반원 끝판의 방향 확인용으로 한 번 돌려 둔다
  update(0);
  // 그리기 호출 줄이기: 움직이지 않는 부품, 그리고 함께 도는 묶음(회전자·캐리어·피스톤·팔)마다 같은 재질끼리 합친다.
  // 길이가 바뀌는 기름 칸·따로 도는 행성 기어·펌프 기어는 그대로 둔다.
  mergeStatic(statics, [oilA, oilB]);
  mergeStatic(rotor);
  mergeStatic(carrier, planets);
  mergeStatic(piston);
  mergeStatic(hArm);
  return { group, elecAt: E, hydroAt: H, run, update };
}
