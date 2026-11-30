// 488 스크루 프로펠러 — 나사면 날개 넷이 돌며 물을 곧게 뒤로 밀고, 배는 그만큼 앞(왼쪽)으로 나아간다.
// 프로펠러 각 θ = 72°·t 하나만 시간표, 물 점·바닥 돌은 t 만의 함수(키트 k488). 설계표 docs/mm507-sheets/488.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K488, blade488, state488, tipTrail488 } from '../kit/k488';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { bronze, brass, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 x 인 원기둥(x0 ~ x1) */
function cylX(r: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 48);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 다각형(x, y)을 z0 ~ z1 로 압출(extrude 는 가운데 정렬이라 위치로 맞춘다) */
function hullMesh(pts: V2[], z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(extrude(shapeFrom(pts), z1 - z0), mat);
  m.position.z = (z0 + z1) / 2;
  m.name = name;
  return m;
}

/** 흐림 없는 옅은 유리·물 — 광택막을 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

function markArrow(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
}

export default function buildM488(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const [CX, CY, CZ] = K488.C;

  // ── 물 배경판 · 물 면 ──
  // 밑은 받침에 0.004, 뒤는 뒤판에 0.004 묻어 떠 보이지 않게
  const seaBack = mesh(boxGeo(-1.95, 1.95, 0.176, 2.045, -0.304, -0.24), paint(0x8fc6ea));
  seaBack.name = 'seaBack';
  seaBack.castShadow = false;
  const waterTop = mesh(boxGeo(0.262, 1.8, 2.035, 2.05, -0.242, 0.56), clearGlass(0x2f7fd0, 0.68));
  waterTop.name = 'waterTop';
  waterTop.castShadow = false;
  g.add(seaBack, waterTop);

  // ── 배 뒷부분(물 아래 · 물 위) ──
  const hullLower = hullMesh(
    [[-1.9, 0.5], [-0.66, 0.5], [-0.66, 1.62], [0.2, 1.86], [0.2606, 2.05], [-1.9, 2.05]],
    0.02,
    0.55,
    paint(0x9a342c),
    'hullLower'
  );
  const hullUpper = hullMesh(
    [[-1.9, 2.05], [0.2606, 2.05], [0.42, 2.55], [-1.9, 2.55]],
    0.02,
    0.55,
    paint(0x22303f),
    'hullUpper'
  );
  g.add(hullLower, hullUpper);

  // ── 배 받침 · 뒤 버팀(한 메시) ──
  const keel = mesh(
    merge([
      boxGeo(-1.75, -1.55, 0.18, 0.51, 0.15, 0.42),
      boxGeo(-1.05, -0.85, 0.18, 0.51, 0.15, 0.42),
      boxGeo(-1.5, -1.4, 2.2, 2.32, -0.3, 0.03),
      boxGeo(-1.1, -1.0, 2.2, 2.32, -0.3, 0.03)
    ]),
    wood(0x8a6a48)
  );
  keel.name = 'keelBlocks';
  g.add(keel);

  // ── 선미관 베어링 ──
  // 배 속 부분(Inner)과 배 밖으로 보이는 끝(sternTube)을 나눠 지시선이 보이는 쪽을 가리키게 한다
  for (const [nm, x0, x1] of [
    ['sternTubeInner', -0.8, -0.664],
    ['sternTube', -0.664, -0.58]
  ] as const) {
    const tubeGeo = lathe(tubeProfile(0.044, 0.095, x0, x1), 48);
    tubeGeo.rotateZ(-Math.PI / 2); // y → x
    const tb = mesh(tubeGeo, bronze());
    tb.name = nm;
    tb.position.set(0, CY, CZ);
    g.add(tb);
  }

  // ── 프로펠러 묶음 ──
  const prop = new THREE.Group();
  prop.name = 'propeller';
  prop.position.set(CX, CY, CZ);
  g.add(prop);

  const propShaftInner = mesh(cylX(0.042, -0.75, -0.238), steel());
  propShaftInner.name = 'propShaftInner';
  const propShaft = mesh(cylX(0.042, -0.238, -0.16), steel()); // 밀림 고리와 바퀴통 사이 — 밖에서 보이는 곳
  propShaft.name = 'propShaft';
  const thrustRing = mesh(cylX(0.072, -0.278, -0.238), brass());
  thrustRing.name = 'thrustRing';
  const propHub = mesh(cylX(0.078, -0.172, 0.097), darkSteel());
  propHub.name = 'propHub';
  const hubMark = mesh(boxGeo(-0.15, 0.08, 0.072, 0.084, -0.012, 0.012), paint(0xf2c230));
  hubMark.name = 'hubMark';
  hubMark.rotation.x = 45 * DEG;
  const tailShaft = mesh(merge([cylX(0.045, 0.09, 0.194), cylX(0.029, 0.19, 0.262)]), steel());
  tailShaft.name = 'tailShaft';
  const endCollar = mesh(cylX(0.044, 0.258, 0.324), steel());
  endCollar.name = 'endCollar';
  prop.add(propShaftInner, propShaft, thrustRing, propHub, hubMark, tailShaft, endCollar);

  const bladeGeo = blade488();
  for (let k = 0; k < 4; k++) {
    const b = mesh(bladeGeo, k === 0 ? paint(0xd8432f) : paint(0xd9a441, { metalness: 0.6, roughness: 0.35 }));
    b.name = `blade${k}`;
    b.rotation.x = 90 * DEG * k;
    prop.add(b);
  }

  // 날개 끝 나선 줄 넷(물 흐름 표식)
  const trailMat = glow(0xffffff, 0.8);
  trailMat.transparent = true;
  trailMat.opacity = 0.75;
  const tipTrails = mesh(merge([0, 1, 2, 3].map((k) => tipTrail488(k))), trailMat);
  tipTrails.name = 'tipTrails';
  tipTrails.castShadow = false;
  setMM(tipTrails, { kind: 'flow' });
  prop.add(tipTrails);

  // ── 물 점 96(돌지 않고 곧게 오른쪽으로) ──
  const N = 96;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.019, 12, 10), glow(0x0b3f96, 0.5), N);
  dots.name = 'waterDots';
  dots.userData.noAO = true; // 배경판에 둥근 그늘 얼룩이 지지 않게
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  g.add(dots);

  // ── 바닥 돌 다섯 ──
  const stones = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 16, 12), paint(0x5a5f66), 5);
  stones.name = 'bedStones';
  stones.frustumCulled = false;
  setMM(stones, { kind: 'flow' });
  g.add(stones);

  const mtx = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const dotScale = v3(1, 1, 1);

  // ── 화살표: 물을 미는 방향(초록) · 배가 가는 방향(빨강) ──
  const pushCone = new THREE.ConeGeometry(0.05, 0.14, 24);
  pushCone.rotateZ(-Math.PI / 2);
  pushCone.translate(1.82, 0, 0);
  const pushGeo = merge([cylX(0.018, 1.45, 1.75), pushCone]);
  pushGeo.translate(0, 1.1, 0.285);
  const pushArrow = mesh(pushGeo, glow(0x1fa35a, 0.9));
  pushArrow.name = 'pushArrow';
  pushArrow.castShadow = false;
  setMM(pushArrow, { kind: 'flow' });
  markArrow(pushArrow);
  const shipCone = new THREE.ConeGeometry(0.055, 0.14, 24);
  shipCone.rotateZ(Math.PI / 2);
  shipCone.translate(-1.67, 0, 0);
  const shipGeo = merge([cylX(0.02, -1.6, -1.15), shipCone]);
  shipGeo.translate(0.62, 1.85, 0.6); // x −1.12 ~ −0.53 (가까운 시점에서도 화면 안)
  const shipArrow = mesh(shipGeo, glow(0xd8362f, 0.85));
  shipArrow.name = 'shipArrow';
  shipArrow.castShadow = false;
  setMM(shipArrow, { kind: 'arrow' });
  markArrow(shipArrow);
  g.add(pushArrow, shipArrow);

  // 회전 화살표: +x 에서 볼 때 반시계(rotation.x +)
  const rot = rotArrow(0.15, true);
  rot.name = 'rotArrow';
  rot.rotation.y = Math.PI / 2;
  rot.position.set(0.12, CY, CZ);
  g.add(rot);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('프로펠러 날개', v3(0.75, 0.45, 0.6)), 'blade2'),
    leaderTo(tag('바퀴통', v3(-0.3, 0.42, 0.6)), 'propHub'),
    leaderTo(tag('프로펠러 축', v3(-1.02, 1.4, 0.65)), 'propShaft'),
    leaderTo(tag('선미관 베어링', v3(-1.05, 0.9, 0.65)), 'sternTube'),
    leaderTo(tag('배 뒷부분', v3(-0.75, 2.3, 0.65)), 'hullUpper'),
    leaderTo(tag('물 면', v3(1.1, 2.28, 0.4)), 'waterTop'),
    leaderTo(tag('축 끝 칼라', v3(0.55, 1.74, 0.6)), 'endCollar')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let st = state488(0);
  const apply = (): void => {
    st = state488(t);
    prop.rotation.x = st.theta;
    // 양 끝에서 서서히 커지고 작아져, 오른쪽 끝에서 왼쪽 끝으로 돌아갈 때 튀지 않는다
    st.dots.forEach((d, i) => {
      const u = d.x - CX + 0.22; // 0 ~ 피치 하나
      dotScale.setScalar(Math.max(1e-4, Math.min(1, u / 0.07, (K488.PITCH_C * 2 * Math.PI - u) / 0.22)));
      mtx.compose(d, quat, dotScale);
      dots.setMatrixAt(i, mtx);
    });
    dots.instanceMatrix.needsUpdate = true;
    st.stones.forEach((x, j) => {
      const k = Math.max(1e-4, Math.min(1, (x + 1.85) / 0.25, (1.85 - x) / 0.25));
      mtx.compose(v3(x, 0.18 + 0.028 * k, 0.66), quat, v3(1.3 * k, 0.6 * k, 0.8 * k));
      stones.setMatrixAt(j, mtx);
    });
    stones.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.5, 2.08, 3.95], target: [0.06, 1.33, 0.28] },
    notes: () => [
      { label: '돈 수', value: (t / 5).toFixed(2) + ' 바퀴' },
      { label: '한 바퀴에 나아가는 거리', value: '1.82(피치)' },
      { label: '배가 나아간 거리', value: st.advance.toFixed(2) },
      { label: '메모', value: '날개 넷은 모두 같은 왼나사의 조각이다. 축을 돌리면 나사가 너트 속을 나아가듯 배가 왼쪽으로 나아간다. 파란 물 점은 돌지 않고 곧게 뒤로만 가며 늘 두 날개 나사면의 가운데에 있다' },
      { label: '메모', value: '물은 너트처럼 단단하지 않아 실제로는 뒤로 조금 미끄러지고, 배는 피치보다 덜 나아간다. 이 그림은 미끄러짐이 없는 경우이며, 배와 함께 가며 보는 모습이다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
