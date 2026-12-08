// 135 흔들어 줄 세우는 부품 공급기 — 전자석이 쇠 받침을 당기고 비스듬한 판 용수철이 되밀어, 그릇이 「앞·위 ↔ 뒤·아래」로 비스듬히 떤다.
// 길 위의 부품은 그릇이 앞·위로 갈 때 실려 뜨고, 그릇이 물러나는 동안 떠서 앞으로 가 내려앉는다. 되풀이되어 나선 길을 깡충깡충 오르고,
// 좁아진 고르는 턱에서 가로로 놓인 부품은 무게 중심이 길 밖이라 그릇 속으로 떨어지고 길이로 놓인 부품만 곧은 떨림 길로 나간다.
// 설계표 docs/modern100-sheets/135.md · 식은 kit/k135.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 6 초, 떨림 24번 = 부품 무늬 12개).
// 조작 칸 「떨림 세기」: 0 이면 그릇이 서고 30% 아래에서는 부품이 뜨지 못해 그 자리에 선다. 모든 단계에서 조작된다.
// 그릇 묶음의 원점은 그릇 가운데(세계 x −0.5, z −0.1), 높이는 세계 높이 그대로. 곧은 떨림 길은 세계 좌표 묶음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { lathe, merge, mesh, tint } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k135';
import { MdTone } from '../sound';

const DEG = K.DEG;
const [CBX, CBZ] = K.CB;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 양면 도장(얇은 판·속이 보이는 몸) */
const paint2 = (color: number, o: { metalness?: number; roughness?: number } = {}): THREE.MeshPhysicalMaterial => {
  const m = paint(color, o);
  m.side = THREE.DoubleSide;
  return m;
};

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** 화살표: +x 방향. both 면 가운데에서 양쪽으로 촉이 있다. 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
  head2: THREE.Mesh | null;
  both: boolean;
}
function makeArrow(name: string, color: number, len: number, both: boolean): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.011, 0.011, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.036, 0.08, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.04, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  let head2: THREE.Mesh | null = null;
  grp.add(bar, head);
  if (both) {
    const h2 = headG.clone();
    h2.rotateY(Math.PI);
    head2 = named(mesh(h2, m), 'head2');
    grp.add(head2);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    if ((o as THREE.Mesh).isMesh === true) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  const a: Arrow = { grp, bar, head, head2, both };
  setArrowLen(a, len);
  return a;
}
function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.01, len - (a.both ? 0.16 : 0.08));
  a.bar.scale.x = l;
  if (a.both) {
    a.bar.position.x = -l / 2;
    a.head.position.x = l / 2;
    a.head2!.position.x = -l / 2;
  } else {
    a.head.position.x = l;
  }
}

/** 판 용수철 한 장: 아래 끝은 고정, 위로 갈수록 그릇의 움직임을 f 비율로 따라 휘는 가는 판(미리 만든 버퍼를 고쳐 쓴다) */
interface Plate {
  mesh: THREE.Mesh;
  rest: Float32Array;
  fr: Float32Array;
  pos: Float32Array;
}
function makePlate(name: string, mat: THREE.Material, pb: THREE.Vector3, pt: THREE.Vector3, wdir: THREE.Vector3, hw: number, ht: number, nSeg: number): Plate {
  const u = pt.clone().sub(pb).normalize();
  const n = new THREE.Vector3().crossVectors(u, wdir).normalize();
  const levels: THREE.Vector3[][] = [];
  const fl: number[] = [];
  for (let j = 0; j <= nSeg; j++) {
    const f = j / nSeg;
    const c = pb.clone().lerp(pt, f);
    levels.push([
      c.clone().addScaledVector(wdir, -hw).addScaledVector(n, -ht),
      c.clone().addScaledVector(wdir, hw).addScaledVector(n, -ht),
      c.clone().addScaledVector(wdir, hw).addScaledVector(n, ht),
      c.clone().addScaledVector(wdir, -hw).addScaledVector(n, ht)
    ]);
    fl.push(f);
  }
  const pos: number[] = [];
  const fr: number[] = [];
  const push = (p: THREE.Vector3, f: number): void => {
    pos.push(p.x, p.y, p.z);
    fr.push(f);
  };
  for (let j = 0; j < nSeg; j++) {
    for (let e = 0; e < 4; e++) {
      const a = e;
      const b = (e + 1) % 4;
      const [a0, b0, b1, a1] = [levels[j]![a]!, levels[j]![b]!, levels[j + 1]![b]!, levels[j + 1]![a]!];
      push(a0, fl[j]!);
      push(b0, fl[j]!);
      push(b1, fl[j + 1]!);
      push(a0, fl[j]!);
      push(b1, fl[j + 1]!);
      push(a1, fl[j + 1]!);
    }
  }
  for (const j of [0, nSeg]) {
    const L = levels[j]!;
    const f = fl[j]!;
    for (const q of [L[0]!, L[1]!, L[2]!, L[0]!, L[2]!, L[3]!]) push(q, f);
  }
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(pos);
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  geo.computeVertexNormals();
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  return { mesh: m, rest: new Float32Array(pos), fr: new Float32Array(fr), pos: arr };
}
function deformPlate(p: Plate, fn: (x: number, y: number, z: number, f: number, out: number[]) => void): void {
  const out = [0, 0, 0];
  const n = p.fr.length;
  for (let i = 0; i < n; i++) {
    fn(p.rest[i * 3]!, p.rest[i * 3 + 1]!, p.rest[i * 3 + 2]!, p.fr[i]!, out);
    p.pos[i * 3] = out[0]!;
    p.pos[i * 3 + 1] = out[1]!;
    p.pos[i * 3 + 2] = out[2]!;
  }
  const at = p.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  at.needsUpdate = true;
  p.mesh.geometry.computeVertexNormals();
}

/** 부품 하나의 모양: 노란 상자 .14 × .05 × .06 + 윗면 긴 쪽 가운데 짙은 줄 .10 × .015 */
const PART_YEL = 0xe8c25a;
const PART_DARK = 0x8a6a1e;
const partGeo = (): THREE.BufferGeometry =>
  merge([tint(rboxGeo(-0.07, 0.07, -0.025, 0.025, -0.03, 0.03, 0.006, 0.003), PART_YEL), tint(boxGeo(-0.05, 0.05, 0.025, 0.0262, -0.0075, 0.0075), PART_DARK)]);

/** 나선 길 띠: a 0 ~ A_END, 안쪽 r rIn(a) ~ 벽 .95, 두께 .03(아래는 max(.84, 윗면 − .03)) */
function trackGeo(): THREE.BufferGeometry {
  const N = 360;
  const pos: number[] = [];
  const P = (r: number, y: number, a: number): THREE.Vector3 => {
    const A = Math.PI + a;
    return v3(r * Math.cos(A), y, -r * Math.sin(A));
  };
  const quad = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3): void => {
    for (const p of [p0, p1, p2, p0, p2, p3]) pos.push(p.x, p.y, p.z);
  };
  const sec = (a: number): { ri: number; ro: number; top: number; bot: number } => {
    const top = K.trackTop(a);
    return { ri: K.rIn(a), ro: 0.95, top, bot: Math.max(K.Y0, top - 0.03) };
  };
  for (let i = 0; i < N; i++) {
    const a0 = (K.A_END * i) / N;
    const a1 = (K.A_END * (i + 1)) / N;
    const s0 = sec(a0);
    const s1 = sec(a1);
    quad(P(s0.ri, s0.top, a0), P(s0.ro, s0.top, a0), P(s1.ro, s1.top, a1), P(s1.ri, s1.top, a1)); // 윗면
    quad(P(s0.ro, s0.top, a0), P(s0.ro, s0.bot, a0), P(s1.ro, s1.bot, a1), P(s1.ro, s1.top, a1)); // 바깥(벽 쪽)
    quad(P(s0.ri, s0.bot, a0), P(s0.ri, s0.top, a0), P(s1.ri, s1.top, a1), P(s1.ri, s1.bot, a1)); // 안쪽 옆면
    quad(P(s0.ri, s0.bot, a0), P(s1.ri, s1.bot, a1), P(s1.ro, s1.bot, a1), P(s0.ro, s0.bot, a0)); // 아랫면
  }
  for (const a of [0, K.A_END]) {
    const s = sec(a);
    quad(P(s.ri, s.bot, a), P(s.ro, s.bot, a), P(s.ro, s.top, a), P(s.ri, s.top, a)); // 끝 단면
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** 고르는 턱 표시: 안쪽 가장자리를 따라 굵기 .012 의 띠(윗면 위로 .0006) */
function gateBandGeo(): THREE.BufferGeometry {
  const a0 = 6.55;
  const N = 80;
  const pos: number[] = [];
  const P = (r: number, a: number): THREE.Vector3 => {
    const A = Math.PI + a;
    return v3(r * Math.cos(A), K.trackTop(a) + 0.0006, -r * Math.sin(A));
  };
  for (let i = 0; i < N; i++) {
    const a = a0 + ((K.A_END - a0) * i) / N;
    const b = a0 + ((K.A_END - a0) * (i + 1)) / N;
    const [p0, p1, p2, p3] = [P(K.rIn(a), a), P(K.rIn(a) + 0.02, a), P(K.rIn(b) + 0.02, b), P(K.rIn(b), b)];
    for (const p of [p0, p1, p2, p0, p2, p3]) pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

interface TagDef {
  stage: number;
  text: string;
  k: number;
  pos: [number, number, number];
  tip: THREE.Object3D | null;
  /** 'vib' = 그릇의 떨림 화살 끝 옆, 'long'·'cross' = 지시선 끝이 따라가는 부품이 있을 때만 보인다 */
  dyn?: 'vib' | 'long' | 'cross';
  off?: [number, number, number];
}

const POOL = 36;

export default function buildD135(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const matBase = paint(0x56606a);
  const matIron = paint(0x7d8a96);
  const matCoil = paint(0xd9822b, { metalness: 0.4, roughness: 0.35 });
  matCoil.emissive.set(0xff9a30);
  matCoil.emissiveIntensity = 0;
  const matSpring = paint2(0x3a434c);
  const matBowl = paint2(0xb8c2ca, { metalness: 0.35, roughness: 0.3 }); // 스테인리스(환경 반사가 없어 금속 재질은 어둡게 보여 도장 재질로)
  const matFloor = paint2(0xa7b2bb);
  const matTrack = paint2(0x9aa6b0);
  const matGate = paint2(0xf08c1e);
  matGate.polygonOffset = true;
  matGate.polygonOffsetFactor = -2;
  matGate.polygonOffsetUnits = -2;
  const matMachine = paint2(0x647f90);
  const matDark = paint2(0x1f262d);
  const matPart = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 });

  // ───────────── 고정 부품 ─────────────
  g.add(named(mesh(cylGeo('y', 0.6, 0.18, 0.26, CBX, CBZ, 64), matBase), 'basePlate'));
  g.add(named(mesh(cylGeo('y', 0.1, 0.26, 0.6, CBX, CBZ, 40), matIron), 'magnetCore'));
  {
    const coil = lathe(
      [
        [0.1, 0.34],
        [0.15, 0.34],
        [0.15, 0.56],
        [0.1, 0.56],
        [0.1, 0.34]
      ],
      48
    );
    coil.translate(CBX, 0, CBZ);
    g.add(named(mesh(coil, matCoil), 'magnetCoil'));
  }
  // 판 용수철 셋의 아래 받침(고정): 각 θs, r .45, y .26~.32, 반지름 방향 .12 × 접선 방향 .08
  const THS = [90, 210, 330].map((d) => d * DEG);
  const TOPD = 15.76 * DEG;
  const mountGeo = (th: number, y0: number, y1: number): THREE.BufferGeometry => {
    const b = boxGeo(-0.06, 0.06, y0, y1, -0.04, 0.04);
    b.rotateY(th);
    b.translate(0.45 * Math.cos(th), 0, -0.45 * Math.sin(th));
    return b;
  };
  {
    const geos = THS.map((th) => {
      const b = mountGeo(th, 0.26, 0.32);
      b.translate(CBX, 0, CBZ);
      return b;
    });
    g.add(named(mesh(merge(geos), matBase), 'springFeet'));
  }
  const springs: Plate[] = THS.map((th, i) => {
    const th2 = th - TOPD;
    const pb = v3(CBX + 0.45 * Math.cos(th), 0.32, CBZ - 0.45 * Math.sin(th));
    const pt = v3(CBX + 0.45 * Math.cos(th2), 0.66, CBZ - 0.45 * Math.sin(th2));
    const thm = th - TOPD / 2;
    const wdir = v3(Math.cos(thm), 0, -Math.sin(thm));
    const p = makePlate(`bowlSpring${i}`, matSpring, pb, pt, wdir, 0.06, 0.0125, 6);
    g.add(p.mesh);
    return p;
  });

  // 곧은 길의 받침과 판 용수철 둘(고정 받침 y .18~.80)
  g.add(named(mesh(boxGeo(0.3, 1.4, 0.18, 0.8, 0.61, 1.01), matBase), 'railBase')); // 설계표는 x 0.10~1.40 — 그릇 바닥 판(r 1.0)에 .05 박혀 x .30 으로
  const RZ = CBZ + K.R_LONG; // 곧은 길 가운데 z .81
  const RX = [0.35, 1.15];
  const railSprings: Plate[] = RX.map((x, i) => {
    const pb = v3(x, 0.8, RZ);
    const pt = v3(x - 0.138, 1.18, RZ);
    const p = makePlate(`railSpring${i}`, matSpring, pb, pt, v3(0, 0, 1), 0.07, 0.0125, 6);
    g.add(p.mesh);
    return p;
  });

  // 다음 기계: 입구는 진짜 굴(y 1.21~1.33, z .74~.88)이라 부품이 들어가 숨는다. 굴 안쪽은 짙게
  {
    const parts: THREE.BufferGeometry[] = [
      boxGeo(1.57, 2.05, 0.18, 1.21, 0.45, 1.15),
      boxGeo(1.57, 2.05, 1.33, 1.45, 0.45, 1.15),
      boxGeo(1.57, 2.05, 1.21, 1.33, 0.45, 0.74),
      boxGeo(1.57, 2.05, 1.21, 1.33, 0.88, 1.15)
    ];
    g.add(named(mesh(merge(parts), matMachine), 'nextMachine'));
    const liner: THREE.BufferGeometry[] = [
      // 굴 바닥은 곧은 길 윗면(1.24)보다 곧은 길이 아래로 떠는 폭(.0068)만큼 낮게 — 굴로 든 부품이 허공에 뜨지 않고 바닥에 얹힌다
      boxGeo(1.57, 2.0, 1.21, 1.233, 0.74, 0.88),
      boxGeo(1.57, 2.0, 1.3275, 1.33, 0.74, 0.88),
      boxGeo(1.57, 2.0, 1.2125, 1.3275, 0.74, 0.7425),
      boxGeo(1.57, 2.0, 1.2125, 1.3275, 0.8775, 0.88),
      boxGeo(1.995, 2.0, 1.2125, 1.3275, 0.7425, 0.8775)
    ];
    g.add(named(mesh(merge(liner), matDark), 'nextMachineMouth'));
  }

  // ───────────── 곧은 떨림 길 묶음(세계 좌표, 위치만 떤다) ─────────────
  const railG = named(new THREE.Group(), 'railG');
  g.add(railG);
  // 설계표는 x −0.03 부터였으나 그릇 벽 윗 띠의 끝(A 300°, x −.025~0)과 옆 벽이 겹쳐 바닥은 x .04, 옆 벽은 x .06 부터. 출구 바닥을 그만큼 늘렸다(아래 exitLip)
  railG.add(named(mesh(boxGeo(0.04, 1.55, 1.2, 1.24, 0.76, 0.86), matTrack), 'railFloor'));
  railG.add(named(mesh(merge([boxGeo(0.06, 1.55, 1.2, 1.31, 0.74, 0.76), boxGeo(0.06, 1.55, 1.2, 1.31, 0.86, 0.88)]), matTrack), 'railWalls'));
  {
    const feet = RX.map((x) => boxGeo(x - 0.138 - 0.06, x - 0.138 + 0.06, 1.18, 1.2, 0.74, 0.88));
    railG.add(named(mesh(merge(feet), matBase), 'railSpringTops'));
  }

  // ───────────── 그릇 묶음(원점 = 그릇 가운데) ─────────────
  const bowl = named(new THREE.Group(), 'bowlG');
  bowl.position.set(CBX, 0, CBZ);
  g.add(bowl);
  bowl.add(named(mesh(cylGeo('y', 1.0, 0.72, 0.78, 0, 0, 96), matBowl), 'bowlBottom'));
  bowl.add(
    named(
      mesh(
        lathe(
          [
            [0, 0.78],
            [0.95, 0.78],
            [0.95, 0.84],
            [0.75, 0.84],
            [0, 0.95],
            [0, 0.78]
          ],
          96
        ),
        matFloor
      ),
      'bowlFloor'
    )
  );
  {
    // 벽: 아래 띠는 한 바퀴, 위 띠(y 1.21~1.30)는 출구 홈 A 270°~300° 를 뺀다. LatheGeometry 는 φ = 90° + A
    const prof = (y0: number, y1: number): [number, number][] => [
      [0.95, y0],
      [1.0, y0],
      [1.0, y1],
      [0.95, y1],
      [0.95, y0]
    ];
    const lower = lathe(prof(0.72, 1.21), 96);
    const upper = lathe(prof(1.21, 1.3), 80, (90 + 300) * DEG, 330 * DEG);
    const caps: THREE.BufferGeometry[] = [];
    for (const A of [270 * DEG, 300 * DEG]) {
      const c = new THREE.PlaneGeometry(0.05, 0.09);
      c.rotateY(A);
      c.translate(0.975 * Math.cos(A), 1.255, -0.975 * Math.sin(A));
      caps.push(c);
    }
    bowl.add(named(mesh(merge([lower, upper, ...caps]), matBowl), 'bowlWall'));
  }
  bowl.add(named(mesh(trackGeo(), matTrack), 'track'));
  bowl.add(named(mesh(gateBandGeo(), matGate), 'gateEdge'));
  // 출구: 바닥(두께 .03, 윗면 1.24)과 바깥 벽
  bowl.add(named(mesh(merge([boxGeo(0, 0.5, 1.21, 1.24, 0.875, 0.955), boxGeo(0, 0.5, 1.24, 1.31, 0.955, 0.975)]), matTrack), 'exitLip'));
  // 쇠 받침: 판 r .14 y .63~.66, 기둥 r .06 y .66~.73(위 끝은 그릇 바닥 판에 .01 묻힘)
  bowl.add(named(mesh(merge([cylGeo('y', 0.14, 0.63, 0.66, 0, 0, 40), cylGeo('y', 0.06, 0.66, 0.73, 0, 0, 24)]), matBase), 'armature'));
  // 판 용수철의 위 받침(그릇 자식)
  bowl.add(
    named(
      mesh(
        merge(THS.map((th) => mountGeo(th - TOPD, 0.66, 0.72))),
        matBase
      ),
      'springHeads'
    )
  );
  // 부품 더미: 24개(고정 배치, 바닥 원뿔을 따라 기울여 누움)
  const pileTip = { x: 0, y: 0, z: 0 };
  {
    const geos: THREE.BufferGeometry[] = [];
    const q = new THREE.Quaternion();
    const qy = new THREE.Quaternion();
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < K.PILE_N; i++) {
      const p = K.pilePart(i);
      const x = p.r * Math.cos(p.A);
      const z = -p.r * Math.sin(p.A);
      const slope = 0.11 / 0.75;
      const n = v3(slope * Math.cos(p.A), 1, -slope * Math.sin(p.A)).normalize();
      const y = K.floorY(p.r) + 0.025 * n.y + 0.055 * p.layer;
      qy.setFromAxisAngle(v3(0, 1, 0), p.yaw);
      q.setFromUnitVectors(v3(0, 1, 0), n).multiply(qy);
      m4.compose(v3(x, y, z), q, v3(1, 1, 1));
      const geo = partGeo();
      geo.applyMatrix4(m4);
      geos.push(geo);
      if (i === 6) {
        pileTip.x = x;
        pileTip.y = y + 0.027;
        pileTip.z = z;
      }
    }
    bowl.add(named(mesh(merge(geos), matPart), 'pile'));
  }

  // ───────────── 움직이는 부품(미리 만든 36개를 돌려 쓴다) ─────────────
  const pgeo = partGeo();
  const parts: THREE.Mesh[] = [];
  for (let i = 0; i < POOL; i++) {
    const m = named(mesh(pgeo, matPart), `part${i}`);
    m.visible = false;
    g.add(m);
    parts.push(m);
  }

  // ───────────── 화살표 ─────────────
  // 그릇의 떨림(초록, 양쪽): 그릇 바깥벽 앞(그릇 자식). 방향 = 접선(앞) × .0380 + 위 × .0068 (위로 10.2°)
  const vib = makeArrow('bowlShakeArrow', 0x16805c, 0.26, true);
  bowl.add(vib.grp);
  const vibTip = tipMesh('vibTip', vib.grp, 0.13, 0, 0);
  // 전자석이 당기는 힘(빨강): 쇠 받침 아랫면 가운데에서 아래로
  const pull = makeArrow('magnetPullArrow', 0xe03a2e, 0.12, false);
  pull.grp.rotation.z = -Math.PI / 2;
  pull.grp.position.set(0, 0.63, 0);
  bowl.add(pull.grp);

  // ───────────── 지시선 자리 ─────────────
  const polar = (r: number, A: number): [number, number] => [r * Math.cos(A), -r * Math.sin(A)];
  const bowlWallTip = (() => {
    const [x, z] = polar(1.0, 210 * DEG);
    return tipMesh('bowlWallTip', bowl, x, 1.2, z);
  })();
  const trackTip = (() => {
    const [x, z] = polar(0.85, Math.PI + 3.5);
    return tipMesh('trackTip', bowl, x, K.trackTop(3.5), z);
  })();
  const gateTip = (() => {
    const [x, z] = polar(0.906, Math.PI + 6.9);
    return tipMesh('gateTip', bowl, x, K.trackTop(6.9) + 0.001, z);
  })();
  const gateTip2 = (() => {
    const [x, z] = polar(0.906, Math.PI + 6.8);
    return tipMesh('gateTip2', bowl, x, K.trackTop(6.8) + 0.001, z);
  })();
  const pileTipM = tipMesh('pileTip', bowl, pileTip.x, pileTip.y, pileTip.z);
  const armTip = tipMesh('armatureTip', bowl, 0, 0.645, 0.14);
  const railTip = tipMesh('railTip', railG, 0.75, 1.255, 0.88);
  const machineTip = tipMesh('machineTip', g, 1.8, 1.45, 0.8);
  const coilTip = tipMesh('coilTip', g, CBX, 0.45, CBZ + 0.15);
  const springTip = (() => {
    const th = THS[1]!;
    const th2 = th - TOPD;
    const x = CBX + (0.45 * (Math.cos(th) + Math.cos(th2))) / 2;
    const z = CBZ - (0.45 * (Math.sin(th) + Math.sin(th2))) / 2;
    return tipMesh('springTip', g, x, 0.49, z);
  })();
  const railSpringTip = tipMesh('railSpringTip', g, RX[0]! - 0.069, 0.99, RZ + 0.07);
  // 부품을 가리키는 지시선: 고르는 턱을 막 지난 길이 부품과 턱 가까이 오는(또는 떨어지는) 가로 부품을 따라간다
  const tipLong = tipMesh('longPartTip', g, 0, 0, 0);
  const tipCross = tipMesh('crossPartTip', g, 0, 0, 0);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { stage: 0, text: '그릇', k: 0.62, pos: [-1.3, 1.5, 1.0], tip: bowlWallTip },
    { stage: 0, text: '나선 길', k: 0.6, pos: [-0.2, 1.75, -1.1], tip: trackTip },
    { stage: 0, text: '고르는 턱', k: 0.58, pos: [-1.5, 1.8, -0.1], tip: gateTip },
    { stage: 0, text: '부품 더미', k: 0.56, pos: [-0.5, 1.55, -0.1], tip: pileTipM },
    { stage: 0, text: '곧은 떨림 길', k: 0.58, pos: [0.75, 1.65, 1.15], tip: railTip },
    { stage: 0, text: '다음 기계', k: 0.56, pos: [1.45, 1.9, 0.8], tip: machineTip },
    { stage: 1, text: '전자석', k: 0.52, pos: [0.05, 0.34, 0.85], tip: coilTip },
    { stage: 1, text: '판 용수철(비스듬히)', k: 0.52, pos: [-1.0, 0.34, 0.85], tip: springTip },
    { stage: 1, text: '쇠 받침', k: 0.5, pos: [0.05, 0.6, 0.9], tip: armTip },
    { stage: 1, text: '그릇의 떨림', k: 0.48, pos: [0, 0, 0], tip: null, dyn: 'vib', off: [-0.3, 0.12, 0.08] },
    { stage: 1, text: '곧은 길의 용수철', k: 0.48, pos: [0.05, 1.07, 1.25], tip: railSpringTip },
    { stage: 2, text: '길이로 놓인 부품', k: 0.48, pos: [-1.45, 1.45, 1.15], tip: tipLong, dyn: 'long' },
    { stage: 2, text: '가로로 놓인 부품은 떨어짐', k: 0.48, pos: [-1.3, 1.5, -0.1], tip: tipCross, dyn: 'cross' },
    { stage: 2, text: '고르는 턱(좁아진 길)', k: 0.48, pos: [-1.55, 1.45, 0.45], tip: gateTip2 },
    { stage: 2, text: '그릇의 떨림', k: 0.44, pos: [0, 0, 0], tip: null, dyn: 'vib', off: [0.14, 0.06, 0.06] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0; // 떨림의 시계(자동은 t, 조작 중에는 앞으로만 간다)
  let stage = 0;
  let ampT = 1; // 조작 칸의 목표(0~1)
  let ampCur = 1; // 지금 떨림 세기(목표를 부드럽게 따라간다)
  let man = false; // 조작 중: 부품이 오른 양 Dv 를 더해 가며 센다. 아니면 Dv = .6·tm + dvOff 의 닫힌 식
  let Dv = 0;
  let dvOff = 0;
  const recs = new Map<number, K.FallRec>();
  let lastSpeed = -1;
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let ctlAt = -1e9; // 마지막으로 조작한 시각 — 재생 중 조작한 뒤 정지만 하면(그 뒤 update 가 있었으면) 목표로 건너뛰지 않는다
  const tone = new MdTone('brass');
  const cur = { e: 0, i: 0, v: 0 };
  const used = new Uint8Array(POOL);
  const kSlot = new Map<number, number>();
  let tipLongK: number | null = null;
  let tipCrossK: number | null = null;
  const tmpQ = new THREE.Quaternion();
  const tmpQ2 = new THREE.Quaternion();
  const tmpE = new THREE.Euler(0, 0, 0, 'YXZ');
  const Y_AXIS = v3(0, 1, 0);

  const dvNow = (): number => (man ? Dv : K.V_AUTO * tm + dvOff);
  const wp = (o: THREE.Object3D): THREE.Vector3 => {
    o.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  };

  /** 자동 → 조작: 지금 그림에서 이어 간다(떨어지는 중인 부품의 기록도 이어받는다) */
  const enterMan = (): void => {
    Dv = K.V_AUTO * tm + dvOff;
    recs.clear();
    const k0 = Math.ceil((Dv - K.L_ALL) / K.GAP);
    const k1 = Math.floor((Dv - K.S_FALL) / K.GAP);
    for (let k = k0; k <= k1; k++) {
      const sk = Dv - K.GAP * k;
      if (K.isCross(k) && sk >= K.S_FALL && sk < K.S_FALL + K.FALL_WINDOW) recs.set(k, K.autoFall(sk, tm));
    }
    man = true;
  };
  /** 조작 → 자동: 세기가 1 로 돌아왔고 떨어지는 중이거나 막 떨어진 부품이 없을 때만(그 부품은 자동 식과 어긋난다) */
  const tryLeaveMan = (): void => {
    if (!man || ampT !== 1 || ampCur !== 1) return;
    const k0 = Math.ceil((Dv - K.S_FALL - K.FALL_WINDOW) / K.GAP);
    const k1 = Math.floor((Dv - K.S_FALL) / K.GAP);
    for (let k = k0; k <= k1; k++) {
      const sk = Dv - K.GAP * k;
      if (K.isCross(k) && sk >= K.S_FALL && sk < K.S_FALL + K.FALL_WINDOW) return;
    }
    dvOff = Dv - K.V_AUTO * tm;
    man = false;
    recs.clear();
  };
  /**
   * 정지 중에 조작하면 세기가 목표에 바로 닿는다(정지 단추를 누른 직후 0.25초 안의 조작도 notes 를 다시 읽을 때 닿는다).
   * 재생 중에 조작하고 곧 정지만 했으면(조작 뒤 update 가 있었으면) 그 자세 그대로 멈춰 튀지 않는다.
   */
  const settle = (): boolean => {
    let ch = false;
    if (stopped() && ampCur !== ampT && ctlAt >= lastUpd) {
      ampCur = ampT;
      ch = true;
    }
    tryLeaveMan();
    return ch;
  };

  const apply = (): void => {
    const phi = K.phiOf(tm);
    const amp = ampCur;
    const e = K.eOf(amp, phi);
    const i = K.iOf(amp, phi);
    const v = K.vOf(amp);
    cur.e = e;
    cur.i = i;
    cur.v = v;

    // 그릇·곧은 길의 떨림
    const th = K.ROT * e;
    bowl.position.set(CBX, K.DY * e, CBZ);
    bowl.rotation.y = th;
    railG.position.set(K.DX * e, K.DY * e, 0);
    matCoil.emissiveIntensity = 0.8 * i;

    // 판 용수철: 아래는 고정, 위는 그릇의 움직임을 (높이 비율) 만큼 따라 휜다
    for (const p of springs) {
      deformPlate(p, (x, y, z, f, out) => {
        const a = f * th;
        const rx = x - CBX;
        const rz = z - CBZ;
        out[0] = CBX + rx * Math.cos(a) + rz * Math.sin(a);
        out[1] = y + f * K.DY * e;
        out[2] = CBZ - rx * Math.sin(a) + rz * Math.cos(a);
      });
    }
    for (const p of railSprings) {
      deformPlate(p, (x, y, z, f, out) => {
        out[0] = x + f * K.DX * e;
        out[1] = y + f * K.DY * e;
        out[2] = z;
      });
    }

    // 부품
    const Dn = dvNow();
    used.fill(0);
    kSlot.clear();
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const k0 = Math.ceil((Dn - K.L_ALL) / K.GAP);
    const k1 = Math.floor(Dn / K.GAP);
    for (let k = k0; k <= k1; k++) {
      const sk = Dn - K.GAP * k;
      let rec: K.FallRec | null = null;
      if (K.isCross(k) && sk >= K.S_FALL) rec = man ? (recs.get(k) ?? null) : K.autoFall(sk, tm);
      const p = K.partPose(k, sk, phi, v, amp, rec, tm);
      if (p === null) continue;
      const slot = ((k % POOL) + POOL) % POOL;
      used[slot] = 1;
      kSlot.set(k, slot);
      const m = parts[slot]!;
      // 그릇 묶음을 따르는 자리와 곧은 길 묶음을 따르는 자리를 이음 구간에서 섞는다
      const bx = CBX + p.x * ct + p.z * st;
      const bz = CBZ - p.x * st + p.z * ct;
      const rxw = CBX + p.x + K.DX * e;
      const rzw = CBZ + p.z;
      m.position.set(bx + (rxw - bx) * p.w, p.y + K.DY * e, bz + (rzw - bz) * p.w);
      tmpE.set(p.ex, p.ey, p.ez, 'YXZ');
      tmpQ.setFromEuler(tmpE);
      tmpQ2.setFromAxisAngle(Y_AXIS, th * (1 - p.w));
      m.quaternion.copy(tmpQ2.multiply(tmpQ));
      m.scale.setScalar(p.scale);
      m.visible = true;
    }
    for (let s = 0; s < POOL; s++) if (used[s] === 0) parts[s]!.visible = false;

    // 지시선이 따라갈 부품 고르기(한 부품을 계속 따라가다 그 부품이 지나가면 다음 부품으로)
    {
      const okLong = (k: number | null): boolean => {
        if (k === null || K.isCross(k) || !kSlot.has(k)) return false;
        const sk = Dn - K.GAP * k;
        return sk >= K.S_FALL + 0.1 && sk <= K.L_TRACK - 0.3;
      };
      if (!okLong(tipLongK)) {
        let k = Math.floor((Dn - K.S_FALL - 0.2) / K.GAP);
        while (K.isCross(k)) k--;
        tipLongK = okLong(k) ? k : null;
      }
      const okCross = (k: number | null): boolean => k !== null && K.isCross(k) && kSlot.has(k) && Dn - K.GAP * k >= K.S_FALL - 2.2;
      if (!okCross(tipCrossK)) {
        let k = Math.floor((Dn - K.S_FALL) / K.GAP) + 1; // 턱에 아직 못 온 가장 앞의 부품부터
        while (!K.isCross(k)) k++;
        tipCrossK = okCross(k) ? k : null;
      }
      for (const [k, tip] of [
        [tipLongK, tipLong],
        [tipCrossK, tipCross]
      ] as [number | null, THREE.Object3D][]) {
        if (k === null) continue;
        const pm = parts[kSlot.get(k)!]!;
        tip.position.set(pm.position.x, pm.position.y + 0.032 * pm.scale.x, pm.position.z);
      }
    }

    // 화살표: 떨림 화살은 떨림이 있을 때만, 당기는 힘은 전류가 흐를 때만(i < .15 면 숨김)
    const shaking = amp >= 0.05;
    vib.grp.visible = shaking && stage >= 1;
    // 화살은 그릇 바깥벽 앞쪽에 둔다(접선이 시선과 거의 직각이라 점처럼 보이지 않고, 고르는 턱 위를 가리지 않는다)
    const vA = (stage === 2 ? 250 : 270) * DEG;
    vib.grp.rotation.set(0, vA + Math.PI / 2, Math.atan2(K.DY, 0.038), 'YXZ');
    vib.grp.position.set(...polarPos(1.04, vA, stage === 2 ? 1.1 : 0.98));
    const showPull = stage === 1 && i >= 0.15;
    pull.grp.visible = showPull;
    if (showPull) setArrowLen(pull, 0.12 * (i / amp));

    g.updateMatrixWorld(true);
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.dyn === 'long') vis = vis && tipLongK !== null;
      else if (def.dyn === 'cross') vis = vis && tipCrossK !== null;
      if (def.dyn === 'vib') {
        vis = vis && vib.grp.visible;
        if (vis) {
          const q = wp(vibTip);
          w.position.set(q.x + def.off![0], q.y + def.off![1], q.z + def.off![2]);
        }
      }
      w.visible = vis;
    }
  };
  function polarPos(r: number, A: number, y: number): [number, number, number] {
    return [r * Math.cos(A), y, -r * Math.sin(A)];
  }

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    if (settle()) apply();
    const out: MovementNote[] = [];
    out.push({ label: '떨림 세기', value: `${Math.round(ampCur * 100)}%` });
    out.push({ label: '부품이 오르는 빠르기(모형)', value: `${((cur.v / K.V_AUTO) * 100).toFixed(0)}%${ampCur >= 0.05 && cur.v === 0 ? '(떨림이 약해 부품이 뜨지 못해요)' : ''}` });
    out.push({ label: '전자석', value: cur.i > 0.05 ? '당김' : '놓음' });
    out.push({ label: '떨림', value: '1초에 4번(실제는 1초에 수십~백여 번)' });
    const principle = [
      '그릇이 앞·위로 갈 때 길이 부품을 비스듬히 밀어 띄워요. 그릇이 뒤·아래로 물러나는 동안 부품은 떠 있어서 앞쪽에 내려앉아요. 이것이 되풀이되어 나선 길을 깡충깡충 오르고, 꼭대기의 고르는 턱을 지나면 바른 방향의 부품만 줄지어 나가요.',
      '전자석이 쇠 받침을 당기면 그릇이 뒤·아래로 가고, 기운 판 용수철이 앞·위로 되밀어요. 전류는 그릇이 뒤·아래로 가는 동안만 흐르고 되밀 때는 끊겨요. 판 용수철이 기울어 있어 떨림도 비스듬해요.',
      '좁아진 길에서 길이로 놓인 부품은 무게 중심이 길 위라 지나가요. 가로로 놓인 부품은 무게 중심이 길 밖이라 그릇 속으로 떨어져 다시 올라와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({
      label: '색과 화살표',
      value:
        stage === 0
          ? '주황 띠 = 고르는 턱의 자리를 보인 표시, 노란 상자 = 부품(짙은 줄이 있는 쪽이 윗면).'
          : stage === 1
            ? '초록 양쪽 화살표 = 그릇이 떠는 쪽(앞·위 ↔ 뒤·아래, 앞 = 부품이 가는 쪽), 빨강 화살표 = 전자석이 쇠 받침을 당기는 힘(전류가 흐를 때만 보여요), 코일이 주황색으로 빛나면 전류가 흐르는 중.'
            : '초록 양쪽 화살표 = 그릇이 떠는 쪽(앞·위 ↔ 뒤·아래, 앞 = 부품이 가는 쪽), 주황 띠 = 고르는 턱의 자리를 보인 표시, 노란 상자 = 부품.'
    });
    out.push({ label: '메모', value: '떨림을 아주 느리고 크게, 부품의 깡충 높이도 크게 그렸어요. 실제 떨림은 눈으로 잘 안 보일 만큼 작고 빨라서 소리가 날 정도예요.' });
    out.push({ label: '메모', value: '부품은 일정한 간격으로 더미에서 길로 오른다고 보았어요. 떨어진 부품은 더미 속으로 들어가요(더미에 닿으면 작아져 사라져요).' });
    out.push({ label: '메모', value: '그릇 덮개, 제어기, 센서, 고무 다리를 뺐어요. 출구와 곧은 길 사이를 건너갈 때 부품이 아주 조금 어긋나 보일 수 있어요.' });
    return out;
  };

  const VIEW0 = { pos: [0.62, 3.72, 3.9] as [number, number, number], target: [0.3, 0.9, 0.15] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'feed', label: '줄지어 나가는 부품', hint: '그릇이 떨면 부품이 나선 길을 따라 올라가요. 꼭대기에서 바르게 놓인 부품만 줄지어 나가요.', view: VIEW0 },
      { id: 'drive', label: '떨게 하는 장치', hint: '전자석이 쇠 받침을 당기고 비스듬한 판 용수철이 되밀어, 그릇이 비스듬히 떨어요.', view: { pos: [-0.2, 0.6, 2.6], target: [-0.42, 0.66, -0.1] } }, // 쇠 받침은 그릇 바닥 판 밑이라 눈높이를 바닥 판(.72) 아래로 낮춰야 보인다
      { id: 'gate', label: '고르는 턱', hint: '길이 좁아지는 주황 턱에서 가로로 놓인 부품은 무게 중심이 길 밖이라 떨어져요.', view: { pos: [-0.55, 3.3, 1.55], target: [-1.0, 1.1, 0.2] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'amp', label: '떨림 세기', min: 0, max: 100, step: 5, value: 100, unit: '%' }],
    presets: [
      { label: '멈춤', values: { amp: 0 } },
      { label: '약하게', values: { amp: 40 } },
      { label: '세게', values: { amp: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'amp') return;
      ampT = K.clamp(v, 0, 100) / 100;
      ctlAt = performance.now();
      if (!man && (ampT !== 1 || ampCur !== 1)) enterMan();
      settle();
      apply();
    },
    resetControls(): void {
      ampT = 1;
      ctlAt = performance.now();
      settle();
      apply();
    },
    isManual: () => ampT !== 1,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      if (man) {
        // 조작 중에는 시간을 앞으로만 센다(되감기에서 음수 dt 가 와도 |dt|)
        const ad = Math.abs(d);
        const diff = ampT - ampCur;
        ampCur = Math.abs(diff) < 1e-3 ? ampT : ampCur + diff * (1 - Math.exp(-6 * ad));
        const v = K.vOf(ampCur);
        const old = Dv;
        const tOld = tm;
        Dv += v * ad;
        tm += ad;
        // 길이 가로 부품이 고르는 턱을 지나는 순간의 시각을 적어 둔다
        if (Dv > old) {
          const kLo = Math.floor((old - K.S_FALL) / K.GAP) + 1; // k > (old − S_FALL)/GAP
          const kHi = Math.floor((Dv - K.S_FALL) / K.GAP); // k ≤ (Dv − S_FALL)/GAP
          for (let k = kLo; k <= kHi; k++) {
            if (!K.isCross(k)) continue;
            const fr = (K.S_FALL + K.GAP * k - old) / (Dv - old);
            recs.set(k, { tf: tOld + fr * ad, vf: v, af: ampCur });
          }
        }
        for (const [k, r] of recs) if (tm - r.tf > K.fallEnd(r)) recs.delete(k);
        tryLeaveMan();
      } else {
        tm += d;
      }
      apply();
      // 되풀이 웅 소리는 작게(다른 모터 소리와 같은 0.14 안팎). 정지·되감기·세기 5% 아래에서는 부르지 않아 0.3초 안에 잦아든다
      if (speed > 0 && ampCur >= 0.05) tone.set(100, 0.14 * ampCur);
    },
    view: VIEW0,
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
