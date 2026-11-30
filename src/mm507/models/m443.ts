// 443 아르키메데스 나사 수차 — 강물이 아래쪽 노란 날개 바퀴를 앞으로 밀어 비스듬한 통이 돌고,
// 통 속 구리 나선의 낮은 곳에 고인 물이 한 바퀴에 한 칸씩 위로 올라가 꼭대기 입이 아래로 올 때 물통에 쏟아진다.
// 사용자 지적: 위쪽을 판화처럼 — 가는 축이 굽은 쇠 받침(upperBlock)을 지나 굵은 홈 손잡이(handle)로 끝난다.
// 설계표 docs/mm507-sheets/443.md · 키트 kit/k443.ts. 통 각 ρ = (π/2)·t 하나만 시간표, 물 점은 t 만의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K443, state443, type Dot443 } from '../kit/k443';
import { setMM } from '../kit/mm';
import { brass, castIron, copper, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 축이 X 인 원기둥(a0 ~ a1, 반지름 r) — 앞을 보는 끝면은 CylinderGeometry */
function cylX(r: number, a0: number, a1: number, segs = 64): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, a1 - a0, segs);
  g.translate(0, (a0 + a1) / 2, 0);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 축이 X 인 관(lathe) */
function tubeX(rIn: number, rOut: number, a0: number, a1: number, segs = 64): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, a0, a1), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 받침 상자 — 축 방향(X) 0.14, 나머지 0.14, 가운데 r 0.042 구멍 */
function blockGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.07, -0.07);
  s.lineTo(0.07, -0.07);
  s.lineTo(0.07, 0.07);
  s.lineTo(-0.07, 0.07);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.042));
  const g = extrude(s, 0.14, 0, 48); // z −0.07 ~ 0.07
  g.rotateY(Math.PI / 2); // 깊이(z) → 축(x)
  return g;
}

/**
 * 판화의 굽은 쇠 받침(세계 xy 평면, 원점 = 축이 지나는 구멍 가운데, z 는 구멍 가운데가 0).
 * 위쪽은 축에 수직인 둥근 귀(구멍 r 0.032), 아래쪽은 왼쪽으로 휘어 눕는 띠.
 */
function hookGeo(): THREE.BufferGeometry {
  const TH = 0.04; // 띠 반두께
  const WZ = 0.07; // 띠 반폭
  // 둥근 귀: shape 의 x = 축에 수직(n), y = z 방향
  const ear = new THREE.Shape();
  ear.moveTo(-0.124, -WZ);
  ear.lineTo(0.06, -WZ);
  ear.absarc(0.06, 0, WZ, -Math.PI / 2, Math.PI / 2, false);
  ear.lineTo(-0.124, WZ);
  ear.closePath();
  ear.holes.push(circlePath(0, 0, 0.032));
  const earG = extrude(ear, TH * 2, 0, 32);
  const nx = Math.sin(40 * DEG);
  const ny = Math.cos(40 * DEG);
  // shape x → n, shape y → +z, 두께 → n × z
  earG.applyMatrix4(new THREE.Matrix4().makeBasis(v(nx, ny, 0), v(0, 0, 1), v(ny, -nx, 0)));
  // 휘는 띠: 귀 아래 끝(−0.12 n)에서 반지름 0.16 으로 50° 돌아 수평이 되고 왼쪽으로 곧게
  const RB = 0.16;
  const cx = -0.12 * nx - RB * ny;
  const cy = -0.12 * ny + RB * nx;
  const strip = new THREE.Shape();
  strip.absarc(cx, cy, RB + TH, -40 * DEG, -90 * DEG, true);
  strip.lineTo(-0.5, cy - RB - TH);
  strip.lineTo(-0.5, cy - RB + TH);
  strip.absarc(cx, cy, RB - TH, -90 * DEG, -40 * DEG, false);
  strip.closePath();
  return merge([earG, extrude(strip, WZ * 2, 0, 32)]);
}

/** 길이 방향 홈이 여덟 줄 팬 손잡이(축 X, a0 ~ a1) — 도는 것이 보인다 */
function gripGeo(a0: number, a1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const N = 96;
  for (let i = 0; i < N; i++) {
    const f = (i / N) * Math.PI * 2;
    const r = 0.052 + 0.007 * Math.cos(8 * f);
    if (i === 0) s.moveTo(r, 0);
    else s.lineTo(r * Math.cos(f), r * Math.sin(f));
  }
  s.closePath();
  const g = extrude(s, a1 - a0, 0.006);
  g.rotateY(Math.PI / 2);
  g.translate((a0 + a1) / 2, 0, 0);
  return g;
}

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·물 점을 물보다 나중에 그려(불투명 그대로) 밸브·피스톤 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      (m.material as THREE.Material).transparent = true;
      m.renderOrder = 3;
    });
  });
}

export default function buildM443(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());
  const { A0, A1, RH, W } = K443;

  // ───────── 바깥 틀(기운 축) 과 도는 묶음 ─────────
  const frame = named(new THREE.Group(), 'screwFrame');
  frame.position.set(W[0], W[1], W[2]);
  frame.rotation.z = 140 * DEG;
  const rotor = named(new THREE.Group(), 'rotor');
  frame.add(rotor);
  g.add(frame);

  // 통(투명 유리 관) + 보강 테 셋(밝은 놋쇠 — 투명 유리는 지시선 대상에서 빠지므로 테가 대신 닿는다)
  const tubeGrp = named(new THREE.Group(), 'tube');
  tubeGrp.add(named(mesh(tubeX(0.122, 0.13, A0, A1), clearGlass(0xcfe6f2, 0.06)), 'tubeGlass'));
  tubeGrp.add(
    named(
      mesh(merge([0.75, 1.3, 1.85].map((a) => tubeX(0.128, 0.137, a, a + 0.025, 48))), brass()),
      'tubeHoops'
    )
  );
  rotor.add(tubeGrp);

  // 끝 원판 둘(통 쪽으로 0.004 묻어 면이 겹치지 않게)
  rotor.add(named(mesh(merge([cylX(0.13, A0 - 0.02, A0 + 0.004), cylX(0.13, A1 - 0.004, A1 + 0.02)]), darkSteel()), 'endPlates'));

  // 나선 통로(구리, 비침 0.60) — 양 끝은 끝 원판을 뚫고 0.03 나옴
  const L = A1 - A0;
  const nPer = 24;
  const phiAt = (a: number): number => Math.PI - (2 * Math.PI * (a - A0)) / K443.PITCH;
  const cp: THREE.Vector3[] = [];
  const push = (a: number): void => {
    const f = phiAt(a);
    cp.push(v(a, RH * Math.cos(f), RH * Math.sin(f)));
  };
  push(A0 - 0.03);
  const N = K443.TURNS * nPer;
  for (let i = 0; i <= N; i++) push(A0 + (L * i) / N);
  push(K443.MOUTH_A);
  const passMat = copper({ color: 0xe08a4a });
  passMat.transparent = true;
  passMat.opacity = 0.34; // 속의 파란 물이 또렷이 비치게
  passMat.depthWrite = false;
  passMat.roughness = 0.6;
  passMat.metalness = 0.2;
  const passage = named(new THREE.Group(), 'passage');
  passage.add(named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 1080, 0.032, 12, false), passMat), 'passageTube'));
  // 통로 바깥쪽을 따라 감긴 구리 심(불투명) — 나선 모양이 또렷하고 지시선이 닿는 몸
  const rib: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) {
    const a = A0 + 0.01 + ((L - 0.02) * i) / N;
    const f = phiAt(a);
    rib.push(v(a, 0.114 * Math.cos(f), 0.114 * Math.sin(f)));
  }
  passage.add(named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 1080, 0.006, 8, false), copper({ color: 0xc8692c })), 'passageRib'));
  rotor.add(passage);
  // 위쪽 입 둘레 놋쇠 고리 — 물이 쏟아져 나오는 자리(늘 보이므로 '쏟아지는 물' 지시선이 여기를 가리킴)
  const mouthF = phiAt(A1);
  const mouthGeo = tubeX(0.03, 0.041, A1 + 0.018, A1 + 0.034, 32);
  mouthGeo.translate(0, RH * Math.cos(mouthF), RH * Math.sin(mouthF));
  rotor.add(named(mesh(mouthGeo, brass()), 'mouthRing'));

  // 원판(나무) + 앞뒤 둘레 테
  rotor.add(named(mesh(cylX(0.38, -0.02, 0.02, 96), wood(0x7a5230)), 'disc'));
  rotor.add(named(mesh(tubeX(0.36, 0.385, -0.024, 0.024, 96), darkSteel()), 'discRim'));

  // 날개 판 10장 — 원판 아래쪽 면(a −0.02)에서 축 방향으로, 위 끝은 원판에 0.003 묻힘
  const boardGeos: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 10; j++) {
    const b = boxGeo(-0.24, -0.017, 0.3, 0.495, -0.012, 0.012);
    b.rotateX(j * 36 * DEG);
    boardGeos.push(b);
  }
  rotor.add(named(mesh(merge(boardGeos), paint(0xe0a526)), 'boards'));

  // 위쪽 가는 축(받침 구멍을 지나 손잡이 속까지)과 아래 축 핀 — 끝 원판에 0.005 묻힘
  rotor.add(named(mesh(merge([cylX(0.028, 2.335, 2.69, 32), cylX(0.04, -0.57, -0.395, 32)]), steel()), 'journals'));
  // 판화의 굵은 끝 = 손잡이(통과 함께 돈다)
  rotor.add(named(mesh(gripGeo(2.662, 2.96), paint(0xd8432e)), 'handle'));

  // ───────── 받침과 기둥 ─────────
  const woodDark = (): THREE.Material => wood(0x5b3f26);
  const bGeo = blockGeo();
  // 위 받침: 판화의 굽은 쇠(축 위 a 2.60 에 구멍)
  const upper = named(mesh(hookGeo(), paint(0x55677c)), 'upperBlock');
  upper.position.set(W[0] - 2.6 * Math.cos(40 * DEG), W[1] + 2.6 * Math.sin(40 * DEG), W[2]);
  g.add(upper);
  const lower = named(mesh(bGeo, castIron()), 'lowerBlock');
  lower.position.set(1.403, 0.4586, 0.25);
  lower.rotation.z = 140 * DEG;
  g.add(lower);

  g.add(named(mesh(boxGeo(-1.5, -1.36, 2.165, 2.265, -0.12, 0.34), woodDark()), 'upperArm'));
  g.add(named(mesh(boxGeo(-1.466, -1.394, 0.18, 2.17, -0.116, -0.044), woodDark()), 'upperPost'));
  // 굽은 쇠를 나무 팔에 죄는 볼트 둘
  const bolts = [0.212, 0.288].map((z) => {
    const b = new THREE.CylinderGeometry(0.018, 0.018, 0.026, 6);
    b.translate(-1.43, 2.352, z);
    return b;
  });
  g.add(named(mesh(merge(bolts), steel()), 'hookBolts'));
  g.add(named(mesh(boxGeo(1.36, 1.44, 0.18, 0.366, 0.21, 0.29), woodDark()), 'lowerPost'));

  // ───────── 받는 물통 · 넘침 홈통 ─────────
  const trayWood = (): THREE.Material => wood(0x7a5230);
  const tray = merge([
    boxGeo(-1.42, -0.74, 1.52, 1.55, 0.03, 0.5), // 바닥
    boxGeo(-1.42, -0.74, 1.55, 1.84, 0.03, 0.06), // 뒤 벽
    boxGeo(-1.42, -0.74, 1.55, 1.58, 0.47, 0.5), // 앞 벽 아래 턱(그 위는 유리)
    boxGeo(-1.42, -1.39, 1.58, 1.84, 0.47, 0.5), // 앞 모서리 기둥
    boxGeo(-0.77, -0.74, 1.58, 1.84, 0.47, 0.5),
    boxGeo(-0.77, -0.74, 1.55, 1.84, 0.06, 0.47), // 오른 벽
    boxGeo(-1.42, -1.39, 1.55, 1.74, 0.06, 0.47), // 왼 벽 — 홈 아래
    boxGeo(-1.42, -1.39, 1.74, 1.84, 0.06, 0.2), // 왼 벽 — 홈 뒤쪽
    boxGeo(-1.42, -1.39, 1.74, 1.84, 0.34, 0.47) // 왼 벽 — 홈 앞쪽
  ]);
  g.add(named(mesh(tray, trayWood()), 'tray'));
  g.add(named(mesh(boxGeo(-1.39, -0.77, 1.58, 1.84, 0.472, 0.498), clearGlass(0xdfeef5, 0.12)), 'trayFront')); // 안의 물이 보이는 앞 유리
  g.add(named(mesh(boxGeo(-1.15, -1.05, 0.18, 1.524, 0.22, 0.32), woodDark()), 'trayPost'));
  const spout = merge([
    boxGeo(-1.95, -1.416, 1.71, 1.74, 0.18, 0.36), // 바닥(왼 벽에 0.004 묻힘)
    boxGeo(-1.95, -1.416, 1.74, 1.82, 0.18, 0.2), // 뒤 옆벽
    boxGeo(-1.95, -1.416, 1.74, 1.82, 0.34, 0.36) // 앞 옆벽
  ]);
  g.add(named(mesh(spout, trayWood()), 'spout'));
  g.add(named(mesh(boxGeo(-1.88, -1.8, 0.18, 1.714, 0.23, 0.31), woodDark()), 'spoutPost'));

  // ───────── 물(투명) — 흐름 표시용 덧그림(kind flow)이라 부품 박힘 검사에서 빠진다 ─────────
  const water = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });
  // 강물: 양옆 돌 둑이 물을 가두고 이름표 지시선이 닿는다(투명 물은 지시선 대상에서 빠짐). 둑은 물에 0.002 묻음
  const river = named(new THREE.Group(), 'river');
  river.add(water(named(mesh(boxGeo(0.35, 1.98, 0.182, 0.74, -0.248, 0.79), clearGlass(0x2f9fe8, 0.13)), 'riverWater')));
  const bankMat = paint(0x8f948f);
  // 왼 둑은 낮은 돌 턱 + 맑은 유리(물속 날개를 가리지 않게)
  river.add(named(mesh(boxGeo(0.3, 0.352, 0.178, 0.27, -0.25, 0.79), bankMat), 'bankLeft'));
  river.add(named(mesh(boxGeo(0.3, 0.352, 0.27, 0.8, -0.25, 0.79), clearGlass(0xdfeef5, 0.1)), 'bankGlass'));
  // 뒤쪽 물빛 벽·강바닥(불투명) — 갈색 나무가 비쳐 물이 보랏빛이 되지 않게
  const backWater = mesh(new THREE.PlaneGeometry(1.626, 0.558), paint(0x4f9fd8));
  backWater.position.set(1.165, 0.461, -0.2495);
  river.add(water(named(backWater, 'riverBack')));
  const bedGeo = new THREE.PlaneGeometry(1.626, 1.03);
  bedGeo.rotateX(-Math.PI / 2);
  const bed = mesh(bedGeo, paint(0x4f9fd8));
  bed.position.set(1.165, 0.1845, 0.271);
  river.add(water(named(bed, 'riverBed')));
  // 앞쪽 수면 선 — 물 높이를 보이고 '강물' 지시선이 닿는 몸
  river.add(named(mesh(boxGeo(0.35, 1.98, 0.733, 0.745, 0.778, 0.79), paint(0x1f7fd0)), 'waterLine'));
  river.add(named(mesh(boxGeo(1.978, 2.03, 0.178, 0.8, -0.25, 0.79), bankMat), 'bankRight'));
  g.add(river);
  g.add(water(named(mesh(boxGeo(-1.388, -0.772, 1.552, 1.78, 0.062, 0.468), glass(0x3a8fd8, 0.7)), 'trayWater')));
  g.add(water(named(mesh(boxGeo(-1.95, -1.388, 1.742, 1.78, 0.202, 0.338), glass(0x3a8fd8, 0.7)), 'spoutWater')));

  // ───────── 물 점 ─────────
  const dotMat = glow(0x9fdcff, 0.8);
  const mkDots = (n: number, r: number, parent: THREE.Object3D, name: string): THREE.Mesh[] => {
    const geo = new THREE.SphereGeometry(r, 10, 8);
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(geo, dotMat);
      m.name = name + i;
      m.castShadow = false;
      parent.add(m);
      out.push(m);
    }
    return out;
  };
  const helixGrp = named(new THREE.Group(), 'helixWater');
  const fallGrp = named(new THREE.Group(), 'fallDots');
  const dotGrp = named(new THREE.Group(), 'waterDots');
  setMM(helixGrp, { kind: 'flow' });
  setMM(dotGrp, { kind: 'flow' });
  g.add(helixGrp, fallGrp, dotGrp);
  const helixDots = mkDots(45, 0.027, helixGrp, 'helixDot');
  const helixMat = glow(0x1f86f0, 0.5); // 통로 속 물은 진한 파랑
  helixDots.forEach((m) => (m.material = helixMat));
  const fallDots = mkDots(12, 0.017, fallGrp, 'fallDot');
  const riverDots = mkDots(30, 0.017, dotGrp, 'riverDot');
  const spoutDots = mkDots(8, 0.017, dotGrp, 'spoutDot');
  const place = (ms: THREE.Mesh[], ds: Dot443[]): void => {
    ds.forEach((d, i) => {
      const m = ms[i]!;
      m.position.set(d.p[0], d.p[1], d.p[2]);
      m.visible = d.vis;
    });
  };

  crispInWater(g, ['helixWater']);

  // ───────── 이름표 10 ─────────
  g.add(
    leaderTo(tag('나선 통로', v(0.6, 1.95, 0.85)), 'passage'),
    leaderTo(tag('비스듬한 통', v(0.4, 2.25, 0.85)), 'tube'),
    leaderTo(tag('쏟아지는 물', v(0.1, 2.62, 0.85)), 'mouthRing'),
    leaderTo(tag('날개 판', v(1.65, 0.25, 0.85)), 'boards'),
    leaderTo(tag('원판', v(1.45, 1.5, 0.85)), 'disc'),
    leaderTo(tag('받는 통', v(-1.35, 1.4, 0.85)), 'tray'),
    leaderTo(tag('위 받침', v(-0.5, 2.88, 0.85)), 'upperBlock'),
    leaderTo(tag('손잡이', v(-1.75, 2.8, 0.85)), 'handle'),
    leaderTo(tag('아래 받침', v(0.25, 0.3, 0.85)), 'lowerBlock'),
    leaderTo(tag('강물', v(-0.15, 0.9, 0.85)), 'waterLine')
  );

  // ───────── 자세: t 하나에서 매번 다시 계산(결정적) ─────────
  let rho = 0;
  let pouring = false;
  const apply = (): void => {
    const st = state443(tm);
    rho = st.rho;
    pouring = st.pouring;
    rotor.rotation.x = rho;
    place(helixDots, st.helix);
    place(fallDots, st.fall);
    place(riverDots, st.river);
    place(spoutDots, st.spout);
  };
  apply();

  return {
    group: g,
    view: { pos: [-1.55, 2.6, 5.4], target: [-0.02, 1.5, 0.25] },
    notes: () => [
      { label: '통 각', value: ((((rho / DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '나선 속 물', value: '한 바퀴에 한 칸씩 위로' },
      { label: '꼭대기', value: pouring ? '물이 쏟아지는 중' : '다음 물을 기다리는 중' },
      { label: '동력', value: '강물의 흐름' },
      { label: '손잡이', value: '통과 한 몸이라 함께 돈다. 평소에는 강물이 통을 돌린다' },
      { label: '메모', value: '물은 나선의 낮은 곳에 고인 채 있다. 통이 돌면 그 낮은 곳이 위로 옮겨 가므로 물이 흘러내리지 않고 한 바퀴에 한 칸씩 올라간다.' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    }
  };
}
