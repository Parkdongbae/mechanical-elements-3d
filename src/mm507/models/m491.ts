// 491 캡스턴(닻 감는 기계) — 머리 구멍에 꽂은 막대로 통을 돌리면 줄이 감겨 닻이 올라오고,
// 손을 놓으면 닻 무게에 조금 되돌아가다 걸쇠가 둥근 톱니의 곧은 면에 걸려 멈춘다. 마지막에 걸쇠를 젖혀 줄을 풀어 내린다.
// 설계표 docs/mm507-sheets/491.md · 키트 kit/k491.ts. 모든 자세는 시간 t 만의 함수(state491).
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { Rope } from '../kit/rope';
import { setMM } from '../kit/mm';
import { K491, anchor491, crown491, pawl491, ropePath491, sheave491, state491 } from '../kit/k491';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 원기둥 (x, y 가운데, z0 ~ z1) */
function zCyl(r: number, x: number, y: number, z0: number, z1: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 물속 부품을 물보다 나중에 반투명으로 한 번 더 그려 제 색이 살게(본 메시는 불투명 그대로, 물빛은 조금 남음) */
function softInWater(root: THREE.Object3D, opacity: number): void {
  const found: THREE.Mesh[] = [];
  root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh === true) found.push(c as THREE.Mesh);
  });
  for (const m of found) {
    const over = (m.material as THREE.Material).clone();
    over.transparent = true;
    over.opacity = opacity;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

export default function buildM491(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  let t = 0;

  const { X, Z } = K491;
  const onAxis = <T extends THREE.Object3D>(o: T): T => {
    o.position.set(X, 0, Z);
    return o;
  };

  // ── 갑판 · 널 줄 ──
  g.add(named(mesh(boxGeo(-1.45, 0.62, 0.18, 0.85, -0.25, 0.75), wood(0x9b7448)), 'deck'));
  const lines = merge([0.35, 0.52, 0.69].map((y) => boxGeo(-1.44, 0.61, y - 0.005, y + 0.005, 0.748, 0.753)));
  g.add(named(mesh(lines, paint(0x5a4028)), 'deckLines'));

  // ── 톱니 받침 · 둥근 톱니 · 가운데 축 · 받침 고리 ──
  const baseGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.93 - 0.848, 72);
  baseGeo.translate(0, (0.93 + 0.848) / 2, 0);
  g.add(onAxis(named(mesh(baseGeo, paint(0x39424e)), 'ratchetBase')));
  g.add(crown491());
  const spindleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.88 - 0.9, 32);
  spindleGeo.translate(0, (1.88 + 0.9) / 2, 0);
  g.add(onAxis(named(mesh(spindleGeo, steel()), 'spindle')));
  g.add(onAxis(named(mesh(lathe(tubeProfile(0.051, 0.12, 0.928, 0.94), 48), brass()), 'thrustWasher')));

  // ── 몸통 묶음 ──
  const cap = new THREE.Group();
  cap.name = 'capstanGroup';
  cap.position.set(X, 0, Z);
  g.add(cap);

  const bodyProfile: V2[] = [
    [0.051, 0.94],
    [0.26, 0.94],
    [0.26, 1.18],
    [0.225, 1.24],
    [0.195, 1.31],
    [0.175, 1.38],
    [0.16, 1.46],
    [0.16, 1.772],
    [0.17, 1.815],
    [0.19, 1.855],
    [0.22, 1.89],
    [0.24, 1.9],
    [0.24, 2.02],
    [0.2, 2.055],
    [0.12, 2.08],
    [0, 2.09],
    [0, 1.91],
    [0.051, 1.91],
    [0.051, 0.94]
  ];
  cap.add(named(mesh(lathe(bodyProfile, 72), paint(0x2f8573)), 'body')); // 갈색 갑판·뒤판과 구별되게 청록 칠
  cap.add(named(mesh(lathe(tubeProfile(0.258, 0.266, 1.135, 1.165), 72), darkSteel()), 'bands'));

  // 막대 구멍 열 — 반지름 가운데 0.238, y 1.965, 방위각 30°·k(90°·270° 는 막대 자리)
  const holeGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 12; k++) {
    if (k === 3 || k === 9) continue;
    const b = new THREE.BoxGeometry(0.035, 0.035, 0.012);
    b.translate(0, 1.965, 0.238);
    b.rotateY(k * 30 * DEG);
    holeGeos.push(b);
  }
  cap.add(named(mesh(merge(holeGeos), paint(0x1c1c1c)), 'holes'));

  const barMat = (): THREE.Material => wood(0xe3c58a);
  cap.add(named(mesh(boxGeo(-0.52, -0.18, 1.947, 1.983, -0.018, 0.018), barMat()), 'barL'));
  cap.add(named(mesh(boxGeo(0.18, 0.52, 1.947, 1.983, -0.018, 0.018), barMat()), 'barR'));
  const marks = merge([
    boxGeo(-0.5, -0.46, 1.944, 1.986, -0.021, 0.021),
    boxGeo(0.46, 0.5, 1.944, 1.986, -0.021, 0.021)
  ]);
  cap.add(named(mesh(marks, paint(0xf2b619)), 'barMarks'));

  // 걸쇠 핀(몸통에 박힘) + 머리, 멈춤 핀, 줄 고정쇠
  const pinGeo = merge([zCyl(0.014, 0, K491.PIN_Y, 0.24, 0.33), zCyl(0.022, 0, K491.PIN_Y, 0.319, 0.334, 32)]);
  cap.add(named(mesh(pinGeo, darkSteel()), 'pawlPin'));
  cap.add(named(mesh(zCyl(0.01, -0.0418, 1.1405, 0.24, 0.322, 16), paint(0x2f6fb0)), 'stopPin'));
  // 고정쇠: 반지름 0.153 ~ 0.201 — 통 허리(0.16)에 0.007 박혀 떠 있지 않다
  const clampGeo = new THREE.BoxGeometry(0.05, 0.045, 0.048);
  clampGeo.translate(0, K491.ROPE_Y0, 0.177);
  clampGeo.rotateY(-K491.A0 * DEG);
  cap.add(named(mesh(clampGeo, darkSteel()), 'ropeClamp'));

  const pawl = pawl491();
  pawl.position.set(0, K491.PIN_Y, K491.PAWL_R);
  cap.add(pawl);

  // ── 줄 ──
  const rope = new Rope(0.018);
  rope.group.name = 'rope';
  g.add(rope.group);
  let ropeTinted = false;

  // ── 도르래 · 받침쇠 · 도르래 핀 ──
  const sheave = sheave491();
  sheave.position.set(0.8, 1.37, 0.453);
  g.add(sheave);
  const bracketPoly: V2[] = [
    [0.38, 0.85],
    [0.6, 0.85],
    [0.86, 1.33],
    [0.85, 1.42],
    [0.76, 1.42],
    [0.7, 1.32],
    [0.5, 1.02],
    [0.38, 0.98]
  ];
  const plate = (z0: number, z1: number): THREE.BufferGeometry => {
    const s = shapeFrom(bracketPoly);
    const h = new THREE.Path();
    h.absarc(0.8, 1.37, 0.02, 0, Math.PI * 2, true);
    s.holes.push(h);
    const e = extrude(s, z1 - z0, 0, 24);
    e.translate(0, 0, (z0 + z1) / 2);
    return e;
  };
  g.add(named(mesh(merge([plate(0.383, 0.403), plate(0.503, 0.523)]), castIron()), 'bracket'));
  g.add(named(mesh(zCyl(0.02, 0.8, 1.37, 0.376, 0.53, 24), steel()), 'sheavePin'));

  // ── 닻 ──
  const anchor = anchor491();
  anchor.position.set(0.93, K491.YA0, 0.453);
  g.add(anchor);

  // ── 바닷물(움직이지 않는 배경, 반투명 판 셋) ──
  const front = new THREE.PlaneGeometry(0.91, 0.54);
  front.translate((0.64 + 1.55) / 2, (0.18 + 0.72) / 2, 0.7);
  const right = new THREE.PlaneGeometry(0.55, 0.54);
  right.rotateY(Math.PI / 2);
  right.translate(1.55, (0.18 + 0.72) / 2, (0.15 + 0.7) / 2);
  const top = new THREE.PlaneGeometry(0.91, 0.55);
  top.rotateX(-Math.PI / 2);
  top.translate((0.64 + 1.55) / 2, 0.72, (0.15 + 0.7) / 2);
  // 뒤·바닥은 불투명한 연파랑(갈색 뒤판이 비쳐 보랏빛이 되지 않게), 앞·옆·윗면은 맑은 물
  const seaBack = named(
    mesh(merge([boxGeo(0.615, 1.55, 0.178, 0.718, 0.14, 0.15), boxGeo(0.615, 1.55, 0.178, 0.186, 0.15, 0.69), boxGeo(1.532, 1.544, 0.18, 0.715, 0.145, 0.685)]), paint(0x8fc6ea)),
    'seaBack'
  );
  // 수면 테두리 선(이름표 지시선 대상) — 왼쪽 끝이 갑판에 0.005 묻힘
  const seaEdge = named(
    mesh(
      merge([
        boxGeo(0.615, 1.558, 0.712, 0.728, 0.692, 0.708),
        boxGeo(1.542, 1.558, 0.712, 0.728, 0.141, 0.7),
        boxGeo(0.615, 1.55, 0.712, 0.728, 0.142, 0.158)
      ]),
      paint(0x2f7fd0)
    ),
    'seaEdge'
  );
  g.add(seaBack, seaEdge);
  const seaMat = glass(0x3f9fe6, 0.3);
  seaMat.clearcoat = 0;
  seaMat.roughness = 0.9;
  seaMat.depthWrite = false;
  seaMat.side = THREE.DoubleSide;
  const sea = named(mesh(merge([front, right, top]), seaMat), 'sea');
  setMM(sea, { kind: 'flow' }); // 물 몸체 — 닻이 잠기는 곳이라 박힘·지시선 검사에서 뺀다(움직이는 흐름 표식은 없음)
  sea.renderOrder = 2;
  g.add(sea);
  softInWater(anchor, 0.6);

  // ── 회전 화살표(감는 동안만) · 되돌리는 힘 화살표(놓았을 때만) ──
  const spin = rotArrow(0.3, false);
  spin.position.set(X, 2.16, Z);
  spin.rotation.x = -Math.PI / 2;
  spin.rotation.z = -150 * DEG; // 화살촉을 앞쪽(보는 사람 쪽)에 두어 앞면이 왼쪽으로 가는 것이 바로 보이게
  g.add(spin);

  const loadArrow = new THREE.Group();
  loadArrow.name = 'loadArrow';
  const arrowMat = glow(0xd8432f, 0.7);
  const shaft = mesh(zRotRod(0.012, 0.1, 0.3), arrowMat);
  const head = mesh(new THREE.ConeGeometry(0.035, 0.08, 20), arrowMat);
  head.rotation.z = -Math.PI / 2;
  head.position.set(0.32, 0, 0);
  loadArrow.add(shaft, head);
  loadArrow.position.set(0, 1.6, 0.5);
  loadArrow.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(loadArrow, { kind: 'arrow' });
  g.add(loadArrow);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('캡스턴 통', v(-1.25, 1.34, 0.3)), 'body'),
    leaderTo(tag('지렛대 막대', v(-1.2, 2.28, 0.3)), 'barL'),
    leaderTo(tag('막대 구멍', v(0.1, 2.25, 0.3)), 'holes'),
    leaderTo(tag('감긴 줄', v(-1.15, 1.66, 0.3)), 'rope'),
    leaderTo(tag('걸쇠', v(-1.25, 1.04, 0.6)), 'pawl'),
    leaderTo(tag('둥근 톱니', v(-0.95, 0.66, 0.85)), 'ratchetRing'),
    leaderTo(tag('도르래', v(1.3, 1.58, 0.45)), 'sheave'),
    leaderTo(tag('닻', v(1.42, 1.1, 0.5)), 'anchor'),
    leaderTo(tag('멈춤 핀', v(0.08, 0.66, 0.85)), 'stopPin'),
    leaderTo(tag('바닷물', v(1.36, 0.4, 0.75)), 'seaEdge')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let st = state491(0);
  const apply = (): void => {
    st = state491(t);
    cap.rotation.y = st.alpha * DEG;
    pawl.rotation.z = -st.beta * DEG;
    sheave.rotation.z = (K491.A0 - st.alpha) * DEG * (K491.ROPE_R / 0.13);
    anchor.position.y = st.ya;
    rope.setPath(ropePath491(st.alpha, st.ya));
    if (!ropeTinted) {
      ropeTinted = true;
      rope.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh === true) (m.material as THREE.MeshStandardMaterial).color.set(0xeadcb0);
      });
    }
    spin.visible = st.seg === 'pull';
    loadArrow.visible = st.seg === 'slip' || st.seg === 'hold';
  };
  apply();

  const nowText = (): string => {
    switch (st.seg) {
      case 'pull':
        return '막대를 밀어 닻을 감아올림';
      case 'slip':
        return '손을 놓자 닻이 통을 되돌림';
      case 'hold':
        return '걸쇠가 톱니에 걸려 버팀';
      case 'push':
        return '조금 더 밀어 걸쇠를 헐겁게 함';
      case 'unwind':
        return '걸쇠를 젖힌 채 줄을 풀어 닻을 내림';
      default:
        return '손으로 걸쇠를 움직임';
    }
  };

  return {
    group: g,
    view: { pos: [0.28, 2.3, 4.1], target: [0.06, 1.2, 0.2] },
    notes: () => [
      { label: '지금', value: nowText() },
      { label: '닻이 올라온 높이', value: (st.ya - K491.YA0).toFixed(2) },
      { label: '막대의 이득', value: '≈ ' + (0.48 / K491.ROPE_R).toFixed(1) + ' 배(막대를 쥔 곳 0.48 ÷ 줄 0.178)' },
      { label: '메모', value: '걸쇠는 비탈을 타고 넘어가지만 곧은 면은 못 넘는다. 그래서 감는 쪽으로만 돈다' },
      { label: '메모', value: '도르래·닻·바닷물·멈춤 핀은 판화에 없는 보충. 막대는 판화보다 짧게 그렸다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}

/** x 축 방향 막대(x0 ~ x1, 반지름 r) */
function zRotRod(r: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 12);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
