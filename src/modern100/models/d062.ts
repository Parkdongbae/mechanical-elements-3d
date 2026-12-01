// 062 공기로 붙잡는 흡착 컵 — 노즐 빨림으로 컵 속 압력을 낮춘다. 설계표 docs/modern100-sheets/062.md · 식은 kit/k062.ts.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k062';

type P2 = [number, number];
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** η(장치 중심 기준 높이) → head 로컬 y */
const ey = (pts: P2[]): P2[] => pts.map(([x, e]) => [x, e + 1.54] as P2);

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 와 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
}

/** 압력 화살표(끝이 원점, +y 로 뻗는다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): { grp: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh; set: (len: number) => void } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.013, 0.013, 1, 10);
  sg.translate(0, 0.5, 0);
  const shaft = mesh(sg, m);
  const head = mesh(new THREE.ConeGeometry(0.035, 0.065, 14), m);
  shaft.castShadow = head.castShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    const hl = Math.min(0.065, Math.max(0.02, len * 0.6));
    shaft.scale.y = Math.max(0.001, len - hl);
    shaft.scale.x = shaft.scale.z = 1;
    head.position.y = len - hl / 2;
    head.scale.y = hl / 0.065;
  };
  return { grp, shaft, head, set };
}

/** 잘라 본 장치의 조각: 다각형을 z −0.28~0 로 압출하고 앞면에 같은 모양의 판을 붙인다 */
function slab(name: string, pts: P2[], mat: THREE.Material, faceMat: THREE.Material | null, parent: THREE.Object3D): THREE.Group {
  const shape = shapeFrom(pts);
  const grp = named(new THREE.Group(), name);
  const body = named(mesh(extrude(shape, 0.28).translate(0, 0, -0.28), mat), `${name}Body`);
  grp.add(body);
  if (faceMat !== null) {
    const f = named(mesh(extrude(shape, 0.004), faceMat), `${name}Face`);
    f.castShadow = false;
    f.receiveShadow = false;
    grp.add(f);
  }
  parent.add(grp);
  return grp;
}

export default function buildD062(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 2.7));

  // ───────────── 재질 ─────────────
  const matBody = paint(0x7f9cae);
  const matCutFace = paint(0xf2c79b, { roughness: 0.6 });
  const matNozzle = paint(0xf2b619);
  const matBack = paint(0xdfe9ef);
  const matGateR = paint(0xc84f45);
  const matGateG = paint(0x2f8a52);
  const matCoil = paint(0xc87545);
  const matCup = paint(0x37414b);
  const matCupFace = paint(0x6b7782);
  const matPlate = paint(0x8fc4dd, { grain: false });
  const matSupport = paint(0x6f8291);
  const matColumn = paint(0x4f6678);
  const matHose = paint(0x2f7fd8);
  const matMuff = paint(0x9aa8b3);
  const matDark = paint(0x2a3540, { grain: false });

  // ───────────── 판·받침·기둥(세계에 고정) ─────────────
  const plateGroup = named(new THREE.Group(), 'plateGroup');
  g.add(plateGroup);
  const plateCut = named(mesh(boxGeo(-1.35, 1.35, 0.4, 0.5, -0.75, 0), matPlate), 'plateCut');
  const plateFull = named(mesh(boxGeo(-1.35, 1.35, 0.4, 0.5, -0.75, 0.75), matPlate), 'plateFull');
  plateCut.receiveShadow = plateFull.receiveShadow = false;
  plateGroup.add(plateCut, plateFull);
  addTip('tipPlate0', plateFull, 1.1, 0.45, 0.751);
  addTip('tipPlateCut', plateCut, 1.15, 0.45, 0.003);
  addTip('tipPlateCut2', plateCut, -1.15, 0.45, 0.003);
  const supports = named(
    mesh(merge([boxGeo(1.05, 1.35, 0.18, 0.4, -0.6, 0), boxGeo(-1.35, -1.05, 0.18, 0.4, -0.6, 0)]), matSupport),
    'plateSupportsCut'
  );
  const supportsFull = named(
    mesh(merge([boxGeo(1.05, 1.35, 0.18, 0.4, -0.6, 0.6), boxGeo(-1.35, -1.05, 0.18, 0.4, -0.6, 0.6)]), matSupport),
    'plateSupportsFull'
  );
  g.add(supports, supportsFull);
  const column = named(mesh(boxGeo(-0.16, 0.16, 0.18, 3.0, -1.1, -0.85), matColumn), 'armColumn');
  g.add(column);

  // ───────────── head(로컬 y 0 = 눌리지 않은 컵 아래 끝) ─────────────
  const head = named(new THREE.Group(), 'head');
  g.add(head);
  const carriage = named(
    mesh(
      merge([
        boxGeo(-0.25, 0.25, 1.3, 1.75, -0.85, -0.34),
        boxGeo(0.16, 0.25, 1.3, 1.75, -1.1, -0.85),
        boxGeo(-0.25, -0.16, 1.3, 1.75, -1.1, -0.85)
      ]),
      matColumn
    ),
    'headCarriage'
  );
  head.add(carriage);

  // ───────────── 잘라 본 장치(z ≤ 0 만 남김) ─────────────
  const cutG = named(new THREE.Group(), 'cutHead');
  head.add(cutG);
  cutG.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh === true) m.receiveShadow = false;
  });
  slab('upperBody', ey([[-1.9, 0.11], [-1.62, 0.11], [-1.62, 0.37], [-1.54, 0.37], [-1.54, 0.11], [-0.95, 0.11], [-0.95, 0.28], [0.22, 0.28], [0.22, 0.2], [0.45, 0.1], [1.0, 0.1], [1.9, 0.22], [1.9, 0.42], [-1.9, 0.42]]), matBody, matCutFace, cutG);
  slab('lowerBodyL', ey([[-1.9, -0.42], [-0.1, -0.42], [-0.1, -0.28], [-0.95, -0.28], [-0.95, -0.11], [-1.9, -0.11]]), matBody, matCutFace, cutG);
  slab('lowerBodyR', ey([[0.1, -0.42], [1.9, -0.42], [1.9, -0.22], [1.0, -0.1], [0.45, -0.1], [0.22, -0.2], [0.22, -0.28], [0.1, -0.28]]), matBody, matCutFace, cutG);
  // 좁은 노즐: 위·아래 조각. 아래는 η 축을 거울로 뒤집고 점 순서도 바꿔 감긴다
  const nozTop: P2[] = ey([[-0.95, 0.11], [-0.45, 0.045], [-0.25, 0.045], [-0.25, 0.08], [-0.8, 0.22], [-0.8, 0.28], [-0.95, 0.28]]);
  const nozBot: P2[] = [...nozTop].reverse().map(([x, y]) => [x, 3.08 - y] as P2);
  slab('nozzleTop', nozTop, matNozzle, matNozzle, cutG);
  slab('nozzleBot', nozBot, matNozzle, matNozzle, cutG);
  // 빨림 관과 밸브 몸(상자)
  const blocks = named(
    mesh(
      merge([
        boxGeo(-0.25, -0.1, 0.7, 1.12, -0.28, 0),
        boxGeo(0.1, 0.85, 0.7, 0.76, -0.28, 0),
        boxGeo(0.1, 0.5, 0.9, 1.12, -0.28, 0),
        boxGeo(0.58, 0.85, 0.9, 1.12, -0.28, 0)
      ]),
      matBody
    ),
    'lowerBlocks'
  );
  cutG.add(blocks);
  const blockFaces = named(
    mesh(
      merge([
        boxGeo(-0.25, -0.1, 0.7, 1.12, 0, 0.004),
        boxGeo(0.1, 0.85, 0.7, 0.76, 0, 0.004),
        boxGeo(0.1, 0.5, 0.9, 1.12, 0, 0.004),
        boxGeo(0.58, 0.85, 0.9, 1.12, 0, 0.004)
      ]),
      matCutFace
    ),
    'lowerBlocksFace'
  );
  blockFaces.castShadow = blockFaces.receiveShadow = false;
  cutG.add(blockFaces);
  // 컵 목 구멍 뒤를 막는 판
  cutG.add(named(mesh(boxGeo(-0.1, 0.1, 0.7, 0.74, -0.28, -0.1), matBody), 'channelFloor'));
  // 뒤쪽 막음(옅은 색)
  cutG.add(
    named(
      mesh(merge([boxGeo(-1.9, 1.9, 1.12, 1.96, -0.34, -0.28), boxGeo(-0.25, 0.85, 0.7, 1.12, -0.34, -0.28)]), matBack),
      'cutBack'
    )
  );
  // 1·2단계 이름표 지시선 끝(잘린 면 위)
  addTip('tipSupply', cutG, -1.25, 1.78, 0.006);
  addTip('tipNozzle', cutG, -0.6, 1.42, 0.003);
  addTip('tipChamber', cutG, -0.02, 1.74, -0.278);
  addTip('tipMix', cutG, 0.72, 1.79, 0.006);
  addTip('tipDiff', cutG, 1.55, 1.24, 0.006);
  addTip('tipSuct', cutG, -0.18, 0.92, 0.006);


  // ───────────── 두 밸브 문(홈 안을 오르내린다) ─────────────
  const supplyGate = named(mesh(boxGeo(-1.62, -1.54, 1.43, 1.67, -0.278, -0.002), matGateR), 'supplyGate');
  head.add(supplyGate);
  const ventGate = named(mesh(boxGeo(0.5, 0.58, 0.76, 0.96, -0.278, -0.002), matGateG), 'ventGate');
  head.add(ventGate);
  addTip('tipVent', ventGate, 0.54, 0.93, 0);
  const coils = named(
    mesh(
      merge([
        boxGeo(0.4, 0.5, 0.96, 1.08, 0.004, 0.03),
        boxGeo(0.58, 0.68, 0.96, 1.08, 0.004, 0.03),
        boxGeo(-1.74, -1.62, 1.72, 1.88, 0.004, 0.03),
        boxGeo(-1.54, -1.42, 1.72, 1.88, 0.004, 0.03)
      ]),
      matCoil
    ),
    'valveCoils'
  );
  cutG.add(coils);

  // ───────────── 겉모습(0단계) ─────────────
  const fullG = named(new THREE.Group(), 'headFull');
  head.add(fullG);
  fullG.add(
    named(
      mesh(merge([boxGeo(-1.9, 1.9, 1.12, 1.96, -0.34, 0.34), boxGeo(-0.25, 0.85, 0.7, 1.12, -0.28, 0.28)]), matBody),
      'bodyFull'
    )
  );
  const hoseGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.18, 20);
  hoseGeo.rotateZ(-Math.PI / 2);
  hoseGeo.translate(-1.99, 1.54, 0);
  fullG.add(named(mesh(hoseGeo, matHose), 'inletHose'));
  const muffGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 24);
  muffGeo.rotateZ(-Math.PI / 2);
  muffGeo.translate(1.99, 1.54, 0);
  fullG.add(named(mesh(muffGeo, matMuff), 'outletMuffler'));
  fullG.add(named(mesh(boxGeo(0.85, 0.854, 0.76, 0.9, -0.07, 0.07), matDark), 'ventPort'));
  addTip('tipDevice', fullG, -0.2, 1.75, 0.341);
  addTip('tipHose', fullG, -1.99, 1.54, 0.151);
  addTip('tipMuffler', fullG, 1.99, 1.54, 0.241);

  // ───────────── 고무 컵(닫힌 단면. Lathe 는 단면을 닫지 않으므로 첫 점을 다시 붙인다) ─────────────
  const cupPts: P2[] = [
    [0.1, 0.46], [0.42, 0.46], [0.6, 0], [0.76, 0], [0.76, 0.05], [0.56, 0.56], [0.2, 0.56], [0.2, 0.7], [0.1, 0.7]
  ];
  const lathePts = cupPts.map(([r, y]) => new THREE.Vector2(r, y));
  lathePts.push(lathePts[0]!.clone()); // 닫힌 단면: 첫 점을 다시 붙인다
  const cupFull = named(new THREE.Mesh(new THREE.LatheGeometry(lathePts, 36), matCup), 'cupFull');
  const cupCut = named(new THREE.Mesh(new THREE.LatheGeometry(lathePts, 28, Math.PI / 2, Math.PI), matCup), 'cupCut');
  cupFull.castShadow = cupCut.castShadow = true;
  head.add(cupFull, cupCut);
  // z = 0 의 두 잘린 면(+x 쪽과 −x 쪽). 음수 scale 대신 x 뒤집은 단면을 따로 만들고 cupCut 에 붙인다(1·2단계에 보임)
  const faceShape = shapeFrom(cupPts);
  const facePos = named(mesh(new THREE.ShapeGeometry(faceShape), matCupFace), 'cupFacePos');
  // x 를 뒤집으면 감기도 뒤집히므로 점 순서를 거꾸로 돌려 법선을 +z 로 유지한다
  const faceNeg = named(mesh(new THREE.ShapeGeometry(shapeFrom([...cupPts].reverse().map(([r, y]) => [-r, y] as P2))), matCupFace), 'cupFaceNeg');
  cupCut.add(facePos, faceNeg);
  addTip('tipCup0', cupFull, -0.335, 0.5, 0.48);
  addTip('tipCupCut', cupCut, -0.42, 0.52, 0.003);
  // 눌림 d 에 따라 정점을 다시 놓는다(처음 y < 0.46 만). 몸은 √(x²+z²), 잘린 면은 |x|
  interface CupGeo { mesh: THREE.Mesh; base: Float32Array; face: boolean }
  const cupGeos: CupGeo[] = [];
  const regCup = (m: THREE.Mesh, face: boolean): void => {
    const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
    cupGeos.push({ mesh: m, base: new Float32Array(pos.array as Float32Array), face });
  };
  regCup(cupFull, false);
  regCup(cupCut, false);
  regCup(facePos, true);
  regCup(faceNeg, true);
  let lastD = -1;
  const deformCup = (d: number): void => {
    if (d === lastD) return;
    lastD = d;
    for (const cg of cupGeos) {
      const attr = cg.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const x0 = cg.base[i]!;
        const y0 = cg.base[i + 1]!;
        const z0 = cg.base[i + 2]!;
        if (y0 >= 0.46) continue;
        const r = cg.face ? Math.abs(x0) : Math.sqrt(x0 * x0 + z0 * z0);
        const k = 1 - y0 / 0.46;
        const r2 = r + 0.5 * d * k;
        const s = r > 1e-9 ? r2 / r : 0;
        arr[i] = x0 * s;
        arr[i + 1] = d + y0 * (0.46 - d) / 0.46;
        arr[i + 2] = z0 * s;
      }
      attr.needsUpdate = true;
      cg.mesh.geometry.computeBoundingBox();
      cg.mesh.geometry.computeBoundingSphere();
    }
  };

  // ───────────── 흐름의 점(r 0.024, z 0.03, 깊이 검사 켬) ─────────────
  const mkDots = (name: string, color: number, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 10, 8), paint(color, { grain: false }), n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    head.add(im);
    return im;
  };
  const dotsBlue = mkDots('dotsBlue', 0x2f7fd8, 20);
  const dotsPre = mkDots('dotsPre', 0xf08c1e, 12);
  const dotsPost = mkDots('dotsPost', 0xf08c1e, 12);
  const dotsOut = mkDots('dotsOut', 0xf08c1e, 12);
  const dotsGreen = mkDots('dotsGreen', 0x2fae5a, 14);
  const dotsCup = mkDots('dotsCup', 0xf08c1e, 20);
  const tmpM = new THREE.Matrix4();
  const pp = { x: 0, y: 0 };
  /** 점 하나를 (x, y, z 0.03) 에 놓는다. s 가 작으면 숨긴다 */
  const put = (d: THREE.InstancedMesh, i: number, x: number, y: number, s: number): void => {
    const sc = s > 0.002 ? s : 0;
    tmpM.makeScale(sc, sc, sc);
    tmpM.setPosition(x, y, 0.03);
    d.setMatrixAt(i, tmpM);
  };
  const hideRest = (d: THREE.InstancedMesh, from: number): void => {
    for (let i = from; i < d.count; i++) put(d, i, 0, -10, 0);
  };

  /** 컵 속 공기 20개(1·2단계). P 에 따라 점이 작아진다 */
  const placeCup = (c: number, dSquash: number): void => {
    for (let i = 0; i < 20; i++) {
      const row = Math.floor(i / 5);
      const x = -0.36 + 0.18 * (i % 5) + 0.03 * (row % 2);
      const y = dSquash + (0.06 + 0.11 * row) * (0.46 - dSquash) / 0.46;
      put(dotsCup, i, x, y, Math.max(0, Math.min(1, (20 * K.pressP(c)) / 100 - ((7 * i) % 20))));
    }
    dotsCup.instanceMatrix.needsUpdate = true;
  };

  const placeDots = (c: number, n: number, dSquash: number, w: number): void => {
    const a = K.distA(c, n);
    const b = K.distB(c, n);
    const closing = 1 - K.S((c - 8.8) / 0.4);
    // 파란 압축 공기
    let slot = 0;
    for (let j = Math.floor(a / K.DT_S); slot < dotsBlue.count; j--) {
      const u = a - j * K.DT_S;
      if (u >= K.U_BLUE) break;
      const lam = j % 2 === 0 ? 1 : -1;
      K.pathAt(lam > 0 ? K.BLUE_L : K.BLUE_R, u, pp);
      // 문 뒤의 점은 문이 열린 만큼 보인다. 문이 열리면 관 전체에서 함께 흐르고, 닫히면 멈춘 점을 남기지 않는다
      const f = pp.x < -1.68 ? 1 : w;
      put(dotsBlue, slot++, pp.x, 1.54 + pp.y, f);
    }
    hideRest(dotsBlue, slot);
    // M 앞의 주황
    slot = 0;
    const fadePre = c < 8.8 ? K.S((c - 0.3) / 0.4) : 1 - K.S((c - 8.8) / 0.2);
    for (let j = Math.ceil(b / K.DT_S - 0.5); j <= Math.floor((b + 1.5) / K.DT_S - 0.5) && slot < dotsPre.count; j++) {
      const lam = j % 2 === 0 ? 1 : -1;
      const Lb = K.lenPre(lam);
      const p = Lb - ((j + 0.5) * K.DT_S - b);
      if (p < 0) continue;
      if (p > Lb) break;
      K.preAt(p, lam, pp);
      put(dotsPre, slot++, pp.x, pp.y, fadePre);
    }
    hideRest(dotsPre, slot);
    // M 뒤의 주황: a − (M 통과 때의 파란 거리)
    slot = 0;
    {
      const m = n; // 앞 주기의 점은 문이 닫히기 전에 모두 나갔다
      for (let k = 0; k < K.N_ORANGE && slot < dotsPost.count; k++) {
        const J = 8 * m + k;
        const aM = K.N_BLUE * K.DT_S * m + K.VA * K.accA(K.M_C[k]!);
        const u = a - aM;
        if (u < 0) continue;
        if (u >= K.U_POST) continue;
        const lam = J % 2 === 0 ? 1 : -1;
        const segs = (lam > 0 ? K.BLUE_L : K.BLUE_R).slice(4);
        K.pathAt(segs, u, pp);
        put(dotsPost, slot++, pp.x, 1.54 + pp.y, closing);
      }
    }
    hideRest(dotsPost, slot);
    // 닿기 전의 바깥 공기
    slot = 0;
    const hh = K.hhOf(c);
    if (hh > 0) {
      const fade = w * Math.max(0, Math.min(1, hh / 0.1));
      const L0 = K.polyLen(K.outsidePts(hh, 1));
      for (let j = Math.ceil((b - L0) / K.DT_S - 0.5); j <= Math.floor(b / K.DT_S - 0.5) && slot < dotsOut.count; j++) {
        const p = b - (j + 0.5) * K.DT_S;
        if (p < 0) continue;
        if (p > L0) break;
        const sx = j % 2 === 0 ? 1 : -1;
        K.polyAt(K.outsidePts(hh, sx), p, pp);
        put(dotsOut, slot++, pp.x, pp.y, fade);
      }
    }
    hideRest(dotsOut, slot);
    // 공기 넣기(초록)
    slot = 0;
    const xr = K.xrOf(c);
    const V = K.N_GREEN * K.DT_S * (n + (c >= 8.8 ? K.S(xr) : 0));
    const fadeGV = K.S((c - 8.8) / 0.3) - K.S((c - 9.9) / 0.4);
    if (fadeGV > 0) {
      for (let j = Math.floor(V / K.DT_S); slot < dotsGreen.count; j--) {
        const dg = V - j * K.DT_S;
        if (dg > K.LEN_GREEN) break;
        K.greenAt(dg, pp);
        put(dotsGreen, slot++, pp.x, pp.y, fadeGV);
      }
    }
    hideRest(dotsGreen, slot);
    placeCup(c, dSquash);
    for (const d of [dotsBlue, dotsPre, dotsPost, dotsOut, dotsGreen]) d.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 압력 화살표(2단계, plateGroup 에 붙는다) ─────────────
  const arrows: Record<string, ReturnType<typeof makeArrow>> = {
    cupInL: makeArrow('arrCupInL', 0xf08c1e),
    cupInR: makeArrow('arrCupInR', 0xf08c1e),
    outL: makeArrow('arrOutL', 0x2f7fd8),
    outR: makeArrow('arrOutR', 0x2f7fd8),
    grayLn: makeArrow('arrGrayLn', 0x65727c),
    grayLf: makeArrow('arrGrayLf', 0x65727c),
    grayRn: makeArrow('arrGrayRn', 0x65727c),
    grayRf: makeArrow('arrGrayRf', 0x65727c)
  };
  for (const a of Object.values(arrows)) plateGroup.add(a.grp);
  const setArrowAt = (a: ReturnType<typeof makeArrow>, x: number, tipY: number, len: number, down: boolean): void => {
    // 원점은 꼬리(머리가 끝 tipY 에 닿도록): 아래 화살표 꼬리는 판 위 len, 위 화살표 꼬리는 판 아래 len
    a.grp.position.set(x, down ? tipY + len : tipY - len, 0.05);
    a.grp.rotation.z = down ? Math.PI : 0;
    a.set(len);
  };

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    target: string | null;
    parent: THREE.Object3D;
    px: number;
    py: number;
    pz: number;
    k: number;
    needsD?: boolean;
  }
  const noLeader = named(new THREE.Group(), 'noLeader');
  head.add(noLeader);
  const TAGS: TagDef[] = [
    { stage: 0, text: '진공 만드는 장치', target: 'tipDevice', parent: head, px: -0.2, py: 2.2, pz: 0.3, k: 0.95 },
    { stage: 0, text: '압축 공기 관', target: 'tipHose', parent: head, px: -1.55, py: 1.1, pz: 0.3, k: 0.95 },
    { stage: 0, text: '섞인 공기가 나가는 곳', target: 'tipMuffler', parent: head, px: 1.35, py: 1.1, pz: 0.3, k: 0.9 },
    { stage: 0, text: '고무 컵', target: 'tipCup0', parent: head, px: -1.2, py: 0.45, pz: 0.3, k: 0.95 },
    { stage: 0, text: '들리는 판', target: 'tipPlate0', parent: plateGroup, px: 1.45, py: 0.2, pz: 0.9, k: 0.95 },
    { stage: 1, text: '압축 공기 관', target: 'tipSupply', parent: head, px: -1.45, py: 2.12, pz: 0, k: 0.8 },
    { stage: 1, text: '좁은 노즐', target: 'tipNozzle', parent: head, px: -0.72, py: 1.0, pz: 0, k: 0.8 },
    { stage: 1, text: '빨림 방', target: 'tipChamber', parent: head, px: -0.05, py: 2.12, pz: 0, k: 0.8 },
    { stage: 1, text: '섞이는 관', target: 'tipMix', parent: head, px: 0.85, py: 2.12, pz: 0, k: 0.8 },
    { stage: 1, text: '넓어지는 관', target: 'tipDiff', parent: head, px: 1.62, py: 1.0, pz: 0, k: 0.8 },
    { stage: 1, text: '빨림 관', target: 'tipSuct', parent: head, px: -0.65, py: 0.8, pz: 0, k: 0.8 },
    { stage: 1, text: '공기 넣는 밸브', target: 'tipVent', parent: head, px: 1.25, py: 0.62, pz: 0, k: 0.8 },
    { stage: 1, text: '고무 컵', target: 'tipCupCut', parent: head, px: -1.25, py: 0.35, pz: 0, k: 0.8 },
    { stage: 1, text: '들리는 판', target: 'tipPlateCut', parent: plateGroup, px: 1.6, py: 0.25, pz: 0, k: 0.8 },
    { stage: 2, text: '고무 컵', target: 'tipCupCut', parent: head, px: -1.02, py: 0.55, pz: 0, k: 0.52 },
    { stage: 2, text: '빨림 관', target: 'tipSuct', parent: head, px: -0.65, py: 0.9, pz: 0, k: 0.52 },
    { stage: 2, text: '들리는 판', target: 'tipPlateCut2', parent: plateGroup, px: -1.12, py: 0.62, pz: 0, k: 0.52 },
    { stage: 2, text: '컵 속 공기가 누름', target: null, parent: head, px: 0.85, py: 0.48, pz: 0.05, k: 0.5, needsD: true },
    { stage: 2, text: '바깥 공기가 누름', target: null, parent: plateGroup, px: 0, py: 0.13, pz: 0.2, k: 0.5 },
    { stage: 2, text: '서로 지워지는 힘', target: null, parent: plateGroup, px: 1.18, py: 0.62, pz: 0.05, k: 0.5 }
  ];
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.text}_${td.stage}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.px, td.py, td.pz);
    td.parent.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 자세 ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { c: 0, d: 0, w: 0, v: 0, P: 100, F: 0 };
  const apply = (): void => {
    const c = K.modT(tm);
    const n = Math.floor(tm / K.T);
    const hh = K.hhOf(c);
    const d = K.dOf(c);
    const L = K.liftL(c);
    const w = K.gateW(c);
    const v = K.gateV(c);
    const P = K.pressP(c);
    cur.c = c;
    cur.d = d;
    cur.w = w;
    cur.v = v;
    cur.P = P;
    cur.F = K.forceF(P);
    head.position.y = 0.5 + hh + L;
    plateGroup.position.y = L;
    supplyGate.position.y = 0.24 * w;
    ventGate.position.y = 0.16 * v;
    deformCup(d);
    const showFlow = stage === 1;
    dotsBlue.visible = dotsPre.visible = dotsPost.visible = dotsOut.visible = dotsGreen.visible = showFlow;
    dotsCup.visible = stage >= 1;
    if (showFlow) placeDots(c, n, d, w);
    else if (stage === 2) placeCup(c, d);
    const s2 = stage === 2;
    for (const a of Object.values(arrows)) a.grp.visible = s2;
    if (s2) {
      setArrowAt(arrows.cupInL!, -0.26, 0.5, (0.22 * P) / 100, true);
      setArrowAt(arrows.cupInR!, 0.26, 0.5, (0.22 * P) / 100, true);
      setArrowAt(arrows.outL!, -0.26, 0.4, 0.22, false);
      setArrowAt(arrows.outR!, 0.26, 0.4, 0.22, false);
      setArrowAt(arrows.grayLn!, -0.93, 0.5, 0.22, true);
      setArrowAt(arrows.grayLf!, -0.93, 0.4, 0.22, false);
      setArrowAt(arrows.grayRn!, 0.93, 0.5, 0.22, true);
      setArrowAt(arrows.grayRf!, 0.93, 0.4, 0.22, false);
    }
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      wraps[i]!.visible = td.stage === stage && (td.needsD !== true || d > 0.001);
    }
  };
  apply();

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    const full = stage === 0;
    fullG.visible = full;
    cutG.visible = !full;
    cupFull.visible = full;
    cupCut.visible = !full;
    facePos.visible = faceNeg.visible = !full;
    plateFull.visible = full;
    plateCut.visible = !full;
    supportsFull.visible = full;
    supports.visible = !full;
    apply();
  };
  setStage(0);

  const 원리 = [
    '컵 속 압력이 바깥보다 낮아지면 바깥 공기가 판을 컵 쪽으로 밀어요. 이 힘이 판의 무게보다 크면 판을 들 수 있어요.',
    '노즐에서 빠르게 나온 공기가 빨림 방의 공기와 섞여 함께 나가요. 넓어지는 관에서는 섞인 공기가 느려지고 압력이 바깥 공기 쪽으로 높아져요. 컵이 닫히면 속 공기가 줄어 압력이 낮아져요.',
    '컵 아래에서는 바깥 공기가 위로 밀고, 컵 속에서는 남은 공기가 아래로 밀어요. 위로 미는 쪽이 더 커서 판이 붙어요. 무게보다 큰 만큼은 컵 입술이 판을 아래로 눌러 맞서요.'
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = cur.c;
    out.push({ label: '컵 속 공기의 압력(바깥 = 100%)', value: `${Math.round(cur.P)}%` });
    if (stage === 0 || stage === 2) out.push({ label: '컵이 붙잡는 힘(모형)', value: cur.d > 0 ? `${cur.F.toFixed(1)}N` : '0N' });
    if (stage === 2) out.push({ label: '판의 무게(모형)', value: '20N' });
    out.push({
      label: '지금',
      value:
        c < 2.051
          ? '컵이 판으로 내려감'
          : c < 3.9
            ? '컵 속 공기를 빼는 중'
            : c < 4.4
              ? '컵 속 압력이 낮아짐'
              : c < 8.6
                ? '판을 들고 옮기는 중'
                : c < 8.8
                  ? '받침에 내려놓음'
                  : c < 10.4
                    ? '컵 속에 공기를 넣는 중'
                    : c < 12.2
                      ? '컵이 올라감'
                      : '다음 일을 기다림'
    });
    if (stage === 1) {
      out.push({ label: '압축 공기', value: cur.w > 0.01 ? '흐름' : '멈춤' });
      out.push({ label: '공기 넣는 밸브', value: cur.v < 0.01 ? '닫힘' : '열림' });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({
      label: '메모',
      value: '컵 안쪽 지름을 4cm, 압력 차이를 가장 클 때 60kPa, 판의 무게를 20N으로 정했어요. 실제 힘은 물건의 무게뿐 아니라 흔들림과 새는 공기에도 여유가 있어야 해요.'
    });
    out.push({
      label: '메모',
      value: '압축 공기를 끊어도 컵 속에 공기가 천천히 들어오거나, 역류를 막는 밸브 때문에 붙어 있을 수 있어요. 이 모형은 밸브로 바깥 공기를 넣어 빨리 떼요. 이때 나가는 관으로도 조금 되돌아올 수 있는 공기는 그리지 않았어요. 압축 공기를 불어 넣는 제품도 있어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 1
          ? '장치의 앞쪽을 잘라 넓게 폈어요. 공기 점의 수와 빠르기는 실제 값이 아니에요. 밸브는 전자석이 움직인다고 단순하게 그렸어요.'
          : stage === 2
            ? '화살표의 길이는 같은 넓이를 누르는 세기를 나타내요. 판의 회색 화살표는 위와 아래의 힘이 서로 지워져요.'
            : '장치를 실제보다 크게 그렸어요. 컵과 장치는 로봇 팔 기둥을 따라 함께 오르내려요.'
    });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '고무 컵이 판에 닿자마자 판이 들리지는 않아요. 컵 속 공기가 줄어든 뒤의 모습을 보세요.', view: { pos: [1.0, 2.15, 5.6], target: [0, 1.5, -0.1] } },
      { id: 'flow', label: '공기 빼기', hint: '파란 공기가 노즐에서 나온 다음 주황 공기와 어디서 함께 흐르는지 보세요.', view: { pos: [0.1, 1.8, 5.45], target: [0, 1.52, -0.1] } },
      { id: 'force', label: '공기가 미는 힘', hint: '판 아래의 파란 화살표와 컵 속의 주황 화살표는 길이가 어떻게 다른지 비교하세요.', view: { pos: [0.1, 1.12, 3.6], target: [0, 0.82, -0.1] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [1.0, 2.15, 5.6], target: [0, 1.5, -0.1] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}





