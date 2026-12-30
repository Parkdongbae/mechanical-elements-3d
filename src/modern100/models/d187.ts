// 187 레미콘 차의 도는 통 — 옆모습(x 오른쪽 = 차 뒤쪽). 설계표 187.md · 식 k187.ts. 소리 없음.
// 통은 뒤쪽 입구가 들려 있고, 속의 두 줄 나선 날개가 섞는 방향에서는 콘크리트를 막힌 앞쪽으로 밀고
// 반대로 돌면 입구까지 끌어올려 깔때기 모양 받이 → 홈통 → 거푸집으로 내보낸다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, castIron, chrome, paint, plastic, rubber, steel, wood } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k187';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** 두 점을 잇는 둥근 막대 */
function rodBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, segs = 16): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), segs);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** (x, y) 윤곽을 z0 ~ z1 두께로(모서리를 살짝 깎음) */
function plate(shape: THREE.Shape, z0: number, z1: number, c = 0.008): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, c, 16);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
const poly = (pts: V2[]): THREE.Shape => shapeFrom(pts);

/** x 축 둘레 회전체: (x, r) 윤곽. half 면 뒤쪽(z ≤ 0) 반만 */
function latheX(profile: V2[], half = false, segs = 64): THREE.BufferGeometry {
  const g = lathe(
    profile.map(([s, r]) => [r, s] as V2),
    half ? segs / 2 : segs,
    half ? Math.PI / 2 : 0,
    half ? Math.PI : TAU
  );
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 바퀴: 축 z. 타이어(홈 두 줄) + 휠 + 허브와 볼트 */
function wheel(width: number, side: number, mats: { tyre: THREE.Material; rim: THREE.Material; hub: THREE.Material }): THREE.Group {
  const w = width / 2;
  const g = new THREE.Group();
  const tyre = lathe(
    [
      [0.118, -w + 0.01],
      [0.165, -w],
      [0.19, -w + 0.012],
      [0.2, -w + 0.035],
      [0.2, -0.026],
      [0.188, -0.022],
      [0.188, -0.012],
      [0.2, -0.008],
      [0.2, 0.008],
      [0.188, 0.012],
      [0.188, 0.022],
      [0.2, 0.026],
      [0.2, w - 0.035],
      [0.19, w - 0.012],
      [0.165, w],
      [0.118, w - 0.01],
      [0.118, -w + 0.01]
    ],
    40
  );
  tyre.rotateX(Math.PI / 2);
  g.add(mesh(tyre, mats.tyre));
  const rim = lathe(
    [
      [0, -w + 0.03],
      [0.1, -w + 0.03],
      [0.12, -w + 0.012],
      [0.12, w - 0.012],
      [0.1, w - 0.03],
      [0.05, w - 0.045],
      [0, w - 0.045]
    ],
    32
  );
  rim.rotateX(side > 0 ? Math.PI / 2 : -Math.PI / 2);
  g.add(mesh(rim, mats.rim));
  const bits: THREE.BufferGeometry[] = [cylGeo('z', 0.038, side > 0 ? w - 0.05 : -w + 0.005, side > 0 ? w - 0.005 : -w + 0.05, 0, 0, 24)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    bits.push(cylGeo('z', 0.011, side > 0 ? w - 0.05 : -w + 0.028, side > 0 ? w - 0.028 : -w + 0.05, 0.066 * Math.cos(a), 0.066 * Math.sin(a), 12));
  }
  g.add(mesh(merge(bits), mats.hub));
  return g;
}

interface Path3 {
  pts: THREE.Vector3[];
  len: number[];
  total: number;
}
function setPath(p: Path3): void {
  p.total = 0;
  p.len[0] = 0;
  for (let i = 1; i < p.pts.length; i++) {
    p.total += p.pts[i]!.distanceTo(p.pts[i - 1]!);
    p.len[i] = p.total;
  }
}
function pointOn(p: Path3, d: number, out: THREE.Vector3): void {
  let i = 1;
  while (i < p.pts.length - 1 && p.len[i]! < d) i++;
  const a = p.len[i - 1]!;
  const b = p.len[i]!;
  out.lerpVectors(p.pts[i - 1]!, p.pts[i]!, K.clamp((d - a) / Math.max(1e-6, b - a), 0, 1));
}

/** 0~1 고정 난수(그림이 언제나 같게) */
const rnd = (i: number): number => {
  const x = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
};

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  pos: [number, number, number][];
  tip: THREE.Object3D;
}

export default function buildD187(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(3.95, 1.3);
  stand.position.x = 0.17;
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matCab = paint(0x2f6fc0, { roughness: 0.35, metalness: 0.25 });
  const matGlass = plastic(0x22313f, { roughness: 0.12, metalness: 0.3 });
  const matChassis = paint(0x343a41, { roughness: 0.55, metalness: 0.35 });
  const matBracket = paint(0x66707a, { roughness: 0.5, metalness: 0.4 });
  const matBlade = paint(0xf08c1e, { roughness: 0.42, metalness: 0.25 });
  matBlade.side = THREE.DoubleSide;
  matBlade.flatShading = true;
  const matCut = paint(0xf2c79b, { roughness: 0.8, metalness: 0 });
  matCut.side = THREE.DoubleSide;
  const matConc = paint(0x8e8a82, { roughness: 0.92, metalness: 0 });
  matConc.side = THREE.DoubleSide;
  matConc.flatShading = true;
  const matGravel = paint(0x6b665d, { roughness: 0.95, metalness: 0 });
  matGravel.flatShading = true;
  const matHopper = paint(0x77828d, { roughness: 0.45, metalness: 0.55 });
  matHopper.side = THREE.DoubleSide;
  const matTyre = rubber();
  const matRim = aluminum();
  const matHub = castIron();
  const matSteel = steel();
  const matChrome = chrome();
  const matHose = rubber();
  const matLamp = paint(0xfff1c4, { roughness: 0.2, metalness: 0.2 });
  const matTail = paint(0xc63a30, { roughness: 0.3, metalness: 0.1 });
  const matWood = wood(0xb98a5a);

  // ───────────── 차틀 ─────────────
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const z of [-0.2, 0.2]) parts.push(plate(roundedRect(-1.68, 0.445, 1.15, 0.54, 0.015), z - 0.025, z + 0.025));
    for (const x of [-1.5, -0.95, -0.35, 0.2, 0.62, 1.12]) parts.push(boxGeo(x - 0.025, x + 0.025, 0.46, 0.52, -0.18, 0.18));
    g.add(named(mesh(merge(parts), matChassis), 'chassis'));
  }
  // 바퀴와 축
  {
    const mats = { tyre: matTyre, rim: matRim, hub: matHub };
    const axles: THREE.BufferGeometry[] = [];
    for (const [x, w, zc, nm] of [
      [-1.3, 0.14, 0.35, 'F'],
      [0.42, 0.18, 0.35, 'R1'],
      [0.86, 0.18, 0.35, 'R2']
    ] as [number, number, number, string][]) {
      for (const sd of [1, -1]) {
        const wh = named(wheel(w, sd, mats), `tyre${nm}${sd > 0 ? 'f' : 'b'}`);
        wh.position.set(x, 0.38, sd * zc);
        g.add(wh);
      }
      // 축은 휠 안쪽 면까지
      axles.push(cylGeo('z', 0.03, -(zc - w / 2 + 0.031), zc - w / 2 + 0.031, x, 0.38, 20),boxGeo(x - 0.05, x + 0.05, 0.4, 0.46, -0.22, -0.18), boxGeo(x - 0.05, x + 0.05, 0.4, 0.46, 0.18, 0.22));
    }
    g.add(named(mesh(merge(axles), matChassis), 'axles'));
    const fenders: THREE.BufferGeometry[] = [];
    for (const x of [0.42, 0.86]) {
      for (const sd of [1, -1]) {
        const f = plate(annularSector(0.215, 0.235, 35 * DEG, 145 * DEG), sd > 0 ? 0.24 : -0.45, sd > 0 ? 0.45 : -0.24, 0.004);
        f.translate(x, 0.38, 0);
        fenders.push(f);
      }
    }
    // 흙받이 버팀(차틀에서 흙받이까지)
    for (const x of [0.42, 0.86]) for (const sd of [1, -1]) fenders.push(rodBetween(v3(x, 0.52, sd * 0.215), v3(x, 0.605, sd * 0.25), 0.012, 10));
    g.add(named(mesh(merge(fenders), matChassis), 'fenders'));
  }

  // ───────────── 운전실 ─────────────
  {
    const s = new THREE.Shape();
    s.moveTo(-1.7, 0.539);
    s.lineTo(-1.5, 0.539);
    s.absarc(-1.3, 0.38, 0.255, 141.4 * DEG, 38.6 * DEG, true);
    s.lineTo(-1.035, 0.539);
    s.lineTo(-1.035, 1.32);
    s.absarc(-1.085, 1.32, 0.05, 0, Math.PI / 2, false);
    s.lineTo(-1.46, 1.37);
    s.absarc(-1.46, 1.3, 0.07, Math.PI / 2, 152 * DEG, false);
    s.lineTo(-1.71, 0.98);
    s.closePath();
    g.add(named(mesh(plate(s, -0.44, 0.44, 0.035), matCab), 'cab'));
    const glass: THREE.BufferGeometry[] = [];
    for (const sd of [1, -1]) {
      glass.push(plate(poly([[-1.62, 0.99], [-1.49, 1.25], [-1.4, 1.27], [-1.13, 1.27], [-1.13, 0.99]]), sd > 0 ? 0.438 : -0.448, sd > 0 ? 0.448 : -0.438, 0.003));
    }
    // 앞 유리: 비스듬한 앞면에 붙인 판
    const wind = plate(roundedRect(-0.005, -0.14, 0.012, 0.14, 0.006), -0.36, 0.36, 0.004);
    wind.rotateZ(-30.6 * DEG);
    wind.translate(-1.614, 1.165, 0);
    glass.push(wind);
    g.add(named(mesh(merge(glass), matGlass), 'cabGlass'));
    const trim: THREE.BufferGeometry[] = [];
    // 문틈, 손잡이, 거울 팔
    for (const sd of [1, -1]) {
      const z = sd * 0.442;
      trim.push(boxGeo(-1.105, -1.097, 0.66, 1.29, z - 0.004, z + 0.004));
      trim.push(boxGeo(-1.56, -1.552, 0.68, 0.96, z - 0.004, z + 0.004));
      trim.push(boxGeo(-1.2, -1.13, 0.9, 0.925, z - 0.012, z + 0.012));
      trim.push(rodBetween(v3(-1.63, 0.95, sd * 0.43), v3(-1.74, 1.06, sd * 0.53), 0.01, 10));
      trim.push(plate(roundedRect(-1.765, 0.98, -1.72, 1.16, 0.015), sd > 0 ? 0.5 : -0.57, sd > 0 ? 0.57 : -0.5));
    }
    g.add(named(mesh(merge(trim), matChassis), 'cabTrim'));
    g.add(named(mesh(plate(roundedRect(-1.76, 0.42, -1.682, 0.6, 0.025), -0.45, 0.45), matBracket), 'bumper'));
    const grille: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) grille.push(boxGeo(-1.718, -1.705, 0.62 + i * 0.055, 0.648 + i * 0.055, -0.2, 0.2));
    g.add(named(mesh(merge(grille), matChassis), 'grille'));
    const lamps: THREE.BufferGeometry[] = [];
    for (const z of [-0.33, 0.33]) lamps.push(cylGeo('x', 0.045, -1.728, -1.7, 0.66, z, 24));
    g.add(named(mesh(merge(lamps), matLamp), 'lamps'));
    // 배기관
    g.add(named(mesh(merge([cylGeo('y', 0.032, 0.54, 1.3, -1.0, -0.36, 20), cylGeo('y', 0.042, 0.8, 1.14, -1.0, -0.36, 20), boxGeo(-1.04, -0.97, 0.49, 0.56, -0.38, -0.222)]), matSteel), 'exhaust'));
  }
  // 물탱크
  {
    const t = latheX(
      [
        [-0.74, 0],
        [-0.74, 0.07],
        [-0.71, 0.095],
        [-0.29, 0.095],
        [-0.26, 0.07],
        [-0.26, 0]
      ],
      false,
      40
    );
    t.translate(0, 0.49, 0.35);
    g.add(named(mesh(t, matRim), 'waterTank'));
    g.add(named(mesh(merge([boxGeo(-0.66, -0.63, 0.45, 0.5, 0.22, 0.28), boxGeo(-0.37, -0.34, 0.45, 0.5, 0.22, 0.28)]), matChassis), 'tankArm'));
  }
  // 뒤 범퍼와 꼬리등
  g.add(named(mesh(plate(roundedRect(1.145, 0.43, 1.205, 0.53, 0.02), -0.45, 0.45), matBracket), 'rearBumper'));
  g.add(named(mesh(merge([cylGeo('x', 0.028, 1.2, 1.215, 0.48, 0.38, 20), cylGeo('x', 0.028, 1.2, 1.215, 0.48, -0.38, 20)]), matTail), 'tailLamps'));

  // ───────────── 통의 틀(축 기움) ─────────────
  const drumG = named(new THREE.Group(), 'drum');
  drumG.position.set(K.P0[0], K.P0[1], 0);
  drumG.rotation.z = K.TILT * DEG;
  g.add(drumG);

  // 통 벽 단면: 바깥(앞 → 입구) → 입구 끝 → 안(입구 → 앞). 닫힌 윤곽이라 속이 빈 통 한 덩어리가 된다
  const outerProf: V2[] = [[-0.018, 0], [-0.012, 0.11], ...K.PROFILE];
  const innerProf: V2[] = [...[...K.PROFILE].reverse().map(([s, r]) => [s, r - K.WALL] as V2), [0.006, 0.11], [0.005, 0]];
  const cOut = new THREE.Color(0xe8e4d8);
  const cStripe = new THREE.Color(0xf08c1e);
  const cIn = new THREE.Color(0xb9c0c6);
  /** 통 벽(x 축 둘레). half 면 뒤쪽 반(z ≤ 0). stripes 면 나선 날개가 붙은 자리를 주황 줄로 칠한다 */
  const shellGeo = (half: boolean, stripes: boolean): THREE.BufferGeometry => {
    // 바깥 윤곽은 잘게 나눠 줄무늬 가장자리가 매끈하게
    const prof: { s: number; r: number; outer: boolean }[] = [{ s: -0.018, r: 0, outer: true }, { s: -0.012, r: 0.11, outer: true }];
    for (let i = 0; i <= 140; i++) {
      const s = (K.LEN * i) / 140;
      prof.push({ s, r: K.radiusAt(s), outer: true });
    }
    for (const [s, r] of innerProf) prof.push({ s, r, outer: false });
    const na = half ? 72 : 144;
    const a0 = half ? Math.PI : 0; // 각 a: (y, z) = r(cos a, sin a), π~2π 가 뒤쪽
    const span = half ? Math.PI : TAU;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i + 1 < prof.length; i++) {
      const p = prof[i]!;
      const q = prof[i + 1]!;
      const base = pos.length / 3;
      // 줄무늬를 칠할 때는 격자를 나선(a = 날개 감김 + 일정한 각)에 맞춰 가장자리가 매끈하게
      const twist = (s: number): number => (stripes && p.outer ? K.HELIX_K * s : 0);
      for (let j = 0; j <= na; j++) {
        const a = a0 + (span * j) / na;
        const ap = a + twist(p.s);
        const aq = a + twist(q.s);
        pos.push(p.s, p.r * Math.cos(ap), p.r * Math.sin(ap), q.s, q.r * Math.cos(aq), q.r * Math.sin(aq));
      }
      for (let j = 0; j < na; j++) {
        const v = base + 2 * j;
        idx.push(v, v + 3, v + 1, v, v + 2, v + 3);
      }
      for (let j = 0; j <= na; j++) col.push(0, 0, 0, 0, 0, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const flat = geo.toNonIndexed();
    geo.dispose();
    const P = flat.getAttribute('position') as THREE.BufferAttribute;
    const C = flat.getAttribute('color') as THREE.BufferAttribute;
    const per = na * 6;
    for (let t = 0; t < P.count; t += 3) {
      const seg = prof[Math.floor(t / per)]!;
      let c = seg.outer ? cOut : cIn;
      if (seg.outer && stripes) {
        const x = (P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3;
        const a = (((Math.floor((t % per) / 6) + 0.5) * span) / na) % Math.PI; // 날개 자리(0)에서 벗어난 각
        if (Math.min(a, Math.PI - a) < 17.5 * DEG && x > 0.08 && x < 1.34) c = cStripe;
      }
      for (let k = 0; k < 3; k++) C.setXYZ(t + k, c.r, c.g, c.b);
    }
    return flat;
  };
  const matShell = paint(0xffffff, { roughness: 0.4, metalness: 0.12 });
  matShell.vertexColors = true;
  matShell.side = THREE.DoubleSide;
  const full = named(new THREE.Group(), 'shellFull');
  const half = named(new THREE.Group(), 'shellHalf');
  drumG.add(half);
  // 잘린 면(살구색): 위·아래 벽 단면과 앞 끝
  {
    const band = (sign: number): THREE.BufferGeometry => {
      const pts: V2[] = [];
      for (const [s, r] of outerProf) pts.push([s, r * sign]);
      for (const [s, r] of innerProf) pts.push([s, r * sign]);
      const sh = new THREE.ShapeGeometry(shapeFrom(pts));
      sh.translate(0, 0, 0.0015);
      return sh;
    };
    half.add(named(mesh(shellGeo(true, false), matShell), 'shellCut'));
    half.add(named(mesh(merge([band(1), band(-1)]), matCut), 'cutFace'));
  }
  // 입구 테(말린 테두리)
  const lipFull = new THREE.TorusGeometry(0.18, 0.015, 12, 64);
  lipFull.rotateY(Math.PI / 2);
  lipFull.translate(K.LEN, 0, 0);
  full.add(named(mesh(lipFull, matHub), 'lip'));
  const lipHalf = new THREE.TorusGeometry(0.18, 0.015, 12, 32, Math.PI);
  lipHalf.rotateZ(-Math.PI / 2);
  lipHalf.rotateY(Math.PI / 2);
  lipHalf.translate(K.LEN, 0, 0);
  half.add(named(mesh(lipHalf, matHub), 'lipHalf'));
  // 굴림 테(뒤 롤러 위를 구른다)
  const ringProf: V2[] = [
    [1.362, 0.296],
    [1.366, 0.338],
    [1.434, 0.338],
    [1.438, 0.286],
    [1.362, 0.296]
  ];
  full.add(named(mesh(latheX(ringProf), matHub), 'trackRing'));
  half.add(named(mesh(latheX(ringProf, true), matHub), 'trackRingHalf'));

  // 도는 것: 줄무늬를 칠한 통 겉과 점검 뚜껑(함께 돈다)
  const spinG = named(new THREE.Group(), 'spin');
  setMM(spinG, { kind: 'wheel', axis: 'x' });
  drumG.add(spinG);
  spinG.add(full);
  full.add(named(mesh(shellGeo(false, true), matShell), 'shell'));
  const hatchG = named(new THREE.Group(), 'hatchG');
  spinG.add(hatchG);
  {
    const a = 1.2;
    const s = 0.72;
    const cap = lathe(
      [
        [0, 0],
        [0.105, 0],
        [0.105, 0.012],
        [0.09, 0.024],
        [0, 0.028]
      ],
      32
    );
    const bolts: THREE.BufferGeometry[] = [cap];
    for (let i = 0; i < 8; i++) {
      const b = (i / 8) * TAU;
      bolts.push(cylGeo('y', 0.011, 0.01, 0.034, 0.085 * Math.cos(b), 0.085 * Math.sin(b), 8));
    }
    const hatch = merge(bolts);
    hatch.rotateX(a); // +y → (0, cos a, sin a)
    const r = K.radiusAt(s) - 0.006;
    hatch.translate(s, r * Math.cos(a), r * Math.sin(a));
    hatchG.add(named(mesh(hatch, matBracket), 'hatch'));
  }

  // ───────────── 속 나선 날개 두 줄(꼭짓점을 매번 고쳐 쓴다) ─────────────
  const NB = 260;
  interface Blade {
    geo: THREE.BufferGeometry;
    pos: Float32Array;
    index: Uint16Array;
    n: number;
  }
  const blades: Blade[] = [0, 1].map((n) => {
    const pos = new Float32Array((NB + 1) * 4 * 3);
    const index = new Uint16Array(NB * 24 + 12);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const m = named(mesh(geo, matBlade), `blade${n}`);
    m.frustumCulled = false;
    drumG.add(m);
    return { geo, pos, index, n };
  });
  const setBlades = (th: number, cut: boolean): void => {
    for (const bl of blades) {
      let k = 0;
      for (let i = 0; i <= NB; i++) {
        const s = K.lerp(K.BLADE_S0, K.BLADE_S1, i / NB);
        const a = K.HELIX_K * s + bl.n * Math.PI + th;
        const edge = Math.min(1, (s - K.BLADE_S0) / 0.14, (K.BLADE_S1 - s) / 0.12);
        const ro = K.radiusAt(s) - K.WALL + 0.004;
        const ri = ro - (ro * 0.46 * Math.max(0.12, edge));
        const c = Math.cos(a);
        const sn = Math.sin(a);
        for (const [ss, r] of [
          [s - 0.011, ro],
          [s + 0.011, ro],
          [s + 0.011, ri],
          [s - 0.011, ri]
        ] as [number, number][]) {
          bl.pos[k++] = ss;
          bl.pos[k++] = r * c;
          bl.pos[k++] = r * sn;
        }
      }
      let t = 0;
      const quad = (p: number, q: number, r: number, s: number): void => {
        bl.index[t++] = p;
        bl.index[t++] = q;
        bl.index[t++] = r;
        bl.index[t++] = p;
        bl.index[t++] = r;
        bl.index[t++] = s;
      };
      const inBack = (i: number): boolean =>
        !cut || Math.sin(K.HELIX_K * K.lerp(K.BLADE_S0, K.BLADE_S1, (i + 0.5) / NB) + bl.n * Math.PI + th) <= -0.06;
      for (let i = 0; i < NB; i++) {
        if (!inBack(i)) continue;
        const a = i * 4;
        const b = a + 4;
        for (let e = 0; e < 4; e++) quad(a + e, a + ((e + 1) % 4), b + ((e + 1) % 4), b + e);
        // 잘린 끝 마개
        if (i === 0 || !inBack(i - 1)) quad(a, a + 1, a + 2, a + 3);
        if (i === NB - 1 || !inBack(i + 1)) quad(b, b + 1, b + 2, b + 3);
      }
      bl.geo.setDrawRange(0, t);
      bl.index.fill(0, t); // 남은 칸은 넓이 없는 삼각형
      (bl.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      bl.geo.index!.needsUpdate = true;
      bl.geo.computeVertexNormals();
      bl.geo.computeBoundingSphere();
    }
  };

  // ───────────── 통 안 콘크리트(수평한 윗면, 뒤쪽 반) ─────────────
  const NS = 56;
  const NA = 18;
  const NC = 7;
  const NR = NA + NC + NC; // 둥근 벽 → 윗면 → 잘린 면
  const conPos = new Float32Array((NS * NR + 2) * 3);
  const conGeo = new THREE.BufferGeometry();
  {
    const idx: number[] = [];
    for (let i = 0; i < NS - 1; i++) {
      for (let j = 0; j < NR; j++) {
        const j1 = (j + 1) % NR;
        idx.push(i * NR + j, i * NR + j1, (i + 1) * NR + j1, i * NR + j, (i + 1) * NR + j1, (i + 1) * NR + j);
      }
    }
    for (let j = 0; j < NR; j++) {
      const j1 = (j + 1) % NR;
      idx.push(NS * NR, j1, j);
      idx.push(NS * NR + 1, (NS - 1) * NR + j, (NS - 1) * NR + j1);
    }
    conGeo.setAttribute('position', new THREE.BufferAttribute(conPos, 3));
    conGeo.setIndex(idx);
  }
  const concrete = named(mesh(conGeo, matConc), 'concrete');
  concrete.frustumCulled = false;
  drumG.add(concrete);
  const cosT = Math.cos(K.TILT * DEG);
  const sinT = Math.sin(K.TILT * DEG);
  /** 축 거리 s 에서 콘크리트 윗면(통 좌표 yl) */
  const chordAt = (s: number, surf: number): number => (surf - (K.P0[1] + s * sinT)) / cosT;
  const setConcrete = (level: number, th: number): void => {
    const surf = K.surfaceY(level);
    let k = 0;
    const put = (x: number, y: number, z: number): void => {
      conPos[k++] = x;
      conPos[k++] = y;
      conPos[k++] = z;
    };
    for (let i = 0; i < NS; i++) {
      const s = K.lerp(0.03, 1.72, i / (NS - 1));
      const ri = K.radiusAt(s) - K.WALL - 0.003;
      const c = K.clamp(chordAt(s, surf), -ri, ri);
      const amax = level <= 0.005 ? 0 : Math.acos(K.clamp(-c / ri, -1, 1));
      const top = -ri * Math.cos(amax);
      const zc = -ri * Math.sin(amax);
      for (let j = 0; j < NA; j++) {
        const a = (amax * j) / (NA - 1);
        put(s, -ri * Math.cos(a), -ri * Math.sin(a));
      }
      for (let j = 1; j <= NC; j++) {
        const u = j / NC;
        const z = zc * (1 - u);
        const wave = Math.sin(Math.PI * Math.min(0.999, u * 0.85 + 0.15)) * (0.016 * Math.sin(11 * s + 17 * z + 3 * th) + 0.01 * Math.sin(23 * s - 2 * th));
        put(s, top + (amax > 0.05 ? wave * Math.min(1, amax) : 0), z);
      }
      for (let j = 1; j <= NC; j++) {
        const u = j / (NC + 1);
        put(s, K.lerp(top, -ri, u), 0);
      }
    }
    // 앞·뒤 끝 마개의 가운데
    for (const i of [0, NS - 1]) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let j = 0; j < NR; j++) {
        x += conPos[(i * NR + j) * 3]!;
        y += conPos[(i * NR + j) * 3 + 1]!;
        z += conPos[(i * NR + j) * 3 + 2]!;
      }
      put(x / NR, y / NR, z / NR);
    }
    (conGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    conGeo.computeVertexNormals();
    conGeo.computeBoundingSphere();
  };

  // 자갈: 윗면에 뒹구는 것 + 날개 면에 실려 가는 것
  const stone = new THREE.DodecahedronGeometry(0.026, 0);
  const instanced = (n: number, name: string, parent: THREE.Object3D, mat: THREE.Material): THREE.InstancedMesh => {
    const m = named(new THREE.InstancedMesh(stone, mat, n), name);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.userData.noAO = true;
    parent.add(m);
    return m;
  };
  const N_TOP = 70;
  const N_LIFT = 2 * 5 * 7;
  const topStones = instanced(N_TOP, 'topStones', drumG, matGravel);
  const liftStones = instanced(N_LIFT, 'liftStones', drumG, matGravel);
  setMM(topStones, { kind: 'flow' });
  setMM(liftStones, { kind: 'flow' });
  const dummy = new THREE.Object3D();
  const putStone = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sc: number, spin: number): void => {
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(spin + i, spin * 0.7 + i * 2.1, i);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  };
  const setStones = (level: number, th: number, dir: number): void => {
    const surf = K.surfaceY(level);
    for (let i = 0; i < N_TOP; i++) {
      const s = K.lerp(0.06, 1.55, rnd(i));
      const ri = K.radiusAt(s) - K.WALL - 0.01;
      const c = chordAt(s, surf);
      const ok = level > 0.02 && c > -ri + 0.04 && c < ri - 0.03;
      const w = ok ? Math.sqrt(ri * ri - c * c) : 0;
      const z = -w * (0.08 + 0.84 * rnd(i + 100));
      putStone(topStones, i, s, c + 0.006 + 0.012 * Math.sin(th * 3 + i), z, ok ? 0.55 + 0.6 * rnd(i + 7) : 0.0001, th * (0.6 + rnd(i + 3)));
    }
    let i = 0;
    const per = TAU / K.HELIX_K;
    const phiB = Math.PI * 1.22; // 날개가 콘크리트를 싣는 자리(아래 뒤쪽)
    for (let n = 0; n < 2; n++) {
      const base = (((phiB - n * Math.PI - th) / K.HELIX_K) % per + per) % per;
      for (let c = 0; c < 5; c++) {
        for (let j = 0; j < 7; j++) {
          const d = (j - 3) * 0.16 + (rnd(i) - 0.5) * 0.1;
          const s = base + (c - 0) * per + d / K.HELIX_K + (dir < 0 ? 0.045 : -0.045);
          const r = (K.radiusAt(s) - K.WALL) * (0.74 + 0.19 * rnd(i + 31));
          const phi = phiB + d;
          const reach = dir < 0 ? 1.69 : 1.25;
          const ok = level > 0.03 && s > 0.08 && s < reach && Math.sin(phi) < -0.05;
          putStone(liftStones, i, s, r * Math.cos(phi), r * Math.sin(phi), ok ? (0.75 + 0.6 * rnd(i + 5)) * Math.min(1, 0.45 + level) : 0.0001, th * 0.5);
          i++;
        }
      }
    }
    topStones.instanceMatrix.needsUpdate = true;
    liftStones.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 앞 구동 장치(유압 모터 + 감속기)와 앞 받침 ─────────────
  {
    const box = latheX(
      [
        [-0.135, 0],
        [-0.135, 0.11],
        [-0.11, 0.14],
        [-0.045, 0.145],
        [-0.02, 0.12],
        [-0.012, 0]
      ],
      false,
      40
    );
    const bolts: THREE.BufferGeometry[] = [box];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      bolts.push(cylGeo('x', 0.012, -0.03, -0.004, 0.105 * Math.cos(a), 0.105 * Math.sin(a), 8));
    }
    drumG.add(named(mesh(merge(bolts), matBracket), 'gearbox'));
    const motor = latheX(
      [
        [-0.235, 0],
        [-0.235, 0.045],
        [-0.22, 0.068],
        [-0.155, 0.068],
        [-0.145, 0.052],
        [-0.13, 0.052],
        [-0.13, 0]
      ],
      false,
      32
    );
    const fins: THREE.BufferGeometry[] = [motor];
    for (const x of [-0.208, -0.19, -0.172]) fins.push(latheX([[x, 0.06], [x, 0.08], [x + 0.008, 0.08], [x + 0.008, 0.06], [x, 0.06]], false, 32));
    drumG.add(named(mesh(merge(fins), matCab), 'motor'));
    const ped: THREE.BufferGeometry[] = [];
    for (const sd of [1, -1]) ped.push(plate(poly([[-0.99, 0.538], [-0.76, 0.538],[-0.815, 0.93], [-0.905, 0.91]]), sd > 0 ? 0.14 : -0.2, sd > 0 ? 0.2 : -0.14));
    g.add(named(mesh(merge(ped), matBracket), 'frontPedestal'));
    const hose: THREE.BufferGeometry[] = [];
    const m0 = K.toWorld(-0.21, -0.05);
    for (const z of [0.035, -0.035]) {
      const curve = new THREE.CatmullRomCurve3([v3(m0[0], m0[1], z), v3(-1.0, 0.72, z * 3), v3(-0.99, 0.64, z * 3), v3(-0.99, 0.54, z * 3)]);
      hose.push(new THREE.TubeGeometry(curve, 24, 0.016, 10));
    }
    g.add(named(mesh(merge(hose), matHose), 'hoses'));
  }

  // ───────────── 뒤 받침 롤러 ─────────────
  const rollers: THREE.Group[] = [];
  {
    const yl = -(0.338 + 0.055) * Math.cos(38 * DEG);
    const zz = (0.338 + 0.055) * Math.sin(38 * DEG);
    const lugs: THREE.BufferGeometry[] = [];
    for (const sd of [1, -1]) {
      const r = named(new THREE.Group(), `roller${sd > 0 ? 'F' : 'B'}`);
      r.position.set(1.4, yl, sd * zz);
      const body = latheX([[-0.037, 0], [-0.037, 0.045], [-0.028, 0.055], [0.028, 0.055], [0.037, 0.045], [0.037, 0]], false, 32);
      r.add(mesh(body, matSteel));
      const mark: THREE.BufferGeometry[] = [boxGeo(0.036, 0.041, -0.04, 0.04, -0.007, 0.007), boxGeo(-0.041, -0.036, -0.04, 0.04, -0.007, 0.007)];
      r.add(mesh(merge(mark), matChassis));
      drumG.add(r);
      rollers.push(r);
      drumG.add(named(mesh(cylGeo('x', 0.015, 1.315, 1.485, yl, sd * zz, 16), matChrome), `rollerPin${sd}`));
      for (const s of [1.33, 1.47]) {
        const p = K.toWorld(s, yl);
        lugs.push(plate(roundedRect(p[0] - 0.022, 0.537,p[0] + 0.022, p[1] + 0.022, 0.02), sd > 0 ? 0.195 : -0.256, sd > 0 ? 0.256 : -0.195, 0.005));
      }
    }
    lugs.push(boxGeo(0.56, 0.75, 0.54, 0.6, -0.22, 0.22));
    g.add(named(mesh(merge(lugs), matBracket), 'rearPedestal'));
  }

  // ───────────── 뒤 기둥 두 개 + 넣는 깔때기 + 받이 ─────────────
  {
    const fr: THREE.BufferGeometry[] = [];
    for (const sd of [1, -1]) {
      fr.push(rodBetween(v3(1.1, 0.538, sd * 0.215),v3(1.1, 1.67, sd * 0.22), 0.022));
      fr.push(rodBetween(v3(1.1, 1.66, sd * 0.22), v3(1.07, 1.66, sd * 0.078), 0.014));
      fr.push(rodBetween(v3(1.1, 1.0, sd * 0.22), v3(1.1, 1.0, sd * 0.11), 0.014));
      // 홈통 축을 받는 귀
      fr.push(rodBetween(v3(1.1, 0.9, sd * 0.215), v3(1.155, 0.9, sd * 0.215), 0.02));
    }
    g.add(named(mesh(merge(fr), matBracket), 'rearPosts'));
    const funnel = lathe(
      [
        [0.05, 1.6],
        [0.064, 1.6],
        [0.16, 1.765],
        [0.17, 1.78],
        [0.152, 1.782],
        [0.05, 1.61],
        [0.05, 1.6]
      ],
      40
    );
    funnel.translate(1.05, 0, 0);
    const spout = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v3(1.05, 1.615, 0), v3(1.01, 1.52, 0), v3(0.94, 1.425, 0), v3(0.85, 1.375, 0)]), 24, 0.052, 20, false);
    g.add(named(mesh(merge([funnel, spout]), matHopper), 'loadHopper'));
    const coll = lathe(
      [
        [0.058, 0.925],
        [0.072, 0.925],
        [0.165, 1.062],
        [0.17, 1.078],
        [0.15, 1.078],
        [0.058, 0.94],
        [0.058, 0.925]
      ],
      40
    );
    coll.applyMatrix4(new THREE.Matrix4().set(1, -0.42, 0, 1.085 + 0.42 * 1.075, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
    g.add(named(mesh(coll, matHopper), 'hopper'));
    g.add(named(mesh(cylGeo('z', 0.018, -0.23, 0.23, 1.155, 0.9, 16), matChrome), 'chutePin'));
  }

  // ───────────── 홈통(내릴 때 펴고, 달릴 때 세움) ─────────────
  const CH_LEN = 0.62;
  const chuteG = named(new THREE.Group(), 'chute');
  chuteG.position.set(1.155, 0.9, 0);
  g.add(chuteG);
  const chuteBed = named(new THREE.Group(), 'chuteBed');
  {
    const u = extrude(annularSector(0.07, 0.09, Math.PI, TAU), CH_LEN, 0.003, 24);
    u.rotateY(Math.PI / 2);
    u.translate(CH_LEN / 2 - 0.01, 0, 0);
    chuteG.add(named(mesh(u, matHopper), 'chuteShell'));
    const rails: THREE.BufferGeometry[] = [];
    for (const z of [-0.081, 0.081]) rails.push(rodBetween(v3(-0.01, 0, z), v3(CH_LEN - 0.01, 0, z), 0.012, 12));
    rails.push(cylGeo('z', 0.014, 0.085, 0.125, 0.22, -0.035, 12), boxGeo(0.2, 0.24, -0.06, -0.01, 0.075, 0.095));
    chuteG.add(named(mesh(merge(rails), matCab), 'chuteRim'));
    const bed = extrude(annularSector(0.0001, 0.062, Math.PI, TAU), CH_LEN - 0.04, 0, 24);
    bed.rotateY(Math.PI / 2);
    bed.translate(CH_LEN / 2 - 0.01, -0.004, 0);
    chuteBed.add(mesh(bed, matConc));
    setMM(chuteBed, { kind: 'flow' });
    chuteG.add(chuteBed);
  }
  // 홈통을 올리고 내리는 유압 막대
  const jackBase = v3(1.115, 0.6, 0.12);
  g.add(named(mesh(merge([cylGeo('z', 0.022, 0.09, 0.2, 1.115, 0.6, 16), boxGeo(1.09, 1.14, 0.538, 0.62, 0.17, 0.215)]), matBracket), 'jackFoot'));
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 16);
  unitCyl.translate(0, 0.5, 0);
  const jackTube = named(mesh(unitCyl, matChassis), 'jackTube');
  const jackRod = named(mesh(unitCyl.clone(), matChrome), 'jackRod');
  g.add(jackTube, jackRod);
  const jackTop = v3(0, 0, 0);
  const jackDir = v3(0, 0, 0);
  const UP = v3(0, 1, 0);

  // ───────────── 거푸집과 받은 콘크리트 ─────────────
  {
    const walls: THREE.BufferGeometry[] = [
      plate(roundedRect(1.52, 0.18, 1.56, 0.35, 0.01), -0.27, 0.27),
      plate(roundedRect(2.04, 0.18, 2.08, 0.35, 0.01), -0.27, 0.27),
      plate(roundedRect(1.555, 0.18, 2.045, 0.35, 0.005), -0.27, -0.23),
      plate(roundedRect(1.555, 0.18, 2.045, 0.35, 0.005), 0.23, 0.27)
    ];
    g.add(named(mesh(merge(walls), matWood), 'formwork'));
  }
  const pile = named(mesh(lathe([[0, 0], [0.235, 0], [0.19, 0.045], [0.11, 0.11], [0.035, 0.15], [0, 0.155]], 14), matConc), 'pile');
  pile.position.set(1.8, 0.181, 0);
  setMM(pile, { kind: 'flow' });
  g.add(pile);

  // ───────────── 흐름(넣기 · 내보내기) ─────────────
  const N_FLOW = 90;
  const loadFlow = instanced(N_FLOW, 'loadFlow', g, matConc);
  const outFlow = instanced(N_FLOW, 'outFlow', g, matConc);
  setMM(loadFlow, { kind: 'flow' });
  setMM(outFlow, { kind: 'flow' });
  const loadPath: Path3 = { pts: [v3(1.05, 2.45, 0), v3(1.05, 1.66, 0), v3(1.01, 1.52, 0), v3(0.94, 1.425, 0), v3(0.85, 1.37, 0), v3(0.76, 1.18, 0)], len: [], total: 0 };
  setPath(loadPath);
  const outPath: Path3 = { pts: [v3(0.9, 1.16, 0), v3(1.04, 1.1, 0), v3(1.12, 0.99, 0), v3(1.165, 0.89, 0), v3(1.7, 0.6, 0), v3(1.76, 0.33, 0)], len: [], total: 0 };
  const fp = v3(0, 0, 0);
  const setFlow = (m: THREE.InstancedMesh, path: Path3, clock: number, on: boolean): void => {
    m.visible = on;
    if (!on) return;
    for (let i = 0; i < N_FLOW; i++) {
      const d = ((i / N_FLOW) * path.total + clock * 0.75) % path.total;
      pointOn(path, d, fp);
      putStone(m, i, fp.x + (rnd(i + 11) - 0.5) * 0.04, fp.y + (rnd(i + 23) - 0.5) * 0.02, fp.z + (rnd(i + 41) - 0.5) * 0.06, 0.8 + 0.6 * rnd(i + 53), 0);
    }
    m.instanceMatrix.needsUpdate = true;
  };

  // ───────────── 지시선 자리 ─────────────
  const at = (s: number, yl: number, z: number): [number, number, number] => {
    const p = K.toWorld(s, yl);
    return [p[0], p[1], z];
  };
  const tDrum = tipMesh('tipDrum', g, ...at(0.55, 0.415, 0.0));
  const tMotor = tipMesh('tipMotor', g, ...at(-0.19, 0.02, 0.08));
  const tPed = tipMesh('tipPedestal', g, 0.586, 0.75, 0.256);
  const tLoad = tipMesh('tipLoad', g, 1.05, 1.73, 0.135);
  const tColl = tipMesh('tipHopper', g, 1.1, 1.03, 0.14);
  const tChute = tipMesh('tipChute', chuteG, 0.24, -0.04, 0.092);
  const tBlade = tipMesh('tipBlade', g, 0, 0, 0);
  const tConc = tipMesh('tipConcrete', g, 0, 0, 0);
  const tDrumCut = tipMesh('tipDrumCut', g, ...at(0.3, 0.355, 0.01));
  const tDrum2 = tipMesh('tipDrumRear', g, ...at(1.2, 0.35, 0.01));

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { stages: [0], text: '도는 통', k: 0.6, pos: [[-0.5, 1.9, 0.2]], tip: tDrum },
    { stages: [0], text: '구동 장치', k: 0.55, pos: [[-1.2, 1.68, 0.3]], tip: tMotor },
    { stages: [0], text: '받침 대', k: 0.55, pos: [[0.15, 0.3, 0.75]], tip: tPed },
    { stages: [0], text: '넣는 깔때기', k: 0.55, pos: [[0.45, 2.08, 0.2]], tip: tLoad },
    { stages: [0], text: '받이', k: 0.55, pos: [[1.72, 1.2, 0.2]], tip: tColl },
    { stages: [1], text: '도는 통', k: 0.5, pos: [[-0.72, 1.66, 0.2]], tip: tDrumCut },
    { stages: [1], text: '나선 날개', k: 0.5, pos: [[0.0, 1.85, 0.2]], tip: tBlade },
    { stages: [1], text: '재료', k: 0.5, pos: [[0.35, 0.55, 0.6]], tip: tConc },
    { stages: [2], text: '도는 통', k: 0.45, pos: [[0.55, 1.78, 0.2]], tip: tDrum2 },
    { stages: [2], text: '받이', k: 0.45, pos: [[1.72, 1.2, 0.2]], tip: tColl },
    { stages: [2], text: '홈통', k: 0.45, pos: [[1.9, 0.78, 0.2]], tip: tChute }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${def.stages.join('')}_${def.text}`;
    const sp = tag(def.text, v3(0, 0, 0));
    w.add(leaderTo(sp, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(...def.pos[0]!);
    g.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let auto = true;
  let dirV = 50;
  let angOff = 0; // 조작한 뒤 자동으로 돌아올 때 통 각이 튀지 않게(도)
  const man = { ang: 0, level: 1, chute: 0, pile: 0, mode: 'none' as 'none' | 'load' | 'pour' };
  let blend: { from: K.State187; t: number } | null = null;
  let flowClock = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  interface Now extends K.State187 {
    ang: number;
    speed: number;
  }
  const now = (): Now => {
    if (!auto) {
      return {
        ang: man.ang,
        speed: K.speedOf(dirV),
        level: man.level,
        chute: man.chute,
        pile: man.pile,
        loading: man.mode === 'load',
        pouring: man.mode === 'pour'
      };
    }
    const st = K.autoState(tm);
    if (blend !== null) {
      const u = K.ramp(blend.t, 0, 1.5);
      st.level = K.lerp(blend.from.level, st.level, u);
      st.chute = K.lerp(blend.from.chute, st.chute, u);
      st.pile = K.lerp(blend.from.pile, st.pile, u);
      if (u < 1) {
        st.loading = false;
        st.pouring = st.pouring && st.chute > 0.95;
      }
    }
    return { ...st, ang: K.autoAngle(tm) + angOff, speed: K.autoSpeed(tm) };
  };

  const stepManual = (d: number): void => {
    const sp = K.speedOf(dirV);
    man.ang += sp * d;
    const want = dirV < 0 ? 1 : 0;
    man.chute += K.clamp(want - man.chute, -d * 0.9, d * 0.9);
    if (sp < 0) {
      if (man.chute > 0.99 && man.level > 0) {
        const out = Math.min(man.level, (-sp / K.SPEED_OUT) * (d / 4.4));
        man.level -= out;
        man.pile = Math.min(1, man.pile + out);
      }
      man.mode = man.chute > 0.99 && man.level > 0.001 ? 'pour' : 'none';
    } else if (sp > 0) {
      if (man.chute < 0.02) {
        man.level = Math.min(1, man.level + (sp / K.SPEED_OUT) * (d / 3));
        man.pile = Math.max(0, man.pile - d * 0.4);
      }
      man.mode = man.chute < 0.02 && man.level < 0.999 ? 'load' : 'none';
    }
  };

  const apply = (): void => {
    const n = now();
    const th = n.ang * DEG;
    const cut = stage !== 0;
    full.visible = !cut;
    half.visible = cut;
    hatchG.visible = !cut;
    spinG.rotation.x = th;
    setBlades(th, cut);
    setConcrete(n.level, th);
    setStones(n.level, th, n.speed < 0 || n.pouring ? -1 : 1);
    concrete.visible = n.level > 0.005;
    for (const r of rollers) r.rotation.x = -th * (0.338 / 0.055);

    const ca = K.lerp(62, -28, n.chute) * DEG;
    chuteG.rotation.z = ca;
    chuteBed.visible = n.pouring;
    const lx = 0.22;
    const ly = -0.035;
    jackTop.set(1.155 + lx * Math.cos(ca) - ly * Math.sin(ca), 0.9 + lx * Math.sin(ca) + ly * Math.cos(ca), 0.12);
    jackDir.copy(jackTop).sub(jackBase);
    const L = jackDir.length();
    jackDir.normalize();
    jackTube.position.copy(jackBase);
    jackTube.quaternion.setFromUnitVectors(UP, jackDir);
    jackTube.scale.set(0.024, Math.min(0.19, L), 0.024);
    jackRod.position.copy(jackBase);
    jackRod.quaternion.copy(jackTube.quaternion);
    jackRod.scale.set(0.012, L, 0.012);

    const ph = Math.sqrt(K.clamp(n.pile, 0, 1));
    pile.visible = n.pile > 0.01;
    pile.scale.set(Math.max(0.05, ph), Math.max(0.05, ph), Math.max(0.05, ph));
    const tipX = 1.155 + 0.6 * Math.cos(ca);
    const tipY = 0.9 + 0.6 * Math.sin(ca) - 0.02;
    outPath.pts[4]!.set(tipX, tipY, 0);
    outPath.pts[5]!.set(tipX + 0.07, 0.19 + 0.15 * ph, 0);
    setPath(outPath);
    setFlow(loadFlow, loadPath, flowClock, n.loading);
    setFlow(outFlow, outPath, flowClock, n.pouring);

    // 날개·콘크리트 지시선: 지금 보이는 자리를 따라간다
    const per = Math.PI / K.HELIX_K;
    const sb = 0.42 + (((((1.5 * Math.PI - th) / K.HELIX_K - 0.42) % per) + per) % per);
    const rb = (K.radiusAt(sb) - K.WALL) * 0.75;
    tBlade.position.set(...at(sb, 0, -rb));
    const sc = 0.55;
    const ric = K.radiusAt(sc) - K.WALL;
    const yc = K.clamp(chordAt(sc, K.surfaceY(n.level)), -ric + 0.02, ric);
    tConc.position.set(...at(sc, (yc - ric) / 2, 0.005));
    for (const { w, def } of wraps) w.visible = def.stages.includes(stage) && !(def.text === '재료' && n.level < 0.04);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  const setControl = (id: string, v: number): void => {
    if (id !== 'dir') return;
    if (auto) {
      const n = now();
      man.ang = n.ang;
      man.level = n.level;
      man.chute = n.chute;
      man.pile = n.pile;
      man.mode = n.pouring ? 'pour' : n.loading ? 'load' : 'none';
      auto = false;
      blend = null;
    }
    dirV = K.clamp(v, -100, 100);
    if (stopped()) {
      // 정지 중에는 그 방향으로 돌 때의 모습을 바로 보인다
      if (dirV < 0) {
        man.chute = 1;
        man.level = Math.min(man.level, 0.6);
        if (man.level > 0.001) man.pile = Math.max(man.pile, 1 - man.level);
        man.mode = man.level > 0.001 ? 'pour' : 'none';
      } else if (dirV > 0) {
        man.chute = 0;
        man.pile = 0;
        man.mode = man.level < 0.999 ? 'load' : 'none';
      }
    } else stepManual(0);
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const n = now();
    const state = n.speed > 3 ? '섞기' : n.speed < -3 ? '내보내기' : '정지';
    const out: MovementNote[] = [];
    out.push({ label: '회전', value: state });
    out.push({ label: '통 각', value: `${Math.round(((n.ang % 360) + 360) % 360) % 360}°` });
    out.push({ label: '재료', value: n.loading ? '싣는 중' : n.pouring ? '나오는 중' : n.level > 0.02 ? '통 안' : '다 나옴' });
    const principle = ['통이 돌면 재료가 뒤섞여요.', '나선 날개가 재료를 안쪽으로 끌어당겨요.', '반대로 돌면 재료가 밀려 나와요.'];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) {
      out.push({ label: '메모', value: '겉의 주황 줄무늬는 속의 나선 날개가 붙은 자리예요.' });
      out.push({ label: '메모', value: '달릴 때는 홈통을 세워 두고, 내보낼 때 내려요. 여기서는 차를 세워 놓고 보여 줘요.' });
    } else {
      out.push({ label: '메모', value: '속이 보이게 통의 앞쪽 반을 잘라 냈어요. 살구색이 잘린 면이에요.' });
      out.push({ label: '메모', value: '통 입구가 위로 들려 있어서 섞는 동안에는 콘크리트가 쏟아지지 않아요.' });
    }
    out.push({ label: '메모', value: '재료를 넣는 공장 설비는 그리지 않았고, 시간은 줄였어요. 거푸집에 받은 콘크리트는 다음 번 전에 치워요.' });
    return out;
  };

  const VIEW0 = { pos: [1.32, 1.97, 4.2] as [number, number, number], target: [0.2, 1.05, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '통이 돌면 재료가 뒤섞여요.', view: VIEW0 },
      { id: 'blade', label: '나선 날개', hint: '나선 날개가 재료를 안쪽으로 끌어당겨요.', view: { pos: [0.25, 1.65, 2.75], target: [0.05, 1.13, 0] } },
      { id: 'out', label: '내보내기', hint: '반대로 돌면 재료가 밀려 나와요.', view: { pos: [1.75, 1.79, 2.8], target: [0.98, 0.95, 0] } }
    ],
    setStage,
    controls: [{ id: 'dir', label: '방향', min: -100, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '내보내기', values: { dir: -100 } },
      { label: '섞기', values: { dir: 100 } }
    ],
    setControl,
    resetControls(): void {
      if (auto) return;
      const n = now();
      angOff = man.ang - K.autoAngle(tm);
      auto = true;
      dirV = 50;
      blend = stopped() ? null : { from: n, t: 0 };
      apply();
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      tm += d;
      if (!auto) stepManual(Math.abs(d));
      if (blend !== null) {
        blend.t += Math.abs(d);
        if (blend.t >= 1.5) blend = null;
      }
      // 흐름은 통이 도는 동안에만 흐른다(멈추면 그 자리에)
      if (Math.abs(now().speed) > 3) flowClock += Math.abs(d);
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      stone.dispose();
    }
  };
}
