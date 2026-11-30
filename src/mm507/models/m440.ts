// 440 물 계량 시소통 — 두 칸 홈통이 받침 축 위에서 ±15° 고무 멈춤에 번갈아 얹히며 기운다.
// 위쪽 칸이 물줄기를 받아 채워지고(물 면 수평 직각삼각형), 가득 차면 기울며 넘친 물이 열린 끝으로 쏟아져 물받이 통으로 떨어진다.
// 사용자 지적: 홈통과 물이 모두 파래서 차오르는 물이 안 보였다 → 홈통은 크림색, 앞벽은 맑은 유리(테만 불투명), 물은 진한 파랑 + 밝은 수면 판.
// 설계표 docs/mm507-sheets/440.md · 새 키트 함수 없음(상자·extrude·원기둥·lathe 만)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { zExt, zRod } from '../kit/k336';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { castIron, copper, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const YP = 1.4; // 받침 축 높이
const ZC = 0.15;
const B0 = 15 * DEG;
const LF = 1.28;
const AF = 0.1085;
const Q = AF / 3.5;
const frac = (x: number): number => x - Math.floor(x);
const ease = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 홈통 각 β(t)(rad, 반시계 +) — 주기 8초 */
function beta440(t: number): number {
  const tc = ((t % 8) + 8) % 8;
  if (tc < 3) return B0;
  if (tc < 4) return B0 - 2 * B0 * ease(tc - 3);
  if (tc < 7) return -B0;
  return -B0 + 2 * B0 * ease(tc - 7);
}

const cap440 = (b: number): number => (b > 0 ? 0.5 * LF * LF * Math.tan(b) : 0);
const vf440 = (s: number): number => Q * Math.min((((s + 0.5) % 8) + 8) % 8, 3.5);

/** 오른쪽·왼쪽 칸 물 넓이 */
function areas440(t: number): { b: number; aR: number; aL: number } {
  const tc = ((t % 8) + 8) % 8;
  const b = beta440(t);
  return { b, aR: Math.min(vf440(tc), cap440(b)), aL: Math.min(vf440(tc - 4), cap440(-b)) };
}

export default function buildM440(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let beta = B0;
  let n = 0;
  g.add(displayStand());

  // ── 바닥 판 ──
  const platform = mesh(boxGeo(-0.8, 0.8, 0.18, 0.26, -0.25, 0.55), wood(0x8a6a48));
  platform.name = 'platform';
  g.add(platform);

  // ── 기둥 판 둘(꼭대기 반원 + 축 구멍) · A 버팀 넷 ──
  const upPts: V2[] = [
    [-0.1, 0.26],
    [-0.1, 1.4]
  ];
  for (let k = 1; k <= 18; k++) {
    const a = Math.PI * (1 - k / 18);
    upPts.push([0.1 * Math.cos(a), 1.4 + 0.1 * Math.sin(a)]);
  }
  upPts.push([0.1, 0.26]);
  const upShape = shapeFrom(upPts);
  upShape.holes.push(circlePath(0, 1.4, 0.037));
  const upGeo = merge([zExt(upShape, -0.2, -0.12), zExt(upShape.clone(), 0.42, 0.5)]);
  const uprights = mesh(upGeo, wood(0x7a5a3a));
  uprights.name = 'uprights';
  g.add(uprights);

  const legShape = (s: 1 | -1): THREE.Shape =>
    shapeFrom([
      [-0.62 * s, 0.26],
      [-0.5 * s, 0.26],
      [-0.1 * s, 0.94],
      [-0.1 * s, 1.1]
    ]);
  const legGeos: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    legGeos.push(zExt(legShape(s), -0.2, -0.12), zExt(legShape(s), 0.42, 0.5));
  }
  const legs = mesh(merge(legGeos), wood(0x7a5a3a));
  legs.name = 'legs';
  g.add(legs);

  // ── 받침 축 ──
  const axle = mesh(zRod(0.035, -0.22, 0.52, 0, 0, 32), steel());
  axle.name = 'axle';
  axle.position.set(0, YP, 0);
  g.add(axle);

  // ── 멈춤 받침 둘(나무 기둥 + 고무) ──
  const stopMat = (): THREE.Material => rubber({ color: 0x222222 });
  const stopPostR = mesh(boxGeo(0.67, 0.79, 0.26, 1.3, 0.1, 0.2), wood(0x7a5a3a));
  stopPostR.name = 'stopPostR';
  const stopR = mesh(
    zExt(
      shapeFrom([
        [0.67, 1.3],
        [0.79, 1.3],
        [0.79, 1.3934],
        [0.67, 1.4255]
      ]),
      0.1,
      0.2
    ),
    stopMat()
  );
  stopR.name = 'stopR';
  const stopPostL = mesh(boxGeo(-0.79, -0.67, 0.26, 1.3, 0.1, 0.2), wood(0x7a5a3a));
  stopPostL.name = 'stopPostL';
  const stopL = mesh(
    zExt(
      shapeFrom([
        [-0.67, 1.3],
        [-0.79, 1.3],
        [-0.79, 1.3934],
        [-0.67, 1.4255]
      ].reverse() as V2[]),
      0.1,
      0.2
    ),
    stopMat()
  );
  stopL.name = 'stopL';
  g.add(stopPostR, stopR, stopPostL, stopL);

  // ── 홈통 묶음(원점 = 받침 축, rotation.z = β) ──
  const troughGroup = new THREE.Group();
  troughGroup.name = 'troughGroup';
  troughGroup.position.set(0, YP, 0);
  g.add(troughGroup);

  const hangShape = shapeFrom([
    [-0.07, -0.06],
    [0.07, -0.06],
    [0.07, 0.2],
    [-0.07, 0.2]
  ]);
  hangShape.holes.push(circlePath(0, 0, 0.037));
  const hangers = mesh(merge([zExt(hangShape, -0.1, -0.04), zExt(hangShape.clone(), 0.34, 0.4)]), castIron());
  hangers.name = 'hangers';
  const troughFloor = mesh(boxGeo(-1.3, 1.3, 0.2, 0.24, -0.08, 0.38), paint(0xefe9da));
  troughFloor.name = 'troughFloor';
  const wallShape = (): THREE.Shape =>
    shapeFrom([
      [-1.3, 0.2],
      [1.3, 0.2],
      [1.3, 0.42],
      [0, 0.64],
      [-1.3, 0.42]
    ]);
  // 뒤벽은 크림색(물의 배경), 앞벽은 크림색 테 + 맑은 유리라 차오르는 물이 그대로 보인다
  const winPts: V2[] = [
    [-1.27, 0.245],
    [1.27, 0.245],
    [1.27, 0.39],
    [0, 0.605],
    [-1.27, 0.39]
  ];
  const frameShape = wallShape();
  frameShape.holes.push(shapeFrom(winPts));
  const troughWalls = mesh(merge([zExt(wallShape(), -0.1, -0.08), zExt(frameShape, 0.38, 0.4)]), paint(0xefe9da));
  troughWalls.name = 'troughWalls';
  // 반사가 없는 재질이라 뒤의 물빛이 뿌옇게 바래지 않는다
  const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.03, depthWrite: false });
  const frontGlass = mesh(zExt(shapeFrom(winPts), 0.386, 0.394), gm);
  frontGlass.name = 'frontGlass';
  frontGlass.castShadow = false;
  frontGlass.renderOrder = 4;
  troughGroup.add(frontGlass);
  const partition = mesh(boxGeo(-0.02, 0.02, 0.24, 0.74, -0.08, 0.38), paint(0xd8432e));
  partition.name = 'partition';
  const ridge = mesh(
    zExt(
      shapeFrom([
        [-0.14, 0.62],
        [0, 0.76],
        [0.14, 0.62],
        [0.14, 0.595],
        [0, 0.735],
        [-0.14, 0.595]
      ]),
      -0.102,
      0.402
    ),
    paint(0xd8432e)
  );
  ridge.name = 'ridge';
  troughGroup.add(hangers, troughFloor, troughWalls, partition, ridge);

  // 칸 물: 단위 직각삼각 기둥(0,0)-(1,0)-(0,1) 을 (a, b, 1) 로 늘려 쓴다. 바닥·칸막이에 0.001 묻어 지글거림을 막는다
  const unitTri = zExt(
    shapeFrom([
      [0, 0],
      [1, 0],
      [0, 1]
    ]),
    -0.078,
    0.378
  );
  const waterMat = (): THREE.Material => {
    const m = glass(0x0f62d0, 0.86);
    m.clearcoat = 0;
    m.roughness = 0.8;
    m.emissive.setHex(0x0a55c8);
    m.emissiveIntensity = 0.5;
    return m;
  };
  const waterR = mesh(unitTri, waterMat());
  waterR.name = 'waterR';
  waterR.position.set(0.019, 0.239, 0);
  const waterL = mesh(unitTri.clone(), waterMat());
  waterL.name = 'waterL';
  waterL.position.set(-0.019, 0.239, 0);
  troughGroup.add(waterR, waterL);
  waterR.visible = false;
  waterL.visible = false;
  // 밝은 수면 판(늘 수평): 빗변을 따라 놓고 길이만 늘린다
  const surfGeo = boxGeo(-0.5, 0.5, -0.013, 0.001, -0.077, 0.379);
  const surfR = mesh(surfGeo, glow(0x6fd0ff, 0.15));
  surfR.name = 'surfR';
  const surfL = mesh(surfGeo, glow(0x6fd0ff, 0.15));
  surfL.name = 'surfL';
  surfR.castShadow = false;
  surfL.castShadow = false;
  for (const m of [waterR, waterL, surfR, surfL]) setMM(m, { kind: 'flow' });
  surfR.visible = false;
  surfL.visible = false;
  troughGroup.add(surfR, surfL);

  // ── 물받이 통 둘 + 통 물 ──
  const tankGeo = (s: 1 | -1): THREE.BufferGeometry => {
    const bx = (a: number, b: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
      s > 0 ? boxGeo(a, b, y0, y1, z0, z1) : boxGeo(-b, -a, y0, y1, z0, z1);
    return merge([
      bx(1.05, 1.78, 0.18, 0.21, -0.12, 0.42),
      bx(1.05, 1.08, 0.21, 0.5, -0.12, 0.42),
      bx(1.75, 1.78, 0.21, 0.5, -0.12, 0.42),
      bx(1.08, 1.75, 0.21, 0.5, -0.12, -0.09),
      bx(1.08, 1.75, 0.21, 0.5, 0.39, 0.42)
    ]);
  };
  const tankR = mesh(tankGeo(1), wood(0x9a7448));
  tankR.name = 'tankR';
  const tankL = mesh(tankGeo(-1), wood(0x9a7448));
  tankL.name = 'tankL';
  const tankWaterR = mesh(boxGeo(1.082, 1.748, 0.212, 0.42, -0.088, 0.388), glass(0x3a8fd8, 0.6));
  tankWaterR.name = 'tankWaterR';
  const tankWaterL = mesh(boxGeo(-1.748, -1.082, 0.212, 0.42, -0.088, 0.388), glass(0x3a8fd8, 0.6));
  tankWaterL.name = 'tankWaterL';
  g.add(tankR, tankL, tankWaterR, tankWaterL);

  // ── 대롱 + 대롱 기둥 ──
  const dir = v(-1.95, -0.24, 0);
  const plen = dir.length();
  dir.normalize();
  const slant = lathe(tubeProfile(0.028, 0.04, 0, plen), 32);
  slant.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir));
  slant.translate(1.95, 3.22, ZC);
  const elbow = new THREE.SphereGeometry(0.045, 24, 16);
  elbow.translate(0, 2.98, ZC);
  const mouth = lathe(tubeProfile(0.028, 0.04, 2.9, 2.98), 32);
  mouth.translate(0, 0, ZC);
  const supplyPipe = mesh(merge([slant, elbow, mouth]), copper());
  supplyPipe.name = 'supplyPipe';
  const pipePost = mesh(
    zExt(
      shapeFrom([
        [1.85, 0.18],
        [1.95, 0.18],
        [1.95, 3.1797],
        [1.85, 3.1674]
      ]),
      0.1,
      0.2
    ),
    wood(0x7a5a3a)
  );
  pipePost.name = 'pipePost';
  g.add(supplyPipe, pipePost);

  // ── 물 입자: 물줄기 14 + 쏟는 물 48(표시용) ──
  const dotGeo = new THREE.SphereGeometry(0.02, 10, 8);
  const dotMat = glow(0x58b8ff, 0.6);
  const streamDots: THREE.Mesh[] = [];
  for (let j = 0; j < 14; j++) {
    const m = mesh(dotGeo, dotMat);
    m.name = 'waterDots';
    m.castShadow = false;
    streamDots.push(m);
    g.add(m);
  }
  const spillDots: THREE.Mesh[] = []; // 0~23 오른쪽, 24~47 왼쪽 (k 0~2 × j 0~7)
  for (let s = 0; s < 2; s++) {
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j < 8; j++) {
        const m = mesh(dotGeo, dotMat);
        m.name = s === 0 ? `spillR_${k}_${j}` : `spillL_${k}_${j}`;
        m.castShadow = false;
        spillDots.push(m);
        g.add(m);
      }
    }
  }

  // ── 이름표 여덟(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('물 홈통', v(1.0, 2.45, 0.6)), 'troughWalls'),
    leaderTo(tag('칸막이', v(-0.8, 2.5, 0.6)), 'partition'),
    leaderTo(tag('받침 축', v(-0.62, 0.42, 0.7)), 'axle'),
    leaderTo(tag('틀', v(0.4, 0.95, 0.7)), 'uprights'),
    leaderTo(tag('물줄기', v(-0.7, 3.05, 0.5)), 'waterDots'),
    leaderTo(tag('멈춤 받침', v(-0.7, 0.88, 0.7)), 'stopL'),
    leaderTo(tag('물받이 통', v(1.62, 0.26, 0.75)), 'tankR'),
    leaderTo(tag('물 대롱', v(1.3, 3.0, 0.5)), 'supplyPipe')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const apply = (): void => {
    const { b, aR, aL } = areas440(t);
    beta = b;
    troughGroup.rotation.z = b;
    const ab = Math.abs(b);
    const tb = Math.tan(ab);
    const cb = Math.cos(b);
    const sb = Math.sin(ab);

    // 칸 물(직각삼각형, 빗변 = 수평 물 면)
    const triSet = (m: THREE.Mesh, surf: THREE.Mesh, area: number, on: boolean, sx: 1 | -1): void => {
      if (!on || area < 1e-5 || tb < 1e-4) {
        m.visible = false;
        surf.visible = false;
        return;
      }
      const a = Math.sqrt((2 * area) / tb);
      m.visible = true;
      m.scale.set(sx * a, a * tb, 1);
      // 수면 = 빗변 (a, 0)-(0, a·tan): 가운데에 놓고 세계에서 수평이 되게 홈통 각만큼 되돌린다
      surf.visible = a > 0.12;
      const len = a / cb - 0.055; // 얕은 끝에서는 판 두께가 바닥에 닿지 않게 짧게
      surf.position.set(sx * (0.019 + (cb * len) / 2), 0.239 + a * tb - (sb * len) / 2, 0);
      surf.rotation.z = -b;
      surf.scale.x = len;
    };
    triSet(waterR, surfR, aR, b > 0, 1);
    triSet(waterL, surfL, aL, b < 0, -1);

    // 물줄기: 대롱 입 아래 x 0 에서 포물선, 받는 칸 물 면(없으면 바닥 윗면) 아래는 숨김
    let yHit = YP + 0.24 / cb;
    const aa = b > 0 ? aR : aL;
    if (aa > 1e-5 && tb >= 1e-4) {
      const a = Math.sqrt((2 * aa) / tb);
      yHit = YP + 0.02 * sb + 0.24 * cb + a * sb;
    }
    streamDots.forEach((m, j) => {
      const tau = 0.5033 * frac(j / 14 + t / 0.6);
      const y = 2.89 - 4.9 * tau * tau;
      m.position.set(0, y, ZC);
      m.visible = y > yHit;
    });

    // 쏟는 물: 나온 때 te 의 자세로 열린 끝을 떠나 포물선
    spillDots.forEach((m, idx) => {
      const s = idx < 24 ? 1 : -1;
      const k = Math.floor((idx % 24) / 8);
      const j = idx % 8;
      const tau = 0.45 * frac(j / 8 + k / 24 + t / 0.45);
      const te = t - tau;
      const tm = ((te % 8) + 8) % 8;
      const on = s > 0 ? tm >= 3.367 && tm <= 3.5 : tm >= 7.367 && tm <= 7.5;
      if (!on) {
        m.visible = false;
        return;
      }
      const be = beta440(te);
      const c = Math.cos(be);
      const sn = Math.sin(be);
      const x0 = s * 1.3 * c - 0.24 * sn;
      const y0 = YP + s * 1.3 * sn + 0.24 * c;
      const x = x0 + s * 0.8 * tau * c;
      const y = y0 + 0.8 * tau * sn - 4.9 * tau * tau;
      m.position.set(x, y, 0.15 * k);
      m.visible = y > 0.42;
    });

    n = Math.max(0, Math.floor((t + 0.5) / 4));
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.1, 2.5, 6.2], target: [0.1, 1.55, 0.15] },
    notes: () => [
      { label: '홈통 각', value: deg(beta).toFixed(1) + '°' },
      { label: '기운 횟수', value: String(n) },
      { label: '흘러간 물', value: n * 50 + ' 리터' },
      { label: '지금 받는 칸', value: beta > 0 ? '오른쪽 칸' : '왼쪽 칸' },
      { label: '칸에 찬 물', value: Math.round((100 * (beta > 0 ? areas440(t).aR : areas440(t).aL)) / AF) + '%' },
      {
        label: '메모',
        value: '한 칸이 가득 차면 그쪽이 무거워져 통이 기울고, 열린 끝으로 물을 쏟는 사이 반대 칸이 물줄기 밑으로 온다. 한 번 기울 때마다 한 칸(50 리터)이 흘러가므로 횟수를 세면 물의 양을 안다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
