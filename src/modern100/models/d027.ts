// 027 줌 렌즈의 홈 통 — 줌 고리를 돌리면 비스듬한 홈이 파인 통이 돌고, 고정 통의 곧은 홈에 함께 끼운 핀이 돌지 못해 렌즈 묶음이 앞뒤로만 간다.
// 설계표 docs/modern100-sheets/027.md · 식과 홈 지오메트리는 kit/k027.ts. 모든 움직임은 시각 t 만의 닫힌 식(주기 12초, 조작 없음).
// 좌표: 광축은 x(찍는 쪽이 +x), 높이 y 1.35. 둘레의 각 α 는 +z 에서 0°, 위(+y)가 90°. 통을 rotation.x = −θ 로 돌리면 통의 각 a 는 세계 각 a + θ 가 된다.
// 핀은 늘 α 60° 에서 x 만 바뀐다(홈 통의 자식이 아니다). 1 단위 = 58.33mm 로 줄여 그렸고 통의 굵기·핀·홈의 폭은 보기 좋게 정했다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glass, paint } from '../../models/materials';
import { extrude, merge, mesh } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k027';

const PI = Math.PI;
const DEG = PI / 180;
const PURPLE = 0x7a4fd0;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const PEACH = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const OX = K.OPT[0];
const OY = K.OPT[1];

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형(부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, r: number, alphaDeg: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, r * Math.sin(alphaDeg * DEG), r * Math.cos(alphaDeg * DEG));
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// ───────────── 흐름 표시 도우미 ─────────────
function flowMat(color: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthTest: false, depthWrite: false });
  m.toneMapped = false;
  return m;
}
function flowMesh(geo: THREE.BufferGeometry, mat: THREE.Material, name: string, order = 6): THREE.Mesh {
  const m = named(new THREE.Mesh(geo, mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.renderOrder = order;
  m.userData.noAO = true;
  return m;
}
function segGeo(r: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, 1, 8);
  g.rotateZ(-PI / 2);
  return g;
}
/** 길이 1 원기둥(광축 x)을 두 점 사이에 놓는다(평면 z 고정) */
function putSeg(m: THREE.Mesh, x0: number, y0: number, x1: number, y1: number, z: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  m.visible = L > 1e-4;
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  m.rotation.set(0, 0, Math.atan2(dy, dx));
  m.scale.set(Math.max(L, 1e-4), 1, 1);
}

// ───────────── 손의 힘 화살표 ─────────────
const CONE_L = 0.09;
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
function makeArrow(color: number, name: string): Arrow {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0, depthTest: false, depthWrite: false });
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(0.016, 0.016, 1, 10);
  sg.rotateZ(-PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.045, CONE_L, 16);
  hg.rotateZ(-PI / 2);
  hg.translate(CONE_L / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}

export default function buildD027(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.6));

  // ───────────── 재질 ─────────────
  const matBody = paint(0x3f4d58);
  const matSensor = paint(0x9fd8ff, { roughness: 0.35 });
  const matTube = paint(0xc9d3da);
  const matBand = paint(0x8f9ba6);
  const matDrum = paint(0x6f8fa6);
  const matRubber = paint(0x2b3640, { roughness: 0.8 });
  const matMark = paint(0xf2c230, { roughness: 0.5 });
  const matPeach = paint(PEACH, { roughness: 0.6 });
  const matBlue = paint(BLUE);
  const matOrange = paint(ORANGE);
  const matWhite = paint(0xffffff, { roughness: 0.5 });

  const place = (grp: THREE.Group): THREE.Group => {
    grp.position.set(OX, OY, 0);
    g.add(grp);
    return grp;
  };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  /** 홈 통 계열 부품의 잘린 면: 얇은 살구색 판(통의 벽 안쪽 빈 곳에 0.003 두께로 붙임) */
  const cutPlates = (rIn: number, rOut: number, c0: number, c1: number, xa: number, xb: number, wallLo: boolean, wallHi: boolean): THREE.BufferGeometry => {
    const t = 0.003;
    const dd = t / ((rIn + rOut) / 2) / DEG;
    const x0 = wallLo ? xa + t : xa;
    const x1 = wallHi ? xb - t : xb;
    const parts: THREE.BufferGeometry[] = [K.sectorSolid(rIn, rOut, c1 - dd, c1, x0, x1), K.sectorSolid(rIn, rOut, c0, c0 + dd, x0, x1)];
    if (wallLo) parts.push(K.sectorSolid(rIn, rOut, c0, c1, xa, xa + t));
    if (wallHi) parts.push(K.sectorSolid(rIn, rOut, c0, c1, xb - t, xb));
    return merge(parts);
  };

  // ═════════ 고정된 것(카메라 몸통·센서·고정 통·덮개·앞 테) ═════════
  // 고정된 것은 몸통·고정 통 묶음·앞 받침 세 덩어리로 나눈다(위치만 같다)
  const bodyG = place(named(new THREE.Group(), 'bodyG'));
  const fixedG = place(named(new THREE.Group(), 'fixedG'));
  const postG = place(named(new THREE.Group(), 'postG'));
  const cameraBody = add(bodyG, boxGeo(-0.12, -0.02, -1.17, 0.95, -0.95, 0.95), matBody, 'cameraBody');
  const sensorMesh = add(bodyG, boxGeo(-0.022, 0, -0.2057, 0.2057, -0.3086, 0.3086), matSensor, 'imageSensor');
  const CUT0 = -80;
  const CUT1 = 50;
  const cutHole: K.Hole = { a0: CUT0, a1: CUT1, lo: () => 0.06, hi: () => 2.54 };
  const fixedTube = add(fixedG, K.slottedTube(0.6, 0.64, -0.02, 2.74, [K.straightHole()]), matTube, 'fixedTube');
  const fixedTubeCut = add(fixedG, K.slottedTube(0.6, 0.64, -0.02, 2.74, [K.straightHole(), cutHole]), matTube, 'fixedTubeCut');
  const cutFaces = add(
    fixedG,
    merge([cutPlates(0.6, 0.64, CUT0, CUT1, 0.06, 2.54, true, true), cutPlates(0.638, 0.8, CUT0, CUT1, 0.06, 0.38, true, false)]),
    matPeach,
    'cutFaces'
  );
  cutFaces.castShadow = false;
  const bands = add(fixedG, merge([K.tubeX(0.638, 0.658, 0.45, 0.85), K.tubeX(0.638, 0.658, 2.58, 2.64)]), matBand, 'bearingBands');
  const mountRing = add(fixedG, K.tubeX(0.638, 0.8, -0.02, 0.38), matBody, 'mountRing');
  const mountRingCut = add(fixedG, merge([K.sectorSolid(0.638, 0.8, CUT1, CUT0 + 360, -0.02, 0.38), K.sectorSolid(0.638, 0.8, CUT0, CUT1, -0.02, 0.06)]), matBody, 'mountRingCut');
  add(fixedG, K.tubeX(0.638, 0.86, 2.68, 2.74), matBody, 'frontFlange');
  // 앞 받침: 바닥(y 0.18)에서 앞 테 아래까지. 윗면은 앞 테의 둥근 바깥(반지름 0.86)에 0.005 닿게 안장 모양으로 판다(평평하면 0.05 박힌다)
  {
    const s = new THREE.Shape();
    const z0 = 0.25;
    const rTop = 0.855;
    s.moveTo(-z0, -1.17);
    s.lineTo(z0, -1.17);
    for (let i = 0; i <= 12; i++) {
      const z = z0 - (2 * z0 * i) / 12;
      s.lineTo(z, -Math.sqrt(rTop * rTop - z * z));
    }
    s.closePath();
    const geo = extrude(s, 0.058, 0, 2);
    geo.rotateY(PI / 2);
    geo.translate(2.71, 0, 0);
    add(postG, geo, matBody, 'frontPost');
  }
  const coverTube = add(fixedG, K.tubeX(0.8, 0.86, 0.93, 2.68), matBody, 'coverTube');
  // 지시선이 닿는 자리(눈에 보이는 면 위)
  tip(coverTube, 'coverTip', 1.95, 0.86, 75);
  tip(fixedTubeCut, 'tubeTip', 0.5, 0.64, 75);
  tip(cameraBody, 'bodyTip', -0.02, 0, 0).position.set(-0.02, -0.9, 0.7); // 몸통 앞면(x −0.02) 아래쪽
  tip(sensorMesh, 'sensorTip', 0, 0, 0).position.set(0, -0.17, 0.27); // 센서 앞면 아래쪽 모서리 가까이
  // 곧은 홈의 점선: 홈 통에 가려진 고정 통의 곧은 홈을 비쳐 보인다
  const straightLine = (() => {
    const parts: THREE.BufferGeometry[] = [];
    const r = 0.642;
    const dash = 0.05;
    const period = 0.08;
    const w = 0.012;
    for (const a of [K.PIN_ALPHA - K.STRAIGHT_HALF, K.PIN_ALPHA + K.STRAIGHT_HALF]) {
      for (let x = K.STRAIGHT_X0; x < K.STRAIGHT_X1 - 1e-6; x += period) {
        const b = boxGeo(x, Math.min(x + dash, K.STRAIGHT_X1), -w / 2, w / 2, r - 0.002, r + 0.002);
        b.rotateX(-a * DEG);
        parts.push(b);
      }
    }
    const da = dash / r / DEG;
    const dp = period / r / DEG;
    for (const x of [K.STRAIGHT_X0, K.STRAIGHT_X1]) {
      for (let a = K.PIN_ALPHA - K.STRAIGHT_HALF; a < K.PIN_ALPHA + K.STRAIGHT_HALF - 1e-6; a += dp) {
        const a1 = Math.min(a + da, K.PIN_ALPHA + K.STRAIGHT_HALF);
        const len = (a1 - a) * DEG * r;
        const b = boxGeo(x - w / 2, x + w / 2, -len / 2, len / 2, r - 0.002, r + 0.002);
        b.rotateX(-((a + a1) / 2) * DEG);
        parts.push(b);
      }
    }
    const m = new THREE.MeshBasicMaterial({ color: 0x14245c, depthTest: false, depthWrite: false });
    m.toneMapped = false;
    const mm = named(new THREE.Mesh(merge(parts), m), 'straightLine');
    mm.castShadow = false;
    mm.receiveShadow = false;
    mm.renderOrder = 6;
    mm.userData.noAO = true;
    fixedG.add(mm);
    return markAnchor(mm);
  })();

  // ═════════ 홈 통과 줌 고리(함께 돈다) ═════════
  const drum = place(named(new THREE.Group(), 'drum'));
  add(drum, K.slottedTube(0.66, 0.72, 0.89, 2.66, [K.slantHole(1), K.slantHole(2)]), matDrum, 'camDrum');
  const rimGeo = (k: 1 | 2): THREE.BufferGeometry => {
    const h = K.slantHole(k);
    const N = 60;
    const ang: number[] = [];
    const lo1: number[] = [];
    const hi1: number[] = [];
    const lo2: number[] = [];
    const hi2: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = K.SLOT_A0 + ((K.SLOT_A1 - K.SLOT_A0) * i) / N;
      ang.push(a);
      lo1.push(h.lo(a) - 0.016);
      hi1.push(h.lo(a));
      lo2.push(h.hi(a));
      hi2.push(h.hi(a) + 0.016);
    }
    return merge([K.ribbon(0.719, 0.724, ang, lo1, hi1), K.ribbon(0.719, 0.724, ang, lo2, hi2)]);
  };
  const frontRim = add(drum, rimGeo(1), matBlue, 'frontCamRim');
  const rearRim = add(drum, rimGeo(2), matOrange, 'rearCamRim');
  // 비스듬한 홈의 이름표가 닿는 자리: 홈 테두리의 윗면(통 각 a −10°). 테두리와 함께 돌아 늘 그 홈 위에 있다
  tip(frontRim, 'frontRimTip', K.slantHole(1).lo(-10) - 0.008, 0.7245, -10);
  tip(rearRim, 'rearRimTip', K.slantHole(2).lo(-10) - 0.008, 0.7245, -10);
  {
    const parts: THREE.BufferGeometry[] = [K.tubeX(0.66, 0.86, 0.4, 0.89)];
    for (let k = 0; k < 36; k++) {
      const b = boxGeo(0.44, 0.86, -0.03, 0.03, 0.855, 0.9);
      b.rotateX(-(5 + 10 * k) * DEG);
      parts.push(b);
    }
    add(drum, merge(parts), matRubber, 'zoomRing');
  }
  {
    const b = boxGeo(0.42, 0.88, -0.025, 0.025, 0.855, 0.905);
    b.rotateX(10 * DEG); // α −10°
    add(drum, b, matMark, 'zoomMark');
  }

  // ═════════ 두 렌즈 묶음(앞뒤로만 간다) ═════════
  interface Grp {
    root: THREE.Group;
    frame: THREE.Mesh;
    frameCut: THREE.Mesh;
    faces: THREE.Mesh;
  }
  const lensGroup = (nm: string, concave: boolean, mat: THREE.Material, glassColor: number): Grp => {
    const root = place(named(new THREE.Group(), `${nm}Group`));
    const frame = add(root, K.tubeX(0.468, 0.59, -0.06, 0.06), mat, `${nm}Frame`);
    const frameCut = add(root, K.sectorSolid(0.468, 0.59, CUT1, CUT0 + 360, -0.06, 0.06), mat, `${nm}FrameCut`);
    // 잘린 면 둘(α 50° 와 α −80°): 얇은 살구색 판
    const faces = add(root, merge([K.sectorSolid(0.468, 0.59, CUT1 - 0.325, CUT1, -0.06, 0.06), K.sectorSolid(0.468, 0.59, CUT0, CUT0 + 0.325, -0.06, 0.06)]), matPeach, `${nm}FrameFaces`);
    faces.castShadow = false;
    const gl = glass(glassColor, 0.3);
    add(root, K.lensGeo(concave), gl, `${nm}Glass`).castShadow = false;
    const pin = named(new THREE.Group(), `${nm}Pin`);
    root.add(pin);
    const body = new THREE.CylinderGeometry(K.PIN_R, K.PIN_R, 0.2, 28);
    const disc = new THREE.CylinderGeometry(0.034, 0.034, 0.006, 24);
    const rot = (90 - K.PIN_ALPHA) * DEG;
    const rc = (r: number): [number, number] => [r * Math.sin(K.PIN_ALPHA * DEG), r * Math.cos(K.PIN_ALPHA * DEG)];
    body.rotateX(rot);
    body.translate(0, rc(0.67)[0], rc(0.67)[1]);
    disc.rotateX(rot);
    disc.translate(0, rc(0.773)[0], rc(0.773)[1]);
    add(pin, body, mat, `${nm}PinBody`);
    const discMesh = add(pin, disc, matWhite, `${nm}PinDisc`);
    tip(discMesh, `${nm}PinTip`, 0, 0.777, K.PIN_ALPHA); // 이름표가 닿는 자리: 핀 끝 원판의 윗면(늘 보인다)
    return { root, frame, frameCut, faces };
  };
  const front = lensGroup('front', true, matBlue, 0xbfe3ff);
  const rear = lensGroup('rear', false, matOrange, 0xffe2b8);
  // 2단계: 앞 테는 잘린 고리의 위쪽 끝면(α 50°), 뒤 테는 아래쪽 끝면(α −80°)의 살구색 판 위 — 열린 쪽에서 바로 보인다
  tip(front.faces, 'frontFrameTip', 0, 0.53, CUT1 - 0.1);
  tip(rear.faces, 'rearFrameTip', 0, 0.53, CUT0 + 0.1);

  // ═════════ 보이는 범위(부채꼴) ═════════
  const fanGeo = new THREE.BufferGeometry();
  fanGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 1, 1, 0, -1], 3));
  fanGeo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const fan = named(new THREE.Mesh(fanGeo, new THREE.MeshBasicMaterial({ color: 0xf5a623, toneMapped: false, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })), 'viewFan');
  fan.position.set(0.91, OY, 0);
  fan.castShadow = false;
  fan.receiveShadow = false;
  fan.frustumCulled = false;
  fan.userData.noAO = true;
  setMM(fan, { kind: 'flow' });
  g.add(fan);

  // ═════════ 센서에 맺힌 상(거꾸로 선 나무) ═════════
  const tree = named(new THREE.Group(), 'imageTree');
  tree.position.set(OX + 0.003, OY, 0);
  {
    const trunkM = new THREE.MeshBasicMaterial({ color: 0x7a4a24, side: THREE.DoubleSide });
    const leafM = new THREE.MeshBasicMaterial({ color: 0x2f9e5b, side: THREE.DoubleSide });
    const trunk = flowMesh(boxGeo(-0.001, 0.001, 0, 0.065, -0.01, 0.01), trunkM, 'treeTrunk', 0);
    const leaf = new THREE.Shape();
    leaf.moveTo(-0.045, 0);
    leaf.lineTo(0.045, 0);
    leaf.lineTo(0, -0.065);
    leaf.closePath();
    const lg = new THREE.ShapeGeometry(leaf);
    lg.rotateY(PI / 2); // 납작한 면이 +x 를 본다
    const leaves = flowMesh(lg, leafM, 'treeLeaves', 0);
    tree.add(trunk, leaves);
  }
  setMM(tree, { kind: 'flow' });
  g.add(tree);

  // ═════════ 빛 세 줄기(먼 곳 → 앞 렌즈 → 뒤 렌즈 → 센서) ═════════
  const rays = named(new THREE.Group(), 'rays');
  rays.position.set(OX, OY, 0);
  setMM(rays, { kind: 'flow' });
  g.add(rays);
  const matRay = flowMat(0xffa800);
  const rg = segGeo(0.008);
  const rayHs = [-1, 0, 1];
  const raySegs = rayHs.map((_, i) =>
    [0, 1, 2].map((j) => {
      const m = flowMesh(rg, matRay, `ray${i}_${j}`);
      rays.add(m);
      return m;
    })
  );
  const focusDot = flowMesh(new THREE.SphereGeometry(0.02, 14, 10), matRay, 'focusDot');
  focusDot.position.set(0.006, 0, 0);
  rays.add(focusDot);

  // ═════════ 손의 힘 ═════════
  const hand = makeArrow(PURPLE, 'handArrow');
  g.add(hand.grp);
  const HAND0 = v3(OX + 0.65, OY + 0.92 * Math.sin(35 * DEG), 0.92 * Math.cos(35 * DEG));
  const HAND_UP = v3(0, Math.cos(35 * DEG), -Math.sin(35 * DEG));
  const HAND_LEN = 0.42;
  hand.grp.position.copy(HAND0);

  // ═════════ 이름표 ═════════
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    vis?: () => boolean;
    place?: () => void;
  }
  const labs: Lab[] = [];
  const addLab = (stage: number, text: string, k: number, target: string | null, x: number, y: number, z: number, o: { still?: boolean; vis?: () => boolean; place?: (w: THREE.Group) => void } = {}): THREE.Group => {
    const w = named(new THREE.Group(), `label${stage}_${text}`);
    const t = tag(text, v3(0, 0, 0));
    if (o.still) t.userData.leaderStill = true;
    // 지시선 없음: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(target === null ? leaderTo(t, w) : leaderTo(t, target));
    w.scale.setScalar(k);
    w.position.set(x, y, z);
    tagRoot.add(w);
    labs.push({ w, stage, vis: o.vis, place: o.place ? () => o.place!(w) : undefined });
    return w;
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let uNow = 0;
  let duNow = 0;
  const L = K.newLens();
  const handOn = (): boolean => stage < 2 && Math.abs(duNow) > 0.01;
  const X1 = (): number => L.x1 + OX;
  const X2 = (): number => L.x2 + OX;

  // 0단계
  addLab(0, '줌 고리', 0.65, 'zoomRing', -1.2, 2.55, 0.5, { still: true });
  addLab(0, '렌즈 통 덮개', 0.65, 'coverTip', 0.1, 2.5, 0.3);
  addLab(0, '카메라 몸통', 0.65, 'bodyTip', -1.35, 0.35, 1.1);
  addLab(0, '사진에 담기는 범위', 0.65, null, 1.45, 0.75, 0.9);
  // 1단계
  addLab(1, '앞 묶음의 핀', 0.5, 'frontPinTip', 0.82, 2.3, -0.5, { place: (w) => (w.position.x = X1() + 0.25) });
  addLab(1, '뒤 묶음의 핀', 0.5, 'rearPinTip', -1.18, 2.3, -0.5, { place: (w) => (w.position.x = X2() - 0.45) });
  addLab(1, '앞 비스듬한 홈', 0.5, 'frontRimTip', 0.45, 0.95, 1.15);
  addLab(1, '뒤 비스듬한 홈', 0.5, 'rearRimTip', -0.75, 0.95, 1.15);
  addLab(1, '곧은 홈', 0.5, 'straightLine', 1.0, 1.5, 1.0);
  addLab(1, '줌 고리', 0.5, 'zoomRing', -1.25, 1.0, 1.2, { still: true });
  // 2단계
  addLab(2, '이미지 센서', 0.6, 'sensorTip', -1.35, 0.42, 1.0);
  addLab(2, '앞 렌즈 묶음', 0.6, 'frontFrameTip', 0, 2.5, 0, { place: (w) => (w.position.x = X1()) });
  addLab(2, '뒤 렌즈 묶음', 0.6, 'rearFrameTip', 0, 0.36, 0.95, { place: (w) => (w.position.x = X2() + 0.5) });
  addLab(2, '고정 통', 0.6, 'tubeTip', -1.3, 2.35, 0);
  addLab(2, '사진에 담기는 범위', 0.6, null, 1.5, 0.75, 0.6);

  // ───────────── 단계와 그리기 ─────────────
  const EX = v3(1, 0, 0);
  const DIR = v3(0, 0, 0);
  // 조작: 줌 고리를 돌린 각 0~90°(u = 각/90°). 자동 움직임과 같은 lensAt·drum 을 쓴다. 홈 끝(0°·90°)에서 멈춘다
  let manual = false;
  let uM = 0;
  let resumeT = -1;
  let resumeFrom = 0;
  let chT = -1;
  let chDir = 0;
  const RESUME = 0.6;
  const SHOW_HAND = 0.5;
  const apply = (): void => {
    if (manual) {
      uNow = uM;
      duNow = tm - chT < SHOW_HAND && chDir !== 0 ? chDir * 0.5 : 0;
    } else if (resumeT >= 0) {
      const w = Math.max(0, Math.min(1, (tm - resumeT) / RESUME));
      const sm = w * w * (3 - 2 * w);
      uNow = resumeFrom * (1 - sm) + K.uOf(tm) * sm;
      duNow = K.duOf(tm) * sm;
      if (w >= 1) resumeT = -1;
    } else {
      uNow = K.uOf(tm);
      duNow = K.duOf(tm);
    }
    K.lensAt(uNow, L);
    drum.rotation.x = (-uNow * PI) / 2;
    front.root.position.x = X1();
    rear.root.position.x = X2();

    const hw = (1.24 * K.HALF_SENSOR) / L.F;
    fan.scale.set(1.24, 1, hw);
    tree.scale.setScalar(L.F / 0.6);

    if (stage === 2) {
      rayHs.forEach((h, i) => {
        const p = K.rayPoints(h, L);
        for (let j = 0; j < 3; j++) putSeg(raySegs[i]![j]!, p[j]![0], p[j]![1], p[j + 1]![0], p[j + 1]![1], 0);
      });
    }

    const on = handOn();
    hand.grp.visible = on;
    if (on) {
      const s = duNow >= 0 ? 1 : -1;
      DIR.copy(HAND_UP).multiplyScalar(s);
      hand.grp.quaternion.setFromUnitVectors(EX, DIR);
      const sl = HAND_LEN - CONE_L;
      hand.shaft.scale.x = sl;
      hand.head.position.x = sl;
    }

    for (const l of labs) {
      l.place?.();
      l.w.visible = l.stage === stage && (l.vis ? l.vis() : true);
    }
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    const s = stage;
    coverTube.visible = s === 0;
    fixedTube.visible = s < 2;
    fixedTubeCut.visible = s === 2;
    cutFaces.visible = s === 2;
    mountRing.visible = s < 2;
    mountRingCut.visible = s === 2;
    bands.visible = s < 2;
    drum.visible = s < 2;
    straightLine.visible = s === 1;
    fan.visible = s !== 1;
    tree.visible = s === 2;
    rays.visible = s === 2;
    for (const gr of [front, rear]) {
      gr.frame.visible = s < 2;
      gr.frameCut.visible = s === 2;
      gr.faces.visible = s === 2;
    }
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const deg = K.fovDeg(L.F);
    if (stage < 2) out.push({ label: '줌 고리를 돌린 각도', value: `${(90 * uNow).toFixed(0)}°` });
    if (manual) out.push({ label: '조작', value: `줌 고리를 ${(90 * uNow).toFixed(0)}°로 직접 돌렸어요` });
    out.push({ label: '초점 거리', value: `${(35 * 2 ** uNow).toFixed(0)}mm` });
    out.push({ label: '가로로 보이는 각도', value: `${deg.toFixed(0)}°` });
    if (stage >= 1) {
      const a = Math.round((2.42 - L.x1) * K.MM_PER_UNIT);
      const b = Math.round((L.x2 - 1.12) * K.MM_PER_UNIT);
      out.push({ label: '앞 묶음이 간 거리', value: a === 0 ? '0mm' : `뒤로 ${a}mm` });
      out.push({ label: '뒤 묶음이 간 거리', value: b === 0 ? '0mm' : `앞으로 ${b}mm` });
    }
    if (stage === 2) out.push({ label: '상의 크기', value: `처음의 ${(L.F / 0.6).toFixed(1)}배` });
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '초점 거리가 길어지면 가로로 보이는 범위가 좁아지고, 그 좁은 범위가 센서를 꽉 채워서 크게 찍혀요.'
          : stage === 1
            ? '비스듬한 홈의 벽은 핀을 밀고, 곧은 홈은 핀이 옆으로 도는 것을 막아요. 그래서 통의 회전이 렌즈의 앞뒤 움직임으로 바뀌어요.'
            : '한 묶음만 움직이면 크기가 바뀔 때 초점도 흐려져요. 그래서 두 홈을 다르게 파서, 어느 각도에서나 상이 센서에 맺히는 자리로 두 묶음을 함께 옮겨요.'
    });
    out.push({ label: '메모', value: '한 묶음은 실제로 렌즈 여러 장이지만 한 장으로 줄였어요. 아주 먼 것을 찍을 때로 셈했고, 초점을 맞추는 장치와 조리개는 생략했어요.' });
    if (stage < 2) out.push({ label: '메모', value: '핀과 홈을 크게 그리고 핀을 묶음마다 하나만 두었어요. 실제로는 여러 곳에서 받쳐 줘요. 묶음의 수와 움직이는 방향, 길이가 바뀌는지는 제품마다 달라요.' });
    else out.push({ label: '메모', value: '홈 통과 줌 고리는 숨겼고 고정 통을 잘랐어요. 두 묶음은 앞 단계의 홈이 계속 밀고 있어요.' });
    out.push({ label: '메모', value: stage === 1 ? '점선은 홈 통에 가려진 고정 통의 곧은 홈이에요.' : '부채꼴은 가로로 보이는 각도예요. 통의 앞 끝에서 시작하게 그렸어요.' });
    return out;
  };

  const views = [
    { pos: [2.0, 3.05, 5.15] as [number, number, number], target: [0.1, 1.25, 0] as [number, number, number] },
    { pos: [-0.35, 4.6, 3.55] as [number, number, number], target: [-0.5, 1.5, 0.12] as [number, number, number] },
    { pos: [1.4, 2.6, 5.6] as [number, number, number], target: [0.06, 1.3, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '줌 고리를 돌리면 노란 부채꼴이 좁아져요. 좁은 범위를 크게 찍는다는 뜻이에요.', view: views[0]! },
      { id: 'slots', label: '두 홈과 핀', hint: '핀은 비스듬한 홈과 점선의 곧은 홈이 만나는 자리에만 있어요. 두 핀이 어느 쪽으로 가는지 보세요.', view: views[1]! },
      { id: 'light', label: '렌즈와 빛', hint: '파란 묶음과 주황 묶음은 서로 다른 거리를 가요. 상이 커져도 빛은 늘 센서의 한 점에 모여요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'zoom', label: '줌 각도', min: 0, max: 90, step: 5, value: 0, unit: '°' }],
    presets: [
      { label: '넓게', values: { zoom: 0 } },
      { label: '가운데', values: { zoom: 45 } },
      { label: '크게', values: { zoom: 90 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'zoom') return;
      const next = Math.max(0, Math.min(90, v)) / 90;
      if (manual) {
        if (Math.abs(next - uM) > 1e-9) {
          chDir = next > uM ? 1 : -1;
          chT = tm;
        }
      } else {
        chDir = next > uNow ? 1 : -1;
        chT = tm;
      }
      manual = true;
      resumeT = -1;
      uM = next;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      resumeFrom = uM;
      resumeT = tm;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
