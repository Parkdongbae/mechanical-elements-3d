// 471 호치키스 공기 해머 — 크랭크가 실린더만 위아래로 흔들고, 해머는 실린더 속 피스톤에 매달려 위아래 공기(용수철)에 밀려 뒤늦게 따라온다.
// 크랭크 핀 각 θ(t) 하나만 시간표, 해머 운동은 공기 압력·바닥 접촉 식의 주기 해 표(키트 k471 table471).
// 설계표 docs/mm507-sheets/471.md · 키트 kit/k471.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { setMM } from '../kit/mm';
import { K471, state471 } from '../kit/k471';
import { circlePath, extrude, lathe, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, darkSteel, ghost, glass, glow, paint, steel } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const frac = (a: number): number => a - Math.floor(a);
const clamp = (a: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, a));

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 모양을 z0~z1 깊이로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 원기둥(CylinderGeometry — 끝면이 둥근 판) */
function cylZ(r: number, z0: number, z1: number, cx: number, cy: number, seg = 40): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** 맑은 유리: clearcoat 0, 불투명도 낮게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 이웃한 같은 점 제거 */
function dedupe(pts: V2[]): V2[] {
  const out: V2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q === undefined || Math.abs(q[0] - p[0]) > 1e-9 || Math.abs(q[1] - p[1]) > 1e-9) out.push(p);
  }
  return out;
}

/** 틀 다각형(설계표 순서) */
function framePts(): V2[] {
  const pts: V2[] = [
    [0.42, 0.5],
    [0.655, 0.5],
    [0.5, 1.05],
    [0.46, 1.55],
    [0.46, 2.87],
  ];
  for (let b = 0; b <= 180; b += 7.5) pts.push([0.46 * Math.cos(b * DEG), 2.87 + 0.28 * Math.sin(b * DEG)]);
  pts.push([-0.46, 2.87], [-0.46, 1.55], [-0.5, 1.05], [-0.655, 0.5], [-0.42, 0.5], [-0.42, 0.7], [-0.23, 0.9], [-0.23, 2.87]);
  for (let b = 180; b >= 0; b -= 7.5) pts.push([0.23 * Math.cos(b * DEG), 2.87 + 0.12 * Math.sin(b * DEG)]);
  pts.push([0.23, 2.87], [0.23, 0.9], [0.42, 0.7]);
  return dedupe(pts);
}

/** 방향 화살표(중심이 원점, +y 로 뻗음). 길이 0.22 */
function dirArrow(name: string, color: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const mat = glow(color, 0.9);
  const shaft = new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12);
  shaft.translate(0, -0.04, 0);
  const head = new THREE.ConeGeometry(0.035, 0.08, 16);
  head.translate(0, 0.07, 0);
  g.add(mesh(shaft, mat), mesh(head, mat));
  setMM(g, { kind: 'arrow' });
  return g;
}

export default function buildM471(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정 설비: 밑동·틀·모루·달군 쇠·축 보스 ──
  const base = mesh(
    zExt(
      shapeFrom([
        [-1.0, 0.18],
        [1.0, 0.18],
        [0.95, 0.26],
        [0.72, 0.34],
        [0.66, 0.5],
        [-0.66, 0.5],
        [-0.72, 0.34],
        [-0.95, 0.26],
      ]),
      -0.02,
      0.42
    ),
    castIron()
  );
  base.name = 'base';
  const frame = mesh(zExt(shapeFrom(framePts()), 0.06, 0.34), paint(0x4d5a66));
  frame.name = 'frame';
  const anvil = mesh(
    zExt(
      shapeFrom([
        [-0.2, 0.5],
        [0.2, 0.5],
        [0.15, 0.694],
        [-0.15, 0.694],
      ]),
      0.06,
      0.34
    ),
    darkSteel()
  );
  anvil.name = 'anvil';
  const anvilKey = mesh(
    zExt(
      shapeFrom([
        [-0.1, 0.504],
        [0.1, 0.504],
        [0.06, 0.56],
        [-0.06, 0.56],
      ]),
      0.336,
      0.346
    ),
    brass()
  );
  anvilKey.name = 'anvilKey';
  const hotBar = mesh(boxGeo(-0.09, 0.09, 0.694, 0.734, 0.0, 0.4), glow(0xff7a1a, 0.7));
  hotBar.name = 'hotBar';
  hotBar.castShadow = false;
  const shaftBoss = mesh(cylZ(0.1, -0.3, -0.2, 0, 1.45), castIron());
  shaftBoss.name = 'shaftBoss';
  const driveShaft = mesh(cylZ(0.04, -0.295, -0.165, 0, 1.45, 24), steel());
  driveShaft.name = 'driveShaft';
  g.add(base, frame, anvil, anvilKey, hotBar, shaftBoss, driveShaft);

  // ── 크랭크 A(축 둘레 돎) ──
  const crankGroup = new THREE.Group();
  crankGroup.name = 'crankGroup';
  crankGroup.position.set(0, 1.45, 0);
  const crankDisc = mesh(cylZ(0.21, -0.17, -0.13, 0, 0, 48), paint(0xd8432f));
  crankDisc.name = 'crankDisc';
  const crankPin = mesh(cylZ(0.022, -0.135, -0.06, K471.R, 0, 20), steel());
  crankPin.name = 'crankPin';
  const crankMark = mesh(boxGeo(-0.18, -0.06, -0.012, 0.012, -0.132, -0.127), paint(0xf2b619));
  crankMark.name = 'crankMark';
  crankGroup.add(crankDisc, crankPin, crankMark);
  g.add(crankGroup);

  // ── 막대 D ──
  const rodShape = stadiumShape(0, 0, K471.L, 0, 0.032);
  rodShape.holes.push(circlePath(0, 0, 0.023), circlePath(K471.L, 0, 0.023));
  const rodD = new THREE.Group();
  rodD.name = 'rodD';
  const rodMesh = mesh(zExt(rodShape, -0.115, -0.075), paint(0x35c46a));
  rodMesh.name = 'rodDBody';
  rodD.add(rodMesh);
  g.add(rodD);

  // ── 실린더 묶음 ──
  const cyl = new THREE.Group();
  cyl.name = 'cylinderGroup';
  cyl.position.set(0, 2.3, 0.2);
  const wall = mesh(lathe(tubeProfile(0.2, 0.21, -0.3, 0.3), 56), clearGlass(0xcfe8ff, 0.07));
  wall.name = 'cylinderB';
  wall.castShadow = false;
  wall.renderOrder = 1;
  const capTopGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 56);
  capTopGeo.translate(0, 0.32, 0);
  const capTop = mesh(capTopGeo, darkSteel());
  capTop.name = 'capTop';
  const capBottom = mesh(lathe(tubeProfile(0.032, 0.22, -0.34, -0.3), 56), darkSteel());
  capBottom.name = 'capBottom';
  const shoeGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const [y0, y1] of [
      [-0.34, -0.3],
      [0.3, 0.34],
    ] as const) {
      shoeGeos.push(sx > 0 ? boxGeo(0.2, 0.228, y0, y1, -0.05, 0.05) : boxGeo(-0.228, -0.2, y0, y1, -0.05, 0.05));
    }
  }
  const shoeMat = brass();
  shoeGeos.forEach((geo, i) => {
    const s = mesh(geo, shoeMat);
    s.name = i === 0 ? 'shoes' : `shoes${i}`;
    cyl.add(s);
  });
  const lug = mesh(boxGeo(0.025, 0.095, -0.45, -0.335, -0.2, -0.145), darkSteel());
  lug.name = 'lug';
  const topPin = mesh(cylZ(0.022, -0.325, -0.15, K471.QX, -0.4, 20), steel());
  topPin.name = 'topPin';
  cyl.add(wall, capTop, capBottom, lug, topPin);

  // 구멍 e: 벽 왼쪽 앞 45°
  const holeE = new THREE.Group();
  holeE.name = 'holeE';
  holeE.position.set(-0.15, 0, 0.15);
  const nrm = v3(-Math.SQRT1_2, 0, Math.SQRT1_2);
  holeE.quaternion.setFromUnitVectors(v3(0, 0, 1), nrm);
  const holeRing = mesh(new THREE.TorusGeometry(0.03, 0.008, 12, 32), brass());
  holeRing.name = 'holeERing';
  const holeDisc = mesh(new THREE.CircleGeometry(0.026, 24), paint(0x1b1d21));
  holeDisc.name = 'holeEDisc';
  holeDisc.position.z = -0.002;
  holeDisc.castShadow = false;
  holeE.add(holeRing, holeDisc);
  cyl.add(holeE);

  // 공기 둘(고리 기둥, 길이만 바뀜): 단위 높이 0~1 을 y 로 늘림
  const airGeo = lathe(tubeProfile(0.032, 0.196, 0, 1), 48);
  const airUp = mesh(airGeo, ghost(0x8fd4ff, 0.25));
  airUp.name = 'airUp';
  const airDown = mesh(airGeo, ghost(0x8fd4ff, 0.25));
  airDown.name = 'airDown';
  for (const a of [airUp, airDown]) {
    a.castShadow = false;
    a.receiveShadow = false;
    a.renderOrder = 2;
    setMM(a, { kind: 'flow', what: 'air' });
  }
  cyl.add(airUp, airDown);

  // 공기 점
  const dotGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const dotMat = glow(0xffe680, 0.6);
  const mkDots = (name: string, n: number): { grp: THREE.Group; dots: THREE.Mesh[] } => {
    const grp = new THREE.Group();
    grp.name = name;
    const dots: THREE.Mesh[] = [];
    for (let j = 0; j < n; j++) {
      const d = mesh(dotGeo, dotMat);
      d.castShadow = false;
      d.name = `${name}${j}`;
      grp.add(d);
      dots.push(d);
    }
    setMM(grp, { kind: 'flow', what: 'air' });
    return { grp, dots };
  };
  const up = mkDots('airDotsUp', 12);
  const down = mkDots('airDotsDown', 12);
  const hole = mkDots('holeDots', 4);
  cyl.add(up.grp, down.grp, hole.grp);
  // 이름표 지시선이 닿는 공기 알갱이 하나씩(공기 몸체는 flow·반투명이라 대상이 못 됨) — 방 한가운데를 따라다닌다
  const airMark = (name: string): THREE.Mesh => {
    const m = mesh(dotGeo, dotMat);
    m.name = name;
    m.castShadow = false;
    cyl.add(m);
    return m;
  };
  const airMarkUp = airMark('airMarkUp');
  const airMarkDown = airMark('airMarkDown');
  g.add(cyl);

  // ── 해머 묶음 ──
  const ham = new THREE.Group();
  ham.name = 'hammerGroup';
  ham.position.set(0, 2.1, 0.2);
  const pistonMat = paint(0x2468c9);
  const piston = mesh(new THREE.CylinderGeometry(0.198, 0.198, 0.06, 56), pistonMat);
  piston.name = 'piston';
  const rodMat = steel();
  const pistonRod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.69, 24), rodMat);
  pistonRod.name = 'pistonRod';
  pistonRod.position.y = -0.365;
  // 해머 몸은 가운데를 창으로 낸 단면 — 뒤의 크랭크 A·막대 D 가 실린더를 흔드는 것이 보이게(창에는 맑은 유리)
  const ramShape = shapeFrom([
    [-0.225, -0.7],
    [0.225, -0.7],
    [0.225, -1.1],
    [0.06, -1.1],
    [0.09, -1.04],
    [-0.09, -1.04],
    [-0.06, -1.1],
    [-0.225, -1.1],
  ]);
  const ramWindow: V2[] = [
    [-0.195, -0.735],
    [0.195, -0.735],
    [0.195, -1.0],
    [-0.195, -1.0],
  ];
  ramShape.holes.push(new THREE.Path([...ramWindow].reverse().map(([x, y]) => new THREE.Vector2(x, y))));
  const ram = mesh(zExt(ramShape, -0.13, 0.13), paint(0x2468c9));
  ram.name = 'ram';
  const ramGlass = mesh(zExt(shapeFrom(ramWindow), 0.11, 0.12), clearGlass(0x9cc8ff, 0.12));
  ramGlass.name = 'ramGlass';
  ramGlass.castShadow = false;
  const hammerHead = mesh(
    zExt(
      shapeFrom([
        [-0.17, -1.1],
        [-0.06, -1.1],
        [-0.09, -1.04],
        [0.09, -1.04],
        [0.06, -1.1],
        [0.17, -1.1],
        [0.13, -1.26],
        [-0.13, -1.26],
      ]),
      -0.135,
      0.135
    ),
    paint(0xb9c3cc)
  );
  hammerHead.name = 'hammerHead';
  ham.add(piston, pistonRod, ram, ramGlass, hammerHead);
  g.add(ham);

  // ── 타격 빛 여섯(표시용) ──
  const sparkGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const sparkMat = glow(0xffd54a, 1);
  const sparkGrp = new THREE.Group();
  sparkGrp.name = 'spark';
  const sparks: THREE.Mesh[] = [];
  for (let j = 0; j < 6; j++) {
    const s = mesh(sparkGeo, sparkMat);
    s.castShadow = false;
    s.visible = false;
    s.name = `spark${j}`;
    sparkGrp.add(s);
    sparks.push(s);
  }
  setMM(sparkGrp, { kind: 'flow', what: 'spark' });
  g.add(sparkGrp);

  // ── 화살표 셋 ──
  const rot = rotArrow(0.3, false);
  rot.name = 'rotArrow';
  rot.position.set(0, 1.45, 0.42);
  const arrowCyl = dirArrow('arrowCyl', 0x2f7fd8);
  const arrowHam = dirArrow('arrowHam', 0xd8362f);
  arrowCyl.position.set(0.62, 2.3, 0.42);
  arrowHam.position.set(-0.62, 1.2, 0.42);
  g.add(rot, arrowCyl, arrowHam);

  // ── 이름표 열한 장(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('A 크랭크', v3(1.2, 1.38, 0.5)), 'crankPin'),
    leaderTo(tag('B 실린더', v3(-1.2, 2.75, 0.5)), 'capTop'),
    leaderTo(tag('C 해머 머리', v3(-1.35, 1.05, 0.5)), 'hammerHead'),
    leaderTo(tag('D 연결 막대', v3(1.35, 1.8, 0.5)), 'rodD'),
    leaderTo(tag('e 공기 구멍', v3(-1.35, 2.25, 0.5)), 'holeE'),
    leaderTo(tag('피스톤', v3(1.1, 2.56, 0.5)), 'piston'),
    leaderTo(tag('위 공기', v3(1.15, 2.92, 0.5)), airMarkUp),
    leaderTo(tag('아래 공기', v3(1.2, 2.2, 0.5)), airMarkDown),
    leaderTo(tag('해머 몸', v3(-1.2, 1.62, 0.5)), 'ram'),
    leaderTo(tag('모루', v3(1.25, 0.75, 0.5)), 'anvil'),
    leaderTo(tag('틀', v3(-1.35, 0.65, 0.5)), 'frame')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  const cA = new THREE.Color(0x8fd4ff); // 안 눌린 공기 = 옅은 하늘빛
  const cB = new THREE.Color(0xe8590c);
  const tmpC = new THREE.Color();
  let cur = state471(0);

  const paintAir = (m: THREE.Mesh, p: number): void => {
    const f = clamp((p - 1) / 4, 0, 1);
    const mat = m.material as THREE.MeshStandardMaterial;
    tmpC.copy(cA).lerp(cB, f);
    mat.color.copy(tmpC);
    mat.opacity = 0.25 + 0.6 * f;
  };

  const apply = (): void => {
    const st = state471(t);
    cur = st;
    const { s } = st;
    crankGroup.rotation.z = st.theta;
    rodD.position.set(st.P[0], st.P[1], 0);
    rodD.rotation.z = st.rho;
    cyl.position.y = st.Yc;
    ham.position.y = st.Yp;

    // 공기 기둥
    const y0u = s + 0.03;
    airUp.position.y = y0u;
    airUp.scale.y = Math.max(0.298 - y0u, 0.001);
    airDown.position.y = -0.298;
    airDown.scale.y = Math.max(s - 0.03 + 0.298, 0.001);
    paintAir(airUp, st.pUp);
    paintAir(airDown, st.pDown);

    airMarkUp.position.set(0.12, (y0u + 0.298) / 2, 0.13);
    airMarkDown.position.set(0.12, (s - 0.03 - 0.298) / 2, 0.13);

    // 공기 점
    for (let j = 0; j < 12; j++) {
      const fj = frac(0.5 + 0.618 * j) * 0.86 + 0.07;
      const phi = 137.5 * DEG * j;
      const rj = 0.06 + 0.1 * frac(0.37 * j);
      up.dots[j]!.position.set(rj * Math.sin(phi), s + 0.03 + fj * (0.27 - s), Math.abs(rj * Math.cos(phi)));
      down.dots[j]!.position.set(rj * Math.sin(phi), -0.3 + fj * (0.27 + s), Math.abs(rj * Math.cos(phi)));
    }

    // 드나드는 공기 점
    const show = Math.abs(s) > 0.04;
    const sigma = s >= 0 ? 1 : -1;
    const sdot = st.vp - st.vc;
    const incoming = sdot * sigma > 0;
    for (let k = 0; k < 4; k++) {
      const d = hole.dots[k]!;
      d.visible = show;
      if (!show) continue;
      const f0 = frac(k / 4 + 1.2 * t);
      const f = incoming ? f0 : 1 - f0;
      const outer: [number, number, number] = [-0.26, 0, 0.26];
      const mid: [number, number, number] = [-0.15, 0, 0.15];
      const inner: [number, number, number] = [-0.05, -0.08 * sigma, 0.1];
      const [a, b, u] = f < 0.5 ? [outer, mid, f * 2] : [mid, inner, (f - 0.5) * 2];
      d.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
    }

    // 타격 빛
    const tau = st.hitTau;
    const on = tau >= 0 && tau <= 0.25;
    for (let j = 0; j < 6; j++) {
      const sp = sparks[j]!;
      sp.visible = on;
      if (!on) continue;
      const m3 = j % 3;
      const sg = j % 2 === 0 ? 1 : -1;
      sp.position.set(sg * (0.1 + 0.9 * tau * (1 + 0.3 * m3)), 0.75 + 0.5 * tau * m3 - 1.2 * tau * tau, 0.36);
      sp.scale.setScalar(Math.max(1 - tau / 0.25, 0.01));
    }

    // 화살표(빠르기 부호대로)
    const sgn = (v: number): number => (v > 0.03 ? 1 : v < -0.03 ? -1 : 0);
    const sc = sgn(st.vc);
    arrowCyl.visible = sc !== 0;
    arrowCyl.rotation.z = sc < 0 ? Math.PI : 0;
    arrowCyl.position.y = st.Yc;
    const sh = sgn(st.vp);
    arrowHam.visible = sh !== 0;
    arrowHam.rotation.z = sh < 0 ? Math.PI : 0;
    arrowHam.position.y = st.Yp - 0.9;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.75, 5.0], target: [0, 1.64, 0.1] },
    notes: () => {
      const tau = cur.hitTau;
      const hamTxt = tau >= 0 && tau <= 0.15 ? '타격!' : cur.vp > 0.03 ? '들려 올라감' : cur.vp < -0.03 ? '내려침' : '방향이 바뀜';
      const cylTxt = cur.vc > 0.03 ? '올라감' : cur.vc < -0.03 ? '내려감' : '방향이 바뀜';
      return [
        { label: '크랭크', value: mod(120 * t, 360).toFixed(0) + '° (하사점은 180°)' },
        { label: '실린더', value: cylTxt },
        { label: '위 공기 압력', value: '대기압 × ' + cur.pUp.toFixed(1) },
        { label: '아래 공기 압력', value: '대기압 × ' + cur.pDown.toFixed(1) },
        { label: '해머', value: hamTxt },
        {
          label: '메모',
          value:
            '크랭크는 실린더만 흔든다. 피스톤이 구멍 e 를 지나면 그쪽 공기가 갇혀 용수철처럼 눌리고, 반대쪽 방에는 e 로 새 공기가 든다. 해머는 공기에 밀려 뒤늦게 따라가므로 실린더가 맨 아래를 지난 다음에 내리친다',
        },
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}

