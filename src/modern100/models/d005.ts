// 005 전기 주전자의 자동 꺼짐 — 끓을 때 나온 증기가 두 금속 원판을 데우면 원판이 툭 뒤집혀 밀대로 스위치 지레를 밀어 접점을 뗀다.
// 설계표 docs/modern100-sheets/005.md · 식은 kit/k005.ts. 모든 움직임은 시각 p = t mod 14 만의 닫힌 식.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import { boxGeo, boxMesh, cylGeo, cylMesh, DEG, named, rboxMesh } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import * as K from '../kit/k005';

const CX = -0.55;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;

function halfRing(rIn: number, rOut: number, y0: number, y1: number, a0: number, a1: number): THREE.BufferGeometry {
  const g = extrude(annularSector(rIn, rOut, a0 * DEG, a1 * DEG), y1 - y0, 0, 40);
  g.rotateX(-Math.PI / 2);
  g.translate(CX, (y0 + y1) / 2, 0);
  return g;
}

function halfDisc(r: number, y0: number, y1: number, front: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  if (front) s.absarc(0, 0, r, -Math.PI, 0, false);
  else s.absarc(0, 0, r, 0, Math.PI, false);
  s.closePath();
  const g = extrude(s, y1 - y0, 0, 40);
  g.rotateX(-Math.PI / 2);
  g.translate(CX, (y0 + y1) / 2, 0);
  return g;
}

/** 두 점 사이 가는 원기둥(전선 한 구간) */
function segGeo(p: THREE.Vector3, q: THREE.Vector3, r: number): THREE.BufferGeometry {
  const d = new THREE.Vector3().subVectors(q, p);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, 8);
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(p, q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

function wireGeo(pts: [number, number, number][], r: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const v = pts.map((p) => new THREE.Vector3(...p));
  for (let i = 0; i + 1 < v.length; i++) gs.push(segGeo(v[i]!, v[i + 1]!, r));
  for (const p of v) {
    const s = new THREE.SphereGeometry(r, 8, 6);
    s.translate(p.x, p.y, p.z);
    gs.push(s);
  }
  return merge(gs);
}

const WIRE_A: [number, number, number][] = [[-0.45, 0.3, 0], [-0.45, 0.4, -0.04], [1.25, 0.4, -0.04], [1.25, 1.24, -0.04], [0.798, 1.24, -0.04], [0.798, 1.35, -0.04]];
const WIRE_B: [number, number, number][] = [[1.05, 1.9, -0.15], [1.15, 1.8, -0.15], [1.15, 1.18, -0.15], [1.15, 1.18, -0.04], [1.15, 0.48, -0.04], [-0.13, 0.48, -0.04], [-0.13, 0.525, 0]];
const WIRE_C: [number, number, number][] = [[-0.97, 0.525, 0], [-0.97, 0.4, -0.04], [-0.65, 0.4, -0.04], [-0.65, 0.3, 0]];

const DISC_R = 0.26;
const DISC_H = 0.05;
const DISC_T = 0.014;

function discProfile(blue: boolean, s: number): V2[] {
  const w = (r: number): number => s * DISC_H * (1 - (r / DISC_R) ** 2);
  const lo: V2[] = [];
  const hi: V2[] = [];
  for (let i = 0; i <= 8; i++) {
    const r = (DISC_R * i) / 8;
    lo.push([r, w(r) - (blue ? DISC_T : 0)]);
    hi.push([r, w(r) + (blue ? 0 : DISC_T)]);
  }
  return [...lo, ...hi.reverse()];
}

function discGeo(blue: boolean, s: number): THREE.BufferGeometry {
  const g = lathe(discProfile(blue, s), 48);
  g.rotateZ(-Math.PI / 2);
  g.translate(0.6, 1.58, 0);
  return g;
}

export default function buildD005(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.6));

  const matTeal = paint(0x2f8f83);
  const matLiner = paint(0xe3e9ed);
  const matBlack = plastic(0x39434d);
  const matBoxIn = plastic(0xe9edf0);
  const matMetal = paint(0x9aa5af);
  const matCut = paint(CUT, { roughness: 0.6 });

  // ───────────── 늘 보이는 것 ─────────────
  const baseGroup = new THREE.Group();
  baseGroup.name = 'baseGroup';
  g.add(baseGroup);
  baseGroup.add(cylMesh('y', 0.8, 0.178, 0.28, CX, 0, matBlack, 'powerBase', 64));
  const back: [number, number, number, number][] = [[0.285, 0.56, 10, 180], [0.56, 1.9, 0, 180], [1.9, 2.16, 12, 162], [2.16, 2.3, 0, 180]];
  back.forEach(([y0, y1, a0, a1], i) => {
    baseGroup.add(named(mesh(halfRing(0.69, 0.72, y0, y1, a0, a1), matTeal), `bodyBack${i + 1}`));
    const liner = named(mesh(halfRing(0.66, 0.69, y0, y1, a0, a1), matLiner), `linerBack${i + 1}`);
    liner.receiveShadow = false; // 물 너머로 비치는 그림자 경계가 물의 모양처럼 보이지 않게
    baseGroup.add(liner);
  });
  baseGroup.add(named(mesh(halfDisc(0.74, 2.3, 2.38, false), matBlack), 'lidBack'));
  baseGroup.add(named(mesh(halfDisc(0.1, 2.38, 2.5, false), matBlack), 'lidKnobBack'));
  const spoutFloorGeo = (zc: number): THREE.BufferGeometry => {
    const e = extrude(shapeFrom([[-1.15, 1.66], [-1.15, 1.72], [-1.52, 2.08], [-1.52, 2.02]]), 0.22, 0, 2);
    e.translate(0, 0, zc);
    return e;
  };
  const spoutSideGeo = (zc: number): THREE.BufferGeometry => {
    const e = extrude(shapeFrom([[-1.15, 1.72], [-1.1, 2.1], [-1.52, 2.1], [-1.52, 2.08]]), 0.02, 0, 2);
    e.translate(0, 0, zc);
    return e;
  };
  baseGroup.add(named(mesh(spoutFloorGeo(-0.11), matTeal), 'spoutFloor'));
  baseGroup.add(named(mesh(spoutSideGeo(-0.23), matTeal), 'spoutBack'));
  baseGroup.add(boxMesh(0.172, 1.45, 1.1, 2.28, -0.36, -0.3, matBoxIn, 'boxBack'));
  baseGroup.add(boxMesh(0.172, 0.585, 2.22, 2.28, -0.3, 0, matMetal, 'steamRoof'));
  const wallBoxes = (zA: number, zB: number, zW0: number, zW1: number): THREE.BufferGeometry => {
    const b = (x0: number, x1: number, y0: number, y1: number): THREE.BufferGeometry => boxGeo(x0, x1, y0, y1, zA, zB);
    return merge([
      b(0.585, 1.45, 2.22, 2.28),
      b(0.172, 0.25, 1.1, 1.16),
      b(0.45, 1.1, 1.1, 1.16),
      b(1.3, 1.45, 1.1, 1.16),
      b(1.39, 1.45, 1.16, 1.76),
      b(1.39, 1.45, 2.04, 2.22),
      boxGeo(1.1, 1.3, 1.1, 1.16, zW0, zW1)
    ]);
  };
  baseGroup.add(named(mesh(wallBoxes(-0.3, 0, -0.3, -0.08), matBlack), 'boxWallsBack'));
  const handleGeo = (zA: number, zB: number): THREE.BufferGeometry => merge([boxGeo(0.14, 1.35, 0.36, 0.56, zA, zB), boxGeo(1.05, 1.35, 0.56, 1.1, zA, zB)]);
  baseGroup.add(named(mesh(handleGeo(-0.16, -0.08), matBlack), 'handleBack'));
  baseGroup.add(cylMesh('z', 0.028, -0.33, 0.07, 1.05, 1.9, matMetal, 'pivotPin', 16));

  // ───────────── 0단계 앞쪽 ─────────────
  const frontGroup = new THREE.Group();
  frontGroup.name = 'frontGroup';
  g.add(frontGroup);
  const front: [number, number, number, number][] = [[0.285, 0.56, -180, -10], [0.56, 1.9, -180, 0], [1.9, 2.16, -162, -12], [2.16, 2.3, -180, 0]];
  front.forEach(([y0, y1, a0, a1], i) => frontGroup.add(named(mesh(halfRing(0.66, 0.72, y0, y1, a0, a1), matTeal), `bodyFront${i + 1}`)));
  frontGroup.add(named(mesh(halfDisc(0.74, 2.3, 2.38, true), matBlack), 'lidFront'));
  frontGroup.add(named(mesh(halfDisc(0.1, 2.38, 2.5, true), matBlack), 'lidKnobFront'));
  frontGroup.add(named(mesh(spoutFloorGeo(0.11), matTeal), 'spoutFloorFront'));
  frontGroup.add(named(mesh(spoutSideGeo(0.23), matTeal), 'spoutBackFront'));
  frontGroup.add(boxMesh(0.172, 0.585, 2.22, 2.28, 0, 0.3, matBlack, 'steamRoofFront'));
  frontGroup.add(named(mesh(wallBoxes(0, 0.3, -0.08, 0.3), matBlack), 'boxWallsFront'));
  frontGroup.add(boxMesh(0.172, 1.45, 1.1, 2.28, 0.3, 0.36, matBlack, 'boxFrontPlate'));
  frontGroup.add(named(mesh(handleGeo(-0.08, 0.16), matBlack), 'handleFront'));
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x6b4a3a, emissive: 0xff7a2a, emissiveIntensity: 0.05, roughness: 0.4, metalness: 0 });
  frontGroup.add(cylMesh('z', 0.05, 0.355, 0.385, 1.15, 1.4, lampMat, 'powerLamp', 24));

  // ───────────── 1·2단계 속 ─────────────
  const innards = new THREE.Group();
  innards.name = 'innards';
  g.add(innards);
  {
    const caps: THREE.BufferGeometry[] = [];
    const cb = (x0: number, x1: number, y0: number, y1: number, z0 = 0, z1 = 0.004): void => {
      caps.push(boxGeo(x0, x1, y0, y1, z0, z1));
    };
    for (const [x0, x1] of [[-1.27, -1.21], [0.11, 0.17]] as [number, number][]) {
      cb(x0, x1, 0.56, 1.9);
      cb(x0, x1, 2.16, 2.3);
    }
    cb(-1.27, -1.21, 0.285, 0.56);
    cb(-1.29, 0.19, 2.3, 2.38);
    cb(0.172, 0.585, 2.22, 2.28);
    cb(0.585, 1.45, 2.22, 2.28);
    cb(0.172, 0.25, 1.1, 1.16);
    cb(0.45, 1.1, 1.1, 1.16);
    cb(1.3, 1.45, 1.1, 1.16);
    cb(1.39, 1.45, 1.16, 1.76);
    cb(1.39, 1.45, 2.04, 2.22);
    cb(0.14, 1.35, 0.36, 0.56, -0.08, -0.076);
    cb(1.05, 1.35, 0.56, 1.1, -0.08, -0.076);
    const m = named(mesh(merge(caps), matCut), 'cutCaps');
    m.castShadow = false;
    innards.add(m);
  }
  innards.add(named(mesh(halfDisc(0.655, 0.56, 0.62, false), plastic(0x8d99a6)), 'heatPlate'));
  const heaterMat = new THREE.MeshStandardMaterial({ color: 0x7a3b2a, emissive: 0xff4a10, emissiveIntensity: 0, roughness: 0.5, metalness: 0.1 });
  {
    const tg = new THREE.TorusGeometry(0.42, 0.035, 12, 40, Math.PI);
    tg.rotateX(-Math.PI / 2);
    tg.translate(CX, 0.525, 0);
    innards.add(named(mesh(tg, heaterMat), 'heaterRing'));
  }
  {
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x4aa8e0, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false });
    const w = named(mesh(halfDisc(0.655, 0.62, 1.55, false), waterMat), 'water');
    w.castShadow = false;
    w.receiveShadow = false;
    w.renderOrder = 2;
    innards.add(w);
  }
  innards.add(boxMesh(-0.75, -0.35, 0.278, 0.34, -0.12, -0.02, matMetal, 'connector'));
  innards.add(named(mesh(merge([boxGeo(0.585, 0.615, 1.83, 2.22, -0.3, 0), boxGeo(0.585, 0.615, 1.16, 1.33, -0.3, 0)]), matMetal), 'steamDivider'));

  // 두 금속 원판: 미리 만든 차가움(s = −1)·뜨거움(s = +1) 모양 사이를 섞는다
  const discMats = [paint(BLUE), paint(ORANGE)];
  const discMeshes: THREE.Mesh[] = [];
  const discBase: Float32Array[][] = [];
  const discDelta: Float32Array[][] = [];
  [true, false].forEach((blue, k) => {
    const ga = discGeo(blue, -1);
    const gb = discGeo(blue, 1);
    const pa = (ga.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const na = (ga.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;
    const pb = (gb.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const nb = (gb.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;
    const bp = pa.slice();
    const bn = na.slice();
    const dp = new Float32Array(pa.length);
    const dn = new Float32Array(na.length);
    for (let i = 0; i < pa.length; i++) {
      dp[i] = pb[i]! - pa[i]!;
      dn[i] = nb[i]! - na[i]!;
    }
    gb.dispose();
    const m = named(mesh(ga, discMats[k]!), blue ? 'discBlue' : 'discOrange');
    m.frustumCulled = false;
    innards.add(m);
    discMeshes.push(m);
    discBase.push([bp, bn]);
    discDelta.push([dp, dn]);
  });
  let discU = Number.NaN;
  const setDiscU = (u: number): void => {
    if (Math.abs(u - discU) < 1e-5) return;
    discU = u;
    discMeshes.forEach((m, k) => {
      const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
      const nor = m.geometry.getAttribute('normal') as THREE.BufferAttribute;
      const pa = pos.array as Float32Array;
      const na = nor.array as Float32Array;
      const [bp, bn] = discBase[k]!;
      const [dp, dn] = discDelta[k]!;
      for (let i = 0; i < pa.length; i++) {
        pa[i] = bp![i]! + dp![i]! * u;
        na[i] = bn![i]! + dn![i]! * u;
      }
      pos.needsUpdate = true;
      nor.needsUpdate = true;
    });
  };

  // 밀대
  const rodGroup = new THREE.Group();
  rodGroup.name = 'rodGroup';
  {
    const ball = new THREE.SphereGeometry(0.022, 14, 10);
    ball.translate(0.9693, 1.58, 0);
    rodGroup.add(named(mesh(merge([cylGeo('x', 0.018, 0.61, 0.9693, 1.58, 0, 16), ball]), plastic(0x5b3fa0)), 'pushRod'));
    innards.add(rodGroup);
  }
  {
    const tube = lathe(tubeProfile(0.024, 0.05, -0.03, 0.03), 24);
    tube.rotateZ(-Math.PI / 2);
    tube.translate(0.77, 1.58, 0);
    innards.add(named(mesh(merge([tube, boxGeo(0.74, 0.8, 1.55, 1.61, -0.31, -0.04)]), matMetal), 'rodGuide'));
  }
  const copper = paint(0xc9793a);
  const fixedContact = new THREE.Group();
  fixedContact.name = 'fixedContactGroup';
  fixedContact.position.set(1.05, 1.9, 0);
  fixedContact.rotation.z = -K.D12;
  fixedContact.add(cylMesh('x', 0.035, -0.11, -0.07, -0.53, 0, copper, 'fixedContact', 20));
  fixedContact.add(boxMesh(-0.15, -0.11, -0.6, -0.48, -0.03, 0.03, matMetal, 'fixedTerminal'));
  fixedContact.add(boxMesh(-0.15, -0.11, -0.57, -0.5, -0.31, -0.03, matBlack, 'fixedLeg'));
  innards.add(fixedContact);
  const offStop = new THREE.Group();
  offStop.position.set(1.05, 1.9, 0);
  offStop.rotation.z = K.D12;
  offStop.add(boxMesh(0.03, 0.07, -0.59, -0.5, -0.31, 0.03, matBlack, 'offStop'));
  innards.add(offStop);
  innards.add(named(mesh(merge([boxGeo(1.02, 1.08, 2.185, 2.225, -0.04, 0.04), boxGeo(1.03, 1.07, 2.19, 2.22, -0.31, -0.03)]), matMetal), 'springHook'));
  const spring = coilSpring('toggleSpring', 4, 0.028, 0.008, 0x2fae5a);
  innards.add(spring.group);
  {
    const wm = paint(0xc94b3f);
    innards.add(named(mesh(merge([wireGeo(WIRE_A, 0.014), wireGeo(WIRE_B, 0.014), wireGeo(WIRE_C, 0.014)]), wm), 'wires'));
  }

  // ───────────── 스위치 지레(늘 보임) ─────────────
  const lever = new THREE.Group();
  lever.name = 'lever';
  lever.position.set(1.05, 1.9, 0);
  g.add(lever);
  lever.add(
    named(
      mesh(merge([cylGeo('z', 0.065, -0.045, 0.045, 0, 0, 32), boxGeo(-0.03, 0.03, -0.6, 0, -0.035, 0.035), boxGeo(-0.025, 0.025, 0, 0.18, -0.03, 0.03), boxGeo(0, 0.48, -0.03, 0.03, -0.035, 0.035)]), paint(0x34506e)),
      'leverArm'
    )
  );
  lever.add(cylMesh('x', 0.035, -0.07, -0.03, -0.53, 0, copper, 'movingContact', 20));
  lever.add(rboxMesh(0.46, 0.8, -0.05, 0.05, -0.14, 0.14, 0.04, paint(0xd8432f), 'switchKnob'));

  // ───────────── 흐름: 전류 · 거품 · 증기 · 누르는 힘 ─────────────
  const flows = new THREE.Group();
  flows.name = 'flowsInner';
  g.add(flows);
  const spoutFlow = new THREE.Group();
  spoutFlow.name = 'flowsSpout';
  g.add(spoutFlow);

  // 전류 길
  interface Node {
    x: number;
    y: number;
    z: number;
    lever: boolean;
    lx: number;
    ly: number;
  }
  const nodes: Node[] = [];
  const addStatic = (p: [number, number, number]): void => {
    nodes.push({ x: p[0], y: p[1], z: p[2], lever: false, lx: 0, ly: 0 });
  };
  WIRE_A.forEach(addStatic);
  addStatic([0.86, 1.4, 0.045]);
  const iJ1 = nodes.length - 1;
  nodes.push({ x: 0, y: 0, z: 0.05, lever: true, lx: -0.03, ly: -0.53 });
  nodes.push({ x: 1.05, y: 1.9, z: 0.05, lever: true, lx: 0, ly: 0 });
  WIRE_B.forEach(addStatic);
  for (let k = 1; k <= 32; k++) {
    const a = (Math.PI * k) / 32;
    addStatic([CX + 0.42 * Math.cos(a), 0.525, -0.42 * Math.sin(a)]);
  }
  WIRE_C.slice(1).forEach(addStatic);
  const NN = nodes.length;
  const cum: number[] = [0]; // cum[i] = i 번 노드까지의 길이. 닫는 구간은 마지막에 하나 더
  const segLen = (i: number, j: number): number => {
    if (i === iJ1) return 0; // ‖ : 접점 틈은 길이 0
    const a = nodes[i]!;
    const b = nodes[j]!;
    if (a.lever && b.lever) return Math.hypot(a.lx - b.lx, a.ly - b.ly); // 지레 구간은 로컬 길이
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  };
  for (let i = 0; i < NN; i++) cum.push(cum[i]! + segLen(i, (i + 1) % NN));
  const LEN = cum[NN]!;
  const LA = cum[iJ1 + 1]!;
  const N_DOT = 36;
  const SP = LEN / N_DOT;
  const O = (LA + SP / 2) % SP;
  const V_DOT = (30 * SP) / K.ON_LEN;
  const dotMat = glow(0xffd23a, 1.2);
  const currentDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), dotMat, N_DOT);
  currentDots.name = 'currentDots';
  currentDots.frustumCulled = false;
  currentDots.castShadow = false;
  currentDots.userData.noAO = true;
  setMM(currentDots, { kind: 'flow' });
  flows.add(currentDots);

  const tmpM = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const worldNode = (n: Node, th: number, out: THREE.Vector3): THREE.Vector3 => {
    if (!n.lever) return out.set(n.x, n.y, n.z);
    return out.set(1.05 + n.lx * Math.cos(th) - n.ly * Math.sin(th), 1.9 + n.lx * Math.sin(th) + n.ly * Math.cos(th), n.z);
  };
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  const pathAt = (d: number, th: number, out: THREE.Vector3): void => {
    let i = 0;
    while (i < NN - 1 && cum[i + 1]! <= d) i++;
    const l = cum[i + 1]! - cum[i]!;
    const f = l > 1e-9 ? (d - cum[i]!) / l : 0;
    worldNode(nodes[i]!, th, pa);
    worldNode(nodes[(i + 1) % NN]!, th, pb);
    out.lerpVectors(pa, pb, f);
  };

  // 거품 24
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow(0xe6f7ff, 0.35), 24);
  bubbles.name = 'bubbles';
  bubbles.frustumCulled = false;
  bubbles.castShadow = false;
  bubbles.userData.noAO = true;
  setMM(bubbles, { kind: 'flow' });
  flows.add(bubbles);

  // 증기
  const steamMat = glow(0xff6b5a, 0.8);
  const steamGeo = new THREE.SphereGeometry(0.026, 12, 8);
  const steamToDisc = new THREE.InstancedMesh(steamGeo, steamMat, 16);
  steamToDisc.name = 'steamToDisc';
  steamToDisc.frustumCulled = false;
  steamToDisc.castShadow = false;
  steamToDisc.userData.noAO = true; // 점 둘레가 어둡게 번지지 않게
  setMM(steamToDisc, { kind: 'flow' });
  flows.add(steamToDisc);
  const steamToSpout = new THREE.InstancedMesh(steamGeo, steamMat, 10);
  steamToSpout.name = 'steamToSpout';
  steamToSpout.frustumCulled = false;
  steamToSpout.castShadow = false;
  steamToSpout.userData.noAO = true;
  setMM(steamToSpout, { kind: 'flow' });
  spoutFlow.add(steamToSpout);
  const table = (pts: [number, number][], z: number): Float32Array => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
    const t = new Float32Array(121 * 3);
    for (let k = 0; k <= 120; k++) {
      c.getPointAt(k / 120, tmpP);
      t[k * 3] = tmpP.x;
      t[k * 3 + 1] = tmpP.y;
      t[k * 3 + 2] = tmpP.z;
    }
    return t;
  };
  const discSteamTab = table([[-0.2, 1.58], [0.0, 2.02], [0.14, 2.03], [0.3, 2.02], [0.43, 1.86], [0.48, 1.58], [0.42, 1.32], [0.35, 1.13], [0.35, 0.96]], -0.06);
  const spoutSteamTab = table([[-0.9, 1.58], [-1.18, 2.02], [-1.45, 2.14], [-1.62, 2.5]], -0.08);
  const tabAt = (tab: Float32Array, u: number, out: THREE.Vector3): void => {
    const f = Math.min(120, Math.max(0, u * 120));
    const i = Math.min(119, Math.floor(f));
    const r = f - i;
    out.set(tab[i * 3]! + (tab[i * 3 + 3]! - tab[i * 3]!) * r, tab[i * 3 + 1]! + (tab[i * 3 + 4]! - tab[i * 3 + 1]!) * r, tab[i * 3 + 2]! + (tab[i * 3 + 5]! - tab[i * 3 + 2]!) * r);
  };
  const placeSteam = (mesh3: THREE.InstancedMesh, tab: Float32Array, n: number, dur: number, p: number): void => {
    for (let i = 0; i < n; i++) {
      const ti = 5.0 + (i * 3.4) / (n - 1);
      const u = (p - ti) / dur;
      let s = 0;
      if (u >= 0 && u <= 1) {
        s = K.S(u / 0.1) * (1 - K.S((u - 0.9) / 0.1));
        tabAt(tab, u, tmpP);
      } else tmpP.set(0, 0, 0);
      tmpS.set(s, s, s);
      tmpM.compose(tmpP, tmpQ.identity(), tmpS);
      mesh3.setMatrixAt(i, tmpM);
    }
    mesh3.instanceMatrix.needsUpdate = true;
  };

  // 누르는 힘 화살표
  const pressArrow = new THREE.Group();
  pressArrow.name = 'pressArrow';
  {
    const m = glow(0x7a4fd0, 0.9);
    // 깊이 검사를 끄면 원뿔의 뒷면이 겹쳐 줄무늬가 생긴다(손잡이 앞 z 에 두므로 켜 둔다)
    const sg = new THREE.CylinderGeometry(0.022, 0.022, 0.24, 12);
    sg.translate(0, -0.12, 0);
    const hg = new THREE.ConeGeometry(0.06, 0.12, 16);
    hg.rotateX(Math.PI);
    hg.translate(0, -0.3, 0);
    const a = mesh(sg, m);
    const b = mesh(hg, m);
    a.castShadow = b.castShadow = false;
    a.renderOrder = b.renderOrder = 8;
    pressArrow.add(a, b);
    setMM(pressArrow, { kind: 'arrow' });
    g.add(pressArrow);
  }

  // ───────────── 이름표 ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    target: string;
    pos: (th: number) => [number, number, number];
  }
  const ky = (th: number): number => 1.9 + 0.63 * Math.sin(th);
  const mx = (th: number): number => 1.05 - 0.05 * Math.cos(th) + 0.53 * Math.sin(th);
  const defs: TagDef[] = [
    { stage: 0, text: '켜짐 손잡이', target: 'switchKnob', pos: (t) => [1.6, ky(t) + 0.5, 0.1] },
    { stage: 0, text: '주전자 몸통', target: 'bodyFront2', pos: () => [-1.5, 1.15, 0.3] },
    { stage: 0, text: '김이 나가는 주둥이', target: 'spoutBackFront', pos: () => [-1.35, 2.75, 0.1] },
    { stage: 0, text: '전원 받침', target: 'powerBase', pos: () => [0.75, 0.22, 0.9] },
    { stage: 1, text: '켜짐 손잡이', target: 'switchKnob', pos: (t) => [1.6, ky(t) + 0.5, 0.1] },
    { stage: 1, text: '증기 통로', target: 'steamRoof', pos: () => [0.75, 2.5, 0.1] },
    { stage: 1, text: '두 금속 원판', target: 'discOrange', pos: () => [0.8, 0.93, 0.3] },
    { stage: 1, text: '가열판', target: 'heatPlate', pos: () => [-1.55, 0.75, 0.1] },
    { stage: 1, text: '열선', target: 'heaterRing', pos: () => [-1.55, 0.42, 0.1] },
    { stage: 1, text: '끓는 물', target: 'linerBack2', pos: () => [-1.55, 1.25, 0.1] },
    { stage: 1, text: '스위치 접점', target: 'movingContact', pos: () => [1.62, 1.22, 0.1] },
    { stage: 2, text: '켜짐 손잡이', target: 'switchKnob', pos: (t) => [1.7, ky(t) + 0.26, 0.05] },
    { stage: 2, text: '두 금속 원판', target: 'discOrange', pos: () => [0.42, 1.24, 0.25] },
    { stage: 2, text: '밀대', target: 'pushRod', pos: () => [0.76, 1.72, 0.1] },
    { stage: 2, text: '스위치 지레', target: 'leverArm', pos: () => [1.34, 1.6, 0.1] },
    { stage: 2, text: '움직이는 접점', target: 'movingContact', pos: (t) => [mx(t) + 0.17, 1.05, 0.1] },
    { stage: 2, text: '고정 접점', target: 'fixedContact', pos: () => [0.74, 1.205, 0.1] },
    { stage: 2, text: '넘김 용수철', target: 'toggleSpringEnd', pos: () => [1.35, 2.14, 0.05] }
  ];
  const TAG_SCALE = [0.7, 0.6, 0.5];
  const tagWraps = defs.map((d) => {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, new THREE.Vector3(0, 0, 0));
    w.add(leaderTo(sp, d.target));
    w.scale.set(TAG_SCALE[d.stage]!, TAG_SCALE[d.stage]!, 1);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;

  const apply = (): void => {
    const p = K.mod(tm, K.T);
    const s = K.discS(p);
    const th = K.leverTheta(p);
    setDiscU((s + 1) / 2);
    rodGroup.position.x = 0.05 * s;
    lever.rotation.z = th;
    const se = K.springEnds(th);
    spring.group.position.set(se.ax, se.ay, 0);
    spring.group.rotation.z = se.ang;
    spring.set(se.len);

    const on = K.currentOn(p);
    heaterMat.emissiveIntensity = 1.8 * K.heaterH(p);
    lampMat.emissiveIntensity = on ? 1.6 : 0.05;
    const heat = K.discHeat(p);
    for (const m of discMats) {
      m.emissive.set(0xff2a10);
      m.emissiveIntensity = 0.35 * heat;
    }

    pressArrow.visible = K.pressVisible(p);
    pressArrow.position.set(1.05 + 0.63 * Math.cos(th), ky(th) + 0.05, 0.24);

    if (stage >= 1) {
      // 전류 점
      const tau = K.currentTau(p);
      for (let i = 0; i < N_DOT; i++) {
        pathAt((O + i * SP + V_DOT * tau) % LEN, th, tmpP);
        tmpM.makeTranslation(tmpP.x, tmpP.y, tmpP.z);
        currentDots.setMatrixAt(i, tmpM);
      }
      currentDots.instanceMatrix.needsUpdate = true;
      // 거품
      const b = K.bubbleStrength(p);
      for (let i = 0; i < 24; i++) {
        const q = K.mod(p / 1.1 + i * 0.37, 1);
        const r = (0.014 + 0.018 * q) * b * K.S(q / 0.1) * (1 - K.S((q - 0.9) / 0.1));
        tmpP.set(-1.05 + K.mod(i * 0.618, 1) * 1.0, 0.65 + 0.85 * q, 0);
        tmpS.set(r, r, r);
        tmpM.compose(tmpP, tmpQ.identity(), tmpS);
        bubbles.setMatrixAt(i, tmpM);
      }
      bubbles.instanceMatrix.needsUpdate = true;
      placeSteam(steamToDisc, discSteamTab, 16, 2.2, p);
    }
    placeSteam(steamToSpout, spoutSteamTab, 10, 1.6, p);

    // 이름표 자리
    defs.forEach((d, i) => {
      const q = d.pos(th);
      tagWraps[i]!.position.set(q[0], q[1], q[2]);
    });
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    frontGroup.visible = stage === 0;
    innards.visible = stage >= 1;
    flows.visible = stage >= 1;
    steamMat.color.set(stage === 0 ? 0x8fb6cc : 0xff6b5a);
    steamMat.emissive.set(stage === 0 ? 0x8fb6cc : 0xff6b5a);
    steamMat.emissiveIntensity = stage === 0 ? 0.5 : 0.8;
    defs.forEach((d, k) => {
      tagWraps[k]!.visible = d.stage === stage;
    });
    apply();
  };
  setStage(0);

  const notes = (): MovementNote[] => {
    const p = K.mod(tm, K.T);
    const s = K.discS(p);
    const on = K.currentOn(p);
    const now =
      p < 0.2 ? '꺼져 있음' : p < 1.0 ? '손으로 켜는 중' : p < 5.0 ? '물을 데우는 중' : p < 8.0 ? '끓는 중(증기가 원판을 데워요)' : p < 8.2 ? '원판이 뒤집혀 스위치가 꺼짐' : p < 11.8 ? '원판이 식는 중' : '원판만 되돌아옴(스위치는 꺼진 채)';
    const out: MovementNote[] = [
      { label: '지금', value: now },
      { label: '전류', value: on ? '흐름' : '멈춤' },
      { label: '원판', value: s < 0 ? '왼쪽으로 볼록' : '오른쪽으로 볼록' },
      { label: '스위치', value: on ? '켜짐' : '꺼짐' }
    ];
    out.push({
      label: '원리',
      value: stage === 2 ? '주황 금속이 파란 금속보다 많이 늘어나요. 조금씩 쌓인 힘이 한꺼번에 풀려 원판이 툭 뒤집혀요' : '물이 끓으면 뜨거운 증기가 통로를 지나 원판을 데워요. 원판이 뒤집히며 스위치를 꺼요'
    });
    out.push({ label: '메모', value: '원판과 스위치를 2~3배쯤 크게, 휨은 더 크게 그렸어요. 시간은 아주 짧게 줄였어요' });
    out.push({ label: '메모', value: '물이 없을 때는 가열판의 온도로 전기를 끊는 다른 안전장치가 있어요. 여기에는 그리지 않았어요' });
    out.push({ label: '메모', value: '수증기는 눈에 보이지 않아요. 전류의 방향과 전선도 단순하게 그렸어요. 되풀이할 때마다 찬물로 바꿔요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '빨간 손잡이를 누르면 켜져요. 물이 끓으면 손잡이가 저절로 톡 올라와요.', view: { pos: [0.3, 2.1, 5.0], target: [0.1, 1.28, 0] } },
      { id: 'inside', label: '속 보기', hint: '붉은 증기 점을 따라가 보세요. 증기가 원판을 데우면 노란 전류 점이 멈춰요.', view: { pos: [0.1, 1.75, 4.6], target: [0.1, 1.3, 0] } },
      { id: 'snap', label: '원판과 스위치', hint: '원판이 왼쪽에서 오른쪽으로 툭 뒤집혀요. 식어서 되돌아와도 스위치는 꺼져 있어요.', view: { pos: [0.8, 1.95, 2.17], target: [1.0, 1.68, 0] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.3, 2.1, 5.0], target: [0.1, 1.28, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
