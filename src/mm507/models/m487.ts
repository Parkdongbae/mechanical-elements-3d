// 487 보통의 외륜 — 팔 여덟에 지름 방향 날개판 여덟이 파낸 자리에 앉은 외륜이 반시계로 돌아
// 물을 뒤(오른쪽)로 밀고, 그 반작용으로 배가 앞(왼쪽)으로 나아간다.
// 화면은 배와 함께 가며 보는 눈 — 물 점·바닥 돌이 뒤로 흐른다.
// 바퀴 각 θ = 45°·t 하나만 시간표, 물 점·물방울·돌은 t 만의 식. 설계표 docs/mm507-sheets/487.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { circlePath, extrude, merge, mesh, shapeFrom, TAU } from '../../models/parts/geom';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);

/** 상자(x0~x1, y0~y1, z0~z1) */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 원기둥(z0 ~ z1) */
function cylZ(r: number, z0: number, z1: number, seg = 64): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 x 인 원기둥(x0 ~ x1) */
function cylX(r: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 24);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** +x 또는 −x 끝을 향한 원뿔(xTip = 끝 x) */
function coneX(r: number, h: number, xTip: number): THREE.BufferGeometry {
  const c = new THREE.ConeGeometry(r, h, 24);
  c.rotateZ(xTip > 0 ? -Math.PI / 2 : Math.PI / 2);
  c.translate(xTip - Math.sign(xTip) * (h / 2), 0, 0);
  return c;
}

/** 화살표 겉모습 — layer 1, noAO(이름표·강조 토글 대상) */
function markArrow(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
}

/** 맑은 물 — 흰 광택 없이 색만(m466 과 같은 방식) */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·점을 물보다 나중에 한 번 더 그린다 — 본 메시는 불투명 그대로 두고 같은 모양 Over 를 더함(점은 본 메시를 나중에) */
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
    if (/dot/i.test(m.name)) {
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

/** 물 점 X(u):바퀴 앞 0.45 → 날개판에서 가속 → 바퀴 뒤 0.78 (설계표 동작 2) */
function waterX(u: number): number {
  if (u < 2.8889) return -1.9 + 0.45 * u;
  if (u < 4.8891) return -0.6 + 1.636364 * (Math.exp(0.275 * (u - 2.8889)) - 1);
  return 0.6 + 0.78 * (u - 4.8891);
}

interface St487 {
  theta: number;
  dots: THREE.Vector3[]; // 물 점 70
  splash: THREE.Vector3[]; // 물방울 8
  splashOn: boolean[];
  stones: number[]; // 바닥 돌 x 5
}

/** state487(t) — 결정적. 강체는 wheel 자세 하나, 물 점·물방울·돌은 모두 t 의 식 */
function state487(t: number): St487 {
  const theta = 45 * DEG * t;
  const dots: THREE.Vector3[] = [];
  // 밀리는 줄 세 개(y 0.64·0.76·0.88) — 바퀴를 지나며 0.45 → 0.78 로 빨라짐
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < 14; j++) {
      const u = 6.5557 * frac(j / 14 + k / 42 + t / 6.5557);
      dots.push(v3(waterX(u), 0.64 + 0.12 * k, 0.69));
    }
  }
  // 깊은 물 두 줄(y 0.34·0.46) — 바퀴가 닿지 않아 늘 0.45
  for (let k = 3; k < 5; k++) {
    for (let j = 0; j < 14; j++) {
      dots.push(v3(-1.9 + 3.8 * frac(j / 14 + k / 70 + (0.45 * t) / 3.8), 0.34 + 0.12 * (k - 3), 0.69));
    }
  }
  // 튀는 물방울 8 — 날개판 끝이 물 면을 떠날 때(1 초에 한 번)
  const splash: THREE.Vector3[] = [];
  const splashOn: boolean[] = [];
  const tau = frac(t - 0.0709);
  for (let i = 0; i < 8; i++) {
    const psi = (34 + 4 * i) * DEG;
    const v = 0.62 + 0.05 * ((3 * i) % 8);
    const x = 0.9615 + v * Math.cos(psi) * tau;
    const y = 1.0 + v * Math.sin(psi) * tau - 0.8 * tau * tau;
    splash.push(v3(x, y, 0.08 + 0.055 * i));
    splashOn.push(y > 1.0);
  }
  // 바닥 돌 다섯 — 물과 같은 빠르기 0.45 로 뒤로
  const stones: number[] = [];
  for (let j = 0; j < 5; j++) stones.push(-1.85 + 3.7 * frac(j / 5 + (0.45 * t) / 3.7));
  return { theta, dots, splash, splashOn, stones };
}

export default function buildM487(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 배 옆면(뒤판에 붙음, 왼쪽이 뱃머리) + 난간 띠 ──
  const hull = mesh(
    extrude(
      shapeFrom([
        [-1.9, 1.62],
        [-1.62, 0.45],
        [1.55, 0.45],
        [1.8, 1.62]
      ]),
      0.16
    ),
    paint(0x2e7d5b) // 초록 — 파란 물에 비쳐도 보랏빛이 되지 않게
  );
  hull.name = 'hull';
  hull.position.z = -0.22; // z −0.30 ~ −0.14
  const hullStripe = mesh(boxGeo(-1.88, 1.78, 1.54, 1.6, -0.145, -0.125), paint(0xe8d9b0));
  hullStripe.name = 'hullStripe';
  g.add(hull, hullStripe);

  // ── 축받이(뒤판·배 옆면 앞) + 받침판(배 위 끝보다 높아 보조) ──
  const bearing = mesh(cylZ(0.22, -0.3, -0.09), castIron());
  bearing.name = 'bearing';
  bearing.position.set(0, 1.86, 0);
  // 받침판: 배 위쪽은 뒤판까지 두껍게(축받이 자리에 구멍), 배 앞쪽은 배 앞면에 붙은 얇은 판
  const plateShape = shapeFrom([
    [-0.3, 1.618],
    [0.3, 1.618],
    [0.3, 2.12],
    [-0.3, 2.12]
  ]);
  plateShape.holes.push(circlePath(0, 1.86, 0.2185));
  const plateTop = extrude(plateShape, 0.18);
  plateTop.translate(0, 0, -0.21); // z −0.30 ~ −0.12
  const bearingPlate = mesh(merge([plateTop, boxGeo(-0.3, 0.3, 1.4, 1.618, -0.142, -0.12)]), castIron());
  bearingPlate.name = 'bearingPlate';
  g.add(bearing, bearingPlate);

  // ── 외륜(한 몸, 위치 (0, 1.86, 0), rotation.z = θ) ──
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  wheel.position.set(0, 1.86, 0);
  g.add(wheel);

  const shaft = mesh(cylZ(0.143, -0.28, 0.68), steel());
  shaft.name = 'shaft';
  const shaftMark = mesh(boxGeo(-0.11, 0.11, -0.015, 0.015, 0.678, 0.688), paint(0xd8261c));
  shaftMark.name = 'shaftMark';
  const hub = mesh(cylZ(0.286, -0.07, 0.61), darkSteel());
  hub.name = 'hub';
  const thrustRing = mesh(cylZ(0.18, -0.088, -0.068), brass());
  thrustRing.name = 'thrustRing';
  wheel.add(shaft, shaftMark, hub, thrustRing);

  // 팔 앞뒤 여덟씩(각각 한 메시) — 바깥쪽은 반시계 쪽(+y) 반을 파낸 자리(판화와 같음)
  const armShape = shapeFrom([
    [0.27, -0.0625],
    [1.105, -0.0625],
    [1.105, 0],
    [0.7, 0],
    [0.7, 0.0625],
    [0.27, 0.0625]
  ]);
  const armsGeo = (zMid: number): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const a = extrude(armShape, 0.08);
      a.translate(0, 0, zMid);
      a.rotateZ(45 * DEG * k);
      parts.push(a);
    }
    return merge(parts);
  };
  const armsFront = mesh(armsGeo(0.5), wood(0xb98a52)); // z 0.46 ~ 0.54
  armsFront.name = 'armsFront';
  const armsBack = mesh(armsGeo(0.04), wood(0xb98a52)); // z 0.00 ~ 0.08
  armsBack.name = 'armsBack';
  wheel.add(armsFront, armsBack);

  // 날개판 여덟 — 파낸 자리의 팔 면·안쪽 턱에 0.002 씩 묻힘, float0 만 빨강
  const floatGeo = boxGeo(0.698, 1.29, -0.002, 0.066, 0.01, 0.53);
  for (let k = 0; k < 8; k++) {
    const f = mesh(floatGeo, k === 0 ? paint(0xd8432f) : paint(0xf2a52a));
    f.name = `float${k}`;
    f.rotation.z = 45 * DEG * k;
    wheel.add(f);
  }

  // 둘레 테 앞뒤(원 r 1.02, 구멍 r 0.89)
  const rimShape = new THREE.Shape();
  rimShape.absarc(0, 0, 1.02, 0, TAU, false);
  rimShape.closePath();
  rimShape.holes.push(circlePath(0, 0, 0.89));
  const rimGeo = (zMid: number): THREE.BufferGeometry => {
    const r = extrude(rimShape, 0.05, 0, 64);
    r.translate(0, 0, zMid);
    return r;
  };
  const rimFront = mesh(rimGeo(0.561), castIron()); // z 0.536 ~ 0.586
  rimFront.name = 'rimFront';
  const rimBack = mesh(rimGeo(-0.021), castIron()); // z −0.046 ~ 0.004
  rimBack.name = 'rimBack';
  wheel.add(rimFront, rimBack);

  // ── 물(고정) ──
  const waterBody = mesh(boxGeo(-1.95, 1.95, 0.185, 0.998, -0.299, 0.775), clearGlass(0x2f8fe0, 0.5));
  waterBody.name = 'waterBody';
  waterBody.castShadow = false;
  setMM(waterBody, { kind: 'flow' }); // 표시용 물 몸체 — 잠기는 날개판·팔과 겹쳐 보이는 것이 정상(m449·m461 과 같은 방식)
  // 물 면 테두리: 앞쪽 줄 + 양옆 줄(뒤판까지 이어져 붙음)
  const waterLine = mesh(
    merge([
      boxGeo(-1.95, 1.95, 0.99, 1.006, 0.77, 0.784),
      boxGeo(-1.956, -1.944, 0.99, 1.006, -0.302, 0.784),
      boxGeo(1.944, 1.956, 0.99, 1.006, -0.302, 0.784)
    ]),
    paint(0x1f6fd0)
  );
  waterLine.name = 'waterLine';
  waterLine.castShadow = false;
  g.add(waterBody, waterLine);

  // ── 물 점 70 · 튀는 물방울 8 · 바닥 돌 5(모두 flow 표식) ──
  const dropMat = glow(0xeaf8ff, 0.8);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 12, 10), dropMat, 70);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.userData.noAO = true;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  const splashDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 10), dropMat, 8);
  splashDots.name = 'splashDots';
  splashDots.castShadow = false;
  splashDots.userData.noAO = true;
  splashDots.frustumCulled = false;
  setMM(splashDots, { kind: 'flow' });
  const bedStones = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 16, 12), paint(0x5a5f66), 5);
  bedStones.name = 'bedStones';
  bedStones.frustumCulled = false;
  setMM(bedStones, { kind: 'flow' });
  g.add(dots, splashDots, bedStones);

  // ── 화살표: 물을 미는 방향(초록) · 배가 가는 방향(빨강) · 회전(반시계) ──
  const pushGeo = merge([cylX(0.018, 0.95, 1.45), coneX(0.05, 0.14, 1.59)]);
  pushGeo.translate(0, 0.5, 0.74);
  const pushArrow = mesh(pushGeo, glow(0x1fa35a, 0.9));
  pushArrow.name = 'pushArrow';
  pushArrow.castShadow = false;
  setMM(pushArrow, { kind: 'flow' });
  markArrow(pushArrow);
  const shipGeo = merge([cylX(0.02, -1.6, -1.15), coneX(0.055, 0.14, -1.74)]);
  shipGeo.translate(0, 1.45, -0.08);
  const shipArrow = mesh(shipGeo, glow(0xd8362f, 0.85));
  shipArrow.name = 'shipArrow';
  shipArrow.castShadow = false;
  setMM(shipArrow, { kind: 'arrow' });
  markArrow(shipArrow);
  g.add(pushArrow, shipArrow);
  const rot = rotArrow(0.22, true);
  rot.name = 'rotArrow';
  rot.position.set(0, 1.86, 0.71);
  g.add(rot);

  // ── 날개판·팔 지시선이 닿는 얇은 점 — 여덟 가운데 지금 이름표 쪽에 온 것 위에 놓아 지시선이 바퀴를 가로지르지 않게 ──
  const leadFloat = mesh(cylZ(0.008, 0.529, 0.5304, 16), paint(0xf2a52a));
  leadFloat.name = 'leadFloat';
  const leadArm = mesh(cylZ(0.008, 0.539, 0.5404, 16), wood(0xb98a52));
  leadArm.name = 'leadArm';
  const leadMarks = new THREE.Group();
  leadMarks.name = 'leadMarks';
  leadMarks.position.set(0, 1.86, 0);
  leadMarks.add(leadFloat, leadArm);
  g.add(leadMarks);
  /** 45° 간격의 여덟 가운데 각이 lo° ~ lo+45° 인 것의 (반지름 r, 반시계 쪽 w) 점에 놓는다 */
  const placeLead = (m: THREE.Mesh, theta: number, lo: number, r: number, w: number): void => {
    const a = (lo + 45 * frac((theta / DEG - lo) / 45)) * DEG;
    m.position.set(r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), 0);
  };

  // ── 이름표 7(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('날개판', v3(1.62, 2.95, 0.5)), 'leadFloat'),
    leaderTo(tag('팔', v3(-1.55, 2.75, 0.5)), 'leadArm'),
    leaderTo(tag('둘레 테', v3(1.7, 2.1, 0.5)), 'rimFront'),
    leaderTo(tag('축', v3(-1.7, 2.3, 0.5)), 'shaft'),
    leaderTo(tag('바퀴통', v3(1.75, 1.6, 0.5)), 'hub'),
    leaderTo(tag('배 몸통', v3(-1.6, 1.25, 0.6)), 'hull'),
    leaderTo(tag('바닷물', v3(-1.6, 0.62, 0.8)), 'waterLine')
  );

  crispInWater(g, ['wheel', 'bedStones', 'waterDots', 'splashDots']);

  // ── 자세: 시간 t 만의 결정적 함수(누적 없음) ──
  const mtx = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const one = v3(1, 1, 1);
  const zero = v3(0, 0, 0);
  const stoneScale = v3(1.3, 0.6, 0.8);

  const apply = (): void => {
    const st = state487(t);
    wheel.rotation.z = st.theta;
    placeLead(leadFloat, st.theta, 20, 1.26, 0.035);
    placeLead(leadArm, st.theta, 125, 0.8, -0.03);
    st.dots.forEach((d, i) => {
      mtx.compose(d, quat, one);
      dots.setMatrixAt(i, mtx);
    });
    dots.instanceMatrix.needsUpdate = true;
    st.splash.forEach((d, i) => {
      mtx.compose(d, quat, st.splashOn[i] === true ? one : zero);
      splashDots.setMatrixAt(i, mtx);
    });
    splashDots.instanceMatrix.needsUpdate = true;
    st.stones.forEach((x, j) => {
      mtx.compose(v3(x, 0.215, 0.6), quat, stoneScale);
      bedStones.setMatrixAt(j, mtx);
    });
    bedStones.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.46, 2.24, 5.48], target: [0, 1.65, 0.25] },
    notes: () => [
      { label: '바퀴', value: '반시계, 초마다 45°' },
      { label: '돈 수', value: (t / 8).toFixed(1) + ' 바퀴' },
      { label: '바퀴 앞의 물', value: '빠르기 0.45' },
      { label: '바퀴 뒤의 물', value: '빠르기 0.78(뒤로 밀려 빨라짐)' },
      {
        label: '메모',
        value:
          '맨 아래를 지나는 날개판이 물을 오른쪽(뒤)으로 밀면, 물이 날개판을 되밀어 배가 왼쪽(앞)으로 간다. 이 그림은 배와 함께 가며 보는 모습이라 물과 바닥 돌이 뒤로 흐른다'
      },
      {
        label: '메모',
        value: '날개판이 지름 방향으로 굳어 있어 비스듬히 물에 들어가고, 나올 때는 물을 퍼 올려 힘을 잃는다. 489번이 이것을 고친 바퀴이다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
