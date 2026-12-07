// 099 트럼펫의 누름 밸브 — 밸브를 누르면 피스톤의 다른 통로가 본 관과 덧관을 이어, 떨리는 공기의 길이가 길어진다.
// 설계표 docs/modern100-sheets/099.md · 식과 표는 kit/k099.ts. 소리는 sound.ts 로 낸다(지금 관의 길이와 입술의 떨림에 맞는 높이).
// 1단계: 밸브 그룹 vG(위치 (0,1.098,0), 크기 .80)의 로컬 좌표를 쓴다. 앞 z 0 에서 잘라 뒤쪽 절반만 남긴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { creased, extrude, lathe, merge, mesh, roundedRect, shapeFrom, tubeProfile, annularSector, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k099';
import { MdTone } from '../sound';

const CUT = 0xf2c79b;
const D2R = Math.PI / 180;
const PI = Math.PI;
/** 안 누른 관에서 입술이 느리게 떨 때의 실제 음(B♭ 트럼펫의 둘째 떨림, 1초에 233.08번) */
const F_OPEN = 233.08;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mat = (c: number, rough = 0.68, metal = 0.05): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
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

interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
/** 화살표(밑이 원점, +y 로 길게). 깊이 검사를 끄고 renderOrder 8, 레이어 1 */
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const sg = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  sg.translate(0, 0.5, 0);
  const shaft = mesh(sg, m);
  const head = mesh(new THREE.ConeGeometry(0.04, 0.08, 18), m);
  head.castShadow = shaft.castShadow = false;
  head.receiveShadow = shaft.receiveShadow = false;
  shaft.renderOrder = head.renderOrder = 8;
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, shaft, head };
}
/** 꼬리 (x,y,z)에서 길이 len, 아래(down) 또는 위로 */
function setArrow(a: Arrow, x: number, y: number, z: number, len: number, down: boolean): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.z = down ? PI : 0;
  a.shaft.scale.y = Math.max(0.001, len - 0.08);
  a.head.position.y = len - 0.04;
}

// ───────────── 모양 도우미 ─────────────
/** 호의 점(도). skipFirst 면 시작점은 빼고 */
function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, n: number, skipFirst = false): V2[] {
  const out: V2[] = [];
  for (let i = skipFirst ? 1 : 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * D2R;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}
const rectPts = (x0: number, y0: number, x1: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 윤곽을 z0~z1 로 steps 칸 압출. mapX 가 있으면 꼭짓점의 x 를 (x, z)로 옮긴다(둥근 통에 맞춤) */
function slab(pts: V2[], z0: number, z1: number, steps: number, mapX?: (x: number, z: number) => number): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shapeFrom(pts), { depth: z1 - z0, steps, bevelEnabled: false, curveSegments: 12 });
  geo.translate(0, 0, z0);
  if (mapX) {
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setX(i, mapX(p.getX(i), p.getZ(i)));
  }
  return creased(geo, 34);
}
/** 피스톤(반지름 .5): x 를 x·√(.25 − z²)/.5 로 */
const mapPiston = (x: number, z: number): number => (x * Math.sqrt(Math.max(0, 0.25 - z * z))) / 0.5;
/** 밸브 통(안 .504, 바깥 .600): x 를 부호·√(x² − z²) 로 */
const mapCase = (x: number, z: number): number => Math.sign(x) * Math.sqrt(Math.max(0, x * x - z * z));
/** 관이 통에 닿는 x = ±.60 의 꼭짓점만 부호·√(.36 − z²) 로 */
const mapTube = (x: number, z: number): number => (Math.abs(Math.abs(x) - 0.6) < 1e-7 ? Math.sign(x) * Math.sqrt(0.36 - z * z) : x);

/** 중심선 c 의 진행 방향 왼쪽으로 a~b 만큼 떨어진 띠의 윤곽 */
function bandPts(c: V2[], a: number, b: number): V2[] {
  const n = c.length;
  const A: V2[] = [];
  const B: V2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = c[Math.max(0, i - 1)]!;
    const p1 = c[Math.min(n - 1, i + 1)]!;
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l;
    const ny = tx / l;
    const p = c[i]!;
    A.push([p[0] + nx * b, p[1] + ny * b]);
    B.push([p[0] + nx * a, p[1] + ny * a]);
  }
  return [...A, ...B.reverse()];
}
/** 반 원판/반 고리(z ≤ 0 쪽)를 y0~y1 로 */
function halfRing(rIn: number, rOut: number, y0: number, y1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-rOut, 0);
  s.absarc(0, 0, rOut, PI, 2 * PI, false);
  if (rIn > 0) {
    s.lineTo(rIn, 0);
    s.absarc(0, 0, rIn, 2 * PI, PI, true);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 48 });
  geo.rotateX(PI / 2);
  geo.translate(0, y1, 0);
  return creased(geo, 34);
}
/** 덧관 길(점열)을 따라 도는 관(TubeGeometry) */
function tubeGeo(pts: THREE.Vector3[], r: number, segs: number, radial = 12): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), segs, r, radial, false);
}

export default function buildD099(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.7, 2.6));
  const s0 = named(new THREE.Group(), 'stage0');
  const s1 = named(new THREE.Group(), 'stage1');
  const s2 = named(new THREE.Group(), 'stage2');
  const s3 = named(new THREE.Group(), 'stage3');
  g.add(s0, s1, s2, s3);
  const stageRoot = [s0, s1, s2, s3];

  const matGold = mat(0xd9a93a, 0.55, 0.1);
  const matCase = mat(0xc99b3d, 0.6, 0.08);
  const matCut = mat(CUT, 0.6, 0);
  const matBlue = mat(0x2f7fd8);
  const matFloor = mat(0xe8f1f5, 0.7, 0);
  const subCol = [0x2f7fd8, 0x2fae5a, 0xf08c1e] as const; // 첫째·둘째·셋째
  const VX = [-0.3, 0, 0.3] as const;

  // ═════════════ 0단계: 겉모습 (그룹 y −.35) ═════════════
  const lookG = named(new THREE.Group(), 'look');
  lookG.position.y = -0.35;
  s0.add(lookG);
  {
    // 본 관: 입 쪽 → 셋째 밸브
    const m1: THREE.Vector3[] = [];
    for (let i = 0; i < 32; i++) m1.push(v3(-1.95 + 0.1 * i, 2.0, 0.16));
    for (let i = 0; i <= 24; i++) {
      const a = (90 - (180 * i) / 24) * D2R;
      m1.push(v3(1.25 + 0.3 * Math.cos(a), 1.7 + 0.3 * Math.sin(a), 0.16));
    }
    for (let i = 1; i <= 5; i++) m1.push(v3(1.25 - 0.105 * i, 1.4, 0.16));
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      m1.push(v3(0.62 - 0.21 * t, 1.4, 0.16 * (1 - K.S(t))));
    }
    m1.push(v3(0.36, 1.4, 0));
    const mainFront = named(mesh(tubeGeo(m1, 0.04, 420, 12), matGold), 'mainTube');
    lookG.add(mainFront);
    addTip('tipMain', mainFront, -1.1, 2.04, 0.16);
    // 입 쪽 끝의 뚜껑(보이는 쪽만)
    const cap = new THREE.CircleGeometry(0.04, 16);
    cap.rotateY(-PI / 2);
    cap.translate(-1.95, 2.0, 0.16);
    lookG.add(named(mesh(cap, matGold), 'mainTubeCap'));
    // 첫째 밸브 → 나팔
    const m2: THREE.Vector3[] = [v3(-0.36, 1.4, 0)];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      m2.push(v3(-0.41 - 0.21 * t, 1.4, -0.16 * K.S(t)));
    }
    for (let i = 1; i <= 3; i++) m2.push(v3(-0.62 - 0.108 * i, 1.4, -0.16));
    for (let i = 0; i <= 24; i++) {
      const a = (-90 - (180 * i) / 24) * D2R;
      m2.push(v3(-1.05 + 0.3 * Math.cos(a), 1.7 + 0.3 * Math.sin(a), -0.16));
    }
    for (let i = 1; i <= 19; i++) m2.push(v3(-1.05 + 0.1 * i, 2.0, -0.16));
    m2.push(v3(0.9, 2.0, -0.16));
    lookG.add(named(mesh(tubeGeo(m2, 0.04, 420, 12), matGold), 'mainTubeBack'));
    // 밸브 사이의 짧은 관(양쪽 통 속으로 조금 들어감)
    lookG.add(
      named(
        mesh(
          merge([
            new THREE.CylinderGeometry(0.04, 0.04, 0.14, 12).rotateZ(PI / 2).translate(-0.15, 1.4, 0),
            new THREE.CylinderGeometry(0.04, 0.04, 0.14, 12).rotateZ(PI / 2).translate(0.15, 1.4, 0)
          ]),
          matGold
        ),
        'mainTubeLinks'
      )
    );
  }
  // 나팔과 입 대는 곳
  {
    const bellOuter: V2[] = [[0.04, 0.9], [0.06, 1.3], [0.085, 1.6], [0.13, 1.8], [0.21, 1.95], [0.33, 2.05], [0.45, 2.1]];
    const prof: V2[] = [...bellOuter, ...[...bellOuter].reverse().map(([r, x]): V2 => [r - 0.012, x]), bellOuter[0]!];
    const bg = lathe(prof, 64);
    bg.rotateZ(-PI / 2);
    bg.translate(0, 2.0, -0.16);
    const bell = named(mesh(bg, matGold), 'bell');
    lookG.add(bell);
    addTip('tipBell', bell, 1.8, 2.08, -0.053);
    const mp: V2[] = [[0.09, -2.12], [0.045, -1.95], [0.02, -1.95], [0.06, -2.12], [0.09, -2.12]];
    const mg = lathe(mp, 40);
    mg.rotateZ(-PI / 2);
    mg.translate(0, 2.0, 0.16);
    const mouth = named(mesh(mg, mat(0xc99b3d, 0.45, 0.15)), 'mouthpiece');
    lookG.add(mouth);
    addTip('tipMouth', mouth, -2.04, 2.0688, 0.16);
  }
  // 밸브 셋: 통·뚜껑과 함께 움직이는 축·단추
  const valveMove: THREE.Group[] = [];
  let thirdLid: THREE.Mesh | null = null;
  for (let k = 0; k < 3; k++) {
    const x = VX[k]!;
    lookG.add(named(mesh(cylGeo('y', 0.11, 1.2, 2.2, x, 0, 40), matCase), `valveCase${k}`));
    const lid = lathe(tubeProfile(0.032, 0.125, 2.2, 2.26, 0.002), 40);
    lid.translate(x, 0, 0);
    const lidM = named(mesh(lid, matCase), `valveLid${k}`);
    lookG.add(lidM);
    if (k === 2) thirdLid = lidM;
    lookG.add(named(mesh(cylGeo('y', 0.125, 1.14, 1.2, x, 0, 40), matCase), `valveBottom${k}`));
    const mv = named(new THREE.Group(), `valveMove${k}`);
    mv.position.x = x;
    mv.add(named(mesh(cylGeo('y', 0.03, 2.2, 2.42, 0, 0, 16), steel({ grain: false })), `stem${k}`));
    mv.add(named(mesh(cylGeo('y', 0.085, 2.42, 2.47, 0, 0, 28), mat(0xf08c1e, 0.5, 0.05)), `button${k}`));
    lookG.add(mv);
    valveMove.push(mv);
  }
  addTip('tipValves', thirdLid!, 0.35, 2.23, 0.115);
  // 덧관 셋(U 자): 곧은 길이 .5070·.1654·.8689, 반원 r .10, y 1.62·1.82
  {
    const leg = (list: THREE.Vector3[], from: number, to: number, y: number, ax: 'x' | 'z', skipFirst: boolean): void => {
      const n = Math.max(2, Math.round(Math.abs(to - from) / 0.1));
      for (let i = skipFirst ? 1 : 0; i <= n; i++) {
        const t = from + ((to - from) * i) / n;
        list.push(ax === 'x' ? v3(t, y, 0) : v3(0, y, t));
      }
    };
    const mk = (idx: number, ax: 'x' | 'z', sgn: number, edge: number, len: number): THREE.Mesh => {
      const pts: THREE.Vector3[] = [];
      const c = sgn * (edge + len);
      const st = sgn * (edge - 0.05);
      leg(pts, st, c, 1.62, ax, false);
      for (let i = 1; i <= 20; i++) {
        const a = (-90 + sgn * 180 * (i / 20)) * D2R;
        const u = c + 0.1 * Math.cos(a);
        const y = 1.72 + 0.1 * Math.sin(a);
        pts.push(ax === 'x' ? v3(u, y, 0) : v3(0, y, u));
      }
      leg(pts, c, st, 1.82, ax, true);
      const m = named(mesh(tubeGeo(pts, 0.033, 220, 12), mat(subCol[idx]!)), `subTube${idx}`);
      lookG.add(m);
      return m;
    };
    const t1 = mk(0, 'x', -1, 0.41, 0.507);
    const t2 = mk(1, 'z', 1, 0.11, 0.1654);
    const t3 = mk(2, 'x', 1, 0.41, 0.8689);
    addTip('tipSub1', t1, -0.67, 1.62, 0.034);
    addTip('tipSub2', t2, 0, 1.72, 0.409);
    addTip('tipSub3', t3, 0.82, 1.62, 0.034);
  }
  // 두 관 사이의 작은 받침과 전시 받침
  for (const x of [-0.7, 0.75]) {
    lookG.add(named(mesh(cylGeo('z', 0.02, -0.12, 0.12, x, 2.0, 12), matGold), 'tubeBrace'));
  }
  for (const [x, z] of [[-0.9, -0.16], [0.95, 0.16]] as [number, number][]) {
    const sp = named(mesh(boxGeo(x - 0.04, x + 0.04, 0.53, 1.36, z - 0.04, z + 0.04), mat(0x60798a)), 'exhibitSupport');
    sp.userData.mmStandPart = true;
    lookG.add(sp);
  }
  // 손가락으로 누르는 힘(밸브마다)
  const finger0: Arrow[] = [];
  for (let k = 0; k < 3; k++) {
    const a = makeArrow(`fingerArrow0_${k}`, 0x7a4fd0);
    lookG.add(a.grp);
    finger0.push(a);
  }

  // ═════════════ 1단계: 잘라 본 첫째 밸브 ═════════════
  const vG = named(new THREE.Group(), 'valveG');
  vG.position.set(0, 1.098, 0);
  vG.scale.setScalar(0.8);
  s1.add(vG);
  const fG1 = named(new THREE.Group(), 'valveArrows'); // 같은 자리, 크기 1(화살표용)
  fG1.position.set(0, 1.098, 0);
  s1.add(fG1);
  const pistonG = named(new THREE.Group(), 'pistonG');
  vG.add(pistonG);
  const matPiston = mat(0x86aec8, 0.55, 0.05);
  const noShadow = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  };
  {
    // 피스톤 앞부분: 세 통로를 실제로 비운 조각 넷
    const PU: V2[] = [[0.5, 0.47], [0.35, 0.47], ...arcPts(0.35, 0.58, 0.11, -90, -180, 8, true), [0.24, 1.38], ...arcPts(-0.05, 1.38, 0.29, 0, 90, 12, true), [-0.5, 1.67], [-0.5, 1.74], [0.5, 1.74]];
    const PM: V2[] = [[0.5, 0.09], [0.5, 0.29], [0.35, 0.29], ...arcPts(0.35, 0.58, 0.29, -90, -180, 12, true), [0.06, 1.38], ...arcPts(-0.05, 1.38, 0.11, 0, 90, 8, true), [-0.5, 1.49], [-0.5, 1.07], ...arcPts(-0.5, 0.68, 0.39, 90, -90, 24, true), [-0.5, 0.09]];
    const PI_: V2[] = [[-0.5, 0.47], ...arcPts(-0.5, 0.68, 0.21, -90, 90, 16, true)];
    const PB: V2[] = rectPts(-0.5, -0.16, 0.5, -0.09);
    const front = merge([PU, PM, PI_, PB].map((p) => slab(p, -0.18, 0, 4, mapPiston)));
    const pf = named(mesh(front, matPiston), 'pistonFront');
    pistonG.add(pf);
    addTip('tipPiston', pf, 0.38, 1.1, 0.003);
    // 통로 바닥(얇은 판)
    const B0: V2[] = rectPts(-0.5, -0.09, 0.5, 0.09);
    const B1: V2[] = [[0.5, 0.47], [0.35, 0.47], ...arcPts(0.35, 0.58, 0.11, -90, -180, 8, true), [0.24, 1.38], ...arcPts(-0.05, 1.38, 0.29, 0, 90, 12, true), [-0.5, 1.67], [-0.5, 1.49], ...arcPts(-0.05, 1.38, 0.11, 90, 0, 8), [0.06, 0.58], ...arcPts(0.35, 0.58, 0.29, -180, -90, 12, true), [0.5, 0.29]];
    const B2: V2[] = [...arcPts(-0.5, 0.68, 0.39, 90, -90, 24), [-0.5, 0.47], ...arcPts(-0.5, 0.68, 0.21, -90, 90, 16, true)];
    pistonG.add(named(noShadow(mesh(merge([B0, B1, B2].map((p) => slab(p, -0.18, -0.176, 1, mapPiston))), matFloor)), 'pistonFloor'));
    // 피스톤 뒤쪽: z ≤ −.18 의 원 조각
    const x1 = Math.sqrt(0.25 - 0.18 * 0.18);
    const bs = new THREE.Shape();
    bs.moveTo(x1, -0.18);
    bs.lineTo(-x1, -0.18);
    bs.absarc(0, 0, 0.5, Math.atan2(-0.18, -x1), Math.atan2(-0.18, x1), false);
    bs.closePath();
    const bgeo = new THREE.ExtrudeGeometry(bs, { depth: 1.9, bevelEnabled: false, curveSegments: 48 });
    bgeo.rotateX(PI / 2);
    bgeo.translate(0, 1.74, 0);
    pistonG.add(named(mesh(creased(bgeo, 34), matPiston), 'pistonBack'));
    // 축과 단추(온전한 둥근 모양)
    pistonG.add(named(mesh(cylGeo('y', 0.07, 1.74, 2.26, 0, 0, 24), steel({ grain: false })), 'pistonStem'));
    const btn = named(mesh(cylGeo('y', 0.24, 2.26, 2.42, 0, 0, 48), mat(0xf08c1e, 0.5, 0.05)), 'button');
    pistonG.add(btn);
    addTip('tipButton', btn, 0.12, 2.34, 0.209);
  }
  // 밸브 통: 앞 벽 둘(구멍을 비움) + 뒤 고리 + 뚜껑 + 펠트
  {
    const rects: [number, number, number, number][] = [
      [0.504, -0.96, 0.6, -0.09], [0.504, 0.09, 0.6, 1.74],
      [-0.6, -0.96, -0.504, -0.09], [-0.6, 0.09, -0.504, 0.51], [-0.6, 0.69, -0.504, 1.11], [-0.6, 1.29, -0.504, 1.74]
    ];
    const cf = named(mesh(merge(rects.map(([a, b, c, d]) => slab(rectPts(a, b, c, d), -0.18, 0, 4, mapCase))), matCase), 'caseFront');
    vG.add(cf);
    addTip('tipCase', cf, 0.56, 1.65, 0.005);
    const xi = Math.sqrt(0.504 * 0.504 - 0.0324);
    const xo = Math.sqrt(0.36 - 0.0324);
    const rs = new THREE.Shape();
    rs.moveTo(xi, -0.18);
    rs.lineTo(xo, -0.18);
    rs.absarc(0, 0, 0.6, Math.atan2(-0.18, xo), Math.atan2(-0.18, -xo), true);
    rs.lineTo(-xi, -0.18);
    rs.absarc(0, 0, 0.504, Math.atan2(-0.18, -xi), Math.atan2(-0.18, xi), false);
    rs.closePath();
    const rg = new THREE.ExtrudeGeometry(rs, { depth: 2.7, bevelEnabled: false, curveSegments: 64 });
    rg.rotateX(PI / 2);
    rg.translate(0, 1.74, 0);
    vG.add(named(mesh(creased(rg, 34), matCase), 'caseBack'));
    vG.add(named(mesh(merge([halfRing(0, 0.6, -1.06, -0.96), halfRing(0.075, 0.6, 1.74, 1.84)]), matCase), 'caseCaps'));
    // 잘린 면(살구색)
    const cutRects: [number, number, number, number][] = [...rects, [-0.6, -1.06, 0.6, -0.96], [-0.6, 1.74, -0.075, 1.84], [0.075, 1.74, 0.6, 1.84]];
    vG.add(named(noShadow(mesh(merge(cutRects.map(([a, b, c, d]) => slab(rectPts(a, b, c, d), 0, 0.003, 1))), matCut)), 'caseCut'));
    vG.add(named(mesh(halfRing(0.075, 0.2, 1.84, 1.88), mat(0x9eabb5, 0.6, 0.1)), 'feltRing'));
  }
  // 관: 입 쪽·나팔 쪽 본 관과 첫째 덧관
  {
    const matTubeWall = matGold;
    const mainTube = (name: string, x0: number, x1: number): THREE.Mesh => {
      const walls = merge([rectPts(x0, 0.09, x1, 0.12), rectPts(x0, -0.12, x1, -0.09)].map((p) => slab(p, -0.2, 0, 4, mapTube)));
      const w = named(mesh(walls, matTubeWall), `${name}Wall`);
      vG.add(w);
      vG.add(named(noShadow(mesh(slab(rectPts(x0, -0.09, x1, 0.09), -0.2, -0.18, 1, mapTube), matFloor)), `${name}Floor`));
      return w;
    };
    const wr = mainTube('mainRight', 0.6, 2.6);
    const wl = mainTube('mainLeft', -2.6, -0.6);
    addTip('tipMainR', wr, 2.0, -0.105, 0.00125);
    addTip('tipMainL', wl, -2.0, -0.105, 0.00125);
    // 덧관: 통의 바깥 x = −.6 에서 시작해 왼쪽으로 → 반원 → 다시 x = −.6 (중심선 d = .1 ~ 길이 − .1)
    const C: V2[] = [];
    const o: K.Pt = { x: 0, y: 0 };
    for (let i = 0; i <= 160; i++) {
      K.subAt(0.1 + ((K.SUB_LEN - 0.2) * i) / 160, o);
      C.push([i === 0 ? -0.6 : o.x, o.y]);
    }
    C[160] = [-0.6, C[160]![1]];
    const subWall = named(mesh(merge([bandPts(C, 0.09, 0.12), bandPts(C, -0.12, -0.09)].map((p) => slab(p, -0.2, 0, 4, mapTube))), matBlue), 'subWall');
    vG.add(subWall);
    vG.add(named(noShadow(mesh(slab(bandPts(C, -0.09, 0.09), -0.2, -0.18, 1, mapTube), matFloor)), 'subFloor'));
    addTip('tipSub', subWall, -1.2, 1.305, 0.001);
  }
  // 되돌림 용수철
  const spring = coilSpring('returnSpring', 5, 0.3, 0.024, 0x2fae5a);
  spring.group.name = 'returnSpringG';
  spring.group.position.set(0, -0.96, 0);
  spring.group.rotation.z = PI / 2;
  vG.add(spring.group);
  // 받침(세계 좌표)
  {
    const sup = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.25, -0.48, 0.2), mat(0x60798a)), 'valveSupport');
    sup.userData.mmStandPart = true;
    s1.add(sup);
  }
  // 느린 숨의 점(로컬 vG, r .042, z −.075)
  const NB = 70;
  const NA = 8;
  const dots1 = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 14, 10), paint(0x2f7fd8, { grain: false }), NB + NA);
  dots1.name = 'breathDots';
  dots1.castShadow = false;
  dots1.receiveShadow = false;
  dots1.frustumCulled = false;
  setMM(dots1, { kind: 'flow' });
  dots1.userData.noAO = true;
  vG.add(dots1);
  const tmpM = new THREE.Matrix4();
  const putDot = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number): void => {
    const sc = s > 0.002 ? s : 0;
    tmpM.makeScale(sc, sc, sc);
    tmpM.setPosition(x, sc > 0 ? y : -10, z);
    im.setMatrixAt(i, tmpM);
  };
  const pt: K.Pt = { x: 0, y: 0 };
  /** 점 크기를 줄이는 폭 .10 의 부드러운 끝 */
  const edge = (a: number): number => K.S(a / 0.1);
  /** 본 관 |x| .50~.60 에는 max(f₀,f₁), .60~.70 에서 1 로 부드럽게 */
  const ramp = (ax: number, fm: number): number => (ax >= 0.7 ? 1 : ax <= 0.6 ? fm : fm + (1 - fm) * K.S((ax - 0.6) / 0.1));
  const placeDots1 = (sig: number, Q: number): void => {
    const f0 = K.fOf(K.h0Of(sig) / K.HW);
    const f1 = K.fOf(K.h1Of(sig) / K.HW);
    const fm = Math.max(f0, f1);
    // 점 간격 안의 위상(부동소수점 오차로 간격 바로 아래가 되면 0 으로 보아 점이 한 칸 빠지지 않게 한다)
    const wrapSp = (x: number): number => {
      const m = K.mod(x, K.SP);
      return m > K.SP - 1e-7 ? 0 : m;
    };
    const u0 = wrapSp(Q);
    // 통로 입구·출구의 높이 차(바로 가는 길은 −σ, 덧관 길은 .38 − σ)를 .5~.7 사이에서 부드럽게 이어 점이 튀지 않게 한다
    const dl = K.SIG - sig;
    const sw = K.S((sig - 0.09) / 0.2);
    const off = -sig * (1 - sw) + dl * sw;
    for (let k = 0; k < NB; k++) {
      const u = u0 + k * K.SP;
      let x = 0;
      let y = 0;
      let sc = 0;
      if (u >= K.U_END) sc = 0;
      else if (u < K.U_IN) {
        x = 2.6 - u;
        y = off * (1 - K.S((x - 0.5) / 0.2));
        sc = edge(u) * ramp(x, fm);
      } else if (u < K.U_SUB) {
        K.p1At(u - K.U_P1, pt);
        x = pt.x;
        y = pt.y - sig;
        sc = f1;
      } else if (u < K.U_P2) {
        const d = u - K.U_SUB;
        K.subAt(d, pt);
        x = pt.x;
        y = pt.y + dl * (1 - K.S(d / 0.3)) + dl * (1 - K.S((K.SUB_LEN - d) / 0.3));
        sc = f1;
      } else if (u < K.U_EXIT) {
        K.p2At(u - K.U_P2, pt);
        x = pt.x;
        y = pt.y - sig;
        sc = f1;
      } else {
        x = -0.5 - (u - K.U_EXIT);
        y = off * (1 - K.S((-x - 0.5) / 0.2));
        sc = edge(K.U_END - u) * ramp(-x, fm);
      }
      putDot(dots1, k, x, y, -0.075, sc);
    }
    // 바로 가는 통로 0 의 점(같은 점 간격)
    const baseA = K.U_IN + wrapSp(u0 - K.U_IN);
    for (let j = 0; j < NA; j++) {
      const u = baseA + j * K.SP;
      if (u < K.U_IN + K.P0_LEN) putDot(dots1, NB + j, 0.5 - (u - K.U_IN), -sig, -0.075, f0);
      else putDot(dots1, NB + j, 0, 0, -0.075, 0);
    }
    dots1.instanceMatrix.needsUpdate = true;
  };
  // 힘 화살표(1단계)
  const fingerArrow1 = makeArrow('fingerArrow1', 0x7a4fd0);
  const springArrow1 = makeArrow('springArrow1', 0x187b4a);
  fG1.add(fingerArrow1.grp, springArrow1.grp);

  // ═════════════ 2단계: 세 밸브의 길 ═════════════
  const matBoard = mat(0x58717f, 0.7, 0);
  s2.add(named(mesh(boxGeo(-2.15, 2.15, 0.18, 3.1, -0.06, 0), matBoard), 'routeBoard'));
  const ctr = [-1.15, 0, 1.15] as const;
  const circleM: THREE.Mesh[] = [];
  const restM: THREE.Mesh[] = [];
  const pressM: THREE.Mesh[] = [];
  const subM: THREE.Mesh[] = [];
  const subMat: THREE.MeshStandardMaterial[] = [];
  const ringM: THREE.Mesh[] = [];
  const H2 = [0.52834, 0.24484, 0.82869] as const;
  const ribbon = (pts: V2[], w: number, z0: number, z1: number): THREE.BufferGeometry => slab(bandPts(pts, -w / 2, w / 2), z0, z1, 1);
  const GRAY = 0x9aa8b3;
  for (let k = 0; k < 3; k++) {
    const cx = ctr[k]!;
    const c = named(mesh(cylGeo('z', 0.2, 0, 0.04, 0, 0, 48), mat(0x3f5362, 0.7, 0)), `routeCircle${k}`);
    c.position.set(cx, 1.85, 0);
    s2.add(c);
    circleM.push(c);
    const rest = named(mesh(boxGeo(-0.2, 0.2, -0.035, 0.035, 0.04, 0.05), matGold), `restPassage${k}`);
    rest.position.set(cx, 1.85, 0);
    s2.add(rest);
    restM.push(rest);
    const pr: V2[] = [[0.2, 0], [0.18, 0], ...arcPts(0.18, 0.08, 0.08, -90, -180, 8, true), [0.1, 0.173]];
    const pl: V2[] = pr.map(([x, y]): V2 => [-x, y]);
    const press = named(mesh(merge([ribbon(pr, 0.07, 0.04, 0.05), ribbon(pl, 0.07, 0.04, 0.05)]), mat(subCol[k]!)), `pressPassage${k}`);
    press.position.set(cx, 1.85, 0);
    s2.add(press);
    pressM.push(press);
    // 덧관: x ±.10, y .173 ~ H 의 두 띠와 위쪽 반원
    const H = H2[k]!;
    const sp: V2[] = [];
    for (let i = 0; i <= 4; i++) sp.push([-0.1, 0.173 + ((H - 0.173) * i) / 4]);
    sp.push(...arcPts(0, H, 0.1, 180, 0, 16, true));
    for (let i = 1; i <= 4; i++) sp.push([0.1, H - ((H - 0.173) * i) / 4]);
    const sm = mat(GRAY);
    const sub = named(mesh(ribbon(sp, 0.07, 0, 0.05), sm), `routeSub${k}`);
    sub.position.set(cx, 1.85, 0);
    s2.add(sub);
    subM.push(sub);
    subMat.push(sm);
    const ringG = extrude(annularSector(0.2, 0.23, 0, 2 * PI), 0.005, 0, 48);
    ringG.translate(0, 0, 0.0525);
    const ring = named(noShadow(mesh(ringG, mat(0x7a4fd0, 0.5, 0))), `pressRing${k}`);
    ring.position.set(cx, 1.85, 0);
    s2.add(ring);
    ringM.push(ring);
  }
  // 본 관의 금색 띠(밸브 사이)
  const stripX: [number, number][] = [[-2.05, -1.35], [-0.95, -0.2], [0.2, 0.95], [1.35, 2.05]];
  const stripM: THREE.Mesh[] = [];
  for (const [a, b] of stripX) {
    const st = named(mesh(boxGeo(a, b, 1.815, 1.885, 0, 0.05), matGold), 'mainStrip');
    s2.add(st);
    stripM.push(st);
  }
  addTip('tipRoute1', subM[0]!, -0.1, 0.43, 0.051);
  addTip('tipRoute2', subM[1]!, 0, 0.345, 0.051);
  addTip('tipRoute3', subM[2]!, 0.1, 0.65, 0.051);
  addTip('tipRouteValve', circleM[1]!, 0, -0.17, 0.041);
  addTip('tipRouteIn', stripM[3]!, 1.8, 1.885 - 0.0, 0.051);
  addTip('tipRouteOut', stripM[0]!, -1.8, 1.885 - 0.0, 0.051);
  // 길이 막대
  const barBase = named(mesh(boxGeo(K.BAR_X0, K.BAR_X0 + K.BAR_L, 1.04, 1.16, 0, 0.05), matGold), 'barMain');
  s2.add(barBase);
  addTip('tipBarNow', barBase, -1.45, 1.16, 0.051);
  const unit = (): THREE.BufferGeometry => boxGeo(0, 1, -0.06, 0.06, 0, 0.05);
  const barPart: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const m = named(mesh(unit(), mat(subCol[k]!)), `barSub${k}`);
    m.position.y = 1.1;
    s2.add(m);
    barPart.push(m);
  }
  const barIdeal = named(mesh(unit(), mat(0xb8c5ce)), 'barIdeal');
  barIdeal.position.set(K.BAR_X0, 0.78, 0);
  s2.add(barIdeal);
  addTip('tipBarIdeal', s2, -1.38, 0.72, 0.051);
  const barShort = named(mesh(unit(), mat(0xe03a2e)), 'barShort');
  barShort.position.y = 1.1;
  s2.add(barShort);
  addTip('tipBarShort', barShort, 0.5, 0.06, 0.025);

  // ═════════════ 3단계: 떨리는 공기 ═════════════
  s3.add(named(mesh(boxGeo(-2.18, 2.18, 0.18, 3.02, -0.14, -0.08), mat(0x465e6b, 0.7, 0)), 'soundBoard'));
  interface TubeParts {
    top: THREE.Mesh;
    bot: THREE.Mesh;
    flare: THREE.Group;
    dots: THREE.InstancedMesh;
    yc: number;
  }
  const tubes: TubeParts[] = [];
  const NDOT = 28;
  const flareLen = Math.hypot(0.18, 0.145);
  const flareAng = Math.atan2(0.145, 0.18);
  const dotMat = paint(0xffffff, { grain: false });
  const mkTube = (yc: number, name: string): TubeParts => {
    const wallU = (y0: number, y1: number): THREE.BufferGeometry => boxGeo(0, 1, y0, y1, -0.08, 0);
    const top = named(mesh(wallU(0.155, 0.185), matGold), `${name}Top`);
    const bot = named(mesh(wallU(-0.185, -0.155), matGold), `${name}Bottom`);
    top.position.set(K.TUBE_X0, yc, 0);
    bot.position.set(K.TUBE_X0, yc, 0);
    const flare = named(new THREE.Group(), `${name}Flare`);
    flare.position.y = yc;
    for (const sy of [1, -1]) {
      const bar = named(mesh(boxGeo(-flareLen / 2, flareLen / 2, -0.0125, 0.0125, -0.035, 0.035), matGold), `${name}Flare${sy > 0 ? 'Up' : 'Down'}`);
      bar.position.set(-0.01, sy * 0.2275, -0.04);
      bar.rotation.z = sy * flareAng;
      flare.add(bar);
    }
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 12, 8), dotMat, NDOT * 3);
    dots.name = `${name}Dots`;
    dots.castShadow = false;
    dots.receiveShadow = false;
    dots.frustumCulled = false;
    setMM(dots, { kind: 'flow' });
    dots.userData.noAO = true;
    dots.setColorAt(0, new THREE.Color(0xeef4f7));
    s3.add(top, bot, flare, dots);
    return { top, bot, flare, dots, yc };
  };
  const tubeA = mkTube(2.15, 'openTube');
  const tubeB = mkTube(1.15, 'nowTube');
  tubes.push(tubeA, tubeB);
  addTip('tipTubeA', s3, 0.1, 2.335, -0.001);
  addTip('tipTubeB', s3, 0.1, 1.335, -0.001);
  addTip('tipFlare', tubeB.flare.children[1]!, flareLen / 2 - 0.015, 0, 0.035);
  // 입술(위·아래, 빨강 둥근 막대)
  const lipGeo = extrude(roundedRect(-0.07, -0.08, 0.07, 0.08, 0.06), 0.12, 0, 16);
  const lipMat = mat(0xc94d58, 0.55, 0);
  const lipUp = named(mesh(lipGeo, lipMat), 'lipUpper');
  const lipDn = named(mesh(lipGeo.clone(), lipMat), 'lipLower');
  lipUp.position.x = lipDn.position.x = -2.04;
  s3.add(lipUp, lipDn);
  addTip('tipLip', lipUp, 0, 0, 0.06);
  // 압력 범례 구슬
  const legendHi = named(mesh(new THREE.SphereGeometry(0.045, 14, 10), paint(0xf08c1e, { grain: false })), 'legendHigh');
  const legendLo = named(mesh(new THREE.SphereGeometry(0.045, 14, 10), paint(0x2f7fd8, { grain: false })), 'legendLow');
  legendHi.position.set(-1.8, 0.34, 0);
  legendLo.position.set(-0.5, 0.34, 0);
  for (const m of [legendHi, legendLo]) {
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    m.userData.noAO = true;
    s3.add(m);
  }

  // ═════════════ 이름표 ═════════════
  interface TagDef {
    stage: number;
    text: string;
    tip: string | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '입 대는 곳', tip: 'tipMouth', k: 0.75, x: -1.85, y: 2.02, z: 0.16 },
    { stage: 0, text: '본 관', tip: 'tipMain', k: 0.75, x: -1.05, y: 2.22, z: 0.16 },
    { stage: 0, text: '밸브 셋', tip: 'tipValves', k: 0.75, x: 0.62, y: 2.42, z: 0 },
    { stage: 0, text: '나팔', tip: 'tipBell', k: 0.75, x: 1.72, y: 2.32, z: 0 },
    { stage: 0, text: '첫째 덧관', tip: 'tipSub1', k: 0.75, x: -1.05, y: 0.62, z: 0.2 },
    { stage: 0, text: '둘째 덧관', tip: 'tipSub2', k: 0.75, x: 0, y: 0.4, z: 0.4 },
    { stage: 0, text: '셋째 덧관', tip: 'tipSub3', k: 0.75, x: 1.05, y: 0.62, z: 0.2 },
    { stage: 0, text: '손가락으로 누르는 힘', tip: null, k: 0.62, x: 0, y: 2.64, z: 0 },
    { stage: 1, text: '입 쪽 본 관', tip: 'tipMainR', k: 0.62, x: 1.6, y: 0.62, z: 0.05 },
    { stage: 1, text: '나팔 쪽 본 관', tip: 'tipMainL', k: 0.62, x: -1.6, y: 0.62, z: 0.05 },
    { stage: 1, text: '밸브 통', tip: 'tipCase', k: 0.62, x: 1.15, y: 2.55, z: 0.05 },
    { stage: 1, text: '구멍 뚫린 피스톤', tip: 'tipPiston', k: 0.62, x: 1.35, y: 2.05, z: 0.05 },
    { stage: 1, text: '되돌림 용수철', tip: 'returnSpringEnd', k: 0.62, x: 1.0, y: 0.36, z: 0.05 },
    { stage: 1, text: '첫째 덧관', tip: 'tipSub', k: 0.62, x: -1.35, y: 2.48, z: 0.05 },
    { stage: 1, text: '누르는 단추', tip: 'tipButton', k: 0.62, x: 0.85, y: 3.02, z: 0.05 },
    { stage: 1, text: '느린 숨의 흐름', tip: null, k: 0.55, x: 1.5, y: 1.45, z: 0.05 },
    { stage: 1, text: '손가락으로 누르는 힘', tip: null, k: 0.55, x: -0.62, y: 3.0, z: 0.05 },
    { stage: 1, text: '용수철이 미는 힘', tip: null, k: 0.55, x: -1.0, y: 0.36, z: 0.05 },
    { stage: 2, text: '첫째 덧관', tip: 'tipRoute1', k: 0.62, x: -1.62, y: 2.5, z: 0.06 },
    { stage: 2, text: '둘째 덧관', tip: 'tipRoute2', k: 0.62, x: 0, y: 2.42, z: 0.06 },
    { stage: 2, text: '셋째 덧관', tip: 'tipRoute3', k: 0.62, x: 1.68, y: 2.8, z: 0.06 },
    { stage: 2, text: '밸브(위에서 본 모습)', tip: 'tipRouteValve', k: 0.6, x: 0, y: 1.48, z: 0.06 },
    { stage: 2, text: '입 쪽', tip: 'tipRouteIn', k: 0.6, x: 1.85, y: 2.08, z: 0.06 },
    { stage: 2, text: '나팔 쪽', tip: 'tipRouteOut', k: 0.6, x: -1.8, y: 2.08, z: 0.06 },
    { stage: 2, text: '지금 관의 길이', tip: 'tipBarNow', k: 0.62, x: -1.45, y: 1.34, z: 0.06 },
    { stage: 2, text: '음이 딱 맞는 길이', tip: 'tipBarIdeal', k: 0.62, x: -1.38, y: 0.52, z: 0.06 },
    { stage: 2, text: '모자란 길이', tip: 'tipBarShort', k: 0.62, x: 0, y: 1.34, z: 0.06 },
    { stage: 3, text: '안 누른 관', tip: 'tipTubeA', k: 0.65, x: 0.1, y: 2.62, z: 0.05 },
    { stage: 3, text: '지금 누른 관', tip: 'tipTubeB', k: 0.65, x: 0.1, y: 1.52, z: 0.05 },
    { stage: 3, text: '입술의 떨림', tip: 'tipLip', k: 0.62, x: -1.72, y: 2.72, z: 0.05 },
    { stage: 3, text: '나팔 쪽 끝', tip: 'tipFlare', k: 0.62, x: 0, y: 0.62, z: 0.05 },
    { stage: 3, text: '압력이 높은 곳', tip: null, k: 0.6, x: -1.15, y: 0.34, z: 0.05 },
    { stage: 3, text: '압력이 낮은 곳', tip: null, k: 0.6, x: 0.15, y: 0.34, z: 0.05 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  const tagIdx = (stage: number, text: string): number => TAGS.findIndex((t) => t.stage === stage && t.text === text);
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.stage}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.tip === null ? noLeader : td.tip));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    stageRoot[td.stage]!.add(w);
    wraps.push(w);
  }
  const W = (stage: number, text: string): THREE.Group => wraps[tagIdx(stage, text)]!;
  const wFinger0 = W(0, '손가락으로 누르는 힘');
  const wBtn1 = W(1, '누르는 단추');
  const wFinger1 = W(1, '손가락으로 누르는 힘');
  const wSpring1 = W(1, '용수철이 미는 힘');
  const wShort = W(2, '모자란 길이');
  const wFlare = W(3, '나팔 쪽 끝');

  // ═════════════ 상태와 움직임 ═════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  const ctl = { press: 2 };
  const E: number[] = [0, 0, 0];
  const fing: boolean[] = [false, false, false];
  const cur = { sig: 0, f0: 0, h0: 0, h1: 0, q: 0, len: K.TUBE_L, env: 0, m: 2, c: 0, e: 0 };
  const tmpCol = new THREE.Color();
  const cWhite = new THREE.Color(0xeef4f7);
  const cHi = new THREE.Color(0xf08c1e);
  const cLo = new THREE.Color(0x2f7fd8);

  const readE = (c: number): void => {
    if (manual) {
      for (let v = 0; v < 3; v++) {
        E[v] = K.hasV(ctl.press, v) ? 1 : 0;
        fing[v] = K.hasV(ctl.press, v);
      }
    } else {
      K.autoE(c, E);
      const tg = K.autoTarget(c);
      for (let v = 0; v < 3; v++) fing[v] = K.hasV(tg, v);
    }
  };

  const applyStage0 = (c: number): void => {
    readE(c);
    let lead = -1;
    for (let k = 0; k < 3; k++) {
      const e = E[k]!;
      valveMove[k]!.position.y = -0.12 * e;
      const a = finger0[k]!;
      a.grp.visible = fing[k]!;
      if (fing[k]!) {
        setArrow(a, VX[k]!, 2.47 - 0.12 * e + 0.28, 0, 0.22, true);
        if (lead < 0) lead = k;
      }
    }
    wFinger0.visible = lead >= 0;
    if (lead >= 0) wFinger0.position.set(VX[lead]! + 0.02, 2.64, 0);
  };

  const applyStage1 = (c: number): void => {
    const sig = manual ? (K.hasV(ctl.press, 0) ? K.SIG : 0) : K.sigmaAuto(c);
    cur.sig = sig;
    cur.h0 = K.h0Of(sig);
    cur.h1 = K.h1Of(sig);
    pistonG.position.y = -sig;
    spring.set(0.8 - sig);
    const Q = manual ? K.VQ * tm : K.qAuto(tm);
    cur.q = Q;
    placeDots1(sig, Q);
    // 손가락 화살표: 누르는 중과 누르고 있는 동안만(올라오는 동안은 숨김)
    const pushing = manual ? K.hasV(ctl.press, 0) : c >= 4 && c < 10.5;
    const yTop = 0.8 * (2.42 - sig);
    fingerArrow1.grp.visible = pushing;
    if (pushing) setArrow(fingerArrow1, 0, yTop + 0.2, 0.25, 0.18, true);
    wFinger1.visible = pushing;
    wFinger1.position.set(-0.62, 1.098 + yTop + 0.16, 0.05);
    const up = sig > 1e-6;
    springArrow1.grp.visible = up;
    if (up) setArrow(springArrow1, -0.32, 0.8 * (-0.16 - sig) - 0.16, 0.048, 0.16, false);
    wSpring1.visible = up;
    wBtn1.position.y = 3.02 - 0.4 * sig;
  };

  const applyStage2 = (c: number): void => {
    readE(c);
    const g0 = K.gOf(E[0]!);
    const g1 = K.gOf(E[1]!);
    const g2 = K.gOf(E[2]!);
    const gs = [g0, g1, g2];
    for (let k = 0; k < 3; k++) {
      const e = E[k]!;
      restM[k]!.visible = e < 0.473684;
      pressM[k]!.visible = e > 0.526316;
      ringM[k]!.visible = e > 0.5;
      subMat[k]!.color.setHex(e > 0.5 ? subCol[k]! : GRAY);
    }
    let x = K.BAR_X0 + K.BAR_L;
    for (let k = 0; k < 3; k++) {
      const w = K.BAR_L * K.RATIO[k]! * gs[k]!;
      const m = barPart[k]!;
      m.visible = w > 1e-5;
      m.position.x = x;
      m.scale.x = Math.max(1e-5, w);
      x += w;
    }
    const lenNow = K.BAR_L * K.lenRatio(g0, g1, g2);
    const lenIdeal = K.BAR_L * K.idealRatio(g0, g1, g2);
    barIdeal.scale.x = lenIdeal;
    const short = (lenIdeal - lenNow) / K.BAR_L;
    const showShort = short >= 0.001;
    barShort.visible = showShort;
    wShort.visible = showShort;
    if (showShort) {
      barShort.position.x = K.BAR_X0 + lenNow;
      barShort.scale.x = lenIdeal - lenNow;
      wShort.position.set(K.BAR_X0 + (lenNow + lenIdeal) / 2 - 0.05, 1.34, 0.06);
    }
  };

  const colorOf = (p: number, out: THREE.Color): void => {
    const a = Math.min(1, Math.abs(p));
    out.copy(cWhite).lerp(p > 0 ? cHi : cLo, a);
  };

  const applyStage3 = (c: number): void => {
    const env = K.envAt(c);
    const m = K.mAt(c);
    const b0 = K.b0At(c);
    let lenB: number;
    if (manual) lenB = K.lenOfCombo(ctl.press);
    else {
      cur.e = K.eAuto(c);
      lenB = K.lenAuto(cur.e);
    }
    cur.env = env;
    cur.m = m;
    cur.len = lenB;
    const delta = c - b0;
    for (let t = 0; t < 2; t++) {
      const tb = tubes[t]!;
      const len = t === 0 ? K.TUBE_L : lenB;
      tb.top.scale.x = tb.bot.scale.x = len;
      tb.flare.position.x = K.TUBE_X0 + len;
      const k = K.kOf(m, len);
      const cph = Math.cos(K.phiOf(m, len, delta));
      for (let j = 0; j < NDOT; j++) {
        const s = 0.145 * (j + 0.5);
        const sc = s >= len ? 0 : K.S((len - s) / 0.1);
        const sn = Math.sin(k * s);
        const x = K.TUBE_X0 + s + 0.08 * env * sn * cph;
        const p = -env * Math.cos(k * s) * cph;
        colorOf(p, tmpCol);
        for (let r = 0; r < 3; r++) {
          const i = r * NDOT + j;
          putDot(tb.dots, i, x, tb.yc + (r - 1) * 0.1, -0.04, sc);
          tb.dots.setColorAt(i, tmpCol);
        }
      }
      tb.dots.instanceMatrix.needsUpdate = true;
      if (tb.dots.instanceColor) tb.dots.instanceColor.needsUpdate = true;
    }
    // 입술: 입 쪽 압력 p(s=0) = −env·cosφ(안 누른 관). 높을 때 더 벌어진다
    const p0 = -env * Math.cos(K.phiOf(m, K.TUBE_L, delta));
    const gap = 0.04 + 0.03 * p0;
    lipUp.position.y = 2.15 + 0.1 + gap / 2;
    lipDn.position.y = 2.15 - (0.1 + gap / 2);
    wFlare.position.x = K.TUBE_X0 + lenB - 0.25;
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    cur.c = c;
    if (stage === 0) applyStage0(c);
    else if (stage === 1) applyStage1(c);
    else if (stage === 2) applyStage2(c);
    else applyStage3(c);
  };

  // ── 소리: 관이 길수록 낮고, 입술이 빠르게 떨면 높다. 밸브가 움직이는 동안은 숨을 쉰다 ──
  const tone = new MdTone('brass');
  /** 조작으로 누름을 고른 뒤 지난 시간(초) — 고를 때마다 음을 한 번 낸다 */
  let noteT = 9;
  /** a 초에 시작해 b 초에 끝나는 한 음의 세기 */
  const blow = (c: number, a: number, b: number): number => K.S((c - a) / 0.12) - K.S((c - (b - 0.3)) / 0.3);
  const sndStep = (speed: number): void => {
    const c = cur.c;
    const once = K.S(noteT / 0.06) * (1 - K.S((noteT - 1.5) / 0.4));
    let f = F_OPEN;
    let a = 0;
    if (stage === 3) {
      a = cur.env;
      f = (F_OPEN * (cur.m / 2) * K.TUBE_L) / cur.len;
    } else if (stage === 1) {
      const f0 = K.fOf(cur.h0 / K.HW);
      const f1 = K.fOf(cur.h1 / K.HW);
      a = Math.max(f0, f1) * (manual ? once : blow(c, 0.5, 3.7) + blow(c, 5.6, 10.2) + blow(c, 12.1, 14.7));
      if (f1 > f0) f = F_OPEN / (1 + K.RATIO[0]);
    } else {
      f = F_OPEN / K.lenRatio(K.gOf(E[0]!), K.gOf(E[1]!), K.gOf(E[2]!));
      a = manual ? once : blow(c - 3 * K.seqIndex(c), 0.65, 2.85);
    }
    tone.set(f, speed > 0 ? 0.85 * a : 0);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    for (let k = 0; k < 4; k++) stageRoot[k]!.visible = k === stage;
    apply();
  };
  setStage(0);

  // ═════════════ 글 ═════════════
  const 원리 = [
    '밸브마다 길이가 다른 덧관이 있어요. 누르면 해당 덧관의 공기도 본 관의 공기와 함께 떨려요.',
    '피스톤에는 바로 지나가는 통로 하나와, 덧관으로 나갔다가 돌아오는 통로 둘이 있어요. 손이 피스톤을 누르고 용수철이 다시 올려요.',
    '덧관이 길수록 음이 더 낮아져요. 이미 길어진 관에서는 같은 덧관이 음을 내리는 정도가 작아져요. 그래서 함께 누르면 길이가 조금 모자라 음이 약간 높아져요.',
    '고르게 부는 숨의 에너지로 입술이 떨리고, 관 속 공기에는 서 있는 떨림이 생겨요. 공기 점은 제자리를 중심으로 앞뒤로 떨려요. 긴 관의 떨림은 더 느려요. 입술의 떨림을 바꾸면 같은 길이에서도 다른 음을 낼 수 있어요.'
  ];
  const 메모공통1 = '소리 단추를 켜면 지금 관의 길이와 입술의 떨림에 맞는 높이의 음이 들려요. 음색은 실제 트럼펫과 달라요. 파란 점의 빠르기는 실제 숨이나 소리의 빠르기가 아니에요. 실제 관의 구멍과 휘어진 통로는 악기마다 달라요.';
  const 메모공통2 = '하나씩 누를 때 정확한 음이 나도록 덧관의 길이를 계산했어요. 실제 악기는 조합의 음에 맞게 길이를 정하거나, 첫째나 셋째 덧관을 조금 빼서 음을 맞추기도 해요.';
  const 메모단계 = [
    '관과 밸브를 단순하게 그리고 손잡이와 물 빼는 장치는 생략했어요. 그림 속 관의 길이에 대한 비율에 맞춰 덧관을 그렸어요.',
    '첫째 밸브를 크게 하고 통로를 한 평면에 폈어요. 세 통로는 실제 피스톤 속에서 서로 다른 높이와 방향으로 휘어 있어요. 이 모형은 중간에 길을 잠깐 닫지만 실제로 열리는 정도는 악기마다 달라요. 피스톤이 돌지 않게 하는 키는 뺐어요. 힘 화살표의 길이는 힘의 크기가 아니에요.',
    '위 그림은 길의 차례를 단순하게 폈고 덧관끼리의 길이만 비교해요. 본 관까지 비교하려면 아래 막대를 보세요. 휜 관의 길이를 막대 하나로 폈어요. 관 끝과 피스톤 통로를 포함한 길이로 계산했어요.',
    '관을 곧게 펴고 떨림을 크게, 수백 배 느리게 그렸어요. 이 그림에서는 느린 숨의 흐름을 뺐어요. 실제 파동의 모양은 입 대는 곳과 나팔 때문에 달라요. 색은 바깥 공기보다 압력이 높거나 낮은 곳을 나타내요.'
  ];

  const comboFromE = (): number => (E[0]! > 0.5 ? 2 : 0) + (E[1]! > 0.5 ? 1 : 0) + (E[2]! > 0.5 ? 4 : 0);
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const cm = (r: number): string => `${((r - 1) * K.L0_CM).toFixed(1)}cm`;
    if (stage === 0 || stage === 2) {
      let name: string;
      if (manual) name = K.COMBO_NAMES[ctl.press]!;
      else {
        const moving = E.some((v) => v > 0.001 && v < 0.999);
        name = moving ? '밸브가 움직이는 중' : K.COMBO_NAMES[comboFromE()]!;
      }
      const g0 = K.gOf(E[0]!);
      const g1 = K.gOf(E[1]!);
      const g2 = K.gOf(E[2]!);
      const ratio = K.lenRatio(g0, g1, g2);
      out.push({ label: '누른 밸브', value: name });
      out.push({ label: '안 누른 관보다 길어진 길이(본 관 148cm일 때)', value: cm(ratio) });
      if (stage === 2) {
        const ideal = K.idealRatio(g0, g1, g2);
        const pre = (manual ? K.isMulti(ctl.press) : E.filter((v) => v > 0.5).length >= 2) ? '누름을 하나씩 정했을 때의 계산: ' : '';
        out.push({ label: `${pre}음이 딱 맞는 길이에 모자란 길이`, value: `${Math.max(0, (ideal - ratio) * K.L0_CM).toFixed(1)}cm` });
        out.push({ label: `${pre}반음의 몇 %만큼 높을까요`, value: `${Math.round(1200 * Math.log2(ideal / ratio))}%` });
      }
    } else if (stage === 1) {
      let name: string;
      if (manual) name = K.COMBO_NAMES[ctl.press]!;
      else name = cur.sig >= K.SIG - 1e-9 ? '첫째' : cur.sig <= 1e-9 ? '안 누름' : '밸브가 움직이는 중';
      out.push({ label: '누른 밸브', value: name });
      out.push({ label: '본 관에서 이어진 길', value: cur.h0 > 0 ? '나팔 쪽으로 바로' : cur.h1 > 0 ? '첫째 덧관을 돌아서' : '잠깐 닫힘' });
      out.push({ label: '지금 맞은 구멍의 폭', value: `${Math.round((100 * Math.max(cur.h0, cur.h1)) / K.HW)}%` });
      out.push({
        label: '안 누른 관보다 길어진 길이(본 관 148cm일 때)',
        value: cur.h1 >= K.HW - 1e-9 ? `${(K.RATIO[0] * K.L0_CM).toFixed(1)}cm` : cur.h0 >= K.HW - 1e-9 ? '0.0cm' : '바뀌는 중'
      });
    } else {
      let name: string;
      if (manual) name = K.COMBO_NAMES[ctl.press]!;
      else name = cur.e >= 0.999 ? '셋 모두' : cur.e <= 0.001 ? '안 누름' : '밸브가 움직이는 중';
      out.push({ label: '누른 밸브', value: name });
      out.push({ label: '안 누른 관보다 길어진 길이(본 관 148cm일 때)', value: cm(cur.len / K.TUBE_L) });
      out.push({ label: '입술의 떨림', value: cur.env < 0.02 ? '입술을 바꾸는 중' : cur.m === 2 ? '느리게 떪' : '빠르게 떪' });
      out.push({ label: '공기의 떨림(안 누른 관, 느린 입술 = 100%)', value: `${Math.round((100 * (cur.m / 2) * K.TUBE_L) / cur.len)}%` });
      out.push({ label: '현재 관이 안 누른 관보다 느린 정도', value: `${Math.round(100 * (1 - K.TUBE_L / cur.len))}%` });
    }
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({ label: '메모', value: 메모공통1 });
    out.push({ label: '메모', value: 메모공통2 });
    out.push({ label: '메모', value: 메모단계[stage]! });
    return out;
  };

  const presets = K.COMBO_NAMES.map((label, n) => ({ label, values: { press: n } }));
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '첫째 밸브는 부는 사람에게 가장 가까워요. 세 밸브에 이어진 덧관의 길이를 비교해 보세요.', view: { pos: [0.35, 2.05, 5.6], target: [0, 1.28, 0] } },
      { id: 'valve', label: '첫째 밸브', hint: '피스톤을 누르면 세 통로 가운데 다른 두 통로가 관과 맞아요. 파란 점은 소리가 아니라 느린 숨의 흐름이에요.', view: { pos: [0.35, 2.0, 5.35], target: [0, 1.7, 0] } },
      { id: 'routes', label: '세 밸브의 길', hint: '밸브를 눌러 보세요. 이어진 길에는 색이 생기고, 빨간 칸은 정확한 음에 모자란 길이예요.', view: { pos: [0, 1.85, 5.4], target: [0, 1.72, 0] } },
      { id: 'sound', label: '공기의 떨림', hint: '관이 길면 공기의 떨림이 느려요. 같은 관에서도 입술이 빠르게 떨면 다른 음이 나요.', view: { pos: [0, 1.9, 5.4], target: [0, 1.68, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'press', label: '누름 조합 고르기(0 = 안 누름, 7 = 셋 모두)', min: 0, max: 7, step: 1, value: 2 }],
    presets,
    setControl(id: string, value: number): void {
      if (id !== 'press') return;
      manual = true;
      noteT = 0;
      ctl.press = Math.max(0, Math.min(7, Math.round(value)));
      apply();
    },
    resetControls(): void {
      manual = false;
      ctl.press = 2;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      noteT += dt;
      apply();
      sndStep(speed);
    },
    view: { pos: [0.35, 2.05, 5.6], target: [0, 1.28, 0] },
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
