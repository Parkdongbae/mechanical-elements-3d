// 194 주사기 밀대 펌프 — 납작한 펌프 상자 위에 주사기가 눕고, 왼쪽 밀개가 밀대 누름판을 민다.
// 상자 속: 작은 모터 → 톱니 두 개(1:3) → 나사 → 반쪽 암나사가 밀개를 끈다(안내 막대가 돌지 않게 잡는다).
// 오른쪽: 주사기 끝 → 가는 관 → 바늘 → 앞을 잘라 낸 약병. 설계표 docs/modern100-sheets/194.md · 식 kit/k194.ts.
// 좌표: x 오른쪽 = 바늘, y 높이, z 카메라 쪽.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import {
  circlePts,
  extrude,
  lathe,
  loft,
  merge,
  mesh,
  polygonFace,
  rodProfile,
  shapeFrom,
  threadedRod,
  trapezoidThread,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k194';

const RAD = Math.PI / 180;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 큰 치수 ─────────────
const BY = 0.72; //  주사기 축 높이
const BZ = 0.04;
const SY = 0.42; //  나사 축 높이
const SZ = 0.04;
const GY = 0.29; //  안내 막대
const GZ = -0.1;
const M = 0.0062; // 톱니 크기
const Z_BIG = 36;
const Z_PIN = 12;
const MZ = SZ - (M * (Z_BIG + Z_PIN)) / 2; // 모터 축 z
const PL = 0.71; //  누름판 ~ 고무 마개 앞면
const VX = 0.945; // 약병 가운데

// ───────────── 모양 도우미 ─────────────
/** 둥근 모서리 사각형 점(겹친 점 없음) */
function rrPts(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const out: V2[] = [];
  const corners: [number, number, number][] = [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ];
  for (const [cx, cy, a0] of corners)
    for (let k = 0; k <= 6; k++) {
      const a = (a0 + 15 * k) * RAD;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  return out;
}

/** 앞에서 본 판(x·y 윤곽)을 z0~z1 로 */
function slabZ(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.008, c = 0.004): THREE.BufferGeometry {
  const rr = Math.min(r, (x1 - x0) / 2.05, (y1 - y0) / 2.05);
  const cc = Math.min(c, (z1 - z0) / 3, rr * 0.8);
  const g = extrude(shapeFrom(rrPts(x0, y0, x1, y1, rr)), z1 - z0, cc, 8);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 옆에서 본 윤곽([z, y])을 x0~x1 로 */
function slabX(pts: V2[], x0: number, x1: number, c = 0.003): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts.map(([z, y]) => [-z, y] as V2)), x1 - x0, c, 8);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 축이 x 인 회전체: 단면 (r, x). phi 는 +z 에서 0, 음수 쪽이 위 */
function latheX(profile: V2[], segs = 40, phi0 = 0, len = Math.PI * 2): THREE.BufferGeometry {
  const g = lathe(profile, segs, phi0, len);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** x 축 둥근 막대 */
function rodX(r: number, x0: number, x1: number, y: number, z: number, c = 0.003): THREE.BufferGeometry {
  const g = latheX(rodProfile(r, x0, x1, c, c), 28);
  g.translate(0, y, z);
  return g;
}

/** y 축 둥근 막대 */
function rodY(r: number, y0: number, y1: number, x: number, z: number, c = 0.003): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, y0, y1, c, c), 28);
  g.translate(x, 0, z);
  return g;
}

/** 점들을 잇는 가는 줄 */
function hose(pts: [number, number, number][], r: number, segs = 64): { geo: THREE.BufferGeometry; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)), false, 'centripetal');
  return { geo: new THREE.TubeGeometry(curve, segs, r, 10, false), curve };
}

/** 톱니바퀴(축 x). 윤곽 각 β: z = −r cos β, y = r sin β */
function gearX(z: number, bore: number, phase: number, width: number): THREE.BufferGeometry {
  const rp = (M * z) / 2;
  const c = 0.002;
  const s = (rp + M - c) / (rp + M);
  const g = loft(involuteOutline(z, rp + M, rp - 1.25 * M, phase), [circlePts(bore, 32)], [
    { z: -width / 2, s },
    { z: -width / 2 + c, s: 1 },
    { z: width / 2 - c, s: 1 },
    { z: width / 2, s }
  ]);
  g.rotateY(Math.PI / 2);
  return g;
}

/** 손의 힘 화살표(+y 를 향함, 끝이 원점) */
function handArrow(name: string): THREE.Group {
  const g = named(new THREE.Group(), name);
  const m = glow(PURPLE, 0.9);
  const shaft = new THREE.CylinderGeometry(0.014, 0.014, 0.1, 16).translate(0, -0.105, 0);
  const cone = new THREE.ConeGeometry(0.038, 0.065, 24).translate(0, -0.0325, 0);
  g.add(mesh(shaft, m), mesh(cone, m));
  g.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
}

export default function buildD194(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(2.16, 0.9));
  const world = named(new THREE.Group(), 'pumpWorld');
  world.position.x = -0.07;
  g.add(world);

  // ───────────── 재질 ─────────────
  const matCase = paint(0xdfe6ec, { roughness: 0.42, metalness: 0.05 });
  const matCase2 = paint(0x3f6f9e, { roughness: 0.4, metalness: 0.15 });
  const matDark = plastic(0x262b33, { roughness: 0.45 });
  const matCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });
  const matSyr = plastic(0xf4f6f7, { roughness: 0.28 });
  const matMark = plastic(0x1c2026, { roughness: 0.6 });
  const matRubber = rubber({ color: 0x22252a, roughness: 0.75 });
  const matDrug = paint(0x2f8fe0, { roughness: 0.18, metalness: 0.05 });
  const matDrugCut = paint(0x7cc0f5, { roughness: 0.3, metalness: 0 });
  const matSteel = steel({ color: 0xb6c0ca, roughness: 0.32 });
  const matGear = brass({ color: 0xd9a63d, roughness: 0.28 });
  const matNut = paint(0xf08c1e, { roughness: 0.35, metalness: 0.2 });
  const matFrame = paint(0x2f7fd8, { roughness: 0.35, metalness: 0.25 });
  const matGlass = paint(0x9fc3cf, { roughness: 0.15, metalness: 0.1 });

  // ───────────── 펌프 상자(고정) ─────────────
  const body = named(new THREE.Group(), 'fixedG');
  {
    const feet: THREE.BufferGeometry[] = [];
    for (const x of [-0.82, 0.46]) for (const z of [-0.17, 0.13]) feet.push(rodY(0.04, 0.18, 0.213, x, z, 0.004));
    body.add(named(mesh(merge(feet), matRubber), 'feet'));
    const shell = [
      slabZ(-0.92, 0.56, 0.21, 0.236, -0.24, 0.19, 0.008), // 바닥
      slabZ(-0.92, 0.56, 0.236, 0.62, -0.24, -0.214, 0.008), // 뒤판
      slabZ(-0.92, -0.894, 0.236, 0.596, -0.214, 0.19, 0.006), // 왼쪽
      slabZ(0.534, 0.56, 0.236, 0.596, -0.214, 0.19, 0.006) //   오른쪽
    ];
    body.add(named(mesh(merge(shell), matCase), 'shell'));
    // 윗판: 밀개 목이 다니는 긴 구멍(x −0.60~−0.10, z 0.022~0.062)
    const deck = [
      slabZ(-0.92, 0.56, 0.596, 0.62, -0.214, 0.022, 0.005),
      slabZ(-0.92, 0.56, 0.596, 0.62, 0.062, 0.19, 0.005),
      slabZ(-0.92, -0.6, 0.596, 0.62, 0.022, 0.062, 0.003),
      slabZ(-0.1, 0.56, 0.596, 0.62, 0.022, 0.062, 0.003)
    ];
    body.add(named(mesh(merge(deck), matCase), 'deck'));
    setMM(body, { kind: 'block' });
    world.add(body);
  }

  // 앞판(화면·단추·알림등) — 속 보기 단계에서 떼어 낸다
  const front = named(new THREE.Group(), 'frontPanel');
  const lampG = glow(0x2fbf5f, 1.0);
  const lampA = glow(0xffa012, 1.0);
  const lampOff = plastic(0x55606a, { roughness: 0.3 });
  const startBtn = named(new THREE.Group(), 'startButton');
  let lamp: THREE.Mesh;
  const barFill = named(new THREE.Mesh(new THREE.BoxGeometry(1, 0.022, 0.004), glow(0x39d275, 0.8)), 'screenBar');
  const digits: THREE.Mesh[][] = [];
  {
    front.add(named(mesh(slabZ(-0.92, 0.56, 0.21, 0.62, 0.19, 0.222, 0.03, 0.008), matCase), 'frontPlate'));
    front.add(named(mesh(slabZ(-0.92, 0.56, 0.21, 0.262, 0.2, 0.228, 0.02, 0.006), matCase2), 'frontBand'));
    front.add(named(mesh(slabZ(-0.86, -0.44, 0.3, 0.565, 0.21, 0.23, 0.025, 0.005), matDark), 'bezel'));
    front.add(named(mesh(slabZ(-0.835, -0.465, 0.325, 0.54, 0.225, 0.233, 0.01, 0.002), paint(0x0f3a4a, { roughness: 0.15, metalness: 0.1 })), 'screen'));
    // 남은 양 두 자리 숫자(일곱 조각)
    const on = glow(0x9ff5ff, 0.9);
    const SEG: [number, number, number, number][] = [
      [0, 0.052, 0.038, 0.01],
      [0.022, 0.026, 0.01, 0.04],
      [0.022, -0.026, 0.01, 0.04],
      [0, -0.052, 0.038, 0.01],
      [-0.022, -0.026, 0.01, 0.04],
      [-0.022, 0.026, 0.01, 0.04],
      [0, 0, 0.038, 0.01]
    ];
    for (let d = 0; d < 2; d++) {
      const row: THREE.Mesh[] = [];
      SEG.forEach(([x, y, w, h], i) => {
        const m = named(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), on), `digit${d}_${i}`);
        m.position.set(-0.69 + d * 0.078 + x, 0.462 + y, 0.2345);
        front.add(m);
        row.push(m);
      });
      digits.push(row);
    }
    barFill.position.set(-0.65, 0.362, 0.2345);
    front.add(barFill);
    // 단추: 시작(초록) + 작은 단추 셋
    const cap = lathe([[0, 0], [0.042, 0], [0.044, 0.008], [0.042, 0.02], [0.03, 0.027], [0, 0.028]], 32).rotateX(Math.PI / 2);
    startBtn.add(mesh(cap, paint(0x2f9e5b, { roughness: 0.35 })));
    startBtn.add(mesh(extrude(shapeFrom([[-0.012, -0.018], [0.02, 0], [-0.012, 0.018]]), 0.006, 0.001).translate(0, 0, 0.029), matSyr));
    startBtn.position.set(-0.28, 0.455, 0.222);
    front.add(startBtn);
    const ring = lathe(tubeProfile(0.046, 0.058, 0, 0.012, 0.003), 32).rotateX(Math.PI / 2).translate(-0.28, 0.455, 0.218);
    front.add(named(mesh(ring, matSteel), 'startRing'));
    const small: THREE.BufferGeometry[] = [];
    for (const x of [-0.36, -0.28, -0.2]) small.push(slabZ(x - 0.032, x + 0.032, 0.315, 0.355, 0.216, 0.234, 0.014, 0.005));
    front.add(named(mesh(merge(small), matCase2), 'keys'));
    lamp = named(mesh(lathe([[0, 0], [0.024, 0], [0.022, 0.012], [0.012, 0.02], [0, 0.022]], 24).rotateX(Math.PI / 2), lampOff), 'lamp');
    lamp.position.set(-0.13, 0.53, 0.221);
    front.add(lamp);
    // 오른쪽 소리 구멍
    const slots: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) slots.push(slabZ(0.16 + i * 0.052, 0.178 + i * 0.052, 0.34, 0.5, 0.216, 0.2245, 0.008, 0.002));
    front.add(named(mesh(merge(slots), matDark), 'vents'));
    setMM(front, { kind: 'block' });
    world.add(front);
  }

  // 잘린 면(앞판을 뗀 자리)
  const cut = named(new THREE.Group(), 'cutFaces');
  {
    const strips = [
      slabZ(-0.92, 0.56, 0.21, 0.236, 0.1895, 0.1915, 0.002, 0),
      slabZ(-0.92, -0.894, 0.236, 0.596, 0.1895, 0.1915, 0.002, 0),
      slabZ(0.534, 0.56, 0.236, 0.596, 0.1895, 0.1915, 0.002, 0),
      slabZ(-0.92, 0.56, 0.596, 0.62, 0.1895, 0.1915, 0.002, 0)
    ];
    cut.add(mesh(merge(strips), matCut));
    world.add(cut);
  }

  // ───────────── 상자 속: 안내 막대 · 받침 · 모터 · 회로판 ─────────────
  const inner = named(new THREE.Group(), 'innerFixed');
  {
    inner.add(named(mesh(rodX(0.016, -0.655, 0.035, GY, GZ), matSteel), 'guideRod'));
    // 막대와 나사를 받치는 두 판(구멍에 축이 들어간다)
    const bearing = (x0: number, x1: number): THREE.BufferGeometry => {
      const s = shapeFrom(
        rrPts(-0.09, 0.232, 0.15, 0.475, 0.02).map(([z, y]) => [z, y] as V2).map(([z, y]) => [-z, y] as V2)
      );
      for (const [z, y, r] of [
        [SZ, SY, 0.0188],
        [GZ, GY, 0.0158]
      ] as [number, number, number][]) {
        if (z < -0.09) continue;
        const h = new THREE.Path();
        h.absarc(-z, y, r, 0, Math.PI * 2, true);
        s.holes.push(h);
      }
      const geo = extrude(s, x1 - x0, 0.003, 24);
      geo.rotateY(Math.PI / 2);
      geo.translate((x0 + x1) / 2, 0, 0);
      return geo;
    };
    const posts = [bearing(-0.656, -0.632), bearing(0.006, 0.032)];
    for (const x of [-0.644, 0.019]) posts.push(slabX([[-0.13, 0.232], [-0.07, 0.232], [-0.07, 0.31], [-0.13, 0.31]], x - 0.012, x + 0.012));
    inner.add(named(mesh(merge(posts), matCase2), 'bearings'));
    // 모터: 둥근 통 + 뒤 뚜껑 + 단자
    const motor = named(new THREE.Group(), 'motor');
    const can = latheX([[0, -0.855], [0.052, -0.855], [0.064, -0.843], [0.064, -0.737], [0.058, -0.731], [0, -0.731]], 40).translate(0, SY, MZ);
    motor.add(mesh(can, matSteel));
    const capG = latheX([[0, -0.877], [0.03, -0.877], [0.044, -0.868], [0.044, -0.853], [0, -0.853]], 32).translate(0, SY, MZ);
    motor.add(mesh(capG, matDark));
    const bands = [-0.84, -0.752].map((x) => latheX(tubeProfile(0.063, 0.069, x, x + 0.012, 0.002), 40).translate(0, SY, MZ));
    motor.add(mesh(merge(bands), darkSteel()));
    inner.add(motor);
    const mount = [
      slabX([[MZ - 0.08, 0.232], [MZ + 0.075, 0.232], [MZ + 0.075, SY + 0.02], [MZ + 0.04, SY + 0.075], [MZ - 0.04, SY + 0.075], [MZ - 0.08, SY + 0.03]], -0.732, -0.716)
    ];
    inner.add(named(mesh(merge(mount), matCase2), 'motorMount'));
    // 회로판 + 전지 + 모터 전선 두 가닥
    inner.add(named(mesh(slabZ(0.08, 0.5, 0.248, 0.266, -0.214, 0.08, 0.004), paint(0x2e7d4f, { roughness: 0.5 })), 'pcb'));
    const chips = [slabZ(0.12, 0.2, 0.266, 0.29, -0.06, 0.04), slabZ(0.24, 0.29, 0.266, 0.283, -0.02, 0.05), slabZ(0.33, 0.47, 0.266, 0.282, -0.01, 0.05)];
    inner.add(named(mesh(merge(chips), matDark), 'chips'));
    inner.add(named(mesh(merge([slabZ(0.1, 0.48, 0.266, 0.38, -0.206, -0.09, 0.03, 0.01)]), matNut), 'battery'));
    inner.add(named(mesh(merge([slabZ(0.1, 0.48, 0.232, 0.249, -0.2, -0.17), slabZ(0.1, 0.48, 0.232, 0.249, 0.04, 0.07)]), matDark), 'pcbFeet'));
    for (const [dz, col, name] of [
      [0.018, 0xd23b32, 'wireRed'],
      [-0.018, 0x23262b, 'wireBlack']
    ] as [number, number, string][]) {
      const w = hose(
        [
          [-0.868, SY + 0.028, MZ + dz],
          [-0.884, SY + 0.02, MZ + dz],
          [-0.86, 0.3, -0.19 + dz * 0.6],
          [-0.72, 0.245, -0.196 + dz * 0.6],
          [-0.3, 0.245, -0.19 + dz * 0.6],
          [0.02, 0.248, -0.17 + dz * 0.6],
          [0.09, 0.27, -0.06 + dz]
        ],
        0.007
      );
      inner.add(named(mesh(w.geo, plastic(col, { roughness: 0.4 })), name));
    }
    setMM(inner, { kind: 'block' });
    world.add(inner);
  }

  // ───────────── 나사와 톱니 ─────────────
  const screwG = named(new THREE.Group(), 'screw');
  screwG.position.set(0, SY, SZ);
  {
    const thread = threadedRod({ rMajor: 0.025, depth: 0.009, pitch: K.PITCH, y0: -0.63, y1: 0.0, segs: 40, chamfer0: true, chamfer1: true, capTop: true, ...trapezoidThread(0.34, 0.28) });
    thread.rotateZ(-Math.PI / 2);
    screwG.add(named(mesh(thread, matSteel), 'thread'));
    const ends = [rodX(0.0182, -0.712, -0.628, 0, 0), rodX(0.0182, -0.002, 0.042, 0, 0)];
    screwG.add(named(mesh(merge(ends), matSteel), 'journals'));
    const big = named(mesh(gearX(Z_BIG, 0.018, 0, 0.026), matGear), 'screwGear');
    big.position.x = -0.688;
    setMM(big, { kind: 'gear', axis: 'x', teeth: Z_BIG, module: M, rp: (M * Z_BIG) / 2, ra: (M * Z_BIG) / 2 + M, rf: (M * Z_BIG) / 2 - 1.25 * M, width: 0.026 });
    screwG.add(big);
    // 도는 것이 보이게 톱니 앞면 점 셋
    const dots = [0, 120, 240].map((a) => rodX(0.012, -0.703, -0.699, 0.07 * Math.cos(a * RAD), 0.07 * Math.sin(a * RAD), 0.001));
    screwG.add(mesh(merge(dots), matDark));
    setMM(screwG, { kind: 'wheel', axis: 'x' });
    world.add(screwG);
  }
  const pinionG = named(new THREE.Group(), 'pinion');
  pinionG.position.set(0, SY, MZ);
  {
    const pin = named(mesh(gearX(Z_PIN, 0.009, 15 * RAD, 0.03), matSteel), 'motorGear');
    pin.position.x = -0.688;
    setMM(pin, { kind: 'gear', axis: 'x', teeth: Z_PIN, module: M, rp: (M * Z_PIN) / 2, ra: (M * Z_PIN) / 2 + M, rf: (M * Z_PIN) / 2 - 1.25 * M, width: 0.03 });
    pinionG.add(pin);
    pinionG.add(named(mesh(rodX(0.009, -0.734, -0.668, 0, 0), darkSteel()), 'motorShaft'));
    pinionG.add(mesh(rodX(0.005, -0.669, -0.665, 0.017, 0, 0.001), matDark));
    setMM(pinionG, { kind: 'wheel', axis: 'x' });
    world.add(pinionG);
  }

  // ───────────── 밀개 틀(밀개 머리 + 목 + 안내 통) · 반쪽 암나사 ─────────────
  const carriage = named(new THREE.Group(), 'carriage');
  {
    const frame = [
      slabZ(-0.1, -0.006, 0.456, 0.486, -0.118, 0.1, 0.005), // 가로판
      slabZ(-0.07, -0.03, 0.318, 0.458, -0.116, -0.084, 0.004), // 안내 통으로 내려가는 다리
      latheX(tubeProfile(0.0168, 0.034, -0.1, -0.008, 0.004), 32).translate(0, GY, GZ) // 안내 통
    ];
    carriage.add(named(mesh(merge(frame), matFrame), 'guideSleeve'));
    carriage.add(named(mesh(slabZ(-0.068, -0.034, 0.484, 0.66, 0.028, 0.056, 0.006), matFrame), 'neck'));
    carriage.add(named(mesh(slabZ(-0.082, -0.012, 0.636, 0.818, -0.048, 0.128, 0.028, 0.008), matFrame), 'pushHead'));
    carriage.add(named(mesh(slabZ(-0.015, -0.012, 0.662, 0.778, -0.02, 0.1, 0.01, 0), matRubber), 'pushPad'));
    setMM(carriage, { kind: 'block' });
    world.add(carriage);
  }
  // 누르면 암나사가 떨어지는 단추
  const relBtn = named(mesh(lathe([[0, 0.815], [0.028, 0.815], [0.03, 0.82], [0.03, 0.842], [0.022, 0.85], [0, 0.85]], 32), matNut), 'releaseButton');
  relBtn.position.set(-0.047, 0, 0.04);
  carriage.add(relBtn);
  // 밀대 누름판을 잡는 집게(양옆)
  const claws: THREE.Group[] = [];
  for (const sg of [-1, 1]) {
    const c = named(new THREE.Group(), `claw${sg < 0 ? 'Back' : 'Front'}`);
    const arm = slabZ(-0.06, 0.026, BY - 0.022, BY + 0.022, BZ + sg * 0.092 - 0.006, BZ + sg * 0.092 + 0.006, 0.006, 0.002);
    const lip = slabZ(0.0128, 0.026, BY - 0.022, BY + 0.022, BZ + sg * 0.079 - 0.009, BZ + sg * 0.079 + 0.009, 0.004, 0.002);
    c.add(mesh(merge([arm, lip]), matSteel));
    carriage.add(c);
    claws.push(c);
  }
  // 반쪽 암나사(나사를 아래에서 감싼다) + 속 나사산 + 올림 기둥 둘
  const nutG = named(new THREE.Group(), 'halfNut');
  {
    const half: V2[] = [];
    for (let a = 0; a <= 180; a += 9) half.push([SZ + 0.052 * Math.cos(a * RAD), SY - 0.052 * Math.sin(a * RAD)]);
    for (let a = 180; a >= 0; a -= 9) half.push([SZ + 0.0272 * Math.cos(a * RAD), SY - 0.0272 * Math.sin(a * RAD)]);
    const parts: THREE.BufferGeometry[] = [slabX(half, -0.085, -0.002, 0.002)];
    for (const dz of [-0.04, 0.04]) parts.push(rodY(0.009, SY - 0.01, 0.512, -0.05, SZ + dz));
    nutG.add(named(mesh(merge(parts), matNut), 'halfNutBody'));
    for (const m of [-2, -1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const al = Math.PI / 2 + (Math.PI * i) / 24;
        const x = 0.47 - 12 * K.PITCH + m * K.PITCH + (K.PITCH * (al - Math.PI / 2)) / (Math.PI * 2);
        pts.push(v3(x, SY + 0.0262 * Math.cos(al), SZ + 0.0262 * Math.sin(al)));
      }
      nutG.add(named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.0036, 8, false), matNut), `nutThread${-m}`));
    }
    setMM(nutG, { kind: 'block' });
    carriage.add(nutG);
  }

  // ───────────── 주사기 받침 · 손잡이 날개 홈 · 죔쇠 ─────────────
  {
    const rest = named(new THREE.Group(), 'cradle');
    const saddle: V2[] = [[BZ - 0.1, 0.618]];
    saddle.push([BZ + 0.1, 0.618], [BZ + 0.1, 0.684], [BZ + 0.072, 0.684]);
    for (let a = -30; a >= -150; a -= 10) saddle.push([BZ + 0.0815 * Math.cos(a * RAD), BY + 0.0815 * Math.sin(a * RAD)]);
    saddle.push([BZ - 0.072, 0.684], [BZ - 0.1, 0.684]);
    rest.add(mesh(merge([slabX(saddle, 0.1, 0.15), slabX(saddle, 0.4, 0.45)]), matCase2));
    const walls: THREE.BufferGeometry[] = [];
    for (const x of [-0.026, 0.042]) {
      walls.push(slabZ(x, x + 0.016, 0.618, 0.7, BZ + 0.082, BZ + 0.135, 0.006));
      walls.push(slabZ(x, x + 0.016, 0.618, 0.7, BZ - 0.135, BZ - 0.082, 0.006));
    }
    rest.add(named(mesh(merge(walls), matCase2), 'flangeSlot'));
    // 죔쇠 축받이: 밑판 + 양쪽 귀 + 핀
    const postParts = [slabZ(0.254, 0.346, 0.618, 0.64, -0.165, -0.105, 0.008)];
    for (const x of [0.256, 0.33]) postParts.push(slabZ(x, x + 0.014, 0.636, 0.684, -0.16, -0.11, 0.006, 0.002));
    postParts.push(rodX(0.012, 0.245, 0.355, 0.664, -0.135));
    rest.add(named(mesh(merge(postParts), matCase2), 'clampPost'));
    setMM(rest, { kind: 'block' });
    world.add(rest);
  }
  const clampG = named(new THREE.Group(), 'barrelClamp');
  clampG.position.set(0, 0.664, -0.135);
  {
    // [z, y] — 축에서 뒤로 올라가 통 위를 덮는다
    const P: V2[] = [
      [-0.022, 0],
      [0.012, 0.13],
      [0.05, 0.166],
      [0.2, 0.174],
      [0.22, 0.158],
      [0.2, 0.15],
      [0.075, 0.147],
      [0.042, 0.122],
      [0.022, 0]
    ];
    for (let a = -20; a >= -160; a -= 20) P.push([0.022 * Math.cos(a * RAD), 0.022 * Math.sin(a * RAD)]);
    const armShape = shapeFrom(P.map(([z, y]) => [-z, y] as V2));
    const pinHole = new THREE.Path();
    pinHole.absarc(0, 0, 0.0126, 0, Math.PI * 2, true);
    armShape.holes.push(pinHole);
    const armGeo = extrude(armShape, 0.056, 0.0008, 24).rotateY(Math.PI / 2).translate(0.3, 0, 0);
    clampG.add(named(mesh(armGeo, matNut), 'clampArm'));
    clampG.add(named(mesh(slabZ(0.26, 0.34, 0.1375, 0.152, 0.14, 0.21, 0.006), matRubber), 'clampPad'));
    setMM(clampG, { kind: 'block' });
    world.add(clampG);
  }

  // ───────────── 주사기(통 + 밀대 + 약) ─────────────
  const syringe = named(new THREE.Group(), 'syringe');
  world.add(syringe);
  {
    const barrel = named(new THREE.Group(), 'barrel');
    const shell: V2[] = [
      [0.072, 0.03],
      [0.08, 0.03],
      [0.08, 0.626],
      [0.072, 0.638],
      [0.03, 0.65],
      [0.0182, 0.65],
      [0.0182, 0.62],
      [0.072, 0.618],
      [0.072, 0.03]
    ];
    // 통 앞쪽 위를 잘라 낸 창(위로 75°~아래로 35°)
    barrel.add(mesh(latheX(shell, 40, 35 * RAD, 250 * RAD).translate(0, BY, BZ), matSyr));
    const cutQ: THREE.BufferGeometry[] = [];
    for (const phi of [35, -75]) {
      const face = polygonFace(shell.slice(0, -1).map(([r, x]) => [r, x] as V2));
      const back = polygonFace(shell.slice(0, -1).map(([r, x]) => [r, x] as V2).reverse());
      const q = merge([face, back]);
      // (r, x) 평면 → 축 x, 각 phi
      q.applyMatrix4(new THREE.Matrix4().makeBasis(v3(0, -Math.sin(phi * RAD), Math.cos(phi * RAD)), v3(1, 0, 0), v3(0, Math.cos(phi * RAD), Math.sin(phi * RAD))));
      cutQ.push(q);
    }
    barrel.add(mesh(merge(cutQ).translate(0, BY, BZ), matCut));
    // 손잡이 날개(위아래가 납작)
    const fl: V2[] = [];
    for (let a = -45; a <= 45; a += 9) fl.push([BZ + 0.12 * Math.cos(a * RAD), BY + 0.12 * Math.sin(a * RAD)]);
    for (let a = 135; a <= 225; a += 9) fl.push([BZ + 0.12 * Math.cos(a * RAD), BY + 0.12 * Math.sin(a * RAD)]);
    const flShape = shapeFrom(fl.map(([z, y]) => [-z, y] as V2));
    const bore = new THREE.Path();
    bore.absarc(-BZ, BY, 0.0722, 0, Math.PI * 2, true);
    flShape.holes.push(bore);
    const flGeo = extrude(flShape, 0.028, 0.004, 32).rotateY(Math.PI / 2).translate(0.016, 0, 0);
    barrel.add(named(mesh(flGeo, matSyr), 'fingerFlange'));
    barrel.add(named(mesh(latheX(rodProfile(0.018, 0.646, 0.718, 0, 0.004), 24).translate(0, BY, BZ), matSyr), 'luerTip'));
    // 눈금: 통 아래 앞쪽
    const marks: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 10; i++) {
      const x = 0.24 + i * 0.038;
      const long = i % 5 === 0;
      marks.push(latheX(tubeProfile(0.0795, 0.0812, x - 0.002, x + 0.002, 0), 20, 37 * RAD, (long ? 48 : 28) * RAD).translate(0, BY, BZ));
    }
    marks.push(latheX(tubeProfile(0.0795, 0.0812, 0.235, 0.625, 0), 4, 37 * RAD, 1.6 * RAD).translate(0, BY, BZ));
    barrel.add(named(mesh(merge(marks), matMark), 'graduations'));
    syringe.add(barrel);
  }
  const liquid = named(mesh(rodX(0.0712, 0, 1, 0, 0, 0), matDrug), 'liquid');
  liquid.position.set(0, BY, BZ);
  setMM(liquid, { kind: 'flow' });
  syringe.add(liquid);
  const plunger = named(new THREE.Group(), 'plunger');
  plunger.position.set(0, BY, BZ);
  {
    const parts = [
      latheX([[0, -0.012], [0.082, -0.012], [0.086, -0.006], [0.086, 0.006], [0.082, 0.012], [0, 0.012]], 40),
      slabZ(0.008, PL - 0.05, -0.05, 0.05, -0.007, 0.007, 0.004, 0.002),
      slabZ(0.008, PL - 0.05, -0.05, 0.05, -0.007, 0.007, 0.004, 0.002).rotateX(Math.PI / 2),
      latheX(rodProfile(0.066, PL - 0.066, PL - 0.048, 0.003, 0.003), 32)
    ];
    plunger.add(named(mesh(merge(parts), matSyr), 'plungerRod'));
    const seal = latheX(
      [[0, PL - 0.05], [0.0715, PL - 0.05], [0.0715, PL - 0.038], [0.066, PL - 0.03], [0.0715, PL - 0.022], [0.0715, PL - 0.012], [0.058, PL - 0.002], [0, PL]],
      36
    );
    plunger.add(named(mesh(seal, matRubber), 'seal'));
    syringe.add(plunger);
  }

  // ───────────── 관 · 바늘 · 걸이(고정) ─────────────
  const lineG = named(new THREE.Group(), 'lineG');
  const tubeW = hose(
    [
      [0.768, BY, BZ],
      [0.81, BY + 0.012, BZ],
      [0.86, BY + 0.075, BZ],
      [0.915, BY + 0.09, BZ],
      [VX, BY + 0.062, BZ],
      [VX, 0.748, BZ]
    ],
    0.0105
  );
  {
    const luer = latheX([[0.0184, 0.71], [0.026, 0.71], [0.028, 0.714], [0.028, 0.73], [0.022, 0.735], [0.02, 0.765], [0.012, 0.776], [0, 0.776], [0, 0.719], [0.0184, 0.719], [0.0184, 0.71]], 28).translate(0, BY, BZ);
    lineG.add(named(mesh(luer, plastic(0x6fb7e6, { roughness: 0.3 })), 'luerHub'));
    lineG.add(named(mesh(tubeW.geo, plastic(0xa9d8f5, { roughness: 0.2 })), 'tube'));
    const hub = lathe([[0, 0.7], [0.012, 0.7], [0.022, 0.712], [0.022, 0.746], [0.016, 0.755], [0, 0.755]], 28).translate(VX, 0, BZ);
    lineG.add(named(mesh(hub, matNut), 'needleHub'));
    const nd = lathe([[0, 0.617], [0.0042, 0.624], [0.0055, 0.632], [0.0055, 0.702], [0, 0.702]], 16).translate(VX, 0, BZ);
    lineG.add(named(mesh(nd, steel({ color: 0xd5dde5, roughness: 0.2 })), 'needle'));
    const holder = [
      slabZ(0.49, 0.522, 0.618, 0.722, -0.14, -0.1, 0.006),
      rodX(0.011, 0.506, VX + 0.008, 0.71, -0.12),
      // 관 끝 받침(루어 아래)
      slabZ(0.738, 0.758, 0.683, 0.701, -0.12, BZ + 0.012, 0.004),
      slabZ(0.738, 0.758, 0.697, 0.717, -0.127, -0.108, 0.004),
      // 바늘 고정 고리
      slabZ(VX - 0.01, VX + 0.01, 0.701, 0.719, -0.122, BZ - 0.02, 0.004),
      lathe(tubeProfile(0.0215, 0.033, 0.716, 0.734, 0.003), 28).translate(VX, 0, BZ),
      slabZ(VX - 0.009, VX + 0.009, 0.71, 0.727, BZ - 0.04, BZ - 0.028, 0.003)
    ];
    lineG.add(named(mesh(merge(holder), matCase2), 'holder'));
    setMM(lineG, { kind: 'block' });
    world.add(lineG);
  }
  // 관 속을 가는 약(밀어 넣는 만큼 앞으로)
  const N_DOT = 9;
  const dots = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.0128, 10, 8), matDrug, N_DOT), 'tubeFlow');
  dots.userData.noAO = true;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  world.add(dots);
  // 물방울 모양(아래는 둥글고 위는 뾰족, 꼭지 y 0.019)
  const dropPts: V2[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = Math.PI * (1 - k / 16);
    dropPts.push([k % 16 === 0 ? 0 : 0.0145 * Math.sin(a) * Math.pow(Math.sin(a / 2), 1.4), 0.003 + 0.016 * Math.cos(a)]);
  }
  const drop = named(mesh(lathe(dropPts, 20), matDrug), 'drop');
  setMM(drop, { kind: 'flow' });
  world.add(drop);

  // ───────────── 약병(앞을 잘라 냄) ─────────────
  const vial = named(new THREE.Group(), 'vial');
  vial.position.set(VX, 0, BZ);
  world.add(vial);
  const vialLiquid = named(new THREE.Group(), 'vialLiquid');
  {
    const prof: V2[] = [
      [0, 0.18],
      [0.104, 0.18],
      [0.115, 0.192],
      [0.115, 0.47],
      [0.1, 0.505],
      [0.06, 0.535],
      [0.055, 0.55],
      [0.055, 0.585],
      [0.063, 0.59],
      [0.063, 0.603],
      [0.046, 0.603],
      [0.046, 0.55],
      [0.052, 0.532],
      [0.092, 0.495],
      [0.104, 0.465],
      [0.104, 0.195],
      [0, 0.195]
    ];
    vial.add(named(mesh(lathe(prof, 36, Math.PI / 2, Math.PI), matGlass), 'vialBack'));
    const right = polygonFace(prof);
    const left = polygonFace(prof.map(([x, y]) => [-x, y] as V2).reverse());
    vial.add(named(mesh(merge([right, left]).translate(0, 0, 0.0008), matCut), 'vialCutFace'));
    vialLiquid.add(mesh(lathe([[0, 0], [0.1035, 0], [0.1035, 1], [0, 1]], 36, Math.PI / 2, Math.PI), matDrug));
    const face = mesh(polygonFace([[-0.1035, 0], [0.1035, 0], [0.1035, 1], [-0.1035, 1]]), matDrugCut);
    face.position.z = 0.0016;
    vialLiquid.add(face);
    vialLiquid.position.y = 0.195;
    setMM(vialLiquid, { kind: 'flow' });
    vial.add(vialLiquid);
    setMM(vial, { kind: 'block' });
  }

  // ───────────── 손의 힘 화살표 ─────────────
  const arrowA = handArrow('handArrowA');
  const arrowB = handArrow('handArrowB');
  world.add(arrowA, arrowB);
  const point = (a: THREE.Group, x: number, y: number, z: number, dx: number, dy: number, dz: number): void => {
    a.visible = true;
    a.position.set(x, y, z);
    a.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(dx, dy, dz).normalize());
  };

  // ───────────── 지시선 끝 ─────────────
  const tSyr = tip('tipSyringe', syringe, 0.13,BY + 0.078, BZ - 0.02);
  const tPush = tip('tipPusher', carriage, -0.075, 0.79, 0.128);
  const tStart = tip('tipStart', startBtn, -0.02, 0.03, 0.028);
  const tVial = tip('tipVial', vial, 0.085, 0.36, 0.002);
  const tScrew = tip('tipScrew', world, -0.2,SY + 0.022, SZ + 0.012);
  const tNut = tip('tipNut', nutG, -0.05, SY - 0.045, SZ + 0.03);
  const tMotor = tip('tipMotor', world, -0.79, SY + 0.045, MZ + 0.05);
  const tGear = tip('tipGear', world, -0.701, SY + 0.085, SZ + 0.05);
  const tGuide = tip('tipGuide', world, -0.045, GY, GZ + 0.016);
  const tNeedle = tip('tipNeedle', world, VX + 0.006, 0.665, BZ + 0.002);
  const tDrop = tip('tipDrop', world, VX, 0.6, BZ + 0.012);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '주사기', target: tSyr, k: 0.55, p: [0.08, 1.05, 0.05] },
    { st: 0, text: '밀개', target: tPush, k: 0.55, p: [-0.55, 1.01, 0.1] },
    { st: 0, text: '시작 단추', target: tStart, k: 0.55, p: [-0.25, 0.25, 0.55] },
    { st: 0, text: '약병', target: tVial, k: 0.55, p: [1.02, 0.34, 0.4] },
    { st: 1, text: '나사', target: tScrew, k: 0.42, p: [0.0, 1.0, 0.1] },
    { st: 1, text: '암나사', target: tNut, k: 0.42, p: [-0.34, 0.2, 0.42] },
    { st: 1, text: '모터', target: tMotor, k: 0.42, p: [-0.93, 0.78, 0.0] },
    { st: 1, text: '톱니바퀴', target: tGear, k: 0.42, p: [-0.72, 0.9, 0.1] },
    { st: 1, text: '안내 막대', target: tGuide, k: 0.42, p: [0.12, 0.17, 0.42] },
    { st: 2, text: '바늘', target: tNeedle, k: 0.4, p: [1.15, 0.66, 0.1] },
    { st: 2, text: '약방울', target: tDrop, k: 0.4, p: [1.17, 0.49, 0.15] },
    { st: 2, text: '약병', target: tVial, k: 0.4, p: [1.15, 0.29, 0.2] }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    world.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0; //       한 바퀴 안의 시각
  let clock = 0; //    깜빡임·방울용 흐른 시간
  let stage = 0;
  let turnV = 50; //   슬라이더 값(0 모터 정지 ~ 100 두 배, 50 = 자동)
  const DIGIT = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
  const dm = new THREE.Matrix4();

  const apply = (): void => {
    const q = K.state194(tm);
    screwG.rotation.x = -q.thDeg * RAD;
    pinionG.rotation.x = q.thDeg * K.GEAR_RATIO * RAD;
    carriage.position.x = q.pusher;
    nutG.position.y = -K.NUT_DROP * q.release;
    relBtn.position.y = -0.018 * q.release;
    claws[0]!.position.z = -0.032 * q.release;
    claws[1]!.position.z = 0.032 * q.release;
    clampG.rotation.x = -76 * RAD * q.clampOpen;
    syringe.position.set(-q.syrSlide, q.syrUp, 0);
    plunger.position.x = q.flange;
    const sealX = q.flange + PL;
    liquid.position.x = sealX;
    liquid.scale.x = Math.max(0.002, 0.619 - sealX);
    vial.position.set(VX, q.vialUp, BZ + q.vialOut);
    const h = 0.004 + 0.216 * q.fill; // 새 약병은 비어 있다
    vialLiquid.scale.y = h;
    vialLiquid.visible = q.fill > 0.004;
    // 관 속 약 알갱이: 밀어 넣은 거리만큼 앞으로 간다
    const flow = q.s * 14;
    for (let i = 0; i < N_DOT; i++) {
      const f = (i + (flow % 1)) / N_DOT;
      const p = tubeW.curve.getPointAt(Math.min(1, f));
      dm.makeTranslation(p.x, p.y, p.z);
      dots.setMatrixAt(i, dm);
    }
    dots.instanceMatrix.needsUpdate = true;
    // 약방울: 밀어 넣는 중에 바늘 끝에 맺혀 떨어진다(한 바퀴에 10방울)
    const falling = q.u < K.PUSH_END && q.s < 0.999;
    drop.visible = falling;
    if (falling) {
      const f = (q.s * K.DROPS) % 1;
      const top = 0.617 - 0.019 * (0.6 + 0.9 * K.clamp(f / 0.55, 0, 1)) + 0.004; // 방울 꼭지가 바늘 끝에 붙어 자란다
      const bottom = 0.195 + h + 0.014;
      const grow = K.clamp(f / 0.55, 0, 1);
      const fall = K.clamp((f - 0.55) / 0.45, 0, 1);
      drop.position.set(VX, top - (top - bottom) * fall * fall, BZ);
      drop.scale.setScalar(0.6 + 0.9 * grow);
      tDrop.position.set(VX, drop.position.y, BZ + 0.012);
    }
    // 화면
    const left = Math.round(K.DOSE_ML * (1 - q.s));
    const nums = [Math.floor(left / 10), left % 10];
    for (let d = 0; d < 2; d++) for (let i = 0; i < 7; i++) digits[d]![i]!.visible = ((DIGIT[nums[d]!]! >> i) & 1) === 1;
    const w = Math.max(0.004, 0.3 * (1 - q.s));
    barFill.scale.x = w;
    barFill.position.x = -0.8 + w / 2;
    const running = q.u < K.PUSH_END && turnV > 0;
    lamp.material = running ? lampG : q.phase === '대기' && clock % 0.5 < 0.3 ? lampA : lampOff;
    startBtn.position.z = 0.222 - 0.014 * q.start;

    // 손의 힘
    arrowA.visible = false;
    arrowB.visible = false;
    const u = q.u;
    const inside = stage === 1;
    if (u >= 9.05 && u < 9.75) point(arrowA, q.pusher - 0.047, 0.855 - 0.018 * q.release, 0.04, 0, -1, 0);
    else if (u >= 9.8 && u < 10.8) point(arrowA, q.pusher - 0.15, 0.9, 0.06, -1, 0, 0);
    else if (u >= 10.8 && u < 11.4) point(arrowA, 0.3, 0.96 + 0.05 * q.clampOpen, 0.1 - 0.3 * q.clampOpen, 0, 1, -0.6);
    else if (u >= 11.55 && u < 13.65) {
      const up = u < 12.6;
      point(arrowA, 0.33, BY + q.syrUp + (up ? 0.27 : 0.1), BZ, 0, up ? 1 : -1, 0);
      if (u >= 11.9 && u < 13.3) point(arrowB, VX, q.vialUp + (up ? 0.76 : 0.62), BZ + q.vialOut, 0, up ? 1 : -1, 0);
    } else if (u >= 13.8 && u < 14.4) point(arrowA, 0.3, 0.86 + 0.1 * q.clampOpen, 0.08 - 0.26 * q.clampOpen, 0, -1, 0.35);
    else if (u >= 14.6 && u < 15.4 && !inside) point(arrowA, -0.28, 0.455, 0.262 - 0.014 * q.start, 0.35, -0.35, -1);

    front.visible = !inside;
    cut.visible = inside;
    for (let i = 0; i < TAGS.length; i++) {
      const t = TAGS[i]!;
      // 화면 밖으로 옮기는 중인 물건·안 보이는 방울의 이름표는 숨긴다
      const gone = (t.text === '주사기' && q.syrUp > 0.05) || (t.text === '약병' && q.vialUp + q.vialOut > 0.05) || (t.text === '바늘' && q.vialUp > 0.05) || (t.text === '약방울' && !drop.visible);
      wraps[i]!.visible = t.st === stage && !gone;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const q = K.state194(tm);
    const out: MovementNote[] = [];
    out.push({ label: '밀대 진행', value: `${Math.round(q.s * 100)}%` });
    out.push({ label: '나사 각', value: `${Math.round(q.s * 360 * K.TURNS)}°` });
    out.push({ label: '약방울', value: `${q.drops}방울` });
    out.push({ label: '단계', value: turnV === 0 && q.u < K.PUSH_END ? '대기' : q.phase });
    const principle = [
      '모터가 나사를 돌리면 밀대가 천천히 밀려요.',
      '나사 한 바퀴에 밀대는 조금씩만 앞으로 가요.',
      '바늘 끝에서 약방울이 떨어져 약병에 들어가요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '다 넣으면 단추로 암나사를 떼고 밀개를 되돌린 뒤, 새 주사기와 약병으로 바꿔요. 보라색 화살표는 손으로 하는 일이에요.' });
    if (stage === 1) out.push({ label: '메모', value: '속이 보이게 앞판을 떼어 냈어요.' });
    out.push({ label: '메모', value: '속이 보이게 주사기와 약병의 앞쪽을 잘라 냈어요.' });
    out.push({ label: '메모', value: '나사산 간격과 관 굵기는 크게, 빠르기는 실제보다 훨씬 빠르게 그렸어요.' });
    return out;
  };

  const VIEW0 = { pos: [0.56, 1.3, 2.3] as [number, number, number], target: [0.0, 0.55, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '모터가 나사를 돌리면 밀대가 천천히 밀려요.', view: VIEW0 },
      { id: 'screw', label: '나사와 암나사', hint: '나사 한 바퀴에 밀대는 조금씩만 앞으로 가요.', view: { pos: [-0.57, 0.97, 2.0], target: [-0.31, 0.5, 0] } },
      { id: 'drop', label: '배출', hint: '바늘 끝에서 약방울이 떨어져 약병에 들어가요.', view: { pos: [1.02, 0.9, 1.24], target: [0.8, 0.52, 0.02] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '회전', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '정지', values: { turn: 0 } },
      { label: '빠르게', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      turnV = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      turnV = 50;
      apply();
    },
    isManual: () => turnV !== 50,
    notes,
    update(dt: number, speed: number): void {
      const d = dt * speed;
      clock += d;
      tm = K.advance(tm, d, turnV / 50);
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
