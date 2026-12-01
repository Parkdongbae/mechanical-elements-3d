// 463 자동 둑과 배수문 — 두 문짝이 가운데보다 아래의 축에서 돌고, 물이 높아지면 위 문짝이 스스로 넘어가
// 닿은 채 아래 문짝을 반대로 밀어 바닥에 흙 씻는 길을 연다. 물이 줄면 저절로 닫힌다.
// 수위 H(t) 하나만 시간표, 문짝 각 φ·ψ·물 다각형·물줄기·흙 모두 t 만의 식(키트 kit/k463.ts).
// 사용자 지적: 열린 홈이 물을 막는 것처럼 보였다 → 물이 깊을수록 홈으로 두껍고 빠르게, 꼭대기를 넘으면 꼭대기로도 물줄기가 이어져 쏟아진다.
// 설계표 docs/mm507-sheets/463.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import {
  DEG463,
  K463,
  SILL463,
  TOP463,
  flowArrow463,
  inLower463,
  inUpper463,
  leaf463,
  nappe463,
  silt463,
  spill463,
  waterDown463,
  waterUp463
} from '../kit/k463';
import { zExt, zRod, zTube } from '../kit/k336';
import { circlePath, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/**
 * 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로.
 * 부품은 본 메시를 불투명으로 남겨 두고(그늘 계산에서 빠지면 뒤쪽 구멍·다리 그늘이 비쳐 보인다) 같은 모양의 겹쳐 그리기만 더한다. 점은 본 메시를 나중에 그린다.
 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot|pocket|bucketAir/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix; // 본 메시와 같은 자리표
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
const { PU, PL } = K463;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

const rectPts = (x0: number, x1: number, y0: number, y1: number): V2[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1]
];

/** 옹벽·유리벽 윤곽(축 구멍 둘). 아랫면은 땅에 0.01 묻는다 */
function pierShape(): THREE.Shape {
  const s = shapeFrom(rectPts(-0.6, 0.85, 0.41, 2.65));
  s.holes.push(circlePath(PU[0], PU[1], 0.032), circlePath(PL[0], PL[1], 0.032));
  return s;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 흙 더미 윗면 높이(세계 y − 0.42, 몫 q) */
function pileTop(x: number, q: number): number {
  if (x <= -1.0 || x >= -0.18) return 0;
  return q * 0.16 * Math.min(1, (x + 1.0) / 0.5);
}

export default function buildM463(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 땅 · 옹벽 · 유리벽 · 축받이 ──
  g.add(named(mesh(boxGeo(-1.95, 1.95, 0.17, 0.42, -0.25, 0.64), paint(0x7a6448)), 'ground'));
  g.add(named(mesh(zExt(pierShape(), -0.25, -0.17), paint(0x9a9488)), 'pierBack'));
  g.add(named(mesh(zExt(pierShape(), 0.57, 0.6), clearGlass(0xcfe8ff, 0.05)), 'pierFront'));
  const ring = (cx: number, cy: number): THREE.BufferGeometry => {
    const r = zTube(0.032, 0.06, 0.598, 0.63);
    r.translate(cx, cy, 0);
    return r;
  };
  g.add(named(mesh(merge([ring(PU[0], PU[1]), ring(PL[0], PL[1])]), castIron()), 'bearings'));

  // ── 축 둘(고정) ──
  const pivotU = named(mesh(zRod(0.03, -0.245, 0.636), steel()), 'pivotU');
  pivotU.position.set(PU[0], PU[1], 0);
  const pivotL = named(mesh(zRod(0.03, -0.245, 0.636), steel()), 'pivotL');
  pivotL.position.set(PL[0], PL[1], 0);
  g.add(pivotU, pivotL);

  // ── 위 문짝(파랑): 아래 판 + 귀 둘(사이가 홈) ──
  const upperGroup = new THREE.Group();
  upperGroup.name = 'upperGroup';
  upperGroup.position.set(PU[0], PU[1], 0);
  const plateU = shapeFrom(rectPts(-0.05, 0.05, -0.5, 0.4));
  plateU.holes.push(circlePath(0, 0, 0.032));
  const upperLeaf = named(
    mesh(
      merge([zExt(plateU, -0.165, 0.565), boxGeo(-0.05, 0.05, 0.4, 1.04, -0.165, 0.05), boxGeo(-0.05, 0.05, 0.4, 1.04, 0.35, 0.565)]),
      paint(0x2f6db5)
    ),
    'upperLeaf'
  );
  const notchSill = named(mesh(boxGeo(-0.053, 0.053, 0.39, 0.403, 0.052, 0.348), brass()), 'notchSill');
  upperGroup.add(upperLeaf, notchSill);
  g.add(upperGroup);

  // ── 아래 문짝(빨강) ──
  const lowerGroup = new THREE.Group();
  lowerGroup.name = 'lowerGroup';
  lowerGroup.position.set(PL[0], PL[1], 0);
  const plateL = shapeFrom(rectPts(-0.05, 0.05, -0.4, 0.52));
  plateL.holes.push(circlePath(0, 0, 0.032));
  const lowerLeaf = named(mesh(zExt(plateL, -0.165, 0.565), paint(0xd8432f)), 'lowerLeaf');
  lowerGroup.add(lowerLeaf);
  g.add(lowerGroup);

  // ── 보충: 바닥 문턱 · 닫힘 멈춤쇠 · 열림 멈춤쇠 ──
  g.add(named(mesh(boxGeo(-0.16, -0.052, 0.41, 0.48, -0.175, 0.575), darkSteel()), 'sill'));
  g.add(
    named(
      mesh(merge([boxGeo(0.1545, 0.23, 1.02, 1.12, -0.175, -0.06), boxGeo(0.1545, 0.23, 1.02, 1.12, 0.46, 0.575)]), darkSteel()),
      'stopClosed'
    )
  );
  const stopPoly = shapeFrom([
    [0.457, 2.0109],
    [0.517, 2.1149],
    [0.5863, 2.0749],
    [0.5263, 1.9709]
  ]);
  g.add(named(mesh(merge([zExt(stopPoly, -0.175, -0.06), zExt(stopPoly.clone(), 0.46, 0.575)]), darkSteel()), 'stopOpen'));

  // ── 물 둘(매 프레임 새 모양) ──
  const waterMat = (): THREE.MeshPhysicalMaterial => clearGlass(0x2f8fe0, 0.42);
  const upWater = named(mesh(new THREE.BufferGeometry(), waterMat()), 'upWater');
  const downWater = named(mesh(new THREE.BufferGeometry(), waterMat()), 'downWater');
  upWater.castShadow = false;
  downWater.castShadow = false;
  // 물 뒤를 막는 불투명 물빛 판(물과 같은 윤곽) — 나무 뒤판이 비쳐 보랏빛이 되지 않게
  const backMat = paint(0x7cc0f2);
  const upBack = named(mesh(new THREE.BufferGeometry(), backMat), 'upBack');
  const downBack = named(mesh(new THREE.BufferGeometry(), backMat), 'downBack');
  // 홈으로 넘치는 물줄기와 문짝 꼭대기(홈 양옆)로 넘치는 물줄기
  const sheetMat = clearGlass(0x3fa4f2, 0.72);
  const notchSheet = named(mesh(new THREE.BufferGeometry(), sheetMat), 'notchSheet');
  const topSheets = [0, 1].map((i) => named(mesh(new THREE.BufferGeometry(), sheetMat), `topSheet${i}`));
  const TOP_Z: V2[] = [
    [K463.Z0, 0.048],
    [0.352, K463.Z1]
  ];
  for (const w of [notchSheet, ...topSheets]) {
    w.castShadow = false;
    w.renderOrder = 2;
  }
  for (const w of [upWater, downWater, upBack, downBack, notchSheet, ...topSheets]) setMM(w, { kind: 'flow' });
  g.add(upWater, downWater, upBack, downBack, notchSheet, ...topSheets);
  const setSheet = (m: THREE.Mesh, pts: V2[], z0: number, z1: number): void => {
    m.visible = pts.length >= 3;
    if (!m.visible) return;
    const old = m.geometry;
    m.geometry = zExt(shapeFrom(pts), z0, z1);
    old.dispose();
  };

  // ── 수위 표시 · 눈금 기둥 · 눈금 둘 ──
  const levelMark = named(mesh(boxGeo(-1.93, -1.45, -0.006, 0.006, 0.563, 0.575), paint(0xf2b619)), 'levelMark');
  g.add(levelMark);
  g.add(named(mesh(boxGeo(-1.91, -1.83, 0.41, 2.7, 0.578, 0.62), wood(0x6a4a2a)), 'gaugePost'));
  g.add(
    named(
      mesh(
        merge([boxGeo(-1.93, -1.81, K463.H_TRIP - 0.01, K463.H_TRIP + 0.01, 0.618, 0.626), boxGeo(-1.93, -1.81, K463.H_BACK - 0.01, K463.H_BACK + 0.01, 0.618, 0.626)]),
        paint(0xd8432f)
      ),
      'tripMarks'
    )
  );

  // ── 쌓인 흙 · 씻겨 간 흙(높이만 q 로) ──
  const siltShape = shapeFrom([
    [-1.0, -0.002],
    [-0.18, -0.002],
    [-0.18, 0.16],
    [-0.5, 0.16]
  ]);
  const silt = named(mesh(zExt(siltShape, -0.16, 0.56), paint(0x4a3422)), 'silt');
  silt.position.y = 0.42;
  const siltDown = named(mesh(boxGeo(0.95, 1.9, 0, 1, -0.16, 0.56), paint(0x4a3422)), 'siltDown');
  siltDown.position.y = 0.418;
  g.add(silt, siltDown);

  // ── 물 점 · 흙 점(표시용) ──
  const dotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const waterDotMat = glow(0xd8f2ff, 0.6);
  const siltDotMat = paint(0x6a4a2c);
  const mk = (n: number, nm: string, m: THREE.Material): THREE.Mesh[] => {
    const a: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const d = named(mesh(dotGeo, m), nm);
      d.castShadow = false;
      setMM(d, { kind: 'flow' });
      g.add(d);
      a.push(d);
    }
    return a;
  };
  const notchDots = mk(60, 'waterDots', waterDotMat);
  const topDots = mk(20, 'waterDots', waterDotMat);
  const bedWater = mk(16, 'waterDots', waterDotMat);
  const inDots = mk(12, 'waterDots', waterDotMat);
  const bedSilt = mk(12, 'siltDots', siltDotMat);

  // ── 흐름 화살표 ──
  const flowIn = named(flowArrow463([v(-1.4, 1.2, 0.72), v(-0.95, 1.2, 0.72)], 0x2f7fd8), 'flowIn');
  const flowUnder = named(flowArrow463([v(0.45, 0.52, 0.72), v(0.95, 0.52, 0.72)], 0x2f7fd8), 'flowUnder');
  g.add(flowIn, flowUnder);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('위 문짝', v(0.25, 3.12, 0.6)), 'upperLeaf'),
    leaderTo(tag('아래 문짝', v(-0.85, 1.55, 0.75)), 'lowerLeaf'),
    leaderTo(tag('위 축', v(1.62, 1.55, 0.75)), 'pivotU'),
    leaderTo(tag('아래 축', v(1.62, 0.95, 0.75)), 'pivotL'),
    leaderTo(tag('물 넘는 홈', v(1.62, 1.97, 0.75)), 'notchSill'),
    leaderTo(tag('수위', v(-0.85, 2.74, 0.6)), 'levelMark'),
    leaderTo(tag('넘어가는 수위', v(-1.45, 3.18, 0.6)), 'tripMarks'),
    leaderTo(tag('쌓인 흙', v(-0.75, 0.25, 0.8)), 'silt'),
    leaderTo(tag('멈춤쇠', v(1.15, 2.75, 0.6)), 'stopOpen')
  );

  // ── 바닥으로 빠지는 길 ──
  const BED: V2[] = [
    [-1.2, 0.62],
    [-0.4, 0.52],
    [0.1, 0.452],
    [0.4, 0.452],
    [1.0, 0.48],
    [1.9, 0.56]
  ];
  const bedLen: number[] = [];
  let bedTotal = 0;
  for (let i = 1; i < BED.length; i++) {
    bedTotal += Math.hypot(BED[i]![0] - BED[i - 1]![0], BED[i]![1] - BED[i - 1]![1]);
    bedLen.push(bedTotal);
  }
  const bedAt = (f: number): V2 => {
    const s = f * bedTotal;
    let i = 0;
    while (i < bedLen.length - 1 && s > bedLen[i]!) i++;
    const s0 = i === 0 ? 0 : bedLen[i - 1]!;
    const u = (s - s0) / (bedLen[i]! - s0);
    const a = BED[i]!;
    const b = BED[i + 1]!;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  /** 바닥 길 점이 흙 더미·문턱·씻긴 흙·땅 위로 얹히게 y 를 올린다(0.02 여유) */
  const bedLift = (x: number, y: number, q: number): number => {
    let top = 0.42;
    for (const xs of [x - 0.018, x, x + 0.018]) top = Math.max(top, 0.42 + pileTop(xs, q));
    if (x > -0.178 && x < -0.034) top = Math.max(top, 0.48);
    if (x > 0.932 && x < 1.918) top = Math.max(top, 0.43 + 0.06 * (1 - q));
    return Math.max(y, top + 0.02);
  };

  crispInWater(g, ['silt', 'siltDown', 'sill', 'upperLeaf', 'lowerLeaf', 'notchSill', 'waterDots', 'siltDots', 'stopClosed', 'stopOpen']);

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let S = leaf463(0);
  const apply = (): void => {
    S = leaf463(t);
    const { H, phi, psi } = S;
    const q = silt463(t);
    upperGroup.rotation.z = -phi;
    lowerGroup.rotation.z = psi;
    levelMark.position.y = H;
    // 접촉 점(검사용): 위 문짝 왼쪽 아래 모서리 ↔ 아래 문짝 오른쪽 면 위 가장 가까운 점
    const dC = Math.hypot(S.C[0] - PL[0], S.C[1] - PL[1]);
    upperLeaf.userData.mm = { point: [-0.05, -0.5, 0.2] };
    lowerLeaf.userData.mm = { point: [0.05, Math.sqrt(Math.max(0, dC * dC - 0.052 * 0.052)), 0.2] };
    flowUnder.visible = phi > 10 * DEG463;

    // 물 둘
    const oldU = upWater.geometry;
    const shU = shapeFrom(waterUp463(H, phi, psi));
    upWater.geometry = zExt(shU, K463.Z0, K463.Z1);
    oldU.dispose();
    upBack.geometry.dispose();
    upBack.geometry = zExt(shU, -0.169, -0.1645);
    const oldD = downWater.geometry;
    const shD = shapeFrom(waterDown463(psi));
    downWater.geometry = zExt(shD, K463.Z0, K463.Z1);
    oldD.dispose();
    downBack.geometry.dispose();
    downBack.geometry = zExt(shD, -0.169, -0.1645);

    // 홈·꼭대기로 넘치는 물줄기
    setSheet(notchSheet, nappe463(t, SILL463), 0.052, 0.348);
    const topPts = nappe463(t, TOP463);
    topSheets.forEach((m, i) => setSheet(m, topPts, TOP_Z[i]![0], TOP_Z[i]![1]));

    // 흙
    silt.scale.y = q;
    siltDown.scale.y = 0.012 + 0.06 * (1 - q);

    /** 점이 어느 문짝 몸 안에 들면 숨긴다(문짝이 도는 사이 지나가는 점) */
    const inLeaf = (x: number, y: number, z: number): boolean => inUpper463(x, y, z, phi, 0.02) || inLower463(x, y, psi, 0.02);

    // 홈으로 넘는 물 60: 물줄기 두께 안의 여러 높이에서 나온다
    notchDots.forEach((m, idx) => {
      const tau = 0.62 * frac(idx / 60 + t / 0.62);
      const sp = spill463(t - tau, SILL463);
      const w = 0.1 + 0.8 * frac(idx * 0.618034);
      const x = sp.B[0] + (sp.T[0] - sp.B[0]) * w + sp.v * tau;
      const y = sp.B[1] + (sp.T[1] - sp.B[1]) * w - 4.9 * tau * tau;
      const z = 0.1 + 0.1 * (idx % 3);
      m.position.set(x, y, z);
      m.visible = y > 0.62 && !inLeaf(x, y, z);
    });

    // 꼭대기로 넘는 물 20
    topDots.forEach((m, idx) => {
      const zi = Math.floor(idx / 10);
      const j = idx % 10;
      const tau = 0.6 * frac(j / 10 + t / 0.6 + (zi === 1 ? 0.05 : 0));
      const sp = spill463(t - tau, TOP463);
      const x = (sp.B[0] + sp.T[0]) / 2 + sp.v * tau;
      const y = (sp.B[1] + sp.T[1]) / 2 - 4.9 * tau * tau;
      const z = zi === 0 ? 0 : 0.45;
      m.position.set(x, y, z);
      m.visible = sp.h > 0.004 && y > 0.62 && !inLeaf(x, y, z);
    });

    // 바닥으로 빠지는 물 16 · 흙 12 (φ > 5° 일 때만)
    const open = phi > 5 * DEG463;
    bedWater.forEach((m, j) => {
      if (!open) {
        m.visible = false;
        return;
      }
      const p = bedAt(frac(j / 16 + t / 1.3));
      const z = 0.02 + 0.12 * (j % 4);
      const y = bedLift(p[0], p[1], q);
      m.position.set(p[0], y, z);
      m.visible = !inLeaf(p[0], y, z);
    });
    bedSilt.forEach((m, j) => {
      if (!open) {
        m.visible = false;
        return;
      }
      const p = bedAt(frac(j / 12 + t / 1.3 + 0.03));
      const z = 0.08 + 0.12 * (j % 4);
      const y = bedLift(p[0], p[1] - 0.015, q);
      m.position.set(p[0], y, z);
      m.visible = !inLeaf(p[0], y, z);
    });

    // 들어오는 물 12
    inDots.forEach((m, j) => {
      const y = 0.75 + 0.12 * (j % 8);
      const z = 0.1 + 0.15 * (j % 3);
      const x = -1.9 + 1.4 * frac(0.37 * j + t / 5);
      m.position.set(x, y, z);
      m.visible = y < H && !inLeaf(x, y, z);
    });
  };
  apply();

  const deg = (r: number): number => r / DEG463;
  return {
    group: g,
    view: { pos: [1.1, 2.5, 5.9], target: [0, 1.42, 0.2] },
    notes: () => {
      const { H, phi, psi, Mo, Mr } = S;
      return [
        { label: '수위(바닥에서)', value: (H - 0.42).toFixed(2) + ' 미터' },
        { label: '넘어뜨리는 힘 ÷ 버티는 힘', value: (Mo / Mr).toFixed(2) + ' 곱절' },
        { label: '홈으로 넘는 물 깊이', value: spill463(t, SILL463).h.toFixed(2) + ' 미터' },
        { label: '위 문짝', value: deg(phi) < 0.5 ? '세로로 닫힘' : deg(phi).toFixed(0) + '° 넘어감' },
        { label: '아래 문짝', value: deg(psi) < 0.5 ? '닫힘' : deg(psi).toFixed(0) + '° 뒤로 밀림 — 바닥 길 열림' },
        {
          label: '물 넘는 홈',
          value:
            '홈을 닫는 장치는 없어서 늘 열려 있다. 평소에는 물이 이 홈으로 넘쳐 흐른다. 홈으로 나가는 물보다 들어오는 물이 많아지면, 홈이 열려 있어도 물이 차오른다'
        },
        {
          label: '메모',
          value:
            '물은 깊을수록 세게 민다. 위 문짝은 축 위쪽이 길어서, 물이 축에서 아래 길이의 두 배보다 높아지면 위쪽을 미는 힘이 이겨 저절로 넘어간다. 기울수록 더 낮은 물에서도 버티지 못해 확 넘어가고, 물이 더 줄어야 되돌아온다'
        },
        {
          label: '메모',
          value: '힘의 비는 위 문짝만 두고 셈한 값이다. 아래 문짝이 위 문짝을 미는 힘과 문짝 무게는 뺐다. 문턱과 멈춤쇠는 보충한 부품이다'
        },
        {
          label: '메모',
          value: '힘의 비는 홈이 없는 판으로 셈했다. 넘치는 물의 두께와 빠르기는 보기 쉽게 어림한 값이다'
        }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}

