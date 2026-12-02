// 028 접는 휴대폰의 경첩 — 나란한 두 축을 잇수가 같은 두 기어로 이어 두 몸통이 서로 반대로 같은 각도만큼 접히고,
// 화면은 길이를 그대로 둔 채 받침 판이 비켜난 빈 곳에서 둥근 호로 휜다.
// 설계표 docs/modern100-sheets/028.md · 식과 버퍼·상자 표는 kit/k028.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 10 초).
// 같은 휴대폰을 buildPhone(치수) 로 두 번 만든다: 작은 것(0단계)과 확대한 경첩(1·2단계). 확대한 것은 scale 이 아니라 치수가 다르다(몸통 길이·폭의 배율이 다름).
// 휘는 화면의 꼭짓점·법선은 미리 만든 버퍼를 고쳐 쓴다(매 프레임 새 지오메트리를 만들지 않는다). 음수 scale 은 쓰지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, spurGear, tag } from '../../mm507/kit';
import { turnArrows } from '../../mm507/kit/k101';
import { glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, stadiumShape, tubeProfile } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k028';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const DEG = K.DEG;

/** 지시선이 닿을 자리: 눈에 보이는 부품의 면 위에 두는 아주 작은 삼각형(보이지 않는 재질, 그리지 않는다) */
function anchorMesh(name: string): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1e-4, 0, 0, 0, 1e-4, 0], 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
  m.name = name;
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
}

/** +x 방향 화살표(꼬리가 원점). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const headL = 0.11;
  const sl = Math.max(0.01, len - headL);
  const sg = new THREE.CylinderGeometry(0.022, 0.022, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.055, headL, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - headL / 2, 0, 0);
  for (const g of [sg, hg]) {
    const m = mesh(g, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 20;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 상자 표의 상자 → 지오메트리. side −1 이면 x 범위를 −ℓ 로 바꾼다(음수 scale 을 쓰지 않는다) */
const bgeo = (b: K.Box, side: 1 | -1): THREE.BufferGeometry => (side > 0 ? boxGeo(b[0], b[1], b[2], b[3], b[4], b[5]) : boxGeo(-b[1], -b[0], b[2], b[3], b[4], b[5]));
const part = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geo, mat), name);

interface Mats {
  bodyR: THREE.Material;
  bodyL: THREE.Material;
  rim: THREE.Material;
  screen: THREE.Material;
  blue: THREE.Material;
  orange: THREE.Material;
  cover: THREE.Material;
  cut: THREE.Material;
  steelM: THREE.Material;
}

interface Phone {
  d: K.Dims;
  big: boolean;
  root: THREE.Group;
  rp: THREE.Group;
  lp: THREE.Group;
  buf: K.BendBuf;
  posA: THREE.BufferAttribute;
  norA: THREE.BufferAttribute;
  /** 2단계에서 숨기는 것(앞쪽 부품) / 1단계만 / 2단계만 / 1·2단계 */
  front: THREE.Object3D[];
  s1: THREE.Object3D[];
  s2: THREE.Object3D[];
  s12: THREE.Object3D[];
  hand: THREE.Group;
  edgeBuf: K.EdgeBuf | null;
  edgePos: THREE.BufferAttribute | null;
  edgeNor: THREE.BufferAttribute | null;
  ticks: THREE.Mesh[];
  turnR: ReturnType<typeof turnArrows> | null;
  turnL: ReturnType<typeof turnArrows> | null;
  rightGear: THREE.Group | null;
  leftGear: THREE.Group | null;
  /** 눈에 보이는 면 위의 지시선 자리 */
  mark: Record<string, THREE.Mesh>;
}

function buildPhone(d: K.Dims, big: boolean, M: Mats): Phone {
  const root = new THREE.Group();
  root.name = big ? 'bigPhone' : 'smallPhone';
  const rp = new THREE.Group();
  rp.name = 'rightPivot';
  rp.position.set(d.a, 0, 0);
  const lp = new THREE.Group();
  lp.name = 'leftPivot';
  lp.position.set(-d.a, 0, 0);
  root.add(rp, lp);
  const front: THREE.Object3D[] = [];
  const s1: THREE.Object3D[] = [];
  const s2: THREE.Object3D[] = [];
  const s12: THREE.Object3D[] = [];
  const mark: Record<string, THREE.Mesh> = {};
  const k = d.k;
  const sides = [
    { s: 1 as const, g: rp, nm: 'right' },
    { s: -1 as const, g: lp, nm: 'left' }
  ];
  const parts = K.movingParts(d);
  const armMat = (s: 1 | -1): THREE.Material => (s > 0 ? M.blue : M.orange);
  const ring = K.armRing(d);
  const ringGeo = (z0: number, z1: number): THREE.BufferGeometry => {
    const g = lathe(tubeProfile(ring.rIn, ring.rOut, z0, z1, 0), 40);
    g.rotateX(Math.PI / 2);
    return g;
  };
  const NAME: Partial<Record<K.MKey, string>> = { body: 'Body', bodyFront: 'BodyFront', rim: 'Rim', rimFront: 'RimFront', rimEnd: 'RimEnd', screen: 'Screen', plate: 'Plate' };

  for (const sd of sides) {
    for (const p of parts) {
      if (p.key === 'armBarF' || p.key === 'armBarB') {
        const front0 = p.key === 'armBarF';
        const m = part(merge([bgeo(p.b, sd.s), ringGeo(p.b[4], p.b[5])]), armMat(sd.s), sd.nm + (front0 ? 'Arm' : 'ArmBack'));
        sd.g.add(m);
        if (front0) front.push(m);
        continue;
      }
      const mat =
        p.key === 'body' || p.key === 'bodyFront' ? (sd.s > 0 ? M.bodyR : M.bodyL) : p.key === 'screen' ? M.screen : p.key === 'plate' ? armMat(sd.s) : M.rim;
      const m = part(bgeo(p.b, sd.s), mat, sd.nm + NAME[p.key]!);
      sd.g.add(m);
      if (p.key === 'bodyFront' || p.key === 'rimFront') front.push(m);
    }
    if (big) {
      // 잘린 면(살구색): 먼 쪽 끝의 몸통 단면(1·2단계), 그 앞쪽 몸통(1단계), 2단계의 앞면(z = Zs)
      const th = 0.003;
      const yb = -0.58 * k;
      const yt = -0.025 * k;
      const cutEnd = part(bgeo([d.Lb, d.Lb + th, yb, yt, d.Zb, d.Zs], sd.s), M.cut, sd.nm + 'CutEnd');
      const cutEndF = part(bgeo([d.Lb, d.Lb + th, yb, yt, d.Zs, d.Zf], sd.s), M.cut, sd.nm + 'CutEndFront');
      const cutFace = part(bgeo([0.19 * k, d.Lb, yb, yt, d.Zs, d.Zs + th], sd.s), M.cut, sd.nm + 'CutFace');
      for (const m of [cutEnd, cutEndF, cutFace]) {
        m.castShadow = false;
        sd.g.add(m);
      }
      s12.push(cutEnd);
      s1.push(cutEndF);
      s2.push(cutFace);
    }
  }

  // 작은 휴대폰: 화면의 그림 여섯 개(오른쪽 화면 위), 먼 쪽 끝 테두리는 위 표에서 만든다
  if (!big) {
    const icons = new THREE.Group();
    icons.name = 'icons';
    const cols = [0xffc93a, 0x5fcf80, 0xff7f6b];
    let n = 0;
    for (const l of [0.45, 0.85, 1.25]) {
      for (const z of [0.28, -0.28]) {
        const im = part(rboxGeo(l - 0.1, l + 0.1, 0.025 * k, 0.025 * k + 0.004, z - 0.1, z + 0.1, 0.03, 0.001), paint(cols[n % 3]!, { roughness: 0.45 }), 'icon' + n);
        im.castShadow = false;
        icons.add(im);
        n++;
      }
    }
    rp.add(icons);
  }

  // 고정된 부품: 경첩 덮개, 축 받침, 두 축
  const zr = K.zRanges(d);
  const covGeo = (z: [number, number]): THREE.BufferGeometry => merge(K.coverBoxes(d, z[0], z[1]).map((b) => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5])));
  root.add(part(covGeo(zr.coverBack), M.cover, 'hingeCover'));
  const covF = part(covGeo(zr.coverFront), M.cover, 'hingeCoverFront');
  root.add(covF);
  front.push(covF);
  const bracketGeo = (z: [number, number]): THREE.BufferGeometry =>
    merge([
      ...K.bracketBoxes(d, z[0], z[1]).map((b) => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5])),
      cylGeo('z', K.bracketRadius(d), z[0], z[1], d.a, 0, 32),
      cylGeo('z', K.bracketRadius(d), z[0], z[1], -d.a, 0, 32)
    ]);
  root.add(part(bracketGeo(zr.bracketBack), M.cover, 'pinBracketBack'));
  const brF = part(bracketGeo(zr.bracketFront), M.cover, 'pinBracket');
  root.add(brF);
  front.push(brF);
  const pinsGeo = (z: [number, number]): THREE.BufferGeometry => merge([cylGeo('z', K.pinRadius(d), z[0], z[1], d.a, 0, 24), cylGeo('z', K.pinRadius(d), z[0], z[1], -d.a, 0, 24)]);
  root.add(part(pinsGeo(zr.pinBack), M.steelM, 'hingePinsBack'));
  const pinsF = part(pinsGeo(zr.pinFront), M.steelM, 'hingePins');
  root.add(pinsF);
  front.push(pinsF);
  if (!big) {
    const cg = extrude(stadiumShape(-0.1, 0, 0.1, 0, 0.026), 0.02, 0, 16);
    cg.translate(0, 0, 0.764);
    root.add(part(cg, M.cover, 'hingeEndCap'));
  }
  if (big) {
    const cc = part(covGeo([d.Zs, d.Zs + 0.003]), M.cut, 'hingeCoverCut');
    cc.castShadow = false;
    root.add(cc);
    s2.push(cc);
  }

  // 기어(확대한 것에만): 18개와 18개. 왼쪽은 10° 미리 돌려 둔다(φ 는 피벗이 준다)
  let rightGear: THREE.Group | null = null;
  let leftGear: THREE.Group | null = null;
  if (big) {
    const mk = (s: 1 | -1, color: number): THREE.Group => {
      const gr = spurGear(K.TEETH, K.MODULE, { width: K.GEAR_W, spokes: 0 });
      const body = gr.children[0] as THREE.Mesh;
      (body.material as THREE.Material).dispose();
      body.material = paint(color, { roughness: 0.45 });
      const nm = s > 0 ? 'right' : 'left';
      body.name = nm + 'GearBody';
      gr.name = nm + 'Gear';
      gr.position.set(0, 0, d.Zf + 0.079);
      // 노란 표시: 펴진 자세에서 두 기어 모두 위를 향하게
      const mk0 = gr.children[1] as THREE.Mesh;
      if (s > 0) {
        mk0.position.set(0, 0.215, mk0.position.z);
        mk0.rotation.z = Math.PI / 2;
      } else {
        gr.rotation.z = K.LEFT_PRE;
        mk0.position.set(0.0373, 0.2117, mk0.position.z);
        mk0.rotation.z = 80 * DEG;
      }
      (s > 0 ? rp : lp).add(gr);
      s1.push(gr);
      return gr;
    };
    rightGear = mk(1, BLUE);
    leftGear = mk(-1, ORANGE);
  }

  // 손의 힘(오른쪽 몸통에만)
  const hand = makeArrow(big ? 0.26 : 0.3, PURPLE, 'handArrow');
  hand.visible = false;
  rp.add(hand);

  // 휘는 화면(버퍼를 고쳐 쓴다)
  const buf = K.makeBendBuf(d);
  const geo = new THREE.BufferGeometry();
  const posA = new THREE.BufferAttribute(buf.pos, 3);
  const norA = new THREE.BufferAttribute(buf.nor, 3);
  posA.setUsage(THREE.DynamicDrawUsage);
  norA.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posA);
  geo.setAttribute('normal', norA);
  geo.setIndex(new THREE.BufferAttribute(buf.index, 1));
  const bend = part(geo, M.screen, 'bendScreen');
  bend.frustumCulled = false;
  root.add(bend);

  let edgeBuf: K.EdgeBuf | null = null;
  let edgePos: THREE.BufferAttribute | null = null;
  let edgeNor: THREE.BufferAttribute | null = null;
  const ticks: THREE.Mesh[] = [];
  let turnR: ReturnType<typeof turnArrows> | null = null;
  let turnL: ReturnType<typeof turnArrows> | null = null;
  if (big) {
    edgeBuf = K.makeEdgeBuf(d);
    const eg = new THREE.BufferGeometry();
    edgePos = new THREE.BufferAttribute(edgeBuf.pos, 3);
    edgeNor = new THREE.BufferAttribute(edgeBuf.nor, 3);
    edgePos.setUsage(THREE.DynamicDrawUsage);
    edgeNor.setUsage(THREE.DynamicDrawUsage);
    eg.setAttribute('position', edgePos);
    eg.setAttribute('normal', edgeNor);
    eg.setIndex(new THREE.BufferAttribute(edgeBuf.index, 1));
    const em = named(new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: 0x35d0ff, side: THREE.DoubleSide })), 'bendEdge');
    em.frustumCulled = false;
    em.castShadow = false;
    em.receiveShadow = false;
    em.userData.noAO = true;
    setMM(em, { kind: 'flow' });
    root.add(em);
    s2.push(em);

    const tg = new THREE.Group();
    tg.name = 'bendTicks';
    const tm = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 9; i++) {
      const t = named(new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.07, 0.006), tm), 'bendTick' + i);
      t.castShadow = false;
      t.receiveShadow = false;
      t.userData.noAO = true;
      tg.add(t);
      ticks.push(t);
    }
    setMM(tg, { kind: 'flow' });
    root.add(tg);
    s2.push(tg);

    turnR = turnArrows(0.3, 'z');
    turnL = turnArrows(0.3, 'z');
    turnR.group.name = 'turnRight';
    turnL.group.name = 'turnLeft';
    turnR.group.position.set(d.a, 0, d.Zf + 0.23);
    turnL.group.position.set(-d.a, 0, d.Zf + 0.23);
    root.add(turnR.group, turnL.group);
    s1.push(turnR.group, turnL.group);
  }

  // 지시선 자리: 눈에 보이는 면 위(몸통은 앞면 가운데, 받침 판은 앞 끝 면 가운데 등)
  const addMark = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
    const m = anchorMesh(name);
    m.position.set(x, y, z);
    parent.add(m);
    mark[name] = m;
    return m;
  };
  if (!big) {
    addMark('rightBodyMark', rp, 0.85, -0.3 * k, d.Zf + 0.0003);
    addMark('leftBodyMark', lp, -0.85, -0.3 * k, d.Zf + 0.0003);
    addMark('bendMark', root, 0, 0, 0);
  } else {
    addMark('rightPlateMark', rp, -0.15 * k, -0.05 * k, d.Zs + 0.0005);
    addMark('leftPlateMark', lp, 0.15 * k, -0.05 * k, d.Zs + 0.0005);
    addMark('bendMark', root, 0, 0, 0);
    addMark('coverCutMark', root, 0, -0.55 * k, d.Zs + 0.0035);
    addMark('coverFrontMark', root, 0, -0.55 * k, zr.coverFront[1] + 0.0005);
    addMark('pinMark', root, d.a, 0.04, zr.pinFront[1] + 0.0005);
    addMark('rightGearMark', rightGear!, 0, 0, K.GEAR_W / 2);
    addMark('leftGearMark', leftGear!, 0, 0, K.GEAR_W / 2);
  }
  return { d, big, root, rp, lp, buf, posA, norA, front, s1, s2, s12, hand, edgeBuf, edgePos, edgeNor, ticks, turnR, turnL, rightGear, leftGear, mark };
}

export default function buildD028(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.6));

  const M: Mats = {
    bodyR: paint(0xb5cbe0, { roughness: 0.45 }),
    bodyL: paint(0xe3cdb5, { roughness: 0.45 }),
    rim: paint(0x34414c, { roughness: 0.5 }),
    screen: paint(0x1f5f9f, { roughness: 0.35 }),
    blue: paint(BLUE, { roughness: 0.45 }),
    orange: paint(ORANGE, { roughness: 0.45 }),
    cover: paint(0x5f7888, { roughness: 0.5 }),
    cut: paint(CUT, { roughness: 0.6, metalness: 0 }),
    steelM: steel()
  };

  const small = buildPhone(K.SMALL, false, M);
  small.root.position.set(0, 0.296, 0);
  const bigP = buildPhone(K.BIG, true, M);
  bigP.root.position.set(0, 0.76, 0);
  g.add(small.root, bigP.root);

  // ═════════════ 이름표 ═════════════
  const labelRoot = new THREE.Group();
  labelRoot.name = 'labels';
  g.add(labelRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface LabelDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target: THREE.Object3D | null;
    scale: number;
    still?: boolean;
  }
  const bigB = (sx: 1 | -1, z: number, stage: number, text: string): LabelDef => ({ stage, text, pos: [sx * 1.74, 0.47, z], target: null, scale: 0.5 });
  const defs: LabelDef[] = [
    { stage: 0, text: '오른쪽 몸통', pos: [1.3, 0.12, 0.95], target: small.mark['rightBodyMark']!, scale: 0.65 },
    { stage: 0, text: '왼쪽 몸통', pos: [-1.3, 0.12, 0.95], target: small.mark['leftBodyMark']!, scale: 0.65 },
    { stage: 0, text: '휘는 화면', pos: [0, 2.15, -0.5], target: small.mark['bendMark']!, scale: 0.65 },
    bigB(1, 0.7, 1, '오른쪽 몸통'),
    bigB(-1, 0.7, 1, '왼쪽 몸통'),
    { stage: 1, text: '나란한 두 축', pos: [0, 1.72, 0.95], target: bigP.mark['pinMark']!, scale: 0.5 },
    { stage: 1, text: '왼쪽 기어', pos: [-0.85, 0.06, 1.0], target: bigP.mark['leftGearMark']!, scale: 0.5, still: true },
    { stage: 1, text: '오른쪽 기어', pos: [0.85, 0.06, 1.0], target: bigP.mark['rightGearMark']!, scale: 0.5, still: true },
    { stage: 1, text: '경첩 덮개', pos: [0, -0.12, 1.0], target: bigP.mark['coverFrontMark']!, scale: 0.5 },
    bigB(1, 0.5, 2, '오른쪽 몸통'),
    bigB(-1, 0.5, 2, '왼쪽 몸통'),
    { stage: 2, text: '휘는 화면', pos: [0, 1.72, 0.6], target: bigP.mark['bendMark']!, scale: 0.5 },
    { stage: 2, text: '왼쪽 받침 판', pos: [-0.95, 0.06, 0.9], target: bigP.mark['leftPlateMark']!, scale: 0.5 },
    { stage: 2, text: '오른쪽 받침 판', pos: [0.95, 0.06, 0.9], target: bigP.mark['rightPlateMark']!, scale: 0.5 },
    { stage: 2, text: '경첩 덮개', pos: [0, -0.14, 0.9], target: bigP.mark['coverCutMark']!, scale: 0.5 }
  ];
  const labels: { lg: THREE.Group; def: LabelDef }[] = [];
  for (const def of defs) {
    const lg = new THREE.Group();
    lg.name = `label_${def.stage}_${def.text}`;
    const sp = tag(def.text, v3(0, 0, 0));
    if (def.still === true) sp.userData.leaderStill = true;
    lg.add(leaderTo(sp, def.target ?? noLeader));
    lg.position.set(...def.pos);
    lg.scale.setScalar(def.scale);
    labelRoot.add(lg);
    labels.push({ lg, def });
  }
  const labelsOf = (stg: number, text: string): THREE.Group => labels.find((l) => l.def.stage === stg && l.def.text === text)!.lg;
  const lbR0 = labelsOf(0, '오른쪽 몸통');
  const lbL0 = labelsOf(0, '왼쪽 몸통');
  const lbBend0 = labelsOf(0, '휘는 화면');
  const lbR1 = labelsOf(1, '오른쪽 몸통');
  const lbL1 = labelsOf(1, '왼쪽 몸통');
  const lbR2 = labelsOf(2, '오른쪽 몸통');
  const lbL2 = labelsOf(2, '왼쪽 몸통');

  // ═════════════ 상태와 그리기 ═════════════
  let tm = 0;
  let stage = 0;
  let phiNow = 0;
  let dNow = 0;
  const bp = K.newBP();
  const tmpV = new THREE.Vector3();
  const Z = v3(0, 0, 1);

  const showPhone = (P: Phone, st: number): void => {
    P.root.visible = P.big ? st >= 1 : st === 0;
    for (const o of P.front) o.visible = st !== 2;
    for (const o of P.s1) o.visible = st === 1;
    for (const o of P.s2) o.visible = st === 2;
    for (const o of P.s12) o.visible = st >= 1;
  };

  const pose = (P: Phone, phi: number): void => {
    P.rp.rotation.z = phi;
    P.lp.rotation.z = -phi;
    P.buf.fill(phi);
    P.posA.needsUpdate = true;
    P.norA.needsUpdate = true;
    // 지시선 자리: 휘는 화면의 가운데 윗면
    K.bendPoint(0, phi, P.d.a, bp);
    P.mark['bendMark']!.position.set(0, bp.Y + P.d.T * Math.cos(bp.th), P.big ? 0.2 : 0);
  };

  // 조작: 두 몸통 사이의 펼친 각도 v(0° 닫힘 ~ 180° 다 펼침) → φ = (180° − v)/2. 자동 움직임과 같은 pose·버퍼를 쓴다
  const OPEN_MAX = 180;
  let manual = false;
  let phiM = 0;
  /** 자동으로 돌아올 때 이어 주기: 돌아온 시각과 그때의 φ(없으면 −1) */
  let resumeT = -1;
  let resumeFrom = 0;
  /** 마지막으로 값을 바꾼 시각과 방향(+1 접는 쪽, −1 펴는 쪽): 짧게 손·기어 화살표를 보인다 */
  let chT = -1;
  let chDir = 0;
  const RESUME = 0.6;
  const SHOW_ARROW = 0.5;
  const phiOfOpen = (v: number): number => ((OPEN_MAX - Math.max(0, Math.min(OPEN_MAX, v))) / 2) * DEG;

  const apply = (): void => {
    let phi: number;
    let vel: number;
    if (manual) {
      phi = phiM;
      vel = tm - chT < SHOW_ARROW && chDir !== 0 ? chDir * 10 * DEG : 0;
    } else if (resumeT >= 0) {
      const w = Math.max(0, Math.min(1, (tm - resumeT) / RESUME));
      const sm = w * w * (3 - 2 * w);
      phi = resumeFrom * (1 - sm) + K.drive(tm) * sm;
      vel = K.dphi(tm) * sm;
      if (w >= 1) resumeT = -1;
    } else {
      phi = K.drive(tm);
      vel = K.dphi(tm);
    }
    phiNow = phi;
    dNow = vel / DEG;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const moving = Math.abs(dNow) > 1;
    const folding = dNow > 0;
    const P = stage === 0 ? small : bigP;
    showPhone(small, stage);
    showPhone(bigP, stage);
    pose(P, phi);

    // 손의 힘
    P.hand.visible = moving && (P.big || folding || phi >= 15 * DEG);
    P.hand.rotation.z = folding ? Math.PI / 2 : -Math.PI / 2;
    if (P.big) P.hand.position.set(1.1, -0.28, stage === 2 ? P.d.Zs + 0.06 : P.d.Zf + 0.06);
    else P.hand.position.set(1.35, 0, P.d.Zf + 0.06);

    if (stage === 0) {
      lbR0.position.set(0.55 + 0.75 * c, 0.12 + 0.35 * s, 0.95);
      lbL0.position.set(-0.55 - 0.75 * c, 0.12 + 0.35 * s, 0.95);
      // 설계표는 65° 였으나 이 시점에서는 59° 부터 화면 가운데가 오른쪽 몸통에 가려진다(레이로 확인) → 57° 에서 숨김
      lbBend0.visible = phi <= 57 * DEG;    } else {
      // 확대한 몸통의 앞면의 점(몸통을 따라간다)
      const bx = 0.5 + 0.95 * c + 0.29 * s;
      const by = 0.76 + 0.95 * s - 0.29 * c;
      const [a1, a2] = stage === 1 ? [lbR1, lbL1] : [lbR2, lbL2];
      a1.position.set(bx, by, stage === 1 ? 0.7 : 0.5);
      a2.position.set(-bx, by, stage === 1 ? 0.7 : 0.5);
    }
    if (stage === 1) {
      const sg = moving ? (folding ? 1 : -1) : 0;
      bigP.turnR!.set(sg);
      bigP.turnL!.set(-sg);
      // 기어 지시선 자리는 공간에 고정(기어와 함께 돌지 않게): 기어 평면의 한 점
      const place = (gr: THREE.Group, piv: THREE.Group, mk: THREE.Mesh, sx: 1 | -1): void => {
        // 기어 중심에서 이름표 쪽(아래 바깥) 반지름 0.33 인 점
        tmpV.set(sx * 0.35, -0.7, 0).normalize().multiplyScalar(0.33);
        tmpV.applyAxisAngle(Z, -(piv.rotation.z + gr.rotation.z));
        mk.position.set(tmpV.x, tmpV.y, K.GEAR_W / 2);
      };
      place(bigP.rightGear!, bigP.rp, bigP.mark['rightGearMark']!, 1);
      place(bigP.leftGear!, bigP.lp, bigP.mark['leftGearMark']!, -1);
    }
    if (stage === 2) {
      const P2 = bigP;
      P2.edgeBuf!.fill(phi);
      P2.edgePos!.needsUpdate = true;
      P2.edgeNor!.needsUpdate = true;
      for (let i = 0; i < 9; i++) {
        K.bendPoint(-P2.d.H + (P2.d.H * i) / 4, phi, P2.d.a, bp);
        const t = P2.ticks[i]!;
        t.position.set(bp.X, bp.Y, P2.d.Zs + 0.009);
        t.rotation.z = bp.th;
      }
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const l of labels) l.lg.visible = l.def.stage === stage;
    apply();
  };
  setStage(0);

  // ═════════════ 화면 문구 ═════════════
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const deg = phiNow / DEG;
    out.push({ label: '오른쪽 몸통이 돈 각도', value: `${deg.toFixed(0)}°` });
    out.push({ label: '왼쪽 몸통이 돈 각도', value: `${deg.toFixed(0)}° (반대쪽)` });
    out.push({ label: '두 몸통 사이의 각도', value: `${(180 - 2 * deg).toFixed(0)}°` });
    if (stage === 1) out.push({ label: '두 기어의 잇수', value: '18개와 18개' });
    if (stage === 2) {
      out.push({ label: '휘는 부분의 길이', value: '처음과 같음 (100%)' });
      const a = K.BIG.a;
      const r = (a + K.sOf(phiNow, a)) / Math.max(phiNow, 1e-9);
      out.push({ label: '휜 호의 반지름', value: deg < 5 ? '거의 평평함' : `닫았을 때의 ${(r / a).toFixed(1)}배` });
    }
    if (manual) out.push({ label: '조작', value: `두 몸통 사이를 ${(180 - 2 * deg).toFixed(0)}°로 직접 정했어요` });
    const principle = [
      '두 몸통은 경첩 속의 기어로 이어져 있어요. 그래서 한쪽만 밀어도 다른 쪽이 같은 각도로 따라와요.',
      '맞물린 두 기어는 서로 반대로 돌아요. 잇수가 같으니 도는 각도도 같고, 기어에 붙은 두 몸통도 같은 각도로 접혀요.',
      '두 축을 화면과 같은 높이에 두고, 안쪽 화면은 몸통에 붙이지 않았어요. 그래서 화면은 늘어나지 않고 빈 곳 안에서 둥글게 휘어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '기어와 경첩, 휘는 부분을 아주 크게 그렸어요. 닫았을 때의 틈도 실제보다 커요.' });
    out.push({ label: '메모', value: '기어를 네 개 쓰거나 기어 없이 캠으로 잇는 제품도 있어요. 축의 자리, 받침 판이 비켜나는 방법, 휘는 모양도 제품마다 달라요.' });
    out.push({ label: '메모', value: '원하는 각도에서 멈춰 있게 하는 장치와 자석은 생략했어요. 경첩 덮개는 바닥에 고정했어요. 확대한 단계에서는 몸통을 자르고, 휘는 화면을 볼 때는 앞쪽의 기어도 숨겼어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '접었다 펴기', hint: '오른쪽 몸통만 밀어요. 왼쪽 몸통은 어떻게 움직이는지 보세요.', view: { pos: [1.7, 2.45, 4.05], target: [0, 0.74, 0] } },
      { id: 'gears', label: '두 축과 기어', hint: '두 기어의 노란 표시를 보세요. 서로 반대로, 같은 각도만큼 돌아요.', view: { pos: [0.35, 1.75, 5.15], target: [0, 1.05, 0.3] } },
      { id: 'bend', label: '휘는 화면', hint: '접으면 두 받침 판이 비켜나 빈 곳이 생겨요. 하늘색 부분은 길이가 그대로인 채 둥글게 휘어요.', view: { pos: [0.2, 1.6, 4.95], target: [0, 1.05, 0.2] } }
    ],
    setStage,
    controls: [{ id: 'open', label: '펼친 각도', min: 0, max: OPEN_MAX, step: 5, value: OPEN_MAX, unit: '°' }],
    presets: [
      { label: '닫음', values: { open: 0 } },
      { label: '반쯤', values: { open: 90 } },
      { label: '다 펼침', values: { open: OPEN_MAX } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'open') return;
      const next = phiOfOpen(v);
      if (manual) {
        if (Math.abs(next - phiM) > 1e-9) {
          chDir = next > phiM ? 1 : -1;
          chT = tm;
        }
      } else {
        chDir = next > phiNow ? 1 : -1;
        chT = tm;
      }
      manual = true;
      resumeT = -1;
      phiM = next;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      resumeFrom = phiM;
      resumeT = tm;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [1.7, 2.45, 4.05], target: [0, 0.74, 0] },
    dispose(): void {
      labelRoot.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
