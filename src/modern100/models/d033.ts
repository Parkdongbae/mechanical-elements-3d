// 033 레이저 프린터의 도는 거울 — 레이저는 가만히 있고 여섯 면 거울이 돌아서 반사된 빛이 원통 위를 옆으로 훑는다. 거울이 θ 돌면 빛은 2θ 돈다.
// 설계표 docs/modern100-sheets/033.md · 식은 kit/k033.ts. 모든 움직임은 시각 t 만의 닫힌 식(주기 13.5 초, 조작 없음).
// 좌표: 위에서 본 평면 (x, z), 빛의 높이 y 1.05. 거울 면의 수직 방향 n = (sin α, −cos α), 육각 기둥을 먼저 30° 돌려 두고 rotation.y = −α(몸체는 60° 의 배수만큼 더 돈다).
// 점은 원통의 자식이 아니라 세계 좌표에 두고 ψ = ω·나이 로 원통 겉에 붙인다(점마다 나이 g 와 g + 13.5 둘을 그려 이음매에서 튀지 않게).
// 크기: 0단계 프린터 폭 약 40cm(1단위 ≈ 19cm). 1·2단계의 거울과 원통은 쓰는 폭 2.24 단위를 종이 폭 21cm 로 보아 약 2배로 키웠고 점·빛줄기는 더 크게 그렸다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k033';

const PI = Math.PI;
const DEG = PI / 180;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const GRAY = 0x5b6b76;
const RED = 0xe03a2e;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형(부품의 자식) */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// ───────────── 흐름 표시 도우미 ─────────────
function flowMat(color: number, opacity = 1): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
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
/** 길이 1 원기둥(축 x) */
function segGeo(r: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, 1, 8);
  g.rotateZ(-PI / 2);
  return g;
}
/** 길이 1 원기둥을 수평면의 두 점 (x0, z0) → (x1, z1) 사이에 높이 y 로 놓는다 */
function putXZ(m: THREE.Mesh, x0: number, z0: number, x1: number, z1: number, y: number): void {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const L = Math.hypot(dx, dz);
  m.visible = L > 1e-4;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.rotation.set(0, -Math.atan2(dz, dx), 0);
  m.scale.set(Math.max(L, 1e-4), 1, 1);
}
/** 방향각 φ(도)의 단위 벡터 (sin φ, −cos φ) 로 뻗는 점선 — 정적 지오메트리, rotation.y = −φ 로 돌려 쓴다 */
function dashedZ(len: number, w: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const dash = 0.05;
  const period = 0.08;
  for (let d = 0; d < len - 1e-6; d += period) parts.push(boxGeo(-w / 2, w / 2, -0.002, 0.002, -Math.min(d + dash, len), -d));
  return merge(parts);
}
/** 호 띠: 반지름 r 폭 w, 방향각 0°(−z)에서 maxDeg 까지 0.25° 조각. 조각 하나 = 삼각형 둘(정점 6) */
function arcBand(r: number, w: number, maxDeg: number): THREE.BufferGeometry {
  const step = 0.25;
  const n = Math.round(maxDeg / step);
  const pos: number[] = [];
  const P = (rr: number, a: number): [number, number, number] => [rr * Math.sin(a * DEG), 0, -rr * Math.cos(a * DEG)];
  for (let i = 0; i < n; i++) {
    const o0 = P(r + w / 2, i * step);
    const o1 = P(r + w / 2, (i + 1) * step);
    const i0 = P(r - w / 2, i * step);
    const i1 = P(r - w / 2, (i + 1) * step);
    pos.push(...o0, ...o1, ...i1, ...o0, ...i1, ...i0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}
/** 「오」 점 19개를 한 덩어리로(축 y 의 얇은 원판): 간격 0.07, 반지름 0.026, 가운데 z 0, 높이 y */
function glyphGeo(y: number, thick: number, zc: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  K.PATTERN.forEach((row, r) => {
    for (let j = 0; j < 7; j++) {
      if (row[j] !== '#') continue;
      const c = new THREE.CylinderGeometry(0.026, 0.026, thick, 16);
      c.translate((j - 3) * 0.07, y, zc + (r - 3) * 0.07);
      parts.push(c);
    }
  });
  return merge(parts);
}

export default function buildD033(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));

  // ───────────── 재질 ─────────────
  const matBody = paint(0xdfe6ea, { roughness: 0.55 });
  const matHousing = paint(0x4f6678);
  const matTray = paint(0xb8c4cc);
  const matGrip = paint(0x4a5964);
  const matPaper = paint(0xffffff, { roughness: 0.8, metalness: 0 });
  const matInk = new THREE.MeshBasicMaterial({ color: 0x141414 }); // 쌓인 종이와 나오는 종이의 글자를 같은 검정으로
  const matInkNew = new THREE.MeshBasicMaterial({ color: 0x141414, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matRoller = paint(0x33414c);
  const matDeck = paint(0x7f9cae, { roughness: 0.7, metalness: 0 });
  const matLaser = paint(0x33414c);
  const matBase = paint(GRAY);
  const matBrass = brass();
  const matSteel = steel();
  const matMirrorSide = paint(0xcfe4f2, { roughness: 0.12, metalness: 0.3 });
  const matMirrorCap = paint(0xdde1e4, { roughness: 0.5, metalness: 0 });
  const matMark = paint(0xf2b619, { roughness: 0.5, metalness: 0 });
  const matDrum = paint(0x3c9a86, { roughness: 0.45 });
  const matWhite = paint(0xffffff, { roughness: 0.5, metalness: 0 });

  const lookG = named(new THREE.Group(), 'lookG');
  const scanG = named(new THREE.Group(), 'scanG');
  g.add(lookG, scanG);
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ═════════ 0단계: 프린터의 겉모습 ═════════
  add(lookG, boxGeo(-1.05, 1.05, 0.18, 1.35, -1.5, 1.1), matBody, 'printerBody');
  add(
    lookG,
    merge([
      boxGeo(-1.05, 1.05, 1.6, 1.65, -1.5, -0.2), // 윗판
      boxGeo(-1.05, -0.95, 1.35, 1.6, -1.5, -0.2), // 옆판
      boxGeo(0.95, 1.05, 1.35, 1.6, -1.5, -0.2),
      boxGeo(-0.95, 0.95, 1.35, 1.6, -1.5, -1.46), // 뒤판
      boxGeo(-0.95, 0.95, 1.43, 1.6, -0.24, -0.2) // 앞판(밑에 종이가 나올 틈 y 1.35~1.43)
    ]),
    matHousing,
    'outputHousing'
  );
  add(lookG, boxGeo(-0.95, 0.95, 0.24, 0.52, 1.1, 1.14), matTray, 'paperTray');
  add(lookG, boxGeo(-0.25, 0.25, 0.35, 0.42, 1.14, 1.144), matGrip, 'trayGrip');
  const stack = add(lookG, boxGeo(-0.65, 0.65, 1.35, 1.38, -0.3, 0.85), matPaper, 'paperStack');
  stack.castShadow = false;
  add(lookG, glyphGeo(1.381, 0.002, 0.275), matInk, 'stackGlyph').castShadow = false;
  // 나오는 종이(가운데 z 만 움직인다): 종이 1.30 × 0.004 × 1.15, 윗면 가운데에 같은 글자
  const newPaper = named(new THREE.Group(), 'newPaper');
  lookG.add(newPaper);
  add(newPaper, boxGeo(-0.65, 0.65, 1.384, 1.388, -0.575, 0.575), matPaper, 'newPaperSheet').castShadow = false;
  const newGlyph = named(new THREE.Mesh(glyphGeo(1.38825, 0.0005, 0), matInkNew), 'newPaperGlyph');
  newGlyph.castShadow = false;
  newGlyph.receiveShadow = false;
  newPaper.add(newGlyph);
  const outRoller = add(lookG, cylGeo('x', 0.05, -0.95, 0.95, 0, 0, 24), matRoller, 'outRoller');
  outRoller.position.set(0, 1.438, -0.3);

  // ═════════ 1·2단계: 레이저·거울·원통 ═════════
  add(scanG, boxGeo(-2.15, 2.15, 0.18, 0.22, -2.1, 2.05), matDeck, 'deck');
  // 레이저
  add(scanG, boxGeo(1.45, 2.05, 0.9, 1.2, 0.87, 1.27), matLaser, 'laserBox');
  add(scanG, boxGeo(1.55, 1.95, 0.22, 0.9, 0.92, 1.22), matBase, 'laserBase');
  {
    const t = lathe([[0.025, 1.4], [0.05, 1.4], [0.05, 1.45], [0.025, 1.45], [0.025, 1.4]], 24);
    t.rotateZ(-PI / 2);
    t.translate(0, K.BEAM.y, K.BEAM.z);
    add(scanG, t, matBrass, 'laserTube');
  }
  // 여섯 면 거울: 정육각형(꼭짓점 반지름 0.57735 = 면까지 0.50)을 먼저 30° 돌려 면의 가운데가 −z 를 향하게 한다
  const hexGeo = new THREE.CylinderGeometry(0.57735, 0.57735, 0.24, 6).toNonIndexed();
  hexGeo.computeVertexNormals(); // 면마다 평평하게
  hexGeo.rotateY(30 * DEG);
  const mirror = named(new THREE.Mesh(hexGeo, [matMirrorSide, matMirrorCap, matMirrorCap]), 'polygonMirror');
  mirror.position.set(K.MIR.cx, K.MIR.y, K.MIR.cz);
  mirror.castShadow = true;
  mirror.receiveShadow = true;
  scanG.add(mirror);
  add(mirror, boxGeo(-0.025, 0.025, 0.12, 0.124, -0.45, 0.45), matMark, 'mirrorStripe').castShadow = false;
  tip(mirror, 'mirrorTip', 0, 0.124, 0); // 지시선이 닿는 자리: 거울 윗면의 한가운데(어느 면이 앞을 보든 늘 윗면 위)
  add(scanG, cylGeo('y', 0.36, 0.22, 0.82, K.MIR.cx, K.MIR.cz, 40), matBase, 'mirrorMotor');
  add(scanG, cylGeo('y', 0.05, 0.82, 0.93, K.MIR.cx, K.MIR.cz, 20), matSteel, 'mirrorShaft');
  // 감광 원통(+축): 앞면이 위로 도는 그룹. 축이 지나는 구멍은 실제로 뚫는다
  const drumG = named(new THREE.Group(), 'drumG');
  drumG.position.set(K.DRUM.x, K.DRUM.y, K.DRUM.z);
  scanG.add(drumG);
  {
    const d = lathe([[0.06, -1.35], [0.75, -1.35], [0.75, 1.35], [0.06, 1.35], [0.06, -1.35]], 72);
    d.rotateZ(-PI / 2);
    add(drumG, d, matDrum, 'drum');
    const ax = cylGeo('x', 0.06, -1.62, 1.55, 0, 0, 24);
    add(drumG, ax, matSteel, 'drumAxle');
    // 양 끝판의 120° 간격 흰 줄 셋(1단계만)
    const bars: THREE.BufferGeometry[] = [];
    for (const [x0, x1] of [[1.35, 1.354], [-1.354, -1.35]] as const) {
      for (let k = 0; k < 3; k++) {
        const b = boxGeo(x0, x1, 0.1, 0.7, -0.02, 0.02);
        b.rotateX(k * 120 * DEG);
        bars.push(b);
      }
    }
    add(drumG, merge(bars), matWhite, 'endMarks').castShadow = false;
  }
  // 받침 둘(축 구멍 r 0.065)
  for (const sx of [-1, 1]) {
    const s = new THREE.Shape(); // 모양의 X = −z, Y = y
    s.moveTo(1.2, 0.22);
    s.lineTo(1.5, 0.22);
    s.lineTo(1.5, 1.22);
    s.lineTo(1.2, 1.22);
    s.closePath();
    s.holes.push(circlePath(1.35, 1.05, 0.065));
    const geo = extrude(s, 0.1, 0, 24);
    geo.rotateY(PI / 2);
    geo.translate(sx * 1.47, 0, 0);
    add(scanG, geo, matBase, sx < 0 ? 'bearingL' : 'bearingR');
  }
  add(scanG, cylGeo('x', 0.22, -2.05, -1.62, K.DRUM.y, K.DRUM.z, 32), matBase, 'drumMotor');
  add(scanG, boxGeo(-1.98, -1.69, 0.22, 0.85, -1.47, -1.23), matBase, 'drumMotorFoot');

  // ───────────── 빛 ─────────────
  const rays = named(new THREE.Group(), 'rays');
  setMM(rays, { kind: 'flow' });
  scanG.add(rays);
  const matRay = flowMat(RED);
  const matPath = flowMat(0xf2a7a0, 0.45);
  const beamIn = flowMesh(segGeo(0.014), matRay, 'beamIn');
  const beamOut = flowMesh(segGeo(0.014), matRay, 'beamOut');
  const pathOut = flowMesh(segGeo(0.007), matPath, 'pathOut', 5);
  rays.add(beamIn, beamOut, pathOut);
  // 지금 비추는 점: 위치를 따라 움직이는 묶음(지시선 자리는 흐름이 아닌 별도 삼각형)
  const spotG = named(new THREE.Group(), 'spotG');
  scanG.add(spotG);
  const spot = flowMesh(new THREE.SphereGeometry(0.04, 16, 12), flowMat(0xff7a66), 'spot', 7);
  setMM(spot, { kind: 'flow' });
  spotG.add(spot);
  tip(spotG, 'spotTip', 0, 0, 0);
  // 지금 비추는 줄: 원통 앞면에 x ±1.12, 폭 0.012, 두께 0.004
  const scanLine = flowMesh(boxGeo(-K.X_USE, K.X_USE, K.DRUM.y - 0.006, K.DRUM.y + 0.006, -0.6, -0.596), flowMat(0xf2b619), 'scanLine', 4);
  setMM(scanLine, { kind: 'flow' });
  scanG.add(scanLine);
  tip(scanG, 'scanTip', -K.X_USE, K.DRUM.y, -0.598); // 줄의 왼쪽 끝(오른쪽은 레이저 이름표와 겹친다)
  // 빛을 받은 자리(글자 점): 세계 좌표의 InstancedMesh 38 개 = 점 19 × 나이 둘
  const ND = K.DOTS.length;
  const dotGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.006, 20);
  dotGeo.rotateX(PI / 2); // 원판의 겉면이 로컬 +z 를 본다
  const matDot = new THREE.MeshBasicMaterial({ color: 0x26264f });
  matDot.toneMapped = false;
  const dots = new THREE.InstancedMesh(dotGeo, matDot, ND * 2);
  dots.name = 'writtenDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  scanG.add(dots);

  // ───────────── 2단계 각 표시(반사점에 놓인 묶음, 높이 y 1.20) ─────────────
  const angleG = named(new THREE.Group(), 'angleG');
  setMM(angleG, { kind: 'flow' });
  scanG.add(angleG);
  const matGray = flowMat(GRAY);
  const refN = flowMesh(dashedZ(0.6, 0.012), matGray, 'refNormal', 5);
  refN.rotation.y = -45 * DEG;
  const refO = flowMesh(dashedZ(1.3, 0.012), matGray, 'refOut', 5);
  const curN = new THREE.Group();
  curN.name = 'curNormalG';
  const curLine = flowMesh(cylGeoZ(0.012, 0.75), flowMat(GREEN), 'curNormal', 6);
  curN.add(curLine);
  const arc1 = flowMesh(arcBand(0.4, 0.03, 40), flowMat(ORANGE), 'thetaArc', 6);
  const arc2 = flowMesh(arcBand(0.78, 0.03, 80), flowMat(BLUE), 'twoThetaArc', 6);
  angleG.add(refN, refO, curN, arc1, arc2);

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
  const SC = K.newScan();
  const R = { use: false, on: false, xr: 0, beta: 0, X: 0, dotsMid: false };
  const showBeam = (): boolean => R.on;
  // 0단계
  addLab(0, '위쪽 통', 0.9, 'outputHousing', -0.95, 2.05, -0.8);
  addLab(0, '인쇄된 종이', 0.9, 'paperStack', 0.55, 1.72, 0.75);
  addLab(0, '종이 상자', 0.9, 'paperTray', -0.55, 0.8, 1.6);
  // 1단계
  addLab(1, '감광 원통', 0.95, 'drum', 0.95, 2.1, -1.35, { still: true });
  addLab(1, '원통 모터', 0.95, 'drumMotor', -1.75, 1.75, -1.35);
  addLab(1, '레이저', 0.95, 'laserBox', 1.75, 1.5, 1.07);
  addLab(1, '여섯 면 거울', 0.95, 'mirrorTip', -1.25, 1.3, 1.42, { still: true });
  addLab(1, '거울 모터', 0.95, 'mirrorMotor', 0.55, 0.3, 1.75);
  addLab(1, '빛을 받은 자리', 0.95, null, -0.35, 2.15, -1.35, { vis: () => R.dotsMid });
  addLab(1, '지금 비추는 줄', 0.95, 'scanTip', -1.55, 0.35, -0.5);
  // 2단계
  addLab(2, '레이저', 0.8, 'laserBox', 1.75, 1.5, 1.0);
  addLab(2, '여섯 면 거울', 0.8, 'mirrorTip', -0.95, 1.3, 1.85, { still: true });
  addLab(2, '감광 원통', 0.8, 'drum', 1.3, 1.05, -0.3, { still: true });
  addLab(2, '거울 면에 수직인 선', 0.75, null, 0.5, 1.1, 0.604, { vis: showBeam, place: (w) => w.position.set(R.xr + 0.886, 1.1, 0.604) });
  addLab(2, '들어온 빛', 0.8, null, 1.05, 1.1, 1.28, { vis: showBeam });
  addLab(2, '반사된 빛', 0.8, null, 0, 1.1, 0.07, {
    vis: showBeam,
    place: (w) => w.position.set(R.xr + Math.sin(R.beta * DEG) - 0.36, 1.1, 1.07 - Math.cos(R.beta * DEG))
  });
  addLab(2, '지금 비추는 점', 0.8, 'spotTip', 0, 1.1, -0.83, { vis: showBeam, place: (w) => w.position.set(Math.max(-0.8, Math.min(1.0, R.X)), 1.1, -0.83) });

  // ───────────── 그리기 ─────────────
  const Q = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const SC1 = new THREE.Vector3(1, 1, 1);
  const SC0 = new THREE.Vector3(0, 0, 0);
  const EX = new THREE.Vector3(1, 0, 0);
  const M4 = new THREE.Matrix4();

  const updateLook = (): void => {
    const c = K.mod(tm, K.PERIOD);
    const zc = -0.875 + 1.15 * K.sm((c - 1) / 5);
    newPaper.position.z = zc;
    outRoller.rotation.x = -(zc + 0.875) / 0.05;
  };

  const updateDots = (): void => {
    let mid = false;
    let k = 0;
    for (let i = 0; i < ND; i++) {
      const d = K.DOTS[i]!;
      const age = K.dotAge(tm, d);
      for (let c = 0; c < 2; c++) {
        const psi = K.OMEGA * (age + c * K.PERIOD);
        if (psi <= K.PSI_MAX) {
          const p = psi * DEG;
          V.set(d.x, K.DRUM.y + K.DOT_R * Math.sin(p), K.DRUM.z + K.DOT_R * Math.cos(p));
          Q.setFromAxisAngle(EX, -p);
          M4.compose(V, Q, SC1);
          if (psi >= 10 && psi <= 120) mid = true;
        } else {
          M4.compose(V.set(d.x, K.DRUM.y, K.DRUM.z), Q.identity(), SC0);
        }
        dots.setMatrixAt(k++, M4);
      }
    }
    dots.instanceMatrix.needsUpdate = true;
    R.dotsMid = mid;
  };

  const updateScan = (): void => {
    const s = SC.s;
    mirror.rotation.y = K.mirrorRotDeg(s) * DEG;
    drumG.rotation.x = -K.OMEGA * DEG * s;
    const use = K.inUse(SC.f);
    R.use = use;
    R.on = use && (stage === 2 || K.laserOn1(SC.L, SC.f));
    if (use) {
      R.xr = K.hitX(SC.alpha);
      R.beta = K.betaDeg(SC.alpha);
      R.X = R.xr + K.Z_LEN * Math.tan(R.beta * DEG);
    }
    const on = R.on;
    beamIn.visible = on;
    beamOut.visible = on;
    spotG.visible = on;
    if (on) {
      putXZ(beamIn, K.BEAM.x0, K.BEAM.z, R.xr, K.BEAM.z, K.BEAM.y);
      putXZ(beamOut, R.xr, K.BEAM.z, R.X, K.DRUM.front, K.BEAM.y);
      spotG.position.set(R.X, K.BEAM.y, K.DRUM.front);
    }
    pathOut.visible = stage === 1 && use;
    if (pathOut.visible) putXZ(pathOut, R.xr, K.BEAM.z, R.X, K.DRUM.front, K.BEAM.y);
    angleG.visible = stage === 2 && use;
    if (angleG.visible) {
      angleG.position.set(R.xr, 1.07, K.BEAM.z); // 설계표는 y 1.20 이나 비스듬히 보면 반사점에서 어긋나 보여 빛의 높이 바로 위로 낮춤
      curN.rotation.y = -SC.alpha * DEG;
      const th = SC.alpha - 45;
      arc1.rotation.y = -(th >= 0 ? 45 : SC.alpha) * DEG;
      arc1.geometry.setDrawRange(0, Math.round(Math.abs(th) / 0.25) * 6);
      arc2.rotation.y = -(R.beta >= 0 ? 0 : R.beta) * DEG;
      arc2.geometry.setDrawRange(0, Math.round(Math.abs(R.beta) / 0.25) * 6);
    }
    if (stage === 1) updateDots();
    else R.dotsMid = false;
  };

  const apply = (): void => {
    K.scanAt(K.clockOf(tm, stage), SC);
    if (stage === 0) updateLook();
    else updateScan();
    for (const l of labs) {
      l.place?.();
      l.w.visible = l.stage === stage && (l.vis ? l.vis() : true);
    }
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    const s = stage;
    lookG.visible = s === 0;
    scanG.visible = s > 0;
    dots.visible = s === 1;
    (drumG.getObjectByName('endMarks') as THREE.Object3D).visible = s === 1;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const signed = (v: number): string => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}°`;
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      out.push({ label: '거울의 면(이 모형)', value: '6면' });
      out.push({ label: '거울이 한 바퀴 돌면(빛줄기 하나일 때)', value: '6줄을 훑음' });
    } else if (stage === 1) {
      const blank = SC.L >= 7;
      out.push({ label: '지금 줄', value: blank ? '글자 사이의 빈 줄' : `${SC.L + 1}번째 줄` });
      out.push({ label: '레이저', value: R.on ? '켜짐' : R.use ? '꺼짐: 점이 없는 곳' : '꺼짐: 다음 면을 기다림' });
      out.push({ label: '거울의 한 면이 지나갈 때', value: '한 줄' });
    } else {
      out.push({ label: '거울이 기준에서 돈 각', value: R.use ? signed(SC.alpha - 45) : '다음 면을 기다리는 중' });
      out.push({ label: '반사된 빛이 돈 각', value: R.use ? signed(2 * SC.alpha - 90) : '다음 면을 기다리는 중' });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '빛이 원통에 전기의 무늬를 만들면 그 자리에 가루 잉크가 붙어요. 잉크를 종이에 옮긴 뒤 열과 압력으로 눌러 붙여요.'
          : stage === 1
            ? '레이저와 들어오는 빛은 제자리에 있고, 거울만 돌아도 반사된 빛이 옆으로 훑어요. 다음 면이 빛을 받으면 왼쪽 끝에서 다음 줄을 시작해요.'
            : '들어온 빛과 반사된 빛은 거울 면에 수직인 선과 같은 각을 이뤄요. 거울이 θ 돌면 들어온 빛은 그대로이고 수직선만 θ 돌아요. 그래서 반사된 빛은 2θ 돌아요.'
    });
    out.push({ label: '메모', value: '프린터 속 레이저는 눈을 다치게 할 수 있고, 눈에 보이지 않기도 해요. 프린터를 뜯거나 덮개를 열어 빛을 보려고 하지 마세요.' });
    if (stage === 0) out.push({ label: '메모', value: '프린터는 폭 약 40cm 로 줄여 그렸어요. 속의 거울과 원통은 이 모습보다 약 2배로 크게 그렸어요.' });
    else out.push({ label: '메모', value: '빛은 원래 옆에서 보이지 않아서 빨간 선으로 그렸어요. 실제 거울은 훨씬 빨리 돌고 점도 아주 작아요. 거울의 면 수와 빛줄기 수는 제품마다 달라요.' });
    if (stage === 1)
      out.push({
        label: '메모',
        value: '연한 선은 레이저가 꺼진 동안 거울이 가리키는 방향이에요. 원통의 글자도 실제로는 이렇게 보이지 않고 가루 잉크가 붙어야 나타나요. 종이에서는 좌우가 바뀌므로 좌우가 같은 글자를 골랐어요. 점의 간격을 고르게 하는 렌즈와 줄의 기울기를 바로잡는 장치는 생략했어요.'
      });
    if (stage === 2) out.push({ label: '메모', value: '레이저를 계속 켜고 3배 더 느리게 보여 줘요. 원통의 글자는 숨겼어요. 각의 +는 오른쪽, −는 왼쪽이에요.' });
    return out;
  };

  const views = [
    { pos: [2.35, 2.45, 3.75] as [number, number, number], target: [0, 0.95, -0.2] as [number, number, number] },
    { pos: [0.75, 4.75, 4.85] as [number, number, number], target: [0.02, 0.58, -0.05] as [number, number, number] },
    { pos: [0.35, 5.1, 2.75] as [number, number, number], target: [0.33, 1.05, 0.62] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '프린터 속의 빛이 만든 글자 모양대로 가루 잉크가 종이에 옮겨져요.', view: views[0]! },
      { id: 'inside', label: '글자 그리기', hint: '거울의 한 면이 한 줄을 훑어요. 빛이 켜진 자리에 점이 생기고, 원통이 돌아 다음 줄을 받아요.', view: views[1]! },
      { id: 'angle', label: '두 배로 도는 빛', hint: '주황은 거울이 돈 각, 파랑은 반사된 빛이 돈 각이에요. 파랑이 늘 주황의 두 배예요.', view: views[2]! }
    ],
    setStage,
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

/** 길이 len 의 원기둥: 로컬 −z 쪽으로 0 → len (방향각 0° 에서 시작해 rotation.y = −φ 로 돌려 쓴다) */
function cylGeoZ(r: number, len: number): THREE.BufferGeometry {
  const c = new THREE.CylinderGeometry(r, r, len, 8);
  c.rotateX(PI / 2);
  c.translate(0, 0, -len / 2);
  return c;
}
