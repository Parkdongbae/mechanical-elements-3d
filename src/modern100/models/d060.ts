// 060 여섯 관절 로봇 팔 — 허리(y)·어깨(z)·팔꿈치(z)가 손목 중심 O 의 자리를 정하고, 세 축이 O 에서 만나는 손목(x·z·x)이 도구의 방향을 맞춘다.
// 설계표 docs/modern100-sheets/060.md · 식은 kit/k060.ts(역계산은 닫힌 식, 0단계는 매 순간 새로 풀어 각을 보간하지 않는다).
// 그룹의 겹침: root(바닥 축) → f1(R_y q1) → f2(어깨, R_z q2) → f3(팔꿈치, R_z q3) → f4(원점 O, R_x q4) → f5(R_z q5) → f6(R_x q6).
// 크기: 어떤 제품의 치수도 아닌 설명 모형이다. 모터·감속기·전선과 작업 장치는 생략했다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, merge, mesh, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k060';

const DEG = K.DEG;
const SKY = 0x1ba6d8;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 부품 면 위의 보이지 않는 작은 삼각형(지시선이 닿는 자리, 부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** 깊이 검사를 끄고 나중에 그리는 표시(위치 점·축선·방향 화살표) */
function overlay(m: THREE.Mesh, order: number): void {
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = order;
  m.frustumCulled = false;
  m.layers.set(1);
  m.userData.noAO = true;
}
function overlayMat(color: number, intensity: number): THREE.MeshStandardMaterial {
  const mt = glow(color, intensity);
  mt.depthTest = false;
  mt.depthWrite = false;
  return mt;
}

export default function buildD060(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 3.2));

  // ───────────── 재질(부품마다 따로) ─────────────
  const mats = [paint(0x2f7fd8), paint(0x5b9be0), paint(0x8cc1f5), paint(0xf08c1e), paint(0xf2b54a), paint(0xd96f52)];
  const matBase = paint(0x536b7e);
  const matTool = paint(0x2c4457);
  const matTable = paint(0x7f9cae);
  const matLine = paint(SKY);

  // ───────────── 그룹의 겹침 ─────────────
  const root = named(new THREE.Group(), 'robotRoot');
  g.add(root);
  const f1 = named(new THREE.Group(), 'f1');
  root.add(f1);
  const f2 = named(new THREE.Group(), 'f2');
  f2.position.set(K.SX, K.SY, 0);
  f1.add(f2);
  const f3 = named(new THREE.Group(), 'f3');
  f3.position.set(K.A, 0, 0);
  f2.add(f3);
  const f4 = named(new THREE.Group(), 'f4');
  f4.position.set(K.B, 0, 0);
  f3.add(f4);
  const f5 = named(new THREE.Group(), 'f5');
  f4.add(f5);
  const f6 = named(new THREE.Group(), 'f6');
  f5.add(f6);

  // ───────────── 부품 ─────────────
  root.add(named(mesh(cylGeo('y', 0.4, 0.18, 0.32, 0, 0, 48), matBase), 'base'));
  f1.add(
    named(
      mesh(
        merge([cylGeo('y', 0.34, 0.32, 0.48, 0, 0, 48), boxGeo(-0.01, 0.33, 0.48, 0.82, -0.14, 0.14), cylGeo('z', 0.17, -0.14, 0.16, K.SX, K.SY, 40)]),
        mats[0]!
      ),
      'waist'
    )
  );
  {
    const ug = extrude(stadiumShape(0, 0, K.A, 0, 0.13), 0.14, 0, 24);
    ug.translate(0, 0, 0.23); // z 0.16~0.30
    f2.add(named(mesh(ug, mats[1]!), 'upperArm'));
  }
  f3.add(named(mesh(merge([cylGeo('z', 0.15, -0.14, 0.16, 0, 0, 40), cylGeo('x', 0.11, 0, 0.45, 0, 0, 32)]), mats[2]!), 'elbow'));
  f4.add(
    named(
      mesh(
        merge([
          cylGeo('x', 0.11, -0.55, -0.29, 0, 0, 32),
          boxGeo(-0.38, -0.28, -0.075, 0.075, -0.12, 0.12),
          boxGeo(-0.29, 0, -0.075, 0.075, 0.08, 0.12),
          boxGeo(-0.29, 0, -0.075, 0.075, -0.12, -0.08)
        ]),
        mats[3]!
      ),
      'wristTwist'
    )
  );
  f5.add(named(mesh(merge([cylGeo('z', 0.07, -0.08, 0.08, 0, 0, 32), cylGeo('x', 0.06, 0, 0.16, 0, 0, 24)]), mats[4]!), 'wristBend'));
  f6.add(named(mesh(cylGeo('x', 0.085, 0.16, 0.21, 0, 0, 32), mats[5]!), 'toolFlange'));
  f6.add(
    named(
      mesh(merge([cylGeo('x', 0.04, 0.21, 0.36, 0, 0, 24), cylGeo('x', 0.022, 0.36, 0.5, 0, 0, 24, 0), boxGeo(0.21, 0.31, 0.03, 0.15, -0.025, 0.025)]), matTool),
      'tool'
    )
  );

  // 0단계의 작업대와 따라갈 선(바닥 축과 무관한 세계 자리)
  const table = named(new THREE.Group(), 'tableGroup');
  g.add(table);
  table.add(
    named(
      mesh(
        merge([
          boxGeo(-0.2, 1.0, 0.5, 0.55, 0.16, 0.64),
          cylGeo('y', 0.035, 0.18, 0.5, -0.12, 0.23, 20),
          cylGeo('y', 0.035, 0.18, 0.5, 0.92, 0.23, 20),
          cylGeo('y', 0.035, 0.18, 0.5, -0.12, 0.57, 20),
          cylGeo('y', 0.035, 0.18, 0.5, 0.92, 0.57, 20)
        ]),
        matTable
      ),
      'workTable'
    )
  );
  {
    const lg = mesh(boxGeo(0, 0.8, 0.55, 0.553, 0.388, 0.412), matLine);
    lg.castShadow = false;
    table.add(named(lg, 'guideLine'));
  }

  // ───────────── 위치의 표시: 손목 중심 O(노랑)와 도구 끝(빨강) ─────────────
  {
    const yo = named(mesh(new THREE.SphereGeometry(0.03, 20, 14), overlayMat(0xf2d348, 1)), 'wristCenterDot');
    overlay(yo, 8);
    setMM(yo, { kind: 'arrow' });
    f4.add(yo);
    const rp = named(mesh(new THREE.SphereGeometry(0.016, 16, 12), overlayMat(0xe03a2e, 1)), 'toolEndDot');
    overlay(rp, 8);
    setMM(rp, { kind: 'arrow' });
    rp.position.set(K.LT, 0, 0);
    f6.add(rp);
  }

  // ───────────── 도구가 향하는 방향(힘이 아니다): f6 의 (0.02, 0, 0.20)에서 +x 로 0.36 ─────────────
  const dirArrow = named(new THREE.Group(), 'toolDirection');
  const dirV = new THREE.Vector3();
  {
    const mt = overlayMat(SKY, 0.9);
    const sg = new THREE.CylinderGeometry(0.014, 0.014, 0.22, 12);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(0.11, 0, 0);
    // 원뿔이면 카메라 반대쪽을 향해 원판처럼 보인다 → 납작한 세모(넓은 면은 아래에서 카메라 쪽으로 돌린다)
    const hg = new THREE.ConeGeometry(0.07, 0.14, 24);
    hg.rotateZ(-Math.PI / 2);
    hg.scale(1, 1, 0.1);
    hg.translate(0.29, 0, 0);
    const sh = mesh(sg, mt);
    const hd = mesh(hg, mt);
    overlay(sh, 8);
    overlay(hd, 8);
    dirArrow.add(sh, hd);
    dirArrow.layers.set(1);
    dirArrow.userData.noAO = true;
    setMM(dirArrow, { kind: 'arrow' });
    dirArrow.position.set(0.02, 0, 0.2);
    f6.add(dirArrow);
  }

  // ───────────── 2단계의 세 축(보이지 않는 tip 은 선의 형제로 둔다) ─────────────
  const axisHolders: THREE.Group[] = [];
  const makeAxis = (parent: THREE.Object3D, atX: number, color: number, axis: 'x' | 'z', a0: number, a1: number, nm: string, tipX: number, tipZ: number): void => {
    const h = named(new THREE.Group(), nm + 'Holder');
    h.position.set(atX, 0, 0);
    const ln = named(mesh(cylGeo(axis, 0.007, a0, a1, 0, 0, 10), overlayMat(color, 0.9)), nm);
    overlay(ln, 7);
    setMM(ln, { kind: 'arrow' });
    h.add(ln);
    tip(h, nm + 'Tip', tipX, 0, tipZ);
    parent.add(h);
    axisHolders.push(h);
  };
  makeAxis(f3, K.B, 0xf08c1e, 'x', -0.62, 0.3, 'axis4', -0.55, 0);
  makeAxis(f4, 0, 0x2fae5a, 'z', -0.4, 0.4, 'axis5', 0, -0.4);
  makeAxis(f5, 0, 0xd96f52, 'x', -0.34, 0.62, 'axis6', -0.34, 0);

  // ═════════════ 지시선이 닿는 자리 ═════════════
  tip(root, 'tipBase', -0.2, 0.25, 0.347);
  tip(f2, 'tipUpper', 0.55, 0, 0.301);
  tip(f3, 'tipFore', 0.4, 0.06, 0.0925);
  tip(f4, 'tipO', 0, 0, 0);
  tip(f6, 'tipTool', 0.26, 0.1505, 0);
  tip(f6, 'tipP', K.LT, 0, 0);
  tip(table, 'tipLine', 0.4, 0.554, 0.4);
  tip(root, 'tipWaist', -0.05, 0.4, 0.337);
  tip(f2, 'tipShoulder', 0, 0, 0.301);
  tip(f2, 'tipElbowJoint', K.A, 0, 0.301);
  tip(f4, 'tipWrist1', -0.4, 0, 0.111);

  // ═════════════ 상태 ═════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { twist: 0, bend: -60, roll: 0 };
  const ctl = { twist: CTL0.twist, bend: CTL0.bend, roll: CTL0.roll };
  /** 지금 손목에 쓰는 조작 값(자동으로 돌아가는 동안에는 마지막 조작 값을 붙들어 두고 섞임만 줄인다) */
  const cur = { twist: CTL0.twist, bend: CTL0.bend, roll: CTL0.roll };
  const q = [0, 0, 0, 0, 0, 0];
  const qm = [0, 0, 0, 0, 0, 0];
  /** 조작과 자동 사이를 0.4초에 걸쳐 잇는 섞임(0 = 자동, 1 = 조작). 벽시계로 세어 정지 중에도 이어진다 */
  const TRANS = 0.4;
  let bl = 0;
  let blLast = 0;
  let everUpdated = false;
  let raf = 0;
  const nowMs = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const stepBlend = (): boolean => {
    const t = nowMs();
    const d = Math.min(Math.max((t - blLast) / 1000, 0), 0.1) / TRANS;
    blLast = t;
    const bt = manual ? 1 : 0;
    bl = bl < bt ? Math.min(bt, bl + d) : Math.max(bt, bl - d);
    if (!manual && bl === 0) {
      cur.twist = ctl.twist;
      cur.bend = ctl.bend;
      cur.roll = ctl.roll;
    }
    return bl !== bt;
  };
  const drive = (): void => {
    if (raf !== 0 || typeof requestAnimationFrame !== 'function') return;
    const f = (): void => {
      raf = 0;
      const more = stepBlend();
      apply();
      if (more) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  };
  const fkNow = K.newFk();
  const fkRef = K.newFk();
  const pathNow = K.newPath();
  const qRef = K.H_DEG.map((x) => x * DEG);
  K.fk(qRef, K.BASE1, fkRef);
  let dev = 0;
  let oMoved = 0;
  let tMoved = 0;
  let dirDiff = 0;
  let dirFromR0 = 0;
  let active = -1;

  const views = [
    { pos: [0.3, 2.1, 3.65] as [number, number, number], target: [-0.05, 1.12, 0] as [number, number, number] },
    { pos: [0.35, 1.95, 3.85] as [number, number, number], target: [-0.2, 1.22, 0] as [number, number, number] },
    // 설계표는 [1.15, 2.6, 2.5]. 손목과 도구가 화면 폭의 38% 라 같은 방향으로 22% 다가갔다(이름표가 잘리지 않는 만큼)
    { pos: [1.0, 2.4, 1.95] as [number, number, number], target: [0.5, 1.68, 0] as [number, number, number] }
  ];

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void): void => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.setScalar(k);
    tagRoot.add(w);
    labs.push({ w, stage: st, place });
  };
  const vW = new THREE.Vector3();
  /** 그룹 obj 의 로컬 점 + 세계 방향 차이 → g 안의 자리 */
  const near =
    (obj: THREE.Object3D, lx: number, ly: number, lz: number, ox: number, oy: number, oz: number) =>
    (w: THREE.Group): void => {
      vW.set(lx, ly, lz);
      obj.localToWorld(vW);
      g.worldToLocal(vW);
      w.position.set(vW.x + ox, vW.y + oy, vW.z + oz);
    };
  const at =
    (x: number, y: number, z: number) =>
    (w: THREE.Group): void => {
      w.position.set(x, y, z);
    };

  // 0단계
  addLab(0, '고정 받침', 0.66, 'tipBase', at(-1.4, 0.42, 0.2));
  addLab(0, '위 팔', 0.66, 'tipUpper', near(f2, 0.55, 0, 0.3, -0.42, 0.1, 0));
  addLab(0, '앞쪽 팔', 0.66, 'tipFore', near(f3, 0.35, 0, 0, 0.2, 0.36, 0));
  addLab(0, '손목 중심', 0.62, 'tipO', near(f4, 0, 0, 0, 0.5, 0.22, 0));
  addLab(0, '손끝 도구', 0.66, 'tipTool', near(f6, K.LT, 0, 0, 0.5, 0.14, 0.1));
  addLab(0, '따라갈 선', 0.66, 'tipLine', at(0.4, 0.42, 0.75));
  addLab(0, '도구가 향하는 방향', 0.55, null, near(f6, 0.38, 0, 0.2, -0.4, 0.02, 0));
  // 1단계
  addLab(1, '1번 허리 관절', 0.6, 'tipWaist', at(-1.12, 0.45, 0.2));
  addLab(1, '2번 어깨 관절', 0.6, 'tipShoulder', near(f2, 0, 0, 0.3, -0.62, 0.14, 0));
  addLab(1, '3번 팔꿈치 관절', 0.6, 'tipElbowJoint', near(f3, 0, 0, 0.3, -0.1, 0.32, 0));
  addLab(1, '손목 관절 셋', 0.6, 'tipWrist1', near(f4, -0.35, 0, 0, 0.22, 0.4, 0));
  addLab(1, '손목 중심', 0.6, 'tipO', near(f4, 0, 0, 0, 0.5, 0.1, 0));
  addLab(1, '도구 끝', 0.6, 'tipP', near(f6, K.LT, 0, 0, 0.12, -0.22, 0));
  // 2단계
  addLab(2, '4번 축', 0.46, 'axis4Tip', at(-0.25, 1.62, 0));
  addLab(2, '5번 축', 0.46, 'axis5Tip', near(f5, 0, 0, -0.46, 0.22, 0.06, 0));
  addLab(2, '6번 축', 0.46, 'axis6Tip', near(f6, -0.36, 0, 0, -0.12, 0, 0));
  addLab(2, '손목 중심', 0.46, 'tipO', at(0.3, 2.35, 0));
  addLab(2, '도구 끝', 0.46, 'tipP', near(f6, 0.7, 0, 0, 0, 0, 0));

  // ───────────── 그리기 ─────────────
  const apply = (): void => {
    const base = stage === 0 ? K.BASE0 : K.BASE1;
    if (stage === 0) K.pose0(tm, q, pathNow);
    else if (stage === 1) K.pose1(tm, q);
    else K.pose2(tm, q);
    if (bl > 0) {
      // 조작: 손목 세 관절(4·5·6번)의 각을 직접 정한다. 앞의 세 관절은 그 단계의 자동 움직임을 그대로 따른다
      K.poseManual(cur.twist, cur.bend, qm, cur.roll);
      for (let i = 3; i < 6; i++) q[i] = q[i]! + (qm[i]! - q[i]!) * bl;
    }
    root.position.set(base[0], 0, base[1]);
    f1.rotation.y = q[0]!;
    f2.rotation.z = q[1]!;
    f3.rotation.z = q[2]!;
    f4.rotation.x = q[3]!;
    f5.rotation.z = q[4]!;
    f6.rotation.x = q[5]!;
    K.fk(q, base, fkNow);

    table.visible = stage === 0;
    dirArrow.visible = stage === 0;
    if (stage === 0) {
      // 화살표의 넓은 면이 0단계 카메라를 향하게 제 축 둘레로 돌린다(0단계에서는 도구의 방향이 늘 같다)
      f6.updateWorldMatrix(true, false);
      dirV.set(...views[0]!.pos);
      f6.worldToLocal(dirV).sub(dirArrow.position);
      dirArrow.rotation.x = Math.atan2(-dirV.y, dirV.z);
    }
    for (const h of axisHolders) h.visible = stage === 2;

    // 선에서 벗어난 거리(모형): 선을 따르는 동안 도구 끝과 선의 거리
    dev = Math.hypot(fkNow.py - K.TOOL_Y, fkNow.pz - K.LINE_A[2]);
    oMoved = Math.hypot(fkNow.ox - fkRef.ox, fkNow.oy - fkRef.oy, fkNow.oz - fkRef.oz);
    tMoved = Math.hypot(fkNow.px - fkRef.px, fkNow.py - fkRef.py, fkNow.pz - fkRef.pz);
    dirDiff = Math.hypot(fkNow.R[0]! - fkRef.R[0]!, fkNow.R[3]! - fkRef.R[3]!, fkNow.R[6]! - fkRef.R[6]!);
    dirFromR0 = Math.acos(K.clamp(fkNow.R[0]! * K.R0[0]! + fkNow.R[3]! * K.R0[3]! + fkNow.R[6]! * K.R0[6]!, -1, 1));
    active = stage === 1 ? K.activeJoint(tm) : -1;
    // 손목 세 관절은 조작한 값이면 그 관절이 「움직이는 중」이 아니다
    if (manual && active >= 3) active = -1;
    for (let i = 0; i < 6; i++) mats[i]!.emissive.setHex(i === active ? 0x444444 : 0x000000);

    g.updateMatrixWorld(true);
    for (const l of labs) {
      const on = l.stage === stage;
      l.w.visible = on;
      if (on) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const deg = (x: number): string => `${Math.round(x / DEG) + 0}°`;
  const JOINT = ['1번 허리', '2번 어깨', '3번 팔꿈치', '4번 비틀기', '5번 굽히기', '6번 도구 돌리기'];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = K.mod(tm, K.PERIOD);
    if (stage === 0) {
      out.push({ label: '지금 하는 일', value: c < 1.5 ? '선 위로 다가감' : c < 6 ? '선을 따라감' : c < 7.6 ? '도구를 올림' : '위로 돌아옴' });
      out.push({ label: '도구 방향의 변화', value: manual ? deg(dirFromR0) : '0°' });
      if (c >= 1.5 && c < 6) out.push({ label: '선에서 벗어난 거리(모형)', value: dev < 1e-4 ? '0' : dev.toFixed(4) });
    } else if (stage === 1) {
      if (manual) {
        // 손목 세 관절(4~6번)은 조작한 값이고, 앞의 세 관절만 자동으로 움직인다. 말은 실제 자세의 수치로 정한다
        out.push({ label: '지금 움직이는 관절', value: active < 0 ? '손목 셋은 조작한 값' : JOINT[active]! });
        out.push({ label: '손목 중심', value: oMoved > 1e-4 ? '움직임' : '그대로' });
        out.push({ label: '도구 끝의 자리', value: tMoved > 1e-4 ? '움직임' : '그대로' });
        out.push({ label: '도구의 방향', value: dirDiff > 1e-3 ? '바뀜' : Math.abs(q[5]!) > 1e-3 ? '제 축 둘레로 돎' : '그대로' });
      } else {
        out.push({ label: '지금 움직이는 관절', value: active < 0 ? '잠깐 멈춤' : JOINT[active]! });
        out.push({ label: '손목 중심', value: active >= 0 && active <= 2 ? '움직임' : '그대로' });
        out.push({ label: '도구 끝의 자리', value: active >= 0 && active <= 4 ? '움직임' : '그대로' });
        out.push({ label: '도구의 방향', value: active < 0 ? '그대로' : active <= 4 ? '바뀜' : '제 축 둘레로 돎' });
      }
    } else {
      out.push({ label: '4번 관절의 각', value: deg(q[3]!) });
      out.push({ label: '5번 관절의 각', value: deg(q[4]!) });
      out.push({ label: '손목 중심이 움직인 거리', value: oMoved < 1e-4 ? '0' : oMoved.toFixed(3) });
      out.push({ label: '4번 축과 6번 축', value: Math.abs(q[4]!) < DEG ? '한 줄(특이 자세)' : '한 줄이 아님' });
    }
    if (manual) {
      out.push({ label: '조작 중', value: `손목 셋의 각: 4번 ${Math.round(ctl.twist)}° · 5번 ${Math.round(ctl.bend)}° · 6번 ${Math.round(ctl.roll)}°. 앞의 세 관절은 자동으로 움직여요.` });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '로봇은 도구 끝과 방향에서 손목 중심의 자리를 먼저 구해요. 앞의 세 관절로 그 자리를 맞추고, 손목의 세 관절로 도구의 방향을 맞춰요. 이 계산을 길의 여러 곳에서 되풀이해요.'
          : stage === 1
            ? '앞의 세 관절을 움직이면 손목 중심이 움직이고 도구의 방향도 달라질 수 있어요. 뒤의 셋만 움직이면 손목 중심은 그대로예요. 하지만 4번과 5번을 움직이면 도구 끝의 자리도 바뀌어요.'
            : '손목의 세 축이 한 점에서 만나서, 손목만 움직이면 손목 중심은 그대로예요. 5번이 0°가 되면 4번과 6번 축이 같은 선에 놓여 서로 같은 방향의 회전을 만들어요.'
    });
    out.push({ label: '메모', value: '작업 중인 로봇의 안전 울타리 안에 들어가지 마세요. 멈춘 것처럼 보여도 갑자기 움직여 크게 다칠 수 있어요.' });
    out.push({
      label: '메모',
      value: '팔의 길이와 관절의 범위를 넘거나, 물체가 막거나, 특이 자세에 가까우면 원하는 곳으로 가기 어려울 수 있어요. 손목의 세 축이 한 점에서 만나지 않는 로봇도 있어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '도구는 선 위로 조금 떨어져 지나가요. 용접이나 칠하는 장치는 생략했어요.'
          : stage === 1
            ? '밝아진 부품에 이어진 뒤쪽 부품도 함께 움직여요. 6번 관절이 돌면 도구 옆의 손잡이 모양을 보세요.'
            : '특이 자세에서도 관절을 하나씩 움직일 수는 있어요. 하지만 도구를 정한 길로 움직이려면 관절이 아주 빨리 돌아야 할 때가 있어요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'follow', label: '선 따라가기', hint: '도구 끝은 선을 따라가고 하늘색 방향 화살표는 그대로예요. 여섯 관절이 함께 움직여요.', view: views[0]! },
      { id: 'joints', label: '관절 하나씩', hint: '밝아진 부품을 보세요. 손목 관절이 움직일 때 노란 손목 중심과 빨간 도구 끝은 어떻게 달라지나요?', view: views[1]! },
      { id: 'wrist', label: '손목의 세 축', hint: '손목의 세 축은 노란 점에서 만나요. 5번을 0°로 하면 4번과 6번 축이 한 줄이 돼요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'twist', label: '4번 관절로 앞쪽 팔 둘레에서 돌리기', min: K.TWIST_RANGE[0], max: K.TWIST_RANGE[1], step: 10, value: CTL0.twist, unit: '°' },
      { id: 'bend', label: '5번 관절로 도구 굽히기', min: K.BEND_RANGE[0], max: K.BEND_RANGE[1], step: 5, value: CTL0.bend, unit: '°' },
      { id: 'roll', label: '6번 관절로 도구 돌리기', min: K.ROLL_RANGE[0], max: K.ROLL_RANGE[1], step: 10, value: CTL0.roll, unit: '°' }
    ],
    presets: [
      { label: '처음', values: { twist: 0, bend: -60, roll: 0 } },
      { label: '비틀기', values: { twist: 60, bend: -60, roll: 0 } },
      { label: '한 줄로 펴기', values: { twist: 0, bend: 0, roll: 0 } },
      { label: '도구 돌리기', values: { twist: 0, bend: -60, roll: 90 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'twist' && id !== 'bend' && id !== 'roll') return;
      if (!Number.isFinite(v)) return;
      if (!manual) {
        // 자동에서 조작으로: 처음 보이는 자세에서 0.4초에 걸쳐 잇는다(아직 한 번도 움직인 적 없으면 바로)
        manual = true;
        blLast = nowMs();
        if (!everUpdated) bl = 1;
        cur.twist = ctl.twist;
        cur.bend = ctl.bend;
        cur.roll = ctl.roll;
      }
      const r = id === 'twist' ? K.TWIST_RANGE : id === 'bend' ? K.BEND_RANGE : K.ROLL_RANGE;
      ctl[id] = Math.min(r[1], Math.max(r[0], v));
      cur[id] = ctl[id];
      drive();
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blLast = nowMs();
      ctl.twist = CTL0.twist;
      ctl.bend = CTL0.bend;
      ctl.roll = CTL0.roll;
      drive();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      everUpdated = true;
      tm += dt * speed;
      stepBlend();
      apply();
    },
    view: views[0]!,
    dispose(): void {
      if (raf !== 0 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
