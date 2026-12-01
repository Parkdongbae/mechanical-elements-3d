// 088 관을 눌러 짜는 펌프 — 롤러 셋이 말랑한 관을 둥근 벽에 눌러 막은 채 돌며 앞쪽 액체를 밀고, 지나간 관은 스스로 펴져 새 액체가 들어온다.
// 설계표 docs/modern100-sheets/088.md · 식(롤러가 막는 조건·눌린 관의 모양·부피 번호로 정하는 점의 자리)은 kit/k088.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 12 초, 바퀴는 6초에 한 바퀴, 조작 없음).
// 좌표: 바퀴 중심 (0, 1.85). 1·2단계는 z = 0 앞쪽을 잘랐다(잘린 면은 벽·통에만 살구색, 관의 잘린 벽은 청록).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k088';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const CY = K.CY;
const DEG = K.DEG;
/** 바퀴 중심에서 각 ψ(왼쪽 0°, 위 90°, 시계 방향 +), 반지름 r 인 점 */
const ptX = (psi: number, r: number): number => -r * Math.cos(psi);
const ptY = (psi: number, r: number): number => CY + r * Math.sin(psi);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** +y 방향 화살표(밑 0, 끝 len). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number, len: number, glowK = 0.9): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, glowK);
  m.depthTest = false;
  m.depthWrite = false;
  const sl = Math.max(0.01, len - 0.08);
  const sg = new THREE.CylinderGeometry(0.015, 0.015, sl, 12);
  sg.translate(0, sl / 2, 0);
  const hg = new THREE.ConeGeometry(0.04, 0.08, 16);
  hg.translate(0, len - 0.04, 0);
  for (const geo of [sg, hg]) {
    const me = mesh(geo, m);
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 받침 벽의 단면: 아래가 열린 ∩ 모양(안쪽 반지름 1.10, 바깥쪽 1.24, 곧은 선은 y 0.95 까지) */
function racewayShape(): THREE.Shape {
  const pts: V2[] = [];
  const N = 180;
  pts.push([1.24, 0.95]);
  for (let i = 0; i <= N; i++) {
    const a = (Math.PI * i) / N;
    pts.push([1.24 * Math.cos(a), CY + 1.24 * Math.sin(a)]);
  }
  pts.push([-1.24, 0.95], [-1.1, 0.95]);
  for (let i = 0; i <= N; i++) {
    const a = Math.PI - (Math.PI * i) / N;
    pts.push([1.1 * Math.cos(a), CY + 1.1 * Math.sin(a)]);
  }
  pts.push([1.1, 0.95]);
  return shapeFrom(pts);
}
/** 앞뒤(z)로 a~b 만큼 압출 */
function racewayGeo(z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(racewayShape(), z1 - z0, 0, 48);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 바퀴: 가운데 판 r .22 + 중심에서 r .82 까지 폭 .20 의 팔 셋(끝은 반지름 .10 으로 둥글게)을 한 모양으로 */
function rotorShape(): THREE.Shape {
  const r0 = 0.22;
  const aw = 0.1;
  const ra = K.AR;
  const sd = Math.sqrt(r0 * r0 - aw * aw);
  const dA = Math.asin(aw / r0);
  // 롤러 k 의 로컬 방향각 = π − 120°k → 반시계 차례: −60°, 60°, 180°
  const dirs = [-60 * DEG, 60 * DEG, 180 * DEG];
  const pts: V2[] = [];
  for (let n = 0; n < 3; n++) {
    const f = dirs[n]!;
    const nx = n === 2 ? dirs[0]! + 2 * Math.PI : dirs[(n + 1) % 3]!;
    const ux = Math.cos(f);
    const uy = Math.sin(f);
    const vx = -uy;
    const vy = ux;
    pts.push([sd * ux - aw * vx, sd * uy - aw * vy]);
    pts.push([ra * ux - aw * vx, ra * uy - aw * vy]);
    const M = 14;
    for (let i = 1; i < M; i++) {
      const a = f - Math.PI / 2 + (Math.PI * i) / M;
      pts.push([ra * ux + aw * Math.cos(a), ra * uy + aw * Math.sin(a)]);
    }
    pts.push([ra * ux + aw * vx, ra * uy + aw * vy]);
    pts.push([sd * ux + aw * vx, sd * uy + aw * vy]);
    const a0 = f + dA;
    const a1 = nx - dA;
    const S = 10;
    for (let i = 1; i < S; i++) {
      const a = a0 + ((a1 - a0) * i) / S;
      pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]);
    }
  }
  return shapeFrom(pts);
}
/** 롤러 k 의 중심(바퀴 로컬): (−a cos θ, a sin θ), θ = 120°k */
const rollerLocal = (k: number): [number, number] => [-K.AR * Math.cos(120 * DEG * k), K.AR * Math.sin(120 * DEG * k)];

export default function buildD088(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.8));

  // ───────────── 재질 ─────────────
  const matWall = paint(0x718997);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matTank = paint(0x91a7b1);
  const matPlate = paint(0xb7c7d0);
  const matMotor = paint(0x43545f);
  const matRotor = paint(0x53666f);
  const matRollerA = paint(0xf08c1e);
  const matRollerB = paint(0xf2c94c);
  const matLiquid = paint(0xb9dbea, { roughness: 0.3 });
  const matTubeOut = paint(0xe6edf0, { roughness: 0.5 });
  const matTubeIn = paint(0xc5e5ee, { roughness: 0.5 });
  const matTubeCut = paint(0x258c88, { roughness: 0.6 });
  const matSteel = steel();

  // ═════════════ 늘 보이는 것 ═════════════
  const backShape = shapeFrom([
    [-1.3, 0.18],
    [1.3, 0.18],
    [1.3, 3.15],
    [-1.3, 3.15]
  ]);
  backShape.holes.push(circlePath(0, CY, 0.076));
  const backGeo = extrude(backShape, 0.12, 0, 32);
  backGeo.translate(0, 0, -0.56);
  g.add(named(mesh(backGeo, matPlate), 'backPlate'));
  g.add(named(mesh(boxGeo(-0.3, 0.3, 1.55, 2.15, -1.1, -0.62), matMotor), 'motor'));

  // 바퀴(rotor): 중심 (0, 1.85), rotation.z = −ωt
  const rotor = named(new THREE.Group(), 'rotor');
  rotor.position.set(0, CY, 0);
  g.add(rotor);
  {
    const sh = rotorShape();
    sh.holes.push(circlePath(0, 0, 0.07));
    const geo = extrude(sh, 0.12, 0, 24);
    geo.translate(0, 0, -0.4);
    rotor.add(named(mesh(geo, matRotor), 'rotorBack'));
    rotor.add(named(mesh(cylGeo('z', 0.07, -0.62, -0.34, 0, 0, 24), matSteel), 'motorShaft'));
  }
  // 롤러 축(0~2) — 1·2단계는 z −.34~0, 0단계는 .36 까지
  const pinCut = named(new THREE.Group(), 'pinsCut');
  const pinFull = named(new THREE.Group(), 'pinsFull');
  const rollCut = named(new THREE.Group(), 'rollersCut');
  const rollFull = named(new THREE.Group(), 'rollersFull');
  rotor.add(pinCut, pinFull, rollCut, rollFull);
  for (let k = 0; k < 3; k++) {
    const [cx, cy] = rollerLocal(k);
    pinCut.add(named(mesh(cylGeo('z', 0.05, -0.34, 0, cx, cy, 20), matSteel), `rollerPin${k}`));
    pinFull.add(named(mesh(cylGeo('z', 0.05, -0.34, 0.36, cx, cy, 20), matSteel), `rollerPinF${k}`));
    for (const [grp, z0, z1, nm] of [
      [rollCut, -0.3, 0, `roller${k}`],
      [rollFull, -0.3, 0.3, `rollerF${k}`]
    ] as const) {
      const geo = lathe(tubeProfile(0.052, K.RR, z0, z1, 0.004), 72);
      geo.rotateX(Math.PI / 2);
      geo.translate(cx, cy, 0);
      grp.add(named(mesh(geo, k === 0 ? matRollerA : matRollerB), nm));
    }
  }
  // 0단계 앞쪽 바퀴(가운데 구멍 없음, 롤러 축 구멍만)
  const rotorFront = (() => {
    const sh = rotorShape();
    for (let k = 0; k < 3; k++) {
      const [cx, cy] = rollerLocal(k);
      sh.holes.push(circlePath(cx, cy, 0.05));
    }
    const geo = extrude(sh, 0.06, 0, 24);
    geo.translate(0, 0, 0.33);
    return named(mesh(geo, matRotor), 'rotorFront');
  })();
  rotor.add(rotorFront);

  // 통(0·1단계)과 통 속 액체
  const tankG = named(new THREE.Group(), 'tankG');
  g.add(tankG);
  tankG.add(
    named(
      mesh(
        merge([
          boxGeo(-1.25, 1.25, 0.18, 0.24, -0.5, -0.002),
          boxGeo(-1.25, -1.19, 0.24, 0.78, -0.5, -0.002),
          boxGeo(1.19, 1.25, 0.24, 0.78, -0.5, -0.002),
          boxGeo(-1.19, 1.19, 0.24, 0.78, -0.5, -0.44)
        ]),
        matTank
      ),
      'tank'
    )
  );
  const flowFlat = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    m.userData.noAO = true;
    return m;
  };
  tankG.add(flowFlat(named(mesh(boxGeo(-1.19, 1.19, 0.24, 0.66, -0.438, -0.43), matLiquid), 'tankLiquid')));

  // ═════════════ 0단계: 온전한 모양 ═════════════
  const grp0 = named(new THREE.Group(), 'stage0');
  g.add(grp0);
  grp0.add(named(mesh(racewayGeo(-0.5, 0.3), matWall), 'raceway0'));
  grp0.add(
    named(
      mesh(
        merge([
          boxGeo(-1.25, 1.25, 0.18, 0.24, -0.002, 0.35),
          boxGeo(-1.25, -1.19, 0.24, 0.78, -0.002, 0.35),
          boxGeo(1.19, 1.25, 0.24, 0.78, -0.002, 0.35),
          boxGeo(-1.19, 1.19, 0.24, 0.78, 0.29, 0.35)
        ]),
        matTank
      ),
      'tankFront'
    )
  );
  grp0.add(flowFlat(named(mesh(boxGeo(-1.19, 1.19, 0.657, 0.66, -0.43, 0.29), matLiquid), 'liquidTop0')));

  // ═════════════ 1·2단계: 앞을 자른 모양 ═════════════
  const grp12 = named(new THREE.Group(), 'stage12');
  g.add(grp12);
  grp12.add(named(mesh(racewayGeo(-0.5, -0.002), matWall), 'raceway'));
  {
    const cap = mesh(racewayGeo(-0.002, 0), matCut);
    cap.castShadow = false;
    grp12.add(named(cap, 'racewayCut'));
  }
  // 통의 잘린 면(2단계에서는 통째로 숨긴다)
  const tankCutG = named(new THREE.Group(), 'tankCutG');
  g.add(tankCutG);
  {
    const cap = mesh(merge([boxGeo(-1.25, 1.25, 0.18, 0.24, -0.002, 0), boxGeo(-1.25, -1.19, 0.24, 0.78, -0.002, 0), boxGeo(1.19, 1.25, 0.24, 0.78, -0.002, 0)]), matCut);
    cap.castShadow = false;
    tankCutG.add(named(cap, 'tankCutFace'));
  }
  tankCutG.add(flowFlat(named(mesh(boxGeo(-1.19, 1.19, 0.657, 0.66, -0.43, -0.02), matLiquid), 'liquidTop')));

  // ═════════════ 말랑한 관 ═════════════
  const tb = K.makeTube();
  const halfGeo = new THREE.BufferGeometry();
  const hp = new THREE.BufferAttribute(tb.halfPos, 3);
  const hn = new THREE.BufferAttribute(tb.halfNrm, 3);
  hp.setUsage(THREE.DynamicDrawUsage);
  hn.setUsage(THREE.DynamicDrawUsage);
  halfGeo.setAttribute('position', hp);
  halfGeo.setAttribute('normal', hn);
  {
    const hi = K.halfIndices();
    halfGeo.setIndex(new THREE.BufferAttribute(hi.index, 1));
    hi.groups.forEach((gr, i) => halfGeo.addGroup(gr.start, gr.count, i));
  }
  const tubeCut = named(new THREE.Mesh(halfGeo, [matTubeOut, matTubeIn, matTubeCut]), 'tubeCut');
  const fullGeo = new THREE.BufferGeometry();
  const fp = new THREE.BufferAttribute(tb.fullPos, 3);
  const fn = new THREE.BufferAttribute(tb.fullNrm, 3);
  fp.setUsage(THREE.DynamicDrawUsage);
  fn.setUsage(THREE.DynamicDrawUsage);
  fullGeo.setAttribute('position', fp);
  fullGeo.setAttribute('normal', fn);
  fullGeo.setIndex(new THREE.BufferAttribute(K.fullIndices(), 1));
  const tubeWhole = named(new THREE.Mesh(fullGeo, matTubeOut), 'tubeWhole');
  for (const m of [tubeCut, tubeWhole]) {
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
  }
  grp12.add(tubeCut);
  grp0.add(tubeWhole);

  // ═════════════ 액체 점(1·2단계) ═════════════
  const dotMat = paint(0xffffff, { grain: false });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(K.DOT_R, 14, 10), dotMat, K.DOTS);
  dots.name = 'liquidDots';
  dots.castShadow = false;
  dots.frustumCulled = false;
  dots.renderOrder = 5;
  setMM(dots, { kind: 'flow' });
  dots.userData.noAO = true;
  const C_BLUE = new THREE.Color(0x1768c5);
  const C_MAG = new THREE.Color(0xb62569);
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < K.DOTS; i++) {
    dots.setMatrixAt(i, zeroM);
    dots.setColorAt(i, C_BLUE);
  }
  grp12.add(dots);

  // ═════════════ 화살표 ═════════════
  const airArrows = named(new THREE.Group(), 'airPush');
  for (const sx of [-0.62, 0.62]) {
    const a = makeArrow(`airPush${sx < 0 ? 'L' : 'R'}`, 0x12958f, 0.24);
    a.position.set(sx, 0.92, 0.1);
    a.rotation.z = Math.PI;
    airArrows.add(a);
  }
  grp12.add(airArrows);
  const squeezePush = makeArrow('squeezePush', 0xd3141e, 0.36, 0.45);
  grp12.add(squeezePush);

  // ───────────── 지시선 끝(tip) ─────────────
  // 0단계
  addTip('tipWall0', grp0, -0.827, 2.677, 0.302);
  addTip('tipTube0', grp0, 1.04, 1.02, 0.125);
  addTip('tipWheel0', grp0, 0, 1.94, 0.362);
  addTip('tipIn0', grp0, -1.04, 0.85, 0.125);
  addTip('tipOut0', grp0, 1.04, 0.85, 0.125);
  addTip('tipTank0', grp0, 0, 0.52, 0.351);
  // 1단계
  addTip('tipWall1', grp12, -0.827, 2.677, 0.003);
  addTip('tipTube1', grp12, 1.08, 1.55, 0.003);
  addTip('tipRoller1', rotor, -0.7, 0, 0.003); // roller0 의 안쪽 앞면(바퀴와 함께 돈다)
  addTip('tipRe1', grp12, -1.08, 1.55, 0.003);
  addTip('tipIn1', grp12, -1.08, 0.85, 0.003);
  addTip('tipOut1', grp12, 1.08, 0.85, 0.003);
  // 2단계
  addTip('tipWall2', grp12, 1.17, 1.65, 0.003);
  addTip('tipTube2', grp12, -1.08, 1.7, 0.003);
  const tipTrap = addTip('tipTrap2', grp12, 0, 2.79, -0.12);
  const tipPress = addTip('tipPress2', grp12, 0, 2.89, 0.003);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: 0 | 1 | 2;
    text: string;
    target: string | null;
    k: number;
    pos: [number, number, number];
    dyn?: 'roll' | 'trap' | 'press';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '둥근 받침 벽', target: 'tipWall0', k: 0.62, pos: [-1.55, 3.02, 0.2] },
    { stage: 0, text: '말랑한 관', target: 'tipTube0', k: 0.62, pos: [1.55, 1.45, 0.2] },
    { stage: 0, text: '롤러 달린 바퀴', target: 'tipWheel0', k: 0.62, pos: [0, 2.18, 0.5] },
    { stage: 0, text: '들어오는 쪽', target: 'tipIn0', k: 0.62, pos: [-1.55, 0.95, 0.2] },
    { stage: 0, text: '나가는 쪽', target: 'tipOut0', k: 0.62, pos: [1.55, 0.95, 0.2] },
    { stage: 0, text: '액체 통', target: 'tipTank0', k: 0.62, pos: [0, 0.3, 0.6] },
    { stage: 1, text: '둥근 받침 벽', target: 'tipWall1', k: 0.56, pos: [-1.5, 2.95, 0.1] },
    { stage: 1, text: '말랑한 관', target: 'tipTube1', k: 0.56, pos: [1.62, 1.75, 0.1] },
    { stage: 1, text: '주황 롤러', target: 'tipRoller1', k: 0.56, pos: [0, 0, 0.1], dyn: 'roll' },
    { stage: 1, text: '되펴지는 관', target: 'tipRe1', k: 0.56, pos: [-1.62, 1.75, 0.1] },
    { stage: 1, text: '들어오는 쪽', target: 'tipIn1', k: 0.56, pos: [-1.62, 1.1, 0.1] },
    { stage: 1, text: '나가는 쪽', target: 'tipOut1', k: 0.56, pos: [1.62, 1.1, 0.1] },
    { stage: 1, text: '바깥 공기가 누르는 힘', target: null, k: 0.5, pos: [0, 0.5, 0.15] },
    { stage: 2, text: '둥근 받침 벽', target: 'tipWall2', k: 0.4, pos: [1.38, 1.62, 0.1] },
    { stage: 2, text: '말랑한 관', target: 'tipTube2', k: 0.4, pos: [-1.4, 1.62, 0.1] },
    { stage: 2, text: '갇힌 액체 한 칸', target: 'tipTrap2', k: 0.4, pos: [0, 0, 0.1], dyn: 'trap' },
    { stage: 2, text: '눌려 막힌 곳', target: 'tipPress2', k: 0.4, pos: [0, 0, 0.1], dyn: 'press' },
    { stage: 2, text: '롤러가 관을 누르는 힘', target: null, k: 0.4, pos: [0, 1.9, 0.2] }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.stage}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.pos[0], td.pos[1], td.pos[2]);
    (td.stage === 0 ? grp0 : grp12).add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const pose = K.newPose();
  const dw = K.newDotWork();
  const fw = K.newFlowWork();
  const pa = new Float64Array(6);
  const tmpM = new THREE.Matrix4();
  const used = new Uint8Array(K.DOTS);
  let noteT = Number.NaN;
  let noteRate = 1;

  const placeDots = (): void => {
    K.fillDots(tm, dw);
    used.fill(0);
    for (let a = 0; a < dw.n; a++) {
      const q = dw.q[a]!;
      const j = dw.j[a]!;
      const h = K.hOf(q, pose);
      K.pathAt(q, pa);
      const d = (h + 2 * K.WT) / 2;
      const sc = K.dotScale(q, pose);
      const slot = K.mod(j, K.DOTS);
      used[slot] = 1;
      const s = sc > 0.002 ? sc : 0;
      tmpM.makeScale(s, s, s);
      tmpM.setPosition(pa[0]! + pa[2]! * d, pa[1]! + pa[3]! * d, 0);
      dots.setMatrixAt(slot, tmpM);
      dots.setColorAt(slot, K.dotColorIdx(j) === 0 ? C_BLUE : C_MAG);
    }
    for (let i = 0; i < K.DOTS; i++) if (used[i] === 0) dots.setMatrixAt(i, zeroM);
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
  };

  const apply = (): void => {
    K.setPose(tm, pose);
    rotor.rotation.z = -K.OMEGA * tm;
    if (stage === 0) {
      tb.updateFull(pose);
      fp.needsUpdate = true;
      fn.needsUpdate = true;
    } else {
      tb.updateHalf(pose);
      hp.needsUpdate = true;
      hn.needsUpdate = true;
      placeDots();
    }
    const p = K.pDeg(tm);
    const c = K.cDeg(tm);
    // 2단계: 눌려 막힌 곳과 힘 화살표(c 는 막은 롤러가 바뀔 때만 다음 롤러로 옮긴다)
    const cr = c * DEG;
    squeezePush.visible = stage === 2;
    squeezePush.position.set(ptX(cr, 0.42), ptY(cr, 0.42), 0.2);
    squeezePush.rotation.z = Math.atan2(-ptX(cr, 1), ptY(cr, 1) - CY);
    tipPress.position.set(ptX(cr, 1.04), ptY(cr, 1.04), 0.003);
    const tr = (p + 60) * DEG;
    tipTrap.position.set(ptX(tr, 0.94), ptY(tr, 0.94), -0.12);
    airArrows.visible = stage === 1;

    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const wp = wraps[i]!;
      let v = td.stage === stage;
      if (td.dyn === 'roll') {
        const a = K.OMEGA * tm;
        wp.position.set(ptX(a, 0.42), ptY(a, 0.42), 0.1);
      } else if (td.dyn === 'trap') {
        v = v && p <= 60;
        wp.position.set(ptX(tr, 1.4), ptY(tr, 1.4), 0.1);
      } else if (td.dyn === 'press') {
        wp.position.set(ptX(cr, 1.42), ptY(cr, 1.42), 0.1);
      }
      wp.visible = v;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    grp0.visible = stage === 0;
    grp12.visible = stage >= 1;
    tankG.visible = stage < 2;
    tankCutG.visible = stage === 1;
    rollCut.visible = stage >= 1;
    pinCut.visible = stage >= 1;
    rollFull.visible = stage === 0;
    pinFull.visible = stage === 0;
    rotorFront.visible = stage === 0;
    dots.visible = stage >= 1;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const 원리 = [
    '모터가 바퀴를 돌리면 롤러가 관을 차례로 눌러요. 눌린 자리가 움직이며 앞쪽의 액체를 밀어내요. 롤러가 지난 관은 탄성 때문에 다시 펴져요.',
    '뒤쪽 관이 스스로 펴지면 속의 공간이 커지고 압력이 낮아져요. 액체 통을 누르는 바깥 공기의 압력이 더 높아서 새 액체를 관 속으로 밀어 넣어요.',
    '벽은 180°를 감싸고 롤러는 120° 간격이에요. 그래서 앞 롤러가 떠나기 전 60° 동안 두 롤러가 함께 막아요. 늘 한 개 이상이 막고 있어서 이 모형에서는 거꾸로 새지 않아요. 앞 롤러가 떠날 때 눌린 곳이 펴지며 액체의 일부가 그 공간을 채워서 나가는 흐름이 잠깐 느려져요.'
  ];
  const notes = (): MovementNote[] => {
    const p = K.pDeg(tm);
    const out: MovementNote[] = [];
    out.push({ label: '바퀴가 돈 각', value: `${K.mod(Math.round(K.mod(60 * tm, 360)), 360)}°` });
    out.push({ label: '한 바퀴에 보내는 액체', value: '한 칸 × 3' });
    if (stage >= 1) {
      out.push({ label: '관을 완전히 막은 롤러', value: p <= 60 ? '2개' : '1개' });
      if (noteT !== tm) {
        noteT = tm;
        noteRate = K.outRate(tm, fw);
      }
      out.push({ label: '지금 나가는 빠르기(평균 = 100%)', value: `${Math.round((noteRate * 100) / 10) * 10}%` });
    }
    if (stage === 2) {
      out.push({ label: '가장 많이 눌린 곳의 두께', value: '벽 두께의 2배' });
      out.push({ label: '갇힌 액체', value: p <= 60 ? '한 칸이 갇혀 있음' : '앞쪽으로 이어져 나감' });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: '관을 굵게 하고 아주 느리게 돌렸어요. 관의 틈은 벽 두께의 두 배예요. 실제로는 새지 않게 조금 더 누르기도 하고, 관은 거듭 눌리면 닳아서 바꿔야 해요.' });
    if (stage === 1) out.push({ label: '메모', value: '양 끝을 같은 통에 담가 액체를 돌려 써요. 그래서 통의 액체 높이가 그대로예요. 점의 색은 한 칸씩 구별하려고 칠한 것이에요.' });
    if (stage === 2) out.push({ label: '메모', value: '관의 속둘레와 겉둘레가 같은 납작한 모양으로 줄여 그렸어요. 액체의 부피는 보존되며, 흐름의 빠르기는 이 모양으로 계산한 값이에요.' });
    out.push({ label: '메모', value: '깨끗한 관 속에서 액체를 옮길 때 쓸 수 있어요. 일부 수액 펌프와 혈액 투석기에도 쓰지만, 수액 펌프에는 주사기를 미는 것 등 다른 방식도 있어요. 의료 기기는 환자가 만지거나 바꾸면 안 돼요. 정해진 의료진만 다뤄요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '롤러 셋이 관을 차례로 누르며 돌아요. 롤러가 지나간 관이 다시 펴지는 것을 보세요.', view: { pos: [0.75, 2.35, 5.15], target: [0, 1.6, 0] } },
      { id: 'flow', label: '액체가 가는 길', hint: '같은 색 점 한 묶음이 롤러 앞에서 나아가요. 지나간 관이 펴질 때 왼쪽의 액체가 들어오는지도 보세요.', view: { pos: [0.1, 1.95, 4.85], target: [0, 1.64, 0] } },
      { id: 'squeeze', label: '갇힌 한 칸', hint: '두 롤러 사이에 액체가 갇혔나요? 앞 롤러가 떠나기 전에 다음 롤러가 먼저 막는지 보세요.', view: { pos: [0.05, 2.55, 3.5], target: [0, 2.36, 0] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.75, 2.35, 5.15], target: [0, 1.6, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
