// 445 데콜의 진동 물기둥 — 움직이는 고체 부품이 하나도 없고 물만 된다(설계표 docs/mm507-sheets/445.md).
// 사용자 지적: 물원뿔이 굳은 덩어리처럼 보였다 → 짙은 파랑(판에 부딪혀 느려진 물)과 그 둘레로 계속 흘러내리는 물을 나눠 보인다.
// 위쪽 물길 → 가는 통 바닥 구멍 → 둥근 판: 나팔 물줄기(445)가 판 위에서 원뿔로 자라(446) 위쪽 구멍을 막았다가 무너지는 한 주기 5초.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom, type V2 } from '../../models/parts/geom';
import { castIron, glass, glow, paint, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const XC = 0.65; // 구멍·판·물기둥 한 세로선
const ZC = 0.2;
const T = 5; // 주기(초)

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 구멍 뚫린 눕힌 판: 네모 x0~x1·z0~z1, 높이 y0~y1, 구멍 (hx, hz) 반지름 hr — Shape 를 (x, −z) 로 그려 rotateX(−π/2) */
function holedPlate(
  x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, hx: number, hz: number, hr: number
): THREE.BufferGeometry {
  const s = shapeFrom([[x0, -z0], [x1, -z0], [x1, -z1], [x0, -z1]]);
  s.holes.push(circlePath(hx, -hz, hr));
  const g = extrude(s, y1 - y0);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 매 프레임 다시 만든 물 지오메트리 갈아끼우기 */
function setGeo(m: THREE.Mesh, geo: THREE.BufferGeometry): void {
  const old = m.geometry;
  m.geometry = geo;
  old.dispose();
}

// ── 구동 식(설계표 그대로) ──
const ease = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c); // S(x)
};
const Si = (x: number): number => {
  const c = clamp01(x);
  return c * c * c - (c * c * c * c) / 2; // S 의 적분
};

interface St445 { u: number; q: number; h: number; F: number; yp: number }

function state445(t: number): St445 {
  const u = ((t % T) + T) % T;
  let q = 0;
  if (u >= 0.8 && u < 2.8) q = ease((u - 0.8) / 2);
  else if (u >= 2.8 && u < 3.8) q = 1;
  else if (u >= 3.8 && u < 4.2) q = 1 - ease((u - 3.8) / 0.4);
  let I = 0;
  if (u > 0.8) I += 2 * Si((u - 0.8) / 2);
  if (u > 2.8) I += Math.min(u, 3.8) - 2.8;
  if (u > 3.8) {
    const x = Math.min(1, (u - 3.8) / 0.4);
    I += 0.4 * (x - Si(x));
  }
  const h = 2.72 + 0.25 * (I - 0.44 * u); // 위쪽 통 수면(한 주기 뒤 2.72 로 돌아옴)
  const F = 3.13 * Math.floor(t / T) + u - 0.85 * I; // 물이 지나간 양(입자용)
  return { u, q, h, F, yp: 0.46 + 0.06 * (1 - 0.85 * q) };
}

/** 나팔 모양 반지름 rt(y) — 설계표 점들 선형 보간 */
const RT: Array<[number, number]> = [
  [1.19, 0.27], [1.25, 0.255], [1.32, 0.205], [1.46, 0.145], [1.65, 0.115], [1.85, 0.105], [1.97, 0.103], [2.03, 0.106], [2.49, 0.106]
];
function rt(y: number): number {
  if (y <= RT[0]![0]) return RT[0]![1];
  for (let i = 1; i < RT.length; i++) {
    const a = RT[i - 1]!;
    const b = RT[i]!;
    if (y <= b[0]) return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
  }
  return RT[RT.length - 1]![1];
}
const rc = (y: number): number => Math.max(0, 0.27 * (1 - (y - 1.19) / 1.3)); // 물 원뿔 반지름
const rCol = (y: number, q: number): number => (1 - q) * rt(y) + q * rc(y);
/** 판 가운데에서 느려진 물의 반지름 — 바깥 흐름보다 늘 안쪽(q 0 에서도 낮은 언덕이 있다) */
const rCore = (y: number, q: number): number => {
  const top = 1.19 + 0.12 + 1.02 * q;
  if (y >= top) return 0;
  const w = (0.14 + 0.07 * q) * (1 - (y - 1.19) / (top - 1.19));
  return Math.min(w, 0.72 * rCol(y, q));
};
const qAt = (tt: number): number => state445(tt).q;

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

export default function buildM445(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 물길 기둥 둘(판화에 받침이 없어 보충) ──
  const posts = mesh(
    merge([boxGeo(-1.75, -1.65, 0.18, 2.39, 0.1, 0.3), boxGeo(-0.45, -0.35, 0.18, 2.39, 0.1, 0.3)]),
    wood(0x6e4d30)
  );
  posts.name = 'posts';
  g.add(posts);

  // ── 위쪽 물길 + 위쪽 가는 통(지지 표: 한 몸) ──
  const head = new THREE.Group();
  setMM(head, { kind: 'frame' }); // 한 몸으로 검사 부품 묶음
  g.add(head);
  const channelWood = mesh(
    merge([
      boxGeo(-1.95, 0.4, 2.39, 2.42, -0.08, 0.48), // 바닥(왼쪽 끝 열림)
      boxGeo(-1.95, 0.37, 2.42, 3.0, -0.08, -0.05) // 뒷벽
    ]),
    wood(0x8a6238)
  );
  channelWood.name = 'channel';
  const channelGlass = mesh(boxGeo(-1.95, 0.37, 2.42, 3.0, 0.45, 0.48), clearGlass(0xd9ecf5, 0.05));
  channelGlass.castShadow = false;
  head.add(channelWood, channelGlass);

  const upperBox = new THREE.Group();
  upperBox.name = 'upperBox';
  head.add(upperBox);
  const upperWood = mesh(
    merge([
      boxGeo(0.37, 0.4, 1.97, 2.39, -0.08, 0.48), // 왼쪽 벽(물길 바닥 아래만)
      boxGeo(0.94, 0.97, 1.97, 3.0, -0.08, 0.48), // 오른쪽 벽
      boxGeo(0.37, 0.94, 2.03, 3.0, -0.08, -0.05) // 뒷벽
    ]),
    wood(0x8a6238)
  );
  upperWood.name = 'upperWalls';
  const upperGlass = mesh(boxGeo(0.37, 0.94, 1.97, 3.0, 0.45, 0.48), clearGlass(0xd9ecf5, 0.05));
  upperGlass.castShadow = false;
  const upperFloor = mesh(holedPlate(0.4, 0.94, -0.08, 0.45, 1.97, 2.03, XC, ZC, 0.11), wood(0x8a6238));
  upperFloor.name = 'upperFloor';
  upperBox.add(upperWood, upperGlass, upperFloor);

  // ── 아래쪽 굵은 통(오른쪽 벽에 나가는 구멍 y 0.25~0.55·z 0.05~0.35) ──
  const lowerTank = new THREE.Group();
  lowerTank.name = 'lowerTank';
  g.add(lowerTank);
  const tankWood = mesh(
    merge([
      boxGeo(0.065, 1.24, 0.18, 0.25, -0.25, 0.65), // 바닥
      boxGeo(0.065, 0.095, 0.25, 1.43, -0.25, 0.65), // 왼쪽 벽
      boxGeo(1.21, 1.24, 0.25, 1.43, -0.25, 0.05), // 오른쪽 벽(구멍 왼쪽)
      boxGeo(1.21, 1.24, 0.25, 1.43, 0.35, 0.65), // 오른쪽 벽(구멍 오른쪽)
      boxGeo(1.21, 1.24, 0.55, 1.43, 0.05, 0.35), // 오른쪽 벽(구멍 위)
      boxGeo(0.095, 1.21, 0.25, 1.43, -0.25, -0.22) // 뒷벽
    ]),
    wood(0x8a6238)
  );
  tankWood.name = 'tankWalls';
  const tankGlass = mesh(boxGeo(0.095, 1.21, 0.25, 1.43, 0.62, 0.65), clearGlass(0xd9ecf5, 0.03));
  tankGlass.castShadow = false;
  const lowerLid = mesh(holedPlate(0.065, 1.24, -0.25, 0.65, 1.43, 1.48, XC, ZC, 0.25), wood(0x8a6238));
  lowerLid.name = 'lowerLid';
  lowerTank.add(tankWood, tankGlass, lowerLid);

  // ── 나가는 물길(오른쪽 끝 열림) ──
  const outlet = new THREE.Group();
  outlet.name = 'outlet';
  g.add(outlet);
  const outletWood = mesh(
    merge([
      boxGeo(1.24, 1.95, 0.18, 0.25, 0.02, 0.38), // 바닥
      boxGeo(1.24, 1.95, 0.25, 0.55, 0.02, 0.05), // 뒷벽
      boxGeo(1.24, 1.95, 0.55, 0.58, 0.02, 0.38) // 윗판
    ]),
    wood(0x8a6238)
  );
  outletWood.name = 'outletWalls';
  const outletGlass = mesh(boxGeo(1.24, 1.95, 0.25, 0.55, 0.35, 0.38), clearGlass(0xd9ecf5, 0.05));
  outletGlass.castShadow = false;
  outlet.add(outletWood, outletGlass);

  // ── 둥근 판 + 판 기둥(원점을 판 밑면 1.13 에 맞춰 검사 선언 joints 틈 0.005) ──
  const plateGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.06, 48);
  plateGeo.translate(0, 0.03, 0);
  const plate = mesh(plateGeo, paint(0xf2b619));
  plate.name = 'plate';
  plate.position.set(XC, 1.13, ZC);
  const plateStem = mesh(lathe(rodProfile(0.045, -0.89, 0.005), 24), castIron());
  plateStem.name = 'plateStem';
  plateStem.position.set(XC, 1.13, ZC);
  g.add(plate, plateStem);

  // ── 수면 기준선(붉은 선 + 유리 앞벽 받침 조각 셋) ──
  const headLine = mesh(
    merge([
      boxGeo(-1.95, 0.97, 2.714, 2.726, 0.483, 0.493),
      boxGeo(-1.81, -1.79, 2.714, 2.726, 0.478, 0.485),
      boxGeo(-0.51, -0.49, 2.714, 2.726, 0.478, 0.485),
      boxGeo(0.79, 0.81, 2.714, 2.726, 0.478, 0.485)
    ]),
    glow(0xff4a3d, 0.9)
  );
  headLine.name = 'headLine';
  headLine.castShadow = false;
  g.add(headLine);

  // ── 물 셋(upperWater·waterBody·poolWater) — 한 유체 덩어리로 검사 ──
  const water = new THREE.Group();
  setMM(water, { kind: 'fluid' });
  g.add(water);
  const upperWater = mesh(new THREE.BufferGeometry(), clearGlass(0x2f8fe0, 0.72));
  upperWater.name = 'upperWater';
  upperWater.castShadow = false;
  const waterBody = mesh(new THREE.BufferGeometry(), clearGlass(0x8fdcff, 0.42));
  waterBody.name = 'waterBody';
  (waterBody.material as THREE.Material).depthWrite = false; // 속의 짙은 물이 가려지지 않게
  waterBody.renderOrder = 2; // 위쪽 물속에 솟은 원뿔 끝이 물에 묻히지 않고 보이게
  waterBody.position.set(XC, 0, ZC);
  waterBody.castShadow = false;
  const coreMat = clearGlass(0x1257c4, 0.9);
  coreMat.emissive.setHex(0x0a4fc0);
  coreMat.emissiveIntensity = 0.45;
  const slowWater = mesh(new THREE.BufferGeometry(), coreMat);
  slowWater.name = 'slowWater';
  slowWater.renderOrder = 3; // 바깥 흐름보다 나중에 그려 짙은 색이 묻히지 않게
  slowWater.position.set(XC, 0, ZC);
  slowWater.castShadow = false;
  const poolWater = mesh(new THREE.BufferGeometry(), clearGlass(0x2f8fe0, 0.65));
  poolWater.name = 'poolWater';
  poolWater.castShadow = false;
  water.add(upperWater, slowWater, waterBody, poolWater);

  // ── 물 입자(구 r 0.015) ──
  const dotGeo = new THREE.SphereGeometry(0.015, 10, 8);
  const dotMat = glow(0xffffff, 0.75);
  dotMat.transparent = true;
  const mkDot = (name: string, parent: THREE.Object3D): THREE.Mesh => {
    const m = mesh(dotGeo, dotMat);
    m.name = name;
    m.castShadow = false;
    parent.add(m);
    return m;
  };
  const inDots: THREE.Mesh[] = [];
  for (let j = 0; j < 18; j++) inDots.push(mkDot('waterDots', upperWater));
  const colDots: THREE.Mesh[] = [];
  for (let j = 0; j < 60; j++) {
    const d = mkDot('waterDots', waterBody);
    d.renderOrder = 4; // 바깥 흐름에 묻히지 않게
    colDots.push(d);
  }
  const outDots: THREE.Mesh[] = [];
  for (let j = 0; j < 8; j++) outDots.push(mkDot('waterDots', poolWater));
  const curtainGrp = new THREE.Group();
  curtainGrp.name = 'curtainDots';
  g.add(curtainGrp);
  // 판 가장자리로 넘치는 물테 — 늘 보이는 몸('떨어지는 물' 지시선이 점을 따라 깜박이지 않게 여기를 가리킴)
  const rimGeo = new THREE.TorusGeometry(0.279, 0.012, 10, 64);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.translate(XC, 1.188, ZC);
  const curtainRim = mesh(rimGeo, glow(0xbfe9ff, 0.5));
  curtainRim.name = 'curtainRim';
  curtainRim.castShadow = false;
  curtainGrp.add(curtainRim);
  const curtain: THREE.Mesh[] = [];
  for (let n = 0; n < 96; n++) curtain.push(mkDot('curtainDots', curtainGrp));

  // ── 물 모양 다시 만들기 ──
  /** 위쪽 물: 물길은 2.72 로 일정, 가는 통 쪽 0.5 구간에서 h 로 이어지는 다각형(z −0.048~0.448) */
  const buildUpperWater = (h: number): THREE.BufferGeometry => {
    const s = shapeFrom([
      [-1.95, 2.422], [0.402, 2.422], [0.402, 2.032], [0.938, 2.032],
      [0.938, h], [0.402, h], [-0.1, 2.72], [-1.95, 2.72]
    ]);
    const geo = extrude(s, 0.496);
    geo.translate(0, 0, 0.2);
    return geo;
  };
  /** 물기둥·물 원뿔: y 1.192~2.49 를 52 등분한 53 줄 */
  const buildColumn = (q: number): THREE.BufferGeometry => {
    const y0 = 1.192;
    const y1 = 2.49;
    const prof: V2[] = [[0, y0]];
    for (let k = 0; k <= 52; k++) {
      const y = y0 + ((y1 - y0) * k) / 52;
      prof.push([rCol(y, q), y]);
    }
    const tip = prof[prof.length - 1]!;
    if (tip[0] > 1e-9) prof.push([0, y1]);
    return lathe(prof, 48);
  };
  const buildCore = (q: number): THREE.BufferGeometry => {
    const y0 = 1.193;
    const y1 = 1.19 + 0.12 + 1.02 * q;
    const prof: V2[] = [[0, y0]];
    for (let k = 0; k < 40; k++) {
      const y = y0 + ((y1 - y0) * k) / 40;
      prof.push([rCore(y, q), y]);
    }
    prof.push([0, y1]);
    return lathe(prof, 48);
  };
  const buildPool = (yp: number): THREE.BufferGeometry =>
    merge([boxGeo(0.097, 1.208, 0.252, yp, -0.218, 0.618), boxGeo(1.208, 1.95, 0.252, yp, 0.052, 0.348)]);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let cur = state445(0);
  let upH = -1;
  let colQ = -1;
  let poolYp = -1;
  const apply = (): void => {
    cur = state445(t);
    const hq = Math.round(cur.h * 2000) / 2000;
    if (hq !== upH) {
      upH = hq;
      setGeo(upperWater, buildUpperWater(hq));
    }
    const qq = Math.round(cur.q * 2000) / 2000;
    if (qq !== colQ) {
      colQ = qq;
      setGeo(waterBody, buildColumn(qq));
      setGeo(slowWater, buildCore(qq));
    }
    const yq = Math.round(cur.yp * 2000) / 2000;
    if (yq !== poolYp) {
      poolYp = yq;
      setGeo(poolWater, buildPool(yq));
    }
    // 들어오는 물 18(들어오는 양이 일정하므로 빠르기도 일정)
    for (let j = 0; j < 18; j++) {
      inDots[j]!.position.set(-1.9 + 2.3 * frac(j / 18 + t / 4), 2.5 + 0.08 * (j % 3), 0.02 + 0.18 * (j % 3));
    }
    // 흐르는 물 60: 느려진 물의 둘레를 타고 판 가장자리까지 간다(원뿔이 자라면 15% 까지 느려짐 — F 사용)
    for (let j = 0; j < 60; j++) {
      const y = 2.4 - 1.2 * frac(j / 60 + 0.9 * cur.F);
      const a = 137.5 * DEG * j;
      const out = rCol(y, cur.q);
      const R = Math.max(0.6 * out, (rCore(y, cur.q) + 2 * out) / 3);
      colDots[j]!.position.set(R * Math.cos(a), y, R * Math.sin(a)); // waterBody 원점 (0.65, 0, 0.20)
    }
    // 판에서 떨어지는 물 16방향 × 6(원뿔일 때는 15% 정도만)
    for (let n = 0; n < 96; n++) {
      const dir = Math.floor(n / 6);
      const j = n % 6;
      const tau = 0.36 * frac(j / 6 + dir / 96 + t / 0.36);
      const y = 1.19 - 4.9 * tau * tau;
      const a = 22.5 * DEG * dir;
      const R = 0.29 + 0.2 * tau;
      const m = curtain[n]!;
      m.position.set(XC + R * Math.cos(a), y, ZC + R * Math.sin(a));
      m.visible = frac(n * 0.618034) < 1 - 0.85 * qAt(t - tau) && y > cur.yp;
    }
    // 나가는 물 8
    for (let j = 0; j < 8; j++) {
      outDots[j]!.position.set(1.1 + 0.83 * frac(j / 8 + t / 1.6), 0.33 + 0.06 * (j % 2), 0.14 + 0.12 * (j % 2));
    }
  };
  apply();

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('물기둥 · 물 원뿔', v(-0.7, 1.9, 0.85)), 'waterBody'),
    leaderTo(tag('물 들어오는 길', v(-1.5, 3.15, 0.85)), 'channel'),
    leaderTo(tag('위쪽 가는 통', v(0.15, 3.15, 0.85)), 'upperBox'),
    leaderTo(tag('아래쪽 굵은 통', v(-0.8, 1.0, 0.85)), 'lowerTank'),
    leaderTo(tag('느려진 물', v(1.75, 1.35, 0.85)), 'slowWater'),
    leaderTo(tag('둥근 판', v(-0.55, 1.4, 0.85)), 'plate'),
    leaderTo(tag('떨어지는 물', v(1.6, 1.7, 0.85)), 'curtainRim'),
    leaderTo(tag('나가는 길', v(0.85, 0.05, 0.85)), 'outlet'),
    leaderTo(tag('수면 기준선', v(1.65, 2.5, 0.85)), 'headLine')
  );

  return {
    group: g,
    view: { pos: [0.0, 1.9, 5.9], target: [0.0, 1.62, 0.2] },
    notes: () => [
      {
        label: '장면',
        value: cur.q < 0.1
          ? '물이 쏟아져 내림(그림 445)'
          : cur.q > 0.9
            ? '물 원뿔이 구멍을 막음(그림 446)'
            : cur.u < 3
              ? '물 원뿔이 자라는 중'
              : '물 원뿔이 무너지는 중'
      },
      { label: '내려가는 물', value: ((1 - 0.85 * cur.q) * 100).toFixed(0) + '%' },
      { label: '위쪽 물 높이', value: cur.h > 2.725 ? '기준선보다 높음' : cur.h < 2.715 ? '기준선보다 낮음' : '기준선과 같음' },
      { label: '움직이는 부품', value: '없음(물만 움직임)' },
      {
        label: '메모',
        value:
          '원뿔이 위쪽 구멍을 막아도 물은 계속 들어오므로 위쪽 물이 기준선보다 높아진다. 원뿔이 무너지면 다시 쏟아져 내려 처음으로 돌아간다. 물 높이의 변화는 잘 보이도록 크게 그렸다.'
      },
      { label: '물 원뿔', value: '원뿔을 만드는 부품은 없다. 원문에는 물이 판 위에서 저절로 점점 원뿔이 된다고 나온다. 물은 모래처럼 가만히 쌓이지 않으므로, 위에서 물이 계속 떨어져야 원뿔이 유지된다' },
      { label: '까닭(추론)', value: '원문에는 까닭이 없어 물의 성질로 추론했다. 물줄기가 판 가운데에 부딪히면 느려지고 압력이 높아진다(짙은 파랑). 뒤따라오는 물은 그 둘레로 비켜 흐른다(흰 점). 원뿔이 위쪽 통까지 솟는 까닭은 이것만으로 다 설명할 수 없다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
