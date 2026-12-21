// screen-fridge 「냉장고의 열 나르기」: 실물 크기(0.7 × 1.75 × 0.72 m) 냉장고를 엑스선처럼 비치는 단면으로 세우고, 냉매 관을 끝까지 이어 보인다.
// 순서(고리): 압축기(눌러 뜨겁게) → 뒤쪽 방열 관 응축기(열을 밖으로, 액체) → 가는 관·팽창 밸브(압력이 떨어져 차갑게) → 안쪽 증발 관(안의 열을 빼앗아 기체) → 다시 압축기.
// 색: 뜨거움 빨강·주황, 차가움 파랑. 파란 화살표 = 안의 열을 빼앗음, 빨간 화살표 = 열을 밖으로 내보냄(열은 사라지지 않고 옮겨질 뿐).
// 문은 열고 닫을 수 있고(열면 안쪽 온도가 올라감), 압축기를 켜고 끌 수 있다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, clamp01, light, smooth } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, focusEarly, head, tail } from './ui';

const FX = -14.8;
const FZ = 9.0;
export const FRIDGE_STATION: [number, number] = [FX, 5.9];
const HW = 0.35;
const HD = 0.36;
const H = 1.78;
const Y0 = 0.07;

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 꺾이는 곳을 둥글게 한 관 경로 */
function roundedPath(pts: THREE.Vector3[], r: number): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cur = pts[0]!.clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const c = pts[i + 1]!;
    const d1 = b.clone().sub(a);
    const d2 = c.clone().sub(b);
    const rr = Math.min(r, d1.length() / 2, d2.length() / 2);
    const p1 = b.clone().addScaledVector(d1.normalize(), -rr);
    const p2 = b.clone().addScaledVector(d2.normalize(), rr);
    if (cur.distanceTo(p1) > 1e-5) path.add(new THREE.LineCurve3(cur, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, b.clone(), p2));
    cur = p2;
  }
  path.add(new THREE.LineCurve3(cur, pts[pts.length - 1]!.clone()));
  return path;
}

const HOT = new THREE.Color(0xff3d2e);
const WARM = new THREE.Color(0xff9a4a);
const COLD = new THREE.Color(0x2f7dff);
const PALE = new THREE.Color(0x9fd0ff);

export function buildFridge(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.fridge;
  const root = new THREE.Group();
  root.position.set(FX, 0, FZ);
  root.rotation.y = Math.PI; // 지역 +z(앞) = 월드 북쪽(복도 쪽)
  c.statics.add(root);
  // 지역 좌표 → 월드(이름표용). 앞(+z)이 북쪽이라 지역 x 는 월드 −x, 지역 z 는 월드 −z
  const WP = (lx: number, ly: number, lz: number): [number, number, number] => [FX - lx, ly, FZ - lz];

  // 몸통: 엑스선처럼 비치는 다섯 면 + 모서리 선 + 받침 틀
  const shellMat = c.P.get('sc:fridgeShell', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xdfe8ee : 0xcfdbe6, transparent: true, opacity: c.bright ? 0.12 : 0.12, roughness: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  const panel = (w: number, h: number, x: number, y: number, z: number, ry: number, rx = 0): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shellMat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.renderOrder = 3;
    root.add(m);
  };
  panel(HD * 2, H, -HW, Y0 + H / 2, 0, Math.PI / 2);
  panel(HD * 2, H, HW, Y0 + H / 2, 0, Math.PI / 2);
  panel(HW * 2, H, 0, Y0 + H / 2, -HD, 0);
  panel(HW * 2, HD * 2, 0, Y0 + H, 0, 0, Math.PI / 2);
  panel(HW * 2, HD * 2, 0, Y0, 0, 0, Math.PI / 2);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(HW * 2, H, HD * 2)), new THREE.LineBasicMaterial({ color: c.bright ? 0x6f7f90 : 0xbfd0e0 }));
  edges.position.set(0, Y0 + H / 2, 0);
  root.add(edges);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, Y0, 10), c.M.caseGrey);
    foot.position.set(sx * (HW - 0.06), Y0 / 2, sz * (HD - 0.06));
    root.add(foot);
  }
  // 안쪽: 칸막이 선반 셋(투명 유리) + 병·상자
  const shelfMat = c.P.get('sc:shelf', () => new THREE.MeshStandardMaterial({ color: 0xbfe0ea, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
  for (const y of [0.52, 0.86, 1.1]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 - 0.06, 0.015, HD * 2 - 0.12), shelfMat);
    s.position.set(0, y, 0.03);
    s.renderOrder = 3;
    root.add(s);
  }
  const bottleM = c.P.get('sc:bottle', () => new THREE.MeshStandardMaterial({ color: 0x7ec8a0, roughness: 0.35, metalness: 0.1 }));
  const boxM = c.P.get('sc:foodBox', () => new THREE.MeshStandardMaterial({ color: 0xe8d29a, roughness: 0.8 }));
  const juiceM = c.P.get('sc:juice', () => new THREE.MeshStandardMaterial({ color: 0xe9743a, roughness: 0.6 }));
  // 음식은 맨 아래 칸 앞쪽에만 둔다(뒤쪽 방열 관·안쪽 증발 관이 앞에서 가리지 않고 보이게)
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), bottleM);
    b.position.set(-0.27 + i * 0.07, Y0 + 0.1, 0.2);
    root.add(b);
  }
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.1), i === 1 ? juiceM : boxM);
    m.position.set(-0.02 + i * 0.12, Y0 + 0.055, 0.2);
    root.add(m);
  }
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.07, 14), boxM);
  bowl.position.set(-0.2, Y0 + 0.035, 0.03);
  root.add(bowl);

  // 냉매 길(지역 좌표). 뒤쪽 바깥 z = −0.40, 안쪽 뒷벽 z = −0.31
  const ZB = -0.4;
  const ZI = -0.31;
  const A: THREE.Vector3[] = [V(0.2, 0.37, -0.2), V(0.2, 0.46, -0.2), V(0.3, 0.46, ZB), V(0.3, 1.0, ZB), V(0.24, 1.0, ZB)];
  // 응축기: 다섯 번 오가는 관(위 → 아래)
  const ys = [1.0, 0.88, 0.76, 0.64, 0.52];
  ys.forEach((y, i) => {
    if (i === 0) A.push(V(-0.24, y, ZB));
    else if (i % 2) A.push(V(-0.24, y, ZB), V(0.24, y, ZB));
    else A.push(V(0.24, y, ZB), V(-0.24, y, ZB));
  });
  // 마지막 줄(왼쪽 끝)에서 가는 관으로
  const aPts = [...A];
  const pathA = roundedPath(aPts, 0.05);
  const bPts = [V(-0.24, 0.52, ZB), V(-0.34, 0.52, ZB), V(-0.34, 1.14, ZB), V(-0.3, 1.14, ZI), V(-0.26, 1.14, ZI)];
  const pathB = roundedPath(bPts, 0.04);
  const cPts: THREE.Vector3[] = [V(-0.26, 1.14, ZI)];
  const ye = [1.14, 1.26, 1.38, 1.5, 1.62];
  ye.forEach((y, i) => {
    if (i === 0) cPts.push(V(0.26, y, ZI));
    else if (i % 2) cPts.push(V(0.26, y, ZI), V(-0.26, y, ZI));
    else cPts.push(V(-0.26, y, ZI), V(0.26, y, ZI));
  });
  // 증발기 마지막 줄은 오른쪽 끝 → 뒷벽을 지나 바깥으로 나와 아래로 내려 압축기로
  cPts.push(V(0.34, 1.64, ZI), V(0.34, 1.64, -0.47), V(0.34, 0.32, -0.47), V(0.24, 0.32, -0.22), V(0.2, 0.3, -0.2));
  const pathC = roundedPath(cPts, 0.05);
  const LA = pathA.getLength();
  const LB = pathB.getLength();
  const LC = pathC.getLength();
  const LT = LA + LB + LC;
  const colorAt = (g: number, out: THREE.Color): THREE.Color => {
    if (g < LA / LT) {
      const t = (g * LT) / LA;
      return out.copy(HOT).lerp(WARM, smooth(0.25, 1, t));
    }
    if (g < (LA + LB) / LT) {
      const t = (g * LT - LA) / LB;
      return out.copy(WARM).lerp(COLD, Math.min(1, t * 2.4));
    }
    const t = (g * LT - LA - LB) / LC;
    return out.copy(COLD).lerp(PALE, smooth(0.7, 1, t));
  };
  const tubeGeo = (p: THREE.CurvePath<THREE.Vector3>, rad: number, g0: number, g1: number): THREE.BufferGeometry => {
    const segs = Math.round(p.getLength() * 120);
    const geo = new THREE.TubeGeometry(p, segs, rad, 8, false);
    const n = geo.attributes.position!.count;
    const col = new Float32Array(n * 3);
    const tmp = new THREE.Color();
    const ring = 9;
    for (let i = 0; i < n; i++) {
      const u = Math.floor(i / ring) / segs;
      colorAt(g0 + (g1 - g0) * u, tmp);
      col.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };
  const pipes = mergeGeometries([tubeGeo(pathA, 0.012, 0, LA / LT), tubeGeo(pathB, 0.0065, LA / LT, (LA + LB) / LT), tubeGeo(pathC, 0.012, (LA + LB) / LT, 1)], false)!;
  const pipeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.0 });
  const pipeMesh = new THREE.Mesh(pipes, pipeMat);
  root.add(pipeMesh);
  // 팽창 밸브(가는 관 가운데의 작은 통)
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 14), c.M.caseSilver);
  valve.position.set(-0.34, 0.82, ZB);
  root.add(valve);
  // 압축기(둥근 통) — 켜지면 떤다(움직임은 따로 둔 묶음)
  // 응축기·증발기 판(뒷받침 얇은 판)
  const plate = c.P.get('sc:coilPlate', () => new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.7, transparent: true, opacity: 0.65, depthWrite: false }));
  const cp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.01), plate);
  cp.position.set(0, 0.76, ZB - 0.02);
  const ep = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.01), plate);
  ep.position.set(0, 1.38, ZI - 0.02);
  root.add(cp, ep);

  light(c, [FX - 1.0, 5.8, FZ - 3.4], [FX, 1.0, FZ], { intensity: 170, angle: 0.45, lens: 'warm', color: 0xffe9cf });
  c.kit.collider.addBox(FX, FZ, HW + 0.12, HD + 0.12);

  // ───────── 움직이는 부분 ─────────
  const dyn = new THREE.Group();
  dyn.position.copy(root.position);
  dyn.rotation.y = root.rotation.y;
  c.kit.root.add(dyn);
  // 안쪽 공기(온도 색)
  const airMat = new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const air = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 - 0.05, 1.5, 0.56), airMat);
  air.position.set(0, 0.88 + Y0, 0.02);
  air.renderOrder = 2;
  dyn.add(air);
  // 문(오른쪽 모서리가 경첩) — 반투명 서리 유리 + 손잡이
  const doorPivot = new THREE.Group();
  doorPivot.position.set(HW, Y0 + 0.03, HD + 0.03);
  dyn.add(doorPivot);
  // 문: 안이 보이게 아주 옅은 유리 한 장 + 테두리 선(두꺼운 상자로 하면 면이 겹쳐 뿌옇게 가린다)
  const doorMat = new THREE.MeshBasicMaterial({ color: 0xe8f2fa, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false });
  const door = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, H - 0.06), doorMat);
  door.position.set(-HW, (H - 0.06) / 2, 0);
  door.renderOrder = 4;
  const doorEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(HW * 2, H - 0.06, 0.04)), new THREE.LineBasicMaterial({ color: c.bright ? 0x7d8fa0 : 0xc4d4e4 }));
  doorEdge.position.copy(door.position);
  doorPivot.add(doorEdge);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.05), c.M.caseSilver);
  handle.position.set(-HW * 2 + 0.07, (H - 0.06) * 0.55, 0.05);
  doorPivot.add(door, handle);
  // 압축기
  const comp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.24, 20), c.M.caseBlack);
  comp.position.set(0.2, 0.19, -0.2);
  dyn.add(comp);
  const compCap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c.M.caseBlack);
  compCap.position.set(0.2, 0.31, -0.2);
  dyn.add(compCap);
  const compGlow = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 6, 28), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0 }));
  compGlow.rotation.x = Math.PI / 2;
  compGlow.position.set(0.2, 0.2, -0.2);
  dyn.add(compGlow);
  // 냉매 알갱이
  const NDOT = 52;
  const dotM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), NDOT);
  dotM.frustumCulled = false;
  for (let i = 0; i < NDOT; i++) dotM.setColorAt(i, new THREE.Color(0xffffff));
  dyn.add(dotM);
  const full = new THREE.CurvePath<THREE.Vector3>();
  for (const p of [pathA, pathB, pathC]) for (const cv of p.curves) full.add(cv);
  // 열 화살표: 파랑(안의 열 → 증발기), 빨강(응축기 → 밖)
  const coneG = new THREE.ConeGeometry(0.04, 0.12, 10);
  coneG.rotateX(-Math.PI / 2); // 끝이 −z(뒤) 쪽
  const blueA = new THREE.InstancedMesh(coneG, new THREE.MeshBasicMaterial({ color: 0x3d9bff, transparent: true, opacity: 0.95 }), 6);
  const redA = new THREE.InstancedMesh(coneG, new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.95 }), 6);
  blueA.frustumCulled = redA.frustumCulled = false;
  dyn.add(blueA, redA);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();

  // 이름표
  tags.push(
    { text: T.tagSize, pos: WP(0, 0.02, 0.9), pitch: 0.55, yaw: Math.PI, color: 0x8a9aa0 },
    { text: T.stage[0]!, pos: WP(-0.95, 0.33, -0.2), yaw: Math.PI, color: 0xff6a4a },
    { text: T.stage[1]!, pos: WP(0.95, 0.8, ZB), yaw: Math.PI, color: 0xff9a4a },
    { text: T.stage[2]!, pos: WP(0.95, 1.0, ZB), yaw: Math.PI, color: 0x9fd0ff },
    { text: T.stage[3]!, pos: WP(-0.95, 1.62, ZI), yaw: Math.PI, color: 0x4aa8ff },
    { text: T.tagHeatIn, pos: WP(-0.88, 1.38, 0.2), yaw: Math.PI, color: 0x4aa8ff },
    { text: T.tagHeatOut, pos: WP(0.88, 0.62, -0.62), yaw: Math.PI, color: 0xff6a4a }
  );

  // ───────── 상태 ─────────
  let compOn = true;
  let doorOpen = false;
  let doorA = 0;
  let temp = 0.2;
  let flowK = 1;
  let phase = 0;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mTemp: { set(k: number, text?: string): void } | null = null;
  let mFlow: { set(k: number, text?: string): void } | null = null;
  let compBtn: HTMLButtonElement | null = null;
  let doorBtn: HTMLButtonElement | null = null;
  const demo = new Demo();
  const refresh = (): void => {
    mTemp?.set(temp, temp < 0.4 ? T.inLow : temp < 0.7 ? T.inMid : T.inHigh);
    mFlow?.set(compOn ? 1 : 0, compOn ? T.flowOn : T.flowOff);
    if (compBtn) compBtn.textContent = compOn ? T.compOff : T.compOn;
    if (doorBtn) doorBtn.textContent = doorOpen ? T.doorClose : T.doorOpen;
    if (!compOn) card?.set('Ⅱ', T.cardOff[0]!, T.cardOff[1]);
    else if (doorOpen) card?.set('⇢', T.cardDoor[0]!, T.cardDoor[1]);
    else card?.set('⇄', T.cardOn[0]!, T.cardOn[1]);
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      compBtn = x.panel.button(compOn ? T.compOff : T.compOn, () => (demo.stop(), (compOn = !compOn), refresh()), true);
      doorBtn = x.panel.button(doorOpen ? T.doorClose : T.doorOpen, () => (demo.stop(), (doorOpen = !doorOpen), refresh()));
      // 시범 보기: 압축기 끔(냉매가 멈춤) → 켬(①→⑤ 한 바퀴, 안에서 열을 빼앗고 뒤에서 내보냄) → 문 열기(온도가 오름) → 닫기
      demoButton(x, () =>
        demo.start([
          [0, () => ((doorOpen = false), (compOn = false), refresh())],
          [2.2, () => ((compOn = true), refresh())],
          [9.0, () => ((doorOpen = true), refresh())],
          [14.0, () => ((doorOpen = false), refresh())]
        ])
      );
      x.panel.text(T.stage, 'mk-exp-note');
      mTemp = x.panel.meter(T.meterIn);
      mFlow = x.panel.meter(T.meterFlow);
      card = x.panel.card();
      tail(x, T);
      refresh();
      focusEarly(x, { pos: [FX + 0.25, 1.95, FZ - 4.3], target: [FX - 0.5, 0.95, FZ] }, [FX, 1.0, FZ]);
      x.setOrbitLimits(1.8, 6.5);
    },
    update() {},
    exit() {
      demo.stop();
      card = mTemp = mFlow = null;
      compBtn = doorBtn = null;
    }
  };
  c.kit.station({ id: 'screen-fridge', title: T.title, pos: FRIDGE_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.3, desc: T.desc, experience: exp });

  const tmpC = new THREE.Color();
  let tt = 0;
  return {
    update(dt) {
      tt += dt;
      demo.update(dt);
      doorA += ((doorOpen ? 1.75 : 0) - doorA) * Math.min(1, dt * 4);
      doorPivot.rotation.y = doorA;
      // 온도: 문이 열리면 오르고, 압축기가 돌면 내려간다
      temp = clamp01(temp + dt * ((doorOpen ? 0.1 : 0.004) - (compOn ? (doorOpen ? 0.025 : 0.05) : 0)));
      flowK += ((compOn ? 1 : 0) - flowK) * Math.min(1, dt * 3);
      refresh();
      airMat.color.setRGB(0.29 + 0.71 * temp, 0.66 - 0.18 * temp, 1 - 0.7 * temp);
      airMat.opacity = 0.07 + 0.09 * temp;
      // 압축기 떨림·열기
      comp.position.x = 0.2 + (compOn ? Math.sin(tt * 60) * 0.0018 : 0);
      (compGlow.material as THREE.MeshBasicMaterial).opacity = 0.55 * flowK * (0.7 + 0.3 * Math.sin(tt * 5));
      // 냉매 알갱이
      phase = (phase + dt * 0.1 * flowK) % 1;
      for (let i = 0; i < NDOT; i++) {
        const u = (i / NDOT + phase) % 1;
        full.getPointAt(u, pos);
        m4.makeTranslation(pos.x, pos.y, pos.z);
        dotM.setMatrixAt(i, m4);
        dotM.setColorAt(i, colorAt(u, tmpC));
      }
      dotM.instanceMatrix.needsUpdate = true;
      dotM.instanceColor!.needsUpdate = true;
      // 열 화살표(압축기가 돌 때만 커진다)
      const pulse = 0.5 + 0.5 * Math.sin(tt * 3);
      for (let i = 0; i < 6; i++) {
        const k = flowK * (0.55 + 0.45 * Math.sin(tt * 3 - i * 0.5));
        const gx = -0.22 + (i % 3) * 0.22;
        const gy = 1.28 + Math.floor(i / 3) * 0.28;
        // 파랑: 안쪽 공기에서 증발기로(−z 쪽으로 다가간다)
        const bz = 0.12 - 0.12 * pulse * flowK;
        sc.setScalar(Math.max(0.01, k * (doorOpen ? 0.7 : 1)));
        m4.compose(pos.set(gx, gy, bz), q, sc);
        blueA.setMatrixAt(i, m4);
        // 빨강: 응축기에서 뒤쪽 밖으로
        const rz = ZB - 0.18 - 0.12 * pulse * flowK;
        sc.setScalar(Math.max(0.01, k * (1 + 0.3 * (doorOpen ? 1 : 0))));
        m4.compose(pos.set(gx, 0.58 + Math.floor(i / 3) * 0.3, rz), q, sc);
        redA.setMatrixAt(i, m4);
      }
      blueA.instanceMatrix.needsUpdate = redA.instanceMatrix.needsUpdate = true;
    }
  };
}
