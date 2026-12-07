// 103 천천히 닫히는 싱크대 경첩 — 문은 고리 두 개(네 마디 고리)에 매달려 앞으로 빠지며 돌고, 누름 용수철이 45° 아래에서 닫는 쪽으로 밀며,
// 25° 아래에서는 바깥 고리 꼬리의 돌기가 완충기 막대를 눌러 기름이 문을 늦춘다.
// 설계표 docs/modern100-sheets/103.md · 식은 kit/k103.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 12 초), 손 조작은 매 프레임 운동 방정식을 푼다.
// 평면 좌표 (p, q) → 세계 x = p − 0.6, z = q + 0.2. 문 묶음은 (O_p − 0.6, 0, O_q + 0.2), rotation.y = −θ. 고리 묶음은 고정 핀에 두고 rotation.y = −ψ.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, stadiumShape } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k103';

const DEG = K.DEG;
const WX = K.WX;
const WZ = K.WZ;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y=z)을 y0~y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 24);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
const tipMat = new THREE.MeshBasicMaterial({ visible: false });
/** 지시선이 닿는, 보이지 않는 작은 삼각형 */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = named(new THREE.Mesh(tipGeo, tipMat), name);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/** 깊이 검사를 끄고 나중에 그리는 화살표. 로컬 +x 로 뻗고, rotation.y 로 수평 방향을 정한다 */
interface Arrow {
  grp: THREE.Group;
  set: (len: number) => void;
}
function makeArrow(color: number, name: string, rod: number, coneR: number): Arrow {
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, 1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.5, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    const hl = Math.min(0.09, 0.55 * len);
    shaft.scale.x = Math.max(0.001, len - hl);
    head.position.x = len - hl;
    head.scale.x = Math.max(0.001, hl);
  };
  set(0.2);
  return { grp, set };
}

/** 0단계 구도: 설계표 [2.4, 2.7, 3.9] → [0.1, 0.85, 0.3] 은 문이 화면 폭의 1/3 정도라 가까이 당기고, 연 문이 화면 앞을 가리지 않게 오른쪽으로 돌렸다 */
const VIEW0: { pos: [number, number, number]; target: [number, number, number] } = { pos: [2.6, 2.6, 2.7], target: [-0.05, 0.85, 0.5] };

type ManPh ='move' | 'hold' | 'free' | 'closed' | 'reset';

export default function buildD103(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.6));

  // ───────────── 재질 ─────────────
  const matWood = paint(0xd9b98a, { roughness: 0.7, metalness: 0 });
  const matWoodTop = paint(0xe6cda5, { roughness: 0.7, metalness: 0 });
  const matDoor = paint(0xf4f1ea, { roughness: 0.5, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matKnob = paint(0x8a96a0);
  const matCup = paint(0xb8c2c8, { metalness: 0.5, roughness: 0.35 });
  const matPlate = paint(0x9aa6ae, { metalness: 0.4, roughness: 0.4 });
  const matPin = paint(0x5a646c, { metalness: 0.5, roughness: 0.35 });
  const matBlue = paint(0x2f7fd8);
  const matOrange = paint(0xf08c1e);
  const matDamper = paint(0x4a5560);
  const matRod = paint(0xd0d6da, { metalness: 0.6, roughness: 0.3 });

  // ───────────── 장 옆판 ─────────────
  g.add(named(mesh(boxGeo(WX(-0.18), WX(0), 0.18, 1.396, WZ(-1.0), WZ(0)), matWood), 'sideWall'));
  g.add(named(mesh(boxGeo(WX(-0.18), WX(0), 1.396, 1.4, WZ(-1.0), WZ(0)), matWoodTop), 'sideWallTop'));
  // 장 바닥판(검증 때 덧붙임): 옆판 하나만으로는 「장」으로 읽히지 않아서. 문 아래 끝(y 0.30)보다 낮고, 닫힌 문 뒷면(q 0.01)보다 0.03 뒤
  g.add(named(mesh(boxGeo(WX(0), WX(1.5), 0.18, 0.26, WZ(-1.0), WZ(-0.02)), matWoodTop), 'cabinetFloor'));

  // ───────────── 고정 팔(옆판 안쪽 면에 붙음) ─────────────
  {
    const pts: K.V2[] = [
      [0, -0.1],
      [0.38, -0.12],
      [1.0, -0.2],
      [1.0, -0.33],
      [0.3, -0.58],
      [0, -0.6]
    ].map(([p, q]) => [WX(p!), WZ(q!)] as K.V2);
    const parts = [prism(shapeFrom(pts), 1.08, 1.13)];
    for (const [p, q] of [
      [0.06, -0.2],
      [0.06, -0.5]
    ]) {
      parts.push(cylGeo('y', 0.02, 1.125, 1.145, WX(p!), WZ(q!), 20));
    }
    g.add(named(mesh(merge(parts), matPlate), 'plate'));
  }
  // 고정 핀 A·B(핀 A 는 바깥 고리까지만, 핀 B 는 안쪽 고리까지), 높이 띠(받침 고리), 용수철 기둥
  g.add(named(mesh(cylGeo('y', 0.025, 1.12, 1.215, WX(K.A[0]), WZ(K.A[1]), 24), matPin), 'pinA'));
  g.add(named(mesh(cylGeo('y', 0.025, 1.12, 1.27, WX(K.B[0]), WZ(K.B[1]), 24), matPin), 'pinB'));
  g.add(named(mesh(cylGeo('y', 0.035, 1.13, 1.16, WX(K.A[0]), WZ(K.A[1]), 28), matPlate), 'spacerA'));
  g.add(named(mesh(cylGeo('y', 0.035, 1.13, 1.22, WX(K.B[0]), WZ(K.B[1]), 28), matPlate), 'spacerB'));
  g.add(named(mesh(cylGeo('y', 0.025, 1.12, 1.27, WX(K.SA[0]), WZ(K.SA[1]), 24), matPin), 'springPost'));

  // ───────────── 완충기(몸통·띠·막대) ─────────────
  const damperParts: THREE.Object3D[] = [];
  const dz = WZ(K.DAMP_Q);
  const damperBody = named(mesh(cylGeo('x', 0.05, WX(0.5), WX(0.95), 1.18, dz, 36), matDamper), 'damperBody');
  g.add(damperBody);
  damperParts.push(damperBody);
  const straps = named(mesh(merge([0.6, 0.85].map((p) => cylGeo('x', 0.056, WX(p - 0.015), WX(p + 0.015), 1.18, dz, 36))), matPlate), 'damperStraps');
  g.add(straps);
  damperParts.push(straps);
  const rodG = named(new THREE.Group(), 'damperRodG');
  rodG.position.set(WX(K.TIP0), 0, dz);
  g.add(rodG);
  damperParts.push(rodG);
  rodG.add(named(mesh(merge([cylGeo('x', 0.035, 0, 0.01, 1.18, 0, 32), cylGeo('x', 0.012, 0.005, 0.21, 1.18, 0, 16)]), matRod), 'damperRod'));
  const tipRod = tip(rodG, 'tipRod', 0.005, 1.215, 0);

  // ───────────── 고리 둘 ─────────────
  const linkAG = named(new THREE.Group(), 'linkACG');
  linkAG.position.set(WX(K.A[0]), 0, WZ(K.A[1]));
  g.add(linkAG);
  /** 양 끝 핀이 지나가는 구멍이 뚫린 고리 몸 */
  const linkShape = (tail: number, len: number): THREE.Shape => {
    const s = stadiumShape(-tail, 0, len, 0, 0.022);
    s.holes.push(circlePath(0, 0, 0.0255), circlePath(len, 0, 0.0205));
    return s;
  };
  linkAG.add(named(mesh(prism(linkShape(K.TAIL_A, K.LA), 1.16, 1.2), matBlue), 'linkAC'));
  const nose = named(mesh(cylGeo('y', K.NOSE_R, 1.15, 1.21, -K.TAIL_A, 0, 24), matBlue), 'nose');
  linkAG.add(nose);
  damperParts.push(nose);
  const tipNose = tip(linkAG, 'tipNose', -K.TAIL_A, 1.211, 0);
  const tipLinkA = tip(linkAG, 'tipLinkA', K.LA / 2, 1.201, 0);

  const linkBG = named(new THREE.Group(), 'linkBDG');
  linkBG.position.set(WX(K.B[0]), 0, WZ(K.B[1]));
  g.add(linkBG);
  linkBG.add(named(mesh(prism(linkShape(K.TAIL_B, K.LB), 1.22, 1.26), matOrange), 'linkBD'));
  linkBG.add(named(mesh(cylGeo('y', 0.02, 1.205, 1.275, -K.TAIL_B, 0, 20), matOrange), 'springHook'));
  const tipLinkB = tip(linkBG, 'tipLinkB', K.LB / 2, 1.261, 0);

  // ───────────── 누름 용수철 ─────────────
  const spring = coilSpring('spring', 8, 0.03, 0.007, 0xd0d6da);
  spring.group.name = 'springG';
  spring.group.position.set(WX(K.SA[0]), 1.24, WZ(K.SA[1]));
  g.add(spring.group);
  const tipSpring = tip(g, 'tipSpring', 0, 1.277, 0);

  // ───────────── 문(문 로컬: x = a, z = b) ─────────────
  const doorG = named(new THREE.Group(), 'doorG');
  g.add(doorG);
  doorG.add(named(mesh(boxGeo(0.5, 1.6, 0.3, 1.4, 0, 0.18), matDoor), 'door'));
  doorG.add(named(mesh(boxGeo(0, 0.5, 0.3, 1.06, 0, 0.18), matDoor), 'doorLow'));
  {
    // 잘라 낸 두 면(살구색): 아래 판 윗면과 a 0.5 의 세로 면
    const cut = named(mesh(merge([boxGeo(0, 0.5, 1.06, 1.0615, 0, 0.18), boxGeo(0.4985, 0.5, 1.0615, 1.4, 0, 0.18)]), matCut), 'doorCut');
    cut.castShadow = false;
    doorG.add(cut);
  }
  // 손잡이: 세로 막대와 받침 둘
  doorG.add(
    named(
      mesh(merge([cylGeo('y', 0.025, 0.8, 1.0, 1.42, 0.235, 24), cylGeo('z', 0.012, 0.17, 0.235, 1.42, 0.83, 12), cylGeo('z', 0.012, 0.17, 0.235, 1.42, 0.97, 12)]), matKnob),
      'doorKnob'
    )
  );
  // 경첩 컵: 바닥판, 낮은 앞벽·문 끝 쪽 벽(고리 아래), 높은 안쪽 벽, 가장자리 테, 위의 귀(핀 C·D 의 윗 끝을 잡음)
  doorG.add(
    named(
      mesh(
        merge([
          boxGeo(0.045, 0.395, 1.0615, 1.08, 0, 0.118),
          boxGeo(0.045, 0.395, 1.08, 1.15, 0.103, 0.118),
          boxGeo(0.045, 0.06, 1.08, 1.15, 0, 0.103),
          boxGeo(0.38, 0.395, 1.08, 1.3, 0, 0.103),
          boxGeo(-0.01, 0.045, 1.0615, 1.15, 0, 0.012),
          boxGeo(0.395, 0.45, 1.0615, 1.3, 0, 0.012),
          boxGeo(0.085, 0.395, 1.27, 1.29, 0.055, 0.125)
        ]),
        matCup
      ),
      'cup'
    )
  );
  doorG.add(named(mesh(cylGeo('y', 0.02, 1.07, 1.28, K.C[0], K.C[1], 20), matPin), 'pinC'));
  doorG.add(named(mesh(cylGeo('y', 0.02, 1.21, 1.28, K.D[0], K.D[1], 20), matPin), 'pinD'));
  const tipDoor = tip(doorG, 'tipDoor', 1.1, 1.2, 0.181);
  const tipCup = tip(doorG, 'tipCup', 0.25, 1.291, 0.09);

  // 고정 부품 지시선 자리
  const tipWall0 = tip(g, 'tipWall0', -0.69, 1.401, -0.6);
  const tipHinge0 = tip(g, 'tipHinge0', -0.3, 1.131, -0.15);
  const tipPlate1 = tip(g, 'tipPlate1', 0.05, 1.131, -0.2);
  const tipWall1 = tip(g, 'tipWall1', -0.69, 1.401, -0.4);
  const tipDamper2 = tip(g, 'tipDamper2', 0.15, 1.231, -0.075);

  // ───────────── 화살표 ─────────────
  const handArrow = makeArrow(PURPLE, 'handArrow', 0.017, 0.045);
  doorG.add(handArrow.grp);
  const dampArrow = makeArrow(0xe03a2e, 'dampArrow', 0.014, 0.04);
  dampArrow.grp.rotation.y = Math.PI;
  dampArrow.set(0.13);
  g.add(dampArrow.grp);
  const springArrow = makeArrow(0x27313a, 'springArrow', 0.012, 0.035);
  g.add(springArrow.grp);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    st: number;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: THREE.Object3D | null, x: number, y: number, z: number, parent: THREE.Object3D = tagRoot, show: () => boolean = () => true): THREE.Group => {
    const w = named(new THREE.Group(), `label${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? w : target));
    w.scale.set(k, k, 1);
    w.position.set(x, y, z);
    parent.add(w);
    labs.push({ w, st, show });
    return w;
  };
  let damperOn = true;
  const dampShown = (): boolean => damperOn;
  // 0단계
  addLab(0, '문', 0.68, tipDoor, 1.3, 1.62, 0.4, doorG);
  addLab(0, '장 옆판', 0.66, tipWall0, -1.25, 1.75, -0.6);
  addLab(0, '경첩', 0.66, tipHinge0, -0.35, 1.9, -0.35);
  // 1단계
  const labCup = addLab(1, '경첩 컵', 0.52, tipCup, 0, 1.45, 0);
  addLab(1, '고정 팔', 0.52, tipPlate1, 0.75, 1.4, -0.6);
  const labLinkA = addLab(1, '바깥 고리', 0.5, tipLinkA, 0, 1.45, 0);
  const labLinkB = addLab(1, '안쪽 고리', 0.5, tipLinkB, 0, 1.45, 0);
  addLab(1, '장 옆판', 0.5, tipWall1, -1.2, 1.45, -0.4);
  // 2단계
  addLab(2, '누름 용수철', 0.48, tipSpring, -0.62, 1.5, -0.55);
  addLab(2, '완충기', 0.48, tipDamper2, 0.45, 1.45, -0.32, tagRoot, dampShown);
  const labRod = addLab(2, '완충기 막대', 0.46, tipRod, -0.1, 1.48, 0.12, tagRoot, dampShown);
  const labNose = addLab(2, '돌기', 0.46, tipNose, -0.45, 1.45, 0.15, tagRoot, dampShown);
  let dampArrowOn = false;
  const labPush = addLab(2, '완충기가 버팀', 0.42, null, 0, 1.38, 0, tagRoot, () => dampArrowOn);

  // 작은 부품은 그림자를 드리우지 않는다
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
    if ((m.geometry.boundingSphere?.radius ?? 1) < 0.06) m.castShadow = false;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  let relDeg = 40;
  const man = { ph: 'closed' as ManPh, th: 0, w: 0, t: 0, thA: 0, thB: 0, dur: 1, tRel: 0, closeT: -1, hard: false };
  const free: K.Free = { th: 0, w: 0, closed: false };
  const auto: K.Auto = { th: 0, hand: 0, phase: 0 };
  const autoB: K.Auto = { th: 0, hand: 0, phase: 0 };
  const pose = K.newPose();
  /** 지금 그림의 θ, θ', 손 화살표(0 없음 · 1 당김 · 2 잡고 있음 · 3 밂) */
  const cur = { th: 0, w: 0, hand: 0, text: '' };

  const cd = (): number => (damperOn ? K.CD_ON : 0);

  const manText = (): string => {
    switch (man.ph) {
      case 'move':
        return '손이 문을 옮겨요';
      case 'hold':
        return '손이 문을 잡고 있어요';
      case 'free':
        if (man.th > 45 * DEG && Math.abs(man.w) < 0.05) return '열린 채 있어요: 45° 위에서는 용수철이 여는 쪽으로 밀어요';
        if (man.th > 45 * DEG && man.w > 0) return '손을 놓았어요: 45° 위라 용수철이 문을 더 열어요';
        return '손을 놓았어요';
      case 'closed':
        if (man.closeT < 0) return '닫혀 있어요';
        return `닫혔어요(${man.closeT.toFixed(1)}초, ${man.hard ? '완충기가 없어 세게 쾅' : '완충기 덕에 조용히'})`;
      default:
        return '손이 문을 닫아요(처음으로 돌아가는 중)';
    }
  };

  const evalState = (): void => {
    if (!manual) {
      K.autoAt(tm, auto);
      K.autoAt(tm + 0.01, autoB);
      cur.th = auto.th;
      cur.w = (autoB.th - auto.th) / 0.01;
      cur.hand = auto.hand;
      cur.text = K.PHASE_TEXT[auto.phase] ?? '';
      return;
    }
    cur.th = man.th;
    if (man.ph === 'move' || man.ph === 'reset') {
      cur.w = man.w;
      cur.hand = man.ph === 'reset' || man.thB < man.thA ? 3 : 1;
    } else if (man.ph === 'hold') {
      cur.w = 0;
      cur.hand = 2;
    } else {
      cur.w = man.w;
      cur.hand = 0;
    }
    cur.text = manText();
  };

  const apply = (): void => {
    evalState();
    const P = K.poseAt(cur.th, pose);
    // 문
    doorG.position.set(WX(P.o[0]), 0, WZ(P.o[1]));
    doorG.rotation.y = -P.th;
    // 고리
    linkAG.rotation.y = -P.psiA;
    linkBG.rotation.y = -P.psiB;
    // 완충기 막대
    rodG.position.x = WX(P.tip);
    for (const o of damperParts) o.visible = damperOn;
    // 용수철
    // 기둥(r .025) 겉면에서 시작해 꼬리 고리 기둥(r .02) 겉면까지(철사가 기둥을 뚫지 않게)
    const ux = (P.sl[0] - K.SA[0]) / P.ls;
    const uy = (P.sl[1] - K.SA[1]) / P.ls;
    spring.group.position.set(WX(K.SA[0] + 0.025 * ux), 1.24, WZ(K.SA[1] + 0.025 * uy));
    spring.group.rotation.y = -Math.atan2(uy, ux);
    spring.set(P.ls - 0.045);
    tipSpring.position.set(WX((K.SA[0] + P.sl[0]) / 2), 1.277, WZ((K.SA[1] + P.sl[1]) / 2));
    // 손 화살표(문 로컬, 손잡이 자리)
    handArrow.grp.visible = cur.hand > 0;
    if (cur.hand > 0) {
      let dir = cur.hand === 1 ? 1 : -1;
      if (cur.hand === 2) dir = P.tau > 0.05 ? -1 : 1; // 잡고 있을 때는 용수철과 맞서는 쪽
      // 잡고 있을 때도 0.3: 0단계 구도에서 열린 문의 면에 수직인 화살표가 짧아 점처럼 보였다
      const len = cur.hand === 2 ? 0.3 : 0.4;
      handArrow.set(len);
      handArrow.grp.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      handArrow.grp.position.set(1.42, 0.9, dir > 0 ? 0.3 : 0.3 + len);
    }
    // 완충기 화살표: 막대가 눌려 있고 문이 닫히는 쪽으로 움직일 때
    dampArrowOn = damperOn && P.xd > 1e-5 && cur.w < -1e-4;
    dampArrow.grp.visible = dampArrowOn;
    dampArrow.grp.position.set(WX(P.tip - 0.02), 1.25, dz);
    // 빨간 화살표 오른쪽 위, 완충기 몸통 위(전에는 축 뒤 0.17 이라 용수철 옆에 붙어 용수철을 가리키는 것처럼 보였다)
    labPush.position.set(WX(P.tip) + 0.15, 1.4, dz - 0.11);
    labRod.position.set(WX(P.tip) + 0.3, 1.4, dz + 0.24);
    labNose.position.set(WX(P.nose[0]) - 0.28, 1.45, WZ(P.nose[1]) + 0.21);
    // 용수철 화살표
    const fm = Math.hypot(P.f[0], P.f[1]);
    springArrow.grp.visible = Math.abs(P.tau) >= 0.05;
    springArrow.grp.position.set(WX(P.sl[0]), 1.3, WZ(P.sl[1]));
    springArrow.grp.rotation.y = -Math.atan2(P.f[1], P.f[0]);
    springArrow.set(Math.min(0.2, (0.04 * fm) / 100));
    // 1단계 이름표: 컵·고리를 따라감
    const cupC = K.doorPt(P.o, P.th, 0.22, 0.06);
    labCup.position.set(WX(cupC[0] + 0.3), 1.45, WZ(cupC[1] + 0.25));
    const ma: K.V2 = [(K.A[0] + P.cw[0]) / 2 + 0.25, (K.A[1] + P.cw[1]) / 2 - 0.05];
    const mb: K.V2 = [(K.B[0] + P.dw[0]) / 2 - 0.35, (K.B[1] + P.dw[1]) / 2 + 0.05];
    if (Math.hypot(ma[0] - mb[0], ma[1] - mb[1]) < 0.15) ma[1] += 0.15;
    labLinkA.position.set(WX(ma[0]), 1.45, WZ(ma[1]));
    labLinkB.position.set(WX(mb[0]), 1.45, WZ(mb[1]));
    for (const l of labs) l.w.visible = l.st === stage && l.show();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 손 조작 ─────────────
  /** 지금 θ 에서 목표 각까지 손이 문을 옮기기 시작(멈춰 있으면 바로 그 각에서 잡고 있음) */
  const startMove = (fromTh: number, toTh: number): void => {
    manual = true;
    if (stopped()) {
      man.ph = 'hold';
      man.th = toTh;
      man.w = 0;
      man.t = 0;
      return;
    }
    man.ph = 'move';
    man.thA = fromTh;
    man.thB = toTh;
    man.th = fromTh;
    man.w = 0;
    man.t = 0;
    man.dur = Math.max(0.5, Math.abs(toTh - fromTh) / (60 * DEG));
  };

  const stepMan = (h0: number): void => {
    let h = h0;
    for (let guard = 0; guard < 4 && h > 1e-12; guard++) {
      if (man.ph === 'move') {
        const left = man.dur - man.t;
        const use = Math.min(h, left);
        man.t += use;
        h -= use;
        const u = man.t / man.dur;
        man.th = man.thA + (man.thB - man.thA) * K.sm(u);
        man.w = ((man.thB - man.thA) * K.smD(u)) / man.dur;
        if (man.t >= man.dur - 1e-12) {
          man.ph = 'hold';
          man.th = man.thB;
          man.w = 0;
          man.t = 0;
        }
      } else if (man.ph === 'hold') {
        const use = Math.min(h, 0.3 - man.t);
        man.t += use;
        h -= use;
        if (man.t >= 0.3 - 1e-12) {
          man.ph = 'free';
          man.w = 0;
          man.tRel = 0;
          man.closeT = -1;
        }
      } else if (man.ph === 'free') {
        free.th = man.th;
        free.w = man.w;
        const tc = K.integrate(free, h, cd());
        man.th = free.th;
        man.w = free.w;
        if (tc >= 0) {
          man.tRel += tc;
          man.ph = 'closed';
          man.closeT = man.tRel;
          man.hard = cd() === 0;
          man.th = 0;
          man.w = 0;
        } else man.tRel += h;
        h = 0;
      } else if (man.ph === 'reset') {
        man.t += h;
        h = 0;
        const u = Math.min(1, man.t);
        man.th = man.thA * (1 - K.sm(u));
        man.w = -man.thA * K.smD(u);
        if (man.t >= 1) {
          manual = false;
          tm = 0;
        }
      } else h = 0;
    }
  };

  const setControl = (id: string, v: number): void => {
    if (id === 'release') {
      relDeg = K.clamp(Math.round(v), 10, 95);
      const from = manual ? man.th : (K.autoAt(tm, auto), auto.th);
      startMove(from, relDeg * DEG);
    } else if (id === 'damper') {
      damperOn = v >= 0.5;
      if (!manual) {
        // 자동 움직임 중에 바꾸면: 놓은 뒤라면 그 자리에서 이어서 풀고, 손이 움직이던 때라면 손이 「놓는 각도」까지 옮겨 놓는다
        K.autoAt(tm, auto);
        const c = ((tm % K.PERIOD) + K.PERIOD) % K.PERIOD;
        if (c >= 5.5) {
          K.autoAt(tm + 0.01, autoB);
          manual = true;
          man.th = auto.th;
          man.tRel = c - 5.5;
          if (auto.th <= 0) {
            man.ph = 'closed';
            man.w = 0;
            man.closeT = K.close40;
            man.hard = false;
          } else {
            man.ph = 'free';
            man.w = stopped() ? 0 : (autoB.th - auto.th) / 0.01;
            man.closeT = -1;
          }
        } else if (stopped()) {
          manual = true;
          man.ph = 'hold';
          man.th = auto.th;
          man.w = 0;
          man.t = 0;
        } else startMove(auto.th, relDeg * DEG);
      }
    } else return;
    apply();
  };

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const P = pose;
    out.push({ label: '문 각도', value: `${Math.round(P.th / DEG)}°` });
    let dv = '닿지 않음';
    if (!damperOn) dv = '뺐어요';
    else if (P.xd > 1e-5) dv = `${Math.round((100 * P.xd) / K.XD_MAX)}% 눌림`;
    out.push({ label: '완충기 막대', value: dv });
    out.push({ label: '용수철', value: P.tau < -0.05 ? '닫는 쪽으로 밂' : P.tau > 0.05 ? '여는 쪽으로 밂' : '거의 힘 없음' });
    out.push({ label: '지금', value: cur.text });
    const principle = [
      '문을 놓으면 경첩 속 용수철이 문을 닫아요. 닫히기 직전에는 완충기가 늦춰서 조용히 닫혀요. 45° 넘게 열어 두면 용수철이 여는 쪽으로 밀어 열린 채 있어요.',
      '문은 고리 두 개에 매달려 있어요. 문이 돌면서 앞으로 빠져나오기 때문에 장 옆판 모서리에 부딪히지 않아요.',
      '용수철은 45° 아래에서는 닫는 쪽으로, 그 위에서는 여는 쪽으로 밀어요. 45° 에서는 용수철이 주황 고리가 도는 핀을 똑바로 밀어 고리를 돌리지 못하고, 그보다 더 열면 미는 방향이 핀의 반대편으로 넘어가요. 25° 아래에서는 고리 꼬리의 돌기가 완충기 막대를 눌러, 기름이 작은 구멍으로 천천히 빠지는 동안 문이 늦게 움직여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '1 단위는 10cm 이고, 문 폭은 줄였어요. 위에서 보이게 문 윗부분을 잘라 냈어요(살구색). 실물 경첩 컵은 둥근 통인데, 속이 보이게 네모난 상자로 그렸어요.' });
    out.push({ label: '메모', value: '고리 길이와 핀 자리, 용수철·완충기 자리는 모형으로 골랐어요. 열린 문이 장 안쪽으로 들어오는 양이 실제보다 커요. 두 고리는 높이를 달리해 겹치지 않게 했어요(파랑이 아래, 주황이 위).' });
    out.push({ label: '메모', value: '손은 보라, 용수철이 미는 힘은 검정, 완충기가 버티는 힘은 빨강 화살표예요. 완충기 속 기름은 그리지 않았어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '여닫기', hint: '문을 놓으면 저절로 닫히는데, 닫히기 직전부터 천천히 닫혀요.', view: VIEW0 },
      { id: 'top', label: '위에서 본 고리', hint: '고리 두 개 때문에 문이 열리며 앞으로 빠져나와요. 옆판에 부딪히지 않아요.', view: { pos: [-0.25, 3.9, 0.7], target: [-0.25, 1.2, 0.05] } },
      // 구도를 +z 로 0.08 옮기고 조금 물러났다: 넓은 화면에서 조작 칸이 연 문 쪽의 컵을 가렸다
      { id: 'soft', label: '완충기와 용수철', hint: '용수철이 문을 닫는 쪽으로 밀고, 25° 아래에서는 완충기 막대가 눌리며 늦춰요.', view: { pos: [-0.05, 2.68, 0.7], target: [-0.1, 1.2, -0.04] } }
    ],
    setStage,
    controls: [
      // 휴대전화에서는 첫 낱말만 보여서 「열림각」·「완충기」만으로 뜻이 통하게 했다.
      // 끝은 95°: 여는 쪽 평형(97.4°)을 넘으면 용수철이 닫는 쪽으로 밀어 「45° 넘게 열면 여는 쪽으로 밀어요」와 엇갈린다
      { id: 'release', label: '열림각 (손을 놓는 각)', min: 10, max: 95, step: 5, value: 40, unit: '°' },
      { id: 'damper', label: '완충기 (0 뺌 · 1 끼움)', min: 0, max: 1, step: 1, value: 1 }
    ],
    presets: [
      { label: '완충기로 닫기', values: { release: 40, damper: 1 } },
      { label: '완충기 없이', values: { release: 40, damper: 0 } },
      { label: '45° 넘게 열기', values: { release: 70, damper: 1 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual) return;
      relDeg = 40;
      damperOn = true;
      if (stopped()) {
        manual = false;
        tm = 0;
      } else if (man.ph !== 'reset') {
        man.ph = 'reset';
        man.thA = man.th;
        man.t = 0;
      }
      apply();
    },
    isManual: () => manual && man.ph !== 'reset',
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const h = dt * Math.max(0, speed);
      if (manual) stepMan(h);
      else tm += h;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
