// 173 자동차 경적 — 달팽이꼴 나팔이 달린 둥근 전자석 경적. 스위치를 누르면 전지의 전기가 접점을 지나
// 코일에 흘러 쇠 진동판(가운데 쇠막대)을 당기고, 진동판의 밀개가 접점 판 스프링을 밀어 전기를 끊는다.
// 판이 되튕기면 다시 이어진다. 그 떨림이 소용돌이 나팔 길을 지나 점점 넓어지며 밖으로 나간다.
// 설계표 docs/modern100-sheets/173.md · 식 kit/k173.ts.
// 좌표: 진동판 축이 x(앞 = +x, 나팔 쪽), y 위, z 카메라 쪽. 진동판 면 x = 0, 축 높이 YC.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, copper, darkSteel, glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, polygonFace, shapeFrom, sweepPlanar, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k173';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const YC = 1.35; // 경적 축 높이
const PURPLE = 0x7a4fd0;

/** 축이 x 인 회전체(단면 (r, x)). half 면 z ≤ 0 쪽만 */
function latheX(profile: V2[], half = false, segs = 64): THREE.BufferGeometry {
  const g = half ? lathe(profile, segs / 2, Math.PI / 2, Math.PI) : lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** 반으로 자른 회전체의 잘린 면(z = 0, 위아래 두 쪽) */
function cutFaces(profile: V2[]): THREE.BufferGeometry {
  const up = polygonFace(profile.map(([r, h]) => [h, r] as V2));
  const dn = polygonFace(profile.map(([r, h]) => [h, -r] as V2));
  const g = merge([up, dn]);
  g.translate(0, 0, 0.0012);
  return g;
}

/** 축이 x 인 원기둥(모따기) */
function rodX(r: number, x0: number, x1: number, c = 0.006, segs = 32): THREE.BufferGeometry {
  return latheX([[0, x0], [r - c, x0], [r, x0 + c], [r, x1 - c], [r - c, x1], [0, x1]], false, segs);
}

/** 모서리가 둥근 상자(x0~x1, y0~y1, z0~z1) */
function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.008): THREE.BufferGeometry {
  const w = x1 - x0;
  const h = y1 - y0;
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  const pts: V2[] = [];
  for (const [sx, sy, a0] of [
    [1, -1, -90],
    [1, 1, 0],
    [-1, 1, 90],
    [-1, -1, 180]
  ] as [number, number, number][]) {
    for (let k = 0; k <= 4; k++) {
      const a = ((a0 + 22.5 * k) * Math.PI) / 180;
      pts.push([(x0 + x1) / 2 + sx * (w / 2 - rr) + rr * Math.cos(a), (y0 + y1) / 2 + sy * (h / 2 - rr) + rr * Math.sin(a)]);
    }
  }
  const g = extrude(shapeFrom(pts), z1 - z0, Math.min(0.004, rr * 0.6), 4);
  g.translate(0, 0, (z0 + z1) / 2);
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

function noShadow(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.castShadow = false;
    c.receiveShadow = false;
    c.userData.noAO = true;
  });
}

/** 꺾은 점들을 지나는 선 */
function pathCurve(pts: [number, number, number][], tension = 0.12): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    pts.map((p) => v3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    tension
  );
}
const wireGeo = (c: THREE.Curve<THREE.Vector3>, r: number): THREE.BufferGeometry => new THREE.TubeGeometry(c, 96, r, 10, false);

// ───────────── 진동판(처지는 원판) ─────────────
interface Disc {
  geo: THREE.BufferGeometry;
  set(d: number): void;
}
function diaphragm(half: boolean): Disc {
  const R = 0.8;
  const NR = 48;
  const NA = half ? 40 : 72;
  const span = half ? Math.PI : Math.PI * 2;
  const TH = 0.009;
  const rOf = (i: number): number => (R * i) / NR;
  const pos = new Float32Array((NR + 1) * (NA + 1) * 2 * 3);
  const idx: number[] = [];
  const at = (s: number, i: number, j: number): number => s * (NR + 1) * (NA + 1) + i * (NA + 1) + j;
  for (let s = 0; s < 2; s++) {
    for (let i = 0; i < NR; i++) {
      for (let j = 0; j < NA; j++) {
        const a = at(s, i, j);
        const b = at(s, i + 1, j);
        const c = at(s, i + 1, j + 1);
        const d = at(s, i, j + 1);
        // s 0 = 앞면(+x), 1 = 뒷면
        if (s === 0) idx.push(a, c, b, a, d, c);
        else idx.push(a, b, c, a, c, d);
      }
    }
  }
  for (let j = 0; j < NA; j++) {
    const a = at(0, NR, j);
    const b = at(1, NR, j);
    const c = at(1, NR, j + 1);
    const d = at(0, NR, j + 1);
    idx.push(a, b, c, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const attr = geo.getAttribute('position') as THREE.BufferAttribute;
  const set = (d: number): void => {
    for (let i = 0; i <= NR; i++) {
      const r = rOf(i);
      const x = -d * K.diaShape(r) + K.diaRipple(r);
      for (let j = 0; j <= NA; j++) {
        // y-z 면의 각. half 면 z ≤ 0
        const th = (span * j) / NA;
        const y = r * Math.cos(th);
        const z = -r * Math.sin(th);
        for (let s = 0; s < 2; s++) attr.setXYZ(at(s, i, j), x + (s === 0 ? TH : -TH), y, z);
      }
    }
    attr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  set(0);
  return { geo, set };
}

/** 진동판의 잘린 면(z = 0) 살구색 띠 */
function diaCut(): Disc {
  const N = 120;
  const R = 0.8;
  const TH = 0.017;
  const pos = new Float32Array((N + 1) * 2 * 3);
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const attr = geo.getAttribute('position') as THREE.BufferAttribute;
  const set = (d: number): void => {
    for (let i = 0; i <= N; i++) {
      const y = -R + (2 * R * i) / N;
      const x = -d * K.diaShape(Math.abs(y)) + K.diaRipple(Math.abs(y));
      attr.setXYZ(i * 2, x - TH, y, 0.002);
      attr.setXYZ(i * 2 + 1, x + TH, y, 0.002);
    }
    attr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  set(0);
  return { geo, set };
}

// ───────────── 접점 판 스프링(휘는 띠) ─────────────
function leafStrip(): Disc {
  const N = 28;
  const X0 = -0.136;
  const HT = 0.006;
  const Y0 = K.LEAF_TOP - K.LEAF_LEN;
  const base = new THREE.BoxGeometry(HT * 2, K.LEAF_LEN, 0.064, 1, N, 1);
  const p0 = Float32Array.from((base.getAttribute('position') as THREE.BufferAttribute).array as Float32Array);
  const attr = base.getAttribute('position') as THREE.BufferAttribute;
  const set = (d: number): void => {
    for (let i = 0; i < attr.count; i++) {
      const y = p0[i * 3 + 1]! + Y0 + K.LEAF_LEN / 2;
      attr.setXYZ(i, p0[i * 3]! + X0 - K.leafBend(y, d), y, p0[i * 3 + 2]! - 0.036);
    }
    attr.needsUpdate = true;
    base.computeVertexNormals();
    base.computeBoundingSphere();
  };
  set(0);
  return { geo: base, set };
}

// ───────────── 나팔(달팽이꼴) ─────────────
/** 벽 가운데 선 (z, y) — y 는 축 기준 */
function spiralPt(th: number, off: number): V2 {
  const r = K.spiralR(th) + off;
  const a = -Math.PI / 2 + th;
  return [r * Math.cos(a), r * Math.sin(a)];
}
function ribbon(line: V2[], half: number): V2[] {
  const L: V2[] = [];
  const R: V2[] = [];
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)]!;
    const b = line[Math.min(line.length - 1, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const p = line[i]!;
    L.push([p[0] + nx * half, p[1] + ny * half]);
    R.push([p[0] - nx * half, p[1] - ny * half]);
  }
  return [...L, ...R.reverse()];
}
/** 세로 면(z-y)에 그린 모양을 x0~x1 두께로 */
function faceX(shape: THREE.Shape, x0: number, x1: number, c = 0.006): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, c, 8);
  g.rotateY(-Math.PI / 2);
  g.translate((x0 + x1) / 2, YC, 0);
  return g;
}
const WT = 0.02; // 벽 반두께
function spiralLine(a: number, b: number, n: number, off = 0): V2[] {
  return Array.from({ length: n + 1 }, (_, i) => spiralPt(a + ((b - a) * i) / n, off));
}
const lipOut: V2[] = [[0, -K.spiralR(4 * Math.PI)], [0.3, -0.876], [0.6, -0.876], [0.72, -0.882], [0.84, -0.91], [0.98, -0.965]];
const lipIn: V2[] = [[0, -K.spiralR(2 * Math.PI)], [0.3, -0.388], [0.6, -0.388], [0.72, -0.38], [0.84, -0.355], [0.98, -0.3]];
function hornOutline(grow: number): V2[] {
  const out = spiralLine(2 * Math.PI, 4 * Math.PI, 120, grow);
  for (const [z, y] of lipOut.slice(1)) out.push([z, y - grow]);
  for (const [z, y] of [...lipIn].reverse().slice(0, -1)) out.push([z, y + grow]);
  return out;
}

/** 나팔 속 길(가운데 선) — 점마다 (z, y, 폭) */
function channelPath(): { z: number; y: number; w: number }[] {
  const out: { z: number; y: number; w: number }[] = [];
  const add = (z: number, y: number, w: number): void => void out.push({ z, y, w });
  add(0, 0, 0.14);
  add(-0.05, -0.19, 0.13);
  const N = 90;
  for (let i = 4; i <= N; i++) {
    const th = (2 * Math.PI * i) / N;
    const r0 = K.spiralR(th);
    const r1 = K.spiralR(th + 2 * Math.PI);
    const r = (r0 + r1) / 2;
    const a = -Math.PI / 2 + th;
    add(r * Math.cos(a), r * Math.sin(a), r1 - r0 - 2 * WT);
  }
  for (let i = 1; i <= 12; i++) {
    const z = (0.98 * i) / 12;
    const flare = K.smooth((z - 0.6) / 0.38);
    add(z, -0.632 - 0.0 * flare, 0.448 + 0.18 * flare);
  }
  return out;
}

export default function buildD173(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(3.5, 2.3);
  stand.position.set(-0.62, 0, 0.12);
  g.add(stand);

  // ───────────── 재질 ─────────────
  const matBody = paint(0x333a43, { roughness: 0.42, metalness: 0.35 });
  const matBodyCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });
  const matHorn = paint(0xc33529, { roughness: 0.32, metalness: 0.15 });
  const matDia = paint(0x2f7fd8, { roughness: 0.3, metalness: 0.45 }); // 떨리는 묶음은 파랑
  matDia.side = THREE.DoubleSide;
  const matDiaCut = paint(0x8cc4ff, { roughness: 0.5, metalness: 0 });
  const matIron = darkSteel({ color: 0x8a949f, roughness: 0.38 });
  matIron.emissive.setHex(0xff7a1a);
  matIron.emissiveIntensity = 0;
  const matArm = darkSteel({ color: 0x5b646e });
  const matMover = paint(0x2f7fd8, { roughness: 0.35, metalness: 0.4 });
  const matLiner = paint(0xc4ced8, { roughness: 0.6, metalness: 0.05 });
  matLiner.side = THREE.DoubleSide;
  const matCoil = copper();
  const matCoilCut = paint(0xf29a5c, { roughness: 0.35, metalness: 0.5 });
  const matBobbin = plastic(0xe9e4d8, { roughness: 0.5 });
  const matBrass = brass();
  const matBolt = steel();
  const matLeaf = paint(0xf2b619, { roughness: 0.3, metalness: 0.55 });
  matLeaf.side = THREE.DoubleSide;
  const matChassis = paint(0x9fb3c4, { roughness: 0.55 });
  const matBracket = steel({ color: 0xaeb8c2, roughness: 0.4 });
  const matRed = plastic(0xd8362f, { roughness: 0.4 });
  const matYellow = plastic(0xf2b619, { roughness: 0.4 });
  const matBlack = plastic(0x26292e, { roughness: 0.55 });
  const matBattery = plastic(0x3d4652, { roughness: 0.45 });
  const matLabel = plastic(0xe9edf1, { roughness: 0.5 });
  const matDot = glow(0x29b6f6, 1.1);

  // ═════════════ 몸통(뒤 통) ═════════════
  const cupProfile: V2[] = [
    [0, -0.6], [0.7, -0.6], [0.755, -0.585], [0.782, -0.55], [0.785, -0.5], [0.785, -0.075], [0.8, -0.058], [0.9, -0.054],
    [0.92, -0.042], [0.92, -0.01], [0.75, -0.01], [0.74, -0.03], [0.74, -0.53], [0.72, -0.558], [0, -0.558]
  ];
  const shellProfile: V2[] = [
    [0.75, 0.01], [0.92, 0.01], [0.92, 0.042], [0.9, 0.054], [0.8, 0.06], [0.77, 0.075], [0.73, 0.12], [0.69, 0.14],
    [0.11, 0.14], [0.11, 0.102], [0.66, 0.102], [0.7, 0.085]
  ];
  const bodyFull = named(new THREE.Group(), 'bodyFull');
  const bodyCut = named(new THREE.Group(), 'bodyCut');
  for (const half of [false, true]) {
    const grp = half ? bodyCut : bodyFull;
    const cup = named(mesh(latheX(cupProfile, half, 96), matBody), half ? 'cupCut' : 'cup');
    const front = named(mesh(latheX(shellProfile, half, 96), matBody), half ? 'frontCut' : 'frontShell');
    for (const m of [cup, front]) m.position.y = YC;
    grp.add(cup, front);
    if (half) {
      const face = named(mesh(merge([cutFaces(cupProfile), cutFaces(shellProfile)]), matBodyCut), 'bodyFace');
      face.position.y = YC;
      grp.add(face);
      // 안쪽은 밝게 칠해 속 부품이 잘 보이게
      const liner = named(mesh(latheX([[0, -0.556], [0.72, -0.556], [0.737, -0.535], [0.737, -0.035]], true, 96), matLiner), 'cupLiner');
      liner.position.y = YC;
      liner.castShadow = false;
      grp.add(liner);
    }
    // 테두리를 조이는 작은 나사들
    const bolts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      if (half && Math.sin(a) > 0) continue;
      const h = hexPrism(0.07, 0.035, false, true);
      h.rotateZ(-Math.PI / 2);
      h.translate(0.068, YC + 0.84 * Math.cos(a), 0.84 * Math.sin(a));
      bolts.push(h);
    }
    grp.add(named(mesh(merge(bolts), matBolt), half ? 'rimBoltsCut' : 'rimBolts'));
    setMM(grp, { kind: 'block' });
    g.add(grp);
  }

  // ═════════════ 설치 쇠(뒤판 가운데 → 차체) ═════════════
  {
    const mount = named(new THREE.Group(), 'mountG');
    const path: V2[] = [[-0.625, 1.46], [-0.625, 1.2], [-0.625, 0.9], [-0.625, 0.62], [-0.635, 0.54], [-0.665, 0.495], [-0.72, 0.475], [-0.82, 0.475], [-0.96, 0.475]];
    const strip = sweepPlanar(path, [[-0.024, -0.11], [0.024, -0.11], [0.024, 0.11], [-0.024, 0.11]], false);
    mount.add(named(mesh(strip, matBracket), 'bracket'));
    const head = hexPrism(0.14, 0.055, false, true);
    head.rotateZ(Math.PI / 2);
    head.translate(-0.675, YC, 0);
    const washer = rodX(0.1, -0.649, -0.6, 0.004);
    washer.translate(0, YC, 0);
    const footBolt = hexPrism(0.11, 0.05, false, true);
    footBolt.translate(-0.83, 0.524, 0);
    mount.add(named(mesh(merge([head, washer, footBolt]), matArm), 'mountBolts'));
    const beam = slab(-1.02, -0.68, 0.18, 0.452, -0.62, 0.55, 0.05);
    mount.add(named(mesh(beam, matChassis), 'chassis'));
    setMM(mount, { kind: 'block' });
    g.add(mount);
  }

  // ═════════════ 속: 쇠심·실패·코일·접점(잘린 모습에서만) ═════════════
  const innerG = named(new THREE.Group(), 'innerG');
  g.add(innerG);
  {
    const coreProfile: V2[] = [[0, -0.558], [0.125, -0.558], [0.125, -0.252], [0.113, -0.24], [0, -0.24]];
    const core = named(mesh(latheX(coreProfile, true, 64), matIron), 'core');
    core.position.y = YC;
    const coreFace = named(mesh(cutFaces(coreProfile), matIron), 'coreFace');
    coreFace.position.y = YC;
    innerG.add(core, coreFace);

    // 코일 실패(플랜지 둘)
    const flanges: THREE.BufferGeometry[] = [];
    const flFaces: THREE.BufferGeometry[] = [];
    for (const [a, b] of [
      [-0.53, -0.51],
      [-0.272, -0.252]
    ] as V2[]) {
      const pr: V2[] = [[0.127, a], [0.36, a], [0.36, b], [0.127, b]];
      flanges.push(latheX([...pr, pr[0]!], true, 64));
      flFaces.push(cutFaces(pr));
    }
    const bob = named(mesh(merge([...flanges, ...flFaces]), matBobbin), 'bobbin');
    bob.position.y = YC;
    innerG.add(bob);

    // 촘촘히 감긴 구리선: 반 고리 30개 + 잘린 동그란 단면 60개
    const layers = 5;
    const turns = 6;
    const caps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0172, 14), matCoilCut, layers * turns * 2);
    const m4 = new THREE.Matrix4();
    let ci = 0;
    for (let l = 0; l < layers; l++) {
      const r = 0.146 + 0.038 * l;
      const tg = new THREE.TorusGeometry(r, 0.0185, 8, 40, Math.PI);
      tg.rotateZ(-Math.PI / 2);
      tg.rotateY(Math.PI / 2);
      const inst = new THREE.InstancedMesh(tg, matCoil, turns);
      inst.name = `turns${l}`;
      for (let t = 0; t < turns; t++) {
        const x = -0.49 + 0.0394 * t + (l % 2) * 0.004;
        inst.setMatrixAt(t, m4.makeTranslation(x, YC, 0));
        for (const s of [1, -1]) caps.setMatrixAt(ci++, m4.makeTranslation(x, YC + s * r, 0.0025));
      }
      inst.castShadow = true;
      innerG.add(inst);
    }
    caps.name = 'turnCaps';
    innerG.add(caps);
  }

  // 접점 뭉치(고정 쪽): 절연 기둥, 고정 접점 팔, 속 전선
  {
    const contactG = named(new THREE.Group(), 'contactG');
    const ins = [slab(-0.558, -0.141, YC + 0.678, YC + 0.718, -0.074, 0, 0.006), slab(-0.558, -0.5, YC + 0.362, YC + 0.432, -0.08, 0, 0.008)];
    contactG.add(named(mesh(merge(ins), matBobbin), 'leafPost'));
    const fixedArm = [
      slab(-0.5, -0.07, YC + 0.377, YC + 0.414, -0.07, -0.002, 0.006),
      slab(-0.101, -0.068, YC + 0.4, YC + 0.505, -0.07, -0.002, 0.006),
      rodX(0.029, -0.116, -0.1, 0.004).translate(0, YC + K.CONTACT_Y, -0.036)
    ];
    contactG.add(named(mesh(merge(fixedArm), matBrass), 'fixedContact'));
    const rivet = rodX(0.033, -0.132, -0.108, 0.006);
    rivet.translate(0, YC + 0.698, -0.036);
    contactG.add(named(mesh(rivet, matBolt), 'leafRivet'));
    setMM(contactG, { kind: 'block' });
    innerG.add(contactG);
  }
  const leaf = leafStrip();
  const leafM = named(mesh(leaf.geo, matLeaf), 'leaf');
  leafM.position.y = YC;
  setMM(leafM, { kind: 'lever' });
  innerG.add(leafM);
  const movingContact = named(mesh(rodX(0.029, -0.13, -0.116, 0.004), matBrass), 'movingContact');
  innerG.add(movingContact);

  // ═════════════ 진동판 + 쇠막대 + 밀개 ═════════════
  const diaFull = diaphragm(false);
  const diaHalf = diaphragm(true);
  const diaEdge = diaCut();
  const diaFullM = named(mesh(diaFull.geo, matDia), 'diaphragmFull');
  diaFullM.position.y = YC;
  setMM(diaFullM, { kind: 'lever' });
  g.add(diaFullM);
  const diaHalfM = named(mesh(diaHalf.geo, matDia), 'diaphragm');
  diaHalfM.position.y = YC;
  setMM(diaHalfM, { kind: 'lever' });
  innerG.add(diaHalfM);
  const diaEdgeM = named(mesh(diaEdge.geo, matDiaCut), 'diaphragmCutFace');
  diaEdgeM.position.y = YC;
  diaEdgeM.castShadow = false;
  innerG.add(diaEdgeM);

  const moverG = named(new THREE.Group(), 'moverG');
  {
    const armProfile: V2[] = [[0, -0.17], [0.125, -0.17], [0.14, -0.155], [0.14, -0.04], [0.11, -0.03], [0.11, -0.008], [0, -0.008]];
    const arm = named(mesh(latheX(armProfile, true, 64), matMover), 'armature');
    arm.position.y = YC;
    const armFace = named(mesh(cutFaces(armProfile), matDiaCut), 'armatureFace');
    armFace.position.y = YC;
    const rivet = named(mesh(latheX([[0, 0.008], [0.075, 0.008], [0.072, 0.024], [0.05, 0.036], [0, 0.04]], true, 48), matBolt), 'frontRivet');
    rivet.position.y = YC;
    moverG.add(arm, armFace, rivet);
    // 밀개: 뒤로 비켜 올라가서 위에서 앞으로 꺾어 접점 판을 민다
    const push = [
      slab(-0.104, -0.076, YC + 0.11, YC + 0.562, -0.15, -0.092, 0.008),
      slab(-0.104, -0.076, YC + 0.526, YC + 0.556, -0.095, -0.006, 0.008)
    ];
    moverG.add(named(mesh(merge(push), matMover), 'striker'));
    // 둥근 끝 패드: 왼쪽 면 −0.108 = 판 스프링 면(−0.130)에서 OPEN_D(0.022) 떨어진 자리
    const pad = slab(-0.108, -0.102, YC + 0.534, YC + 0.546, -0.066, -0.006, 0.004);
    moverG.add(named(mesh(pad, matBobbin), 'strikerPad'));
    setMM(moverG, { kind: 'lever' });
    innerG.add(moverG);
  }

  // ═════════════ 단자(몸통 위) ═════════════
  const TERM_X = [-0.3, -0.5] as const; // 0 = 스위치에서 오는 전선, 1 = 전지 (−)로 가는 전선
  {
    const termG = named(new THREE.Group(), 'termG');
    const col: THREE.BufferGeometry[] = [];
    const tabs: THREE.BufferGeometry[] = [];
    for (const x of TERM_X) {
      const c = lathe([[0, 0], [0.068, 0], [0.068, 0.03], [0.05, 0.046], [0, 0.046]], 32);
      c.translate(x, YC + 0.778, -0.08);
      col.push(c);
      tabs.push(slab(x - 0.028, x + 0.028, YC + 0.82, YC + 0.91, -0.095, -0.065, 0.01));
      tabs.push(slab(x - 0.016, x + 0.016, YC + 0.73, YC + 0.83, -0.092, -0.068, 0.006));
    }
    termG.add(named(mesh(merge(col), matBobbin), 'termCollar'));
    termG.add(named(mesh(merge(tabs), matBrass), 'terminals'));
    for (const [i, x] of TERM_X.entries()) {
      const boot = lathe([[0, 0], [0.05, 0], [0.052, 0.01], [0.038, 0.1], [0, 0.1]], 24);
      boot.translate(x, YC + 0.87, -0.08);
      termG.add(named(mesh(boot, i === 0 ? matYellow : matBlack), `boot${i}`));
    }
    setMM(termG, { kind: 'block' });
    g.add(termG);
  }

  // ═════════════ 전지 ═════════════
  const BX = -1.86;
  const BZ = -0.36;
  {
    const bat = named(new THREE.Group(), 'batteryG');
    bat.add(named(mesh(slab(BX - 0.3, BX + 0.3, 0.18, 0.8, BZ - 0.42, BZ + 0.42, 0.06), matBattery), 'batteryCase'));
    bat.add(named(mesh(slab(BX - 0.31, BX + 0.31, 0.79, 0.86, BZ - 0.43, BZ + 0.43, 0.025), matBlack), 'batteryLid'));
    bat.add(named(mesh(slab(BX - 0.22, BX + 0.22, 0.34, 0.66, BZ + 0.415, BZ + 0.426, 0.04), matLabel), 'batteryLabel'));
    const sym = [
      slab(BX - 0.17, BX - 0.07, 0.49, 0.515, BZ + 0.42, BZ + 0.432, 0.004),
      slab(BX - 0.1325, BX - 0.1075, 0.452, 0.552, BZ + 0.42, BZ + 0.432, 0.004)
    ];
    bat.add(named(mesh(merge(sym), matRed), 'plusSign'));
    bat.add(named(mesh(slab(BX + 0.07, BX + 0.17, 0.49, 0.515, BZ + 0.42, BZ + 0.432, 0.004), matBlack), 'minusSign'));
    for (const [sx, m, nm] of [
      [-0.15, matRed, 'postPlus'],
      [0.15, matBlack, 'postMinus']
    ] as [number, THREE.Material, string][]) {
      const post = lathe([[0, 0], [0.09, 0], [0.09, 0.025], [0.062, 0.035], [0.055, 0.11], [0.046, 0.12], [0, 0.12]], 32);
      post.translate(BX + sx, 0.855, BZ + 0.12);
      bat.add(named(mesh(post, matBolt), nm));
      const cap = lathe([[0, 0], [0.075, 0], [0.075, 0.055], [0.055, 0.075], [0, 0.075]], 32);
      cap.translate(BX + sx, 0.93, BZ + 0.12);
      bat.add(named(mesh(cap, m), `${nm}Cap`));
    }
    setMM(bat, { kind: 'block' });
    g.add(bat);
  }

  // ═════════════ 스위치(누름 단추) ═════════════
  const SX = -1.34;
  const SZ = 0.86;
  const button = named(new THREE.Group(), 'buttonG');
  {
    const sw = named(new THREE.Group(), 'switchG');
    const house = lathe([[0, 0.18], [0.27, 0.18], [0.27, 0.215], [0.235, 0.235], [0.22, 0.38], [0.2, 0.4], [0.15, 0.4], [0.15, 0.3], [0, 0.3]], 48);
    house.translate(SX, 0, SZ);
    sw.add(named(mesh(house, matBlack), 'switchHouse'));
    const lugs = [slab(SX - 0.3, SX - 0.19, 0.25, 0.31, SZ - 0.03, SZ + 0.03, 0.008), slab(SX + 0.19, SX + 0.3, 0.25, 0.31, SZ - 0.03, SZ + 0.03, 0.008)];
    sw.add(named(mesh(merge(lugs), matBrass), 'switchLugs'));
    setMM(sw, { kind: 'block' });
    g.add(sw);
    const cap = lathe([[0, 0.34], [0.14, 0.34], [0.14, 0.47], [0.125, 0.495], [0.07, 0.512], [0, 0.515]], 48);
    button.add(named(mesh(cap, matRed), 'buttonCap'));
    button.position.set(SX, 0, SZ);
    setMM(button, { kind: 'slider' });
    g.add(button);
  }
  // 누르는 힘(보라)
  const pressArrow = named(new THREE.Group(), 'pressForce');
  {
    const m = glow(PURPLE, 0.9);
    pressArrow.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 16).translate(0, 0.25, 0), m));
    pressArrow.add(mesh(new THREE.ConeGeometry(0.095, 0.15, 24).rotateX(Math.PI).translate(0, 0.075, 0), m));
    noShadow(pressArrow);
    setMM(pressArrow, { kind: 'arrow' });
    g.add(pressArrow);
  }

  // ═════════════ 전선 ═════════════
  const TY = YC + 0.95;
  const outA = pathCurve([
    [BX - 0.15, 1.0, BZ + 0.12], [BX - 0.15, 1.14, BZ + 0.14], [BX - 0.08, 1.02, 0.25], [-1.76, 0.5, 0.66], [-1.72, 0.29, 0.83], [SX - 0.3, 0.28, SZ]
  ], 0.4);
  const outB = pathCurve([
    [SX + 0.29, 0.28, SZ], [-0.93, 0.3, 0.9], [-0.82, 0.55, 0.9], [-0.76, 1.35, 0.82], [-0.6, 2.12, 0.55],
    [-0.4, 2.45, 0.18], [TERM_X[0], 2.43, -0.08], [TERM_X[0], TY + 0.01, -0.08]
  ], 0.35);
  const outC = pathCurve([
    [TERM_X[1], TY + 0.01, -0.08], [TERM_X[1], 2.46, -0.1], [-0.7, 2.5, -0.28], [-1.2, 2.05, -0.42], [-1.6, 1.3, -0.34], [BX + 0.15, 1.12, BZ + 0.12], [BX + 0.15, 1.0, BZ + 0.12]
  ], 0.35);
  {
    const wires = named(new THREE.Group(), 'wireG');
    wires.add(named(mesh(wireGeo(outA, 0.026), matRed), 'wirePlus'));
    wires.add(named(mesh(wireGeo(outB, 0.026), matYellow), 'wireSwitch'));
    wires.add(named(mesh(wireGeo(outC, 0.026), matBlack), 'wireMinus'));
    setMM(wires, { kind: 'block' });
    g.add(wires);
  }
  // 속 전선: 단자 → 판 스프링 → 접점 → 코일 → 단자
  const inLead = pathCurve([
    [TERM_X[0], YC + 0.76, -0.08], [TERM_X[0], YC + 0.722, -0.03], [-0.27, YC + 0.722, 0.004], [-0.16, YC + 0.722, 0.004], [-0.128, YC + 0.7, -0.01]
  ]);
  const coilTop = pathCurve([[-0.36, YC + 0.378, -0.03], [-0.36, YC + 0.34, -0.02], [-0.37, YC + 0.3, 0.0]]);
  const coilBack = pathCurve([
    [-0.49, YC - 0.298, -0.02], [-0.52, YC - 0.4, -0.12], [-0.545, YC - 0.42, -0.2], [-0.545, YC, -0.3], [-0.545, YC + 0.5, -0.2], [-0.52, YC + 0.66, -0.1], [TERM_X[1], YC + 0.76, -0.08]
  ], 0.3);
  {
    const w = named(new THREE.Group(), 'innerWires');
    w.add(named(mesh(wireGeo(inLead, 0.013), matYellow), 'leadLeaf'));
    w.add(named(mesh(wireGeo(coilTop, 0.014), matCoil), 'leadCoilTop'));
    w.add(named(mesh(wireGeo(coilBack, 0.016), matBlack), 'leadCoilBack'));
    setMM(w, { kind: 'block' });
    innerG.add(w);
  }

  // ═════════════ 전류 점(+ → 스위치 → 접점 → 코일 → −) ═════════════
  const dotPath = new THREE.CurvePath<THREE.Vector3>();
  {
    const seg = (a: [number, number, number], b: [number, number, number]): THREE.LineCurve3 => new THREE.LineCurve3(v3(...a), v3(...b));
    dotPath.add(outA);
    dotPath.add(seg([SX - 0.3, 0.28, SZ], [SX + 0.29, 0.28, SZ]));
    dotPath.add(outB);
    dotPath.add(seg([TERM_X[0], TY, -0.08], [TERM_X[0], YC + 0.76, -0.08]));
    dotPath.add(inLead);
    const z = 0.014;
    const pts: [number, number, number][] = [
      [-0.128, YC + 0.7, -0.01], [-0.136, YC + 0.66, z], [-0.136, YC + 0.48, z], [-0.116, YC + 0.47, z], [-0.085, YC + 0.45, z],
      [-0.085, YC + 0.396, z], [-0.36, YC + 0.396, z], [-0.36, YC + 0.32, z], [-0.37, YC + 0.298, z]
    ];
    for (let i = 1; i < pts.length; i++) dotPath.add(seg(pts[i - 1]!, pts[i]!));
    // 코일을 감아 도는 길(잘린 면의 위아래를 오간다)
    // 윗줄을 지나 쇠심 뒤를 돌아(가려진다) 아랫줄로 나온다 — 전류는 쇠심을 뚫지 않는다
    dotPath.add(seg([-0.37, YC + 0.298, z], [-0.43, YC + 0.298, z]));
    const back: [number, number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const a = (Math.PI * i) / 12;
      back.push([-0.43, YC + 0.298 * Math.cos(a), z - 0.3 * Math.sin(a)]);
    }
    dotPath.add(pathCurve(back, 0.5));
    dotPath.add(seg([-0.43, YC - 0.298, z], [-0.49, YC - 0.298, z]));
    dotPath.add(coilBack);
    dotPath.add(seg([TERM_X[1], YC + 0.76, -0.08], [TERM_X[1], TY, -0.08]));
    dotPath.add(outC);
  }
  const DOTS = 44;
  const dotLen = dotPath.getLength();
  const dotMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.031, 12, 10), matDot, DOTS);
  dotMesh.name = 'currentDots';
  dotMesh.frustumCulled = false;
  dotMesh.userData.noAO = true;
  setMM(dotMesh, { kind: 'flow' });
  g.add(dotMesh);

  // ═════════════ 힘 화살표(당기는 힘 · 되튕기는 힘) · 접점 불꽃 ═════════════
  const mkArrow = (name: string, color: number, dirX: number): THREE.Group => {
    const a = named(new THREE.Group(), name);
    const m = glow(color, 0.85);
    a.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 14).translate(0, -0.025, 0), m));
    a.add(mesh(new THREE.ConeGeometry(0.06, 0.09, 20).translate(0, 0.08, 0), m));
    a.rotation.z = (-dirX * Math.PI) / 2;
    a.position.set(-0.1, YC - 0.23, 0.05);
    noShadow(a);
    setMM(a, { kind: 'arrow' });
    innerG.add(a);
    return a;
  };
  const pullArrow = mkArrow('pullForce', 0xff7a00, -1);
  const backArrow = mkArrow('springForce', 0x1f9d55, 1);

  const starShape: V2[] = [];
  for (let k = 0; k < 16; k++) {
    const r = k % 2 === 0 ? 0.075 : 0.03;
    const a = (k / 16) * Math.PI * 2;
    starShape.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const fm = glow(0xffc21a, 1.2);
  fm.depthTest = false;
  fm.depthWrite = false;
  const spark = named(mesh(extrude(shapeFrom(starShape), 0.004, 0, 2), fm), 'spark');
  spark.renderOrder = 8;
  noShadow(spark);
  setMM(spark, { kind: 'flow' });
  innerG.add(spark);

  // ═════════════ 나팔 ═════════════
  const hornG = named(new THREE.Group(), 'hornG');
  const coverG = named(new THREE.Group(), 'coverG');
  const cutWalls = named(new THREE.Group(), 'wallFaces');
  g.add(hornG);
  {
    const outline = shapeFrom(hornOutline(0.028));
    outline.holes.push(circlePath(0, 0, 0.095));
    hornG.add(named(mesh(faceX(outline, 0.14, 0.174), matHorn), 'hornBack'));
    const walls = [
      shapeFrom(ribbon(spiralLine(0, 4 * Math.PI, 260), WT)),
      shapeFrom(ribbon(lipOut, WT)),
      shapeFrom(ribbon(lipIn, WT))
    ];
    hornG.add(named(mesh(merge(walls.map((s) => faceX(s, 0.168, 0.49, 0.005))), matHorn), 'hornWalls'));
    cutWalls.add(named(mesh(merge(walls.map((s) => faceX(s, 0.488, 0.494, 0))), matBodyCut), 'wallCut'));
    coverG.add(named(mesh(faceX(shapeFrom(hornOutline(0.028)), 0.488, 0.524, 0.012), matHorn), 'hornCover'));
    const ridge = shapeFrom(ribbon(spiralLine(1.2, 4 * Math.PI, 200), 0.016));
    coverG.add(named(mesh(faceX(ridge, 0.516, 0.54, 0.006), matHorn), 'coverRib'));
    const cap = rodX(0.1, 0.515, 0.56, 0.018);
    cap.translate(0, YC, 0);
    coverG.add(named(mesh(cap, matBolt), 'coverCap'));
    hornG.add(coverG, cutWalls);
    setMM(hornG, { kind: 'block' });
  }

  // 나팔 속을 지나는 공기 떨림(길 폭만큼 넓어지는 띠)
  const chan = channelPath();
  const chanAcc: number[] = [0];
  for (let i = 1; i < chan.length; i++) chanAcc.push(chanAcc[i - 1]! + Math.hypot(chan[i]!.z - chan[i - 1]!.z, chan[i]!.y - chan[i - 1]!.y));
  const chanLen = chanAcc[chanAcc.length - 1]!;
  const matAir = glow(0x1aa6e8, 0.9);
  const pulses: THREE.Mesh[] = [];
  const pulseGeo = slab(-0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 0.2);
  for (let i = 0; i < 12; i++) {
    const p = named(mesh(pulseGeo, matAir), `airPulse${i}`);
    noShadow(p);
    setMM(p, { kind: 'flow' });
    g.add(p);
    pulses.push(p);
  }
  // 밖으로 퍼지는 소리
  const waves: THREE.Mesh[] = [];
  const waveGeo = new THREE.TorusGeometry(1, 0.055, 8, 56);
  const matWave = glow(0x2f8fdd, 0.9);
  for (let i = 0; i < 8; i++) {
    const w = named(mesh(waveGeo, matWave), `soundWave${i}`);
    noShadow(w);
    setMM(w, { kind: 'flow' });
    g.add(w);
    waves.push(w);
  }

  // ═════════════ 지시선 끝 ═════════════
  const tSwitch = tip('tipSwitch', g, SX, 0.44, SZ + 0.14);
  const tBattery = tip('tipBattery', g, BX - 0.1, 0.62, BZ + 0.43);
  const tHorn = tip('tipHorn', g, 0.54, YC + 0.56, 0.12);
  const tMouth = tip('tipMouth', g, 0.45, YC - 0.95, 0.9);
  const tDia = tip('tipDia', innerG, 0.012, YC - 0.62, 0.004);
  const tCoil = tip('tipCoil', innerG, -0.45, YC - 0.3, 0.02);
  const tCore = tip('tipCore', innerG, -0.3, YC - 0.05, 0.004);
  const tContact = tip('tipContact', innerG, -0.085, YC + 0.45, 0.004);
  const tThroat = tip('tipThroat', g, 0.3, YC - 0.14, -0.06);
  const tWide = tip('tipWide', g, 0.45, YC - 0.6, 0.55);
  const tPulse = tip('tipPulse', g, 0.45, YC + 0.3, -0.45);

  // ═════════════ 이름표 ═════════════
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    p: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '나팔', target: tHorn, k: 0.95, p: [0.66, 2.42, 0.2] },
    { st: 0, text: '스위치', target: tSwitch, k: 0.95, p: [-1.2, 0.34, 1.5] },
    { st: 0, text: '전지', target: tBattery, k: 0.95, p: [-2.0, 1.55, 0.1] },
    { st: 0, text: '소리', target: tMouth, k: 0.95, p: [0.95, 0.62, 1.2] },
    { st: 1, text: '진동판', target: tDia, k: 0.55, p: [0.52, YC - 0.66, 0.1] },
    { st: 1, text: '접점', target: tContact, k: 0.55, p: [0.46, YC + 0.62, 0.1] },
    { st: 1, text: '코일', target: tCoil, k: 0.55, p: [-1.02, YC - 0.52, 0.1] },
    { st: 1, text: '쇠심', target: tCore, k: 0.55, p: [-1.02, YC + 0.12, 0.1] },
    { st: 2, text: '좁은 입구', target: tThroat, k: 0.68, p: [0.7, YC + 0.42, 1.02] },
    { st: 2, text: '넓은 입', target: tWide, k: 0.68, p: [0.6, YC - 0.2, 1.38] },
    { st: 2, text: '공기 떨림', target: tPulse, k: 0.68, p: [0.55, YC + 1.02, -0.55] }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ═════════════ 상태 ═════════════
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  let on = false; //       조작으로 누른 상태
  let pressT = 0; //       조작으로 누른 시각
  let relT = 0; //         조작으로 뗀 시각
  let fromD = 0; //        바뀌는 순간의 끌림
  let fromB = 0; //        바뀌는 순간의 단추 눌림
  let chT = -1e9; //       바뀐 시각
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  interface State {
    b: number; //      단추 눌림 0..1
    live: boolean; //  스위치가 이어졌는가
    d: number; //      진동판 끌림
    tau: number; //    떨림 시작부터의 시간
    flow: number; //   전류 점이 흐른 시간
  }
  const state = (): State => {
    if (mode === 'auto') {
      const c = K.mod(tm, K.T);
      let b = K.autoPress(tm);
      let d = K.autoD(tm);
      const k = K.smooth((tm - chT) / 0.35);
      if (k < 1) {
        b += (fromB - b) * (1 - k);
        d = K.clamp(d + (fromD - d) * (1 - k), 0, K.AMP);
      }
      return { b, live: b > 0.95, d, tau: c - K.START, flow: K.autoFlow(tm) };
    }
    const still = stopped();
    if (on) {
      const tau = still ? 0 : tm - pressT;
      const k = still ? 1 : K.smooth((tm - pressT) / 0.2);
      const d = K.clamp(K.cycleD(tau) + fromD * (1 - k), 0, K.AMP);
      return { b: fromB + (1 - fromB) * k, live: true, d, tau, flow: K.cumClosed(tau) };
    }
    const k = still ? 1 : K.smooth((tm - relT) / 0.3);
    return { b: fromB * (1 - k), live: false, d: fromD * (1 - k), tau: 0, flow: 0 };
  };

  /** 공기 떨림이 나팔 입구에서 떠난 뒤의 시간들(가장 최근 것부터) */
  const emitted = (): number[] => {
    const out: number[] = [];
    const push = (age: number): void => {
      if (age >= 0 && age < K.TRAVEL + K.WAVE_LIFE && out.length < 4) out.push(age);
    };
    if (mode === 'auto') {
      const c = K.mod(tm, K.T);
      for (let n = K.CYCLES - 1; n >= 0; n--) push(c - (K.START + (n + K.EMIT) * K.PERIOD));
    } else if (!stopped()) {
      const end = on ? tm : relT;
      const last = Math.floor((end - pressT) / K.PERIOD - K.EMIT);
      for (let n = last; n >= Math.max(0, last - 3); n--) push(tm - (pressT + (n + K.EMIT) * K.PERIOD));
    }
    return out;
  };

  const m4 = new THREE.Matrix4();
  const tmp = v3(0, 0, 0);
  const apply = (): void => {
    const s = state();
    const closed = K.closedAt(s.d);
    const current = s.live && closed;

    diaFull.set(s.d);
    diaHalf.set(s.d);
    diaEdge.set(s.d);
    moverG.position.x = -s.d;
    leaf.set(s.d);
    movingContact.position.set(-K.leafBend(K.CONTACT_Y, s.d), YC + K.CONTACT_Y, -0.036);
    button.position.y = -0.038 * s.b;

    matIron.emissiveIntensity = current ? 0.42 : 0;
    pullArrow.visible = current && stage === 1;
    backArrow.visible = !closed && stage === 1;
    const br = K.mod(s.tau / K.PERIOD, 1);
    const sparkOn = s.live && s.tau > 0 && br > K.PHI_C + 0.002 && br < K.PHI_C + 0.09;
    spark.visible = sparkOn && stage === 1;
    spark.position.set(-0.118 - K.leafBend(K.CONTACT_Y, s.d) * 0.5, YC + K.CONTACT_Y, 0.02);

    pressArrow.visible = stage === 0 && s.b > 0.02 && (mode === 'auto' ? K.mod(tm, K.T) < K.END : on);
    pressArrow.position.set(SX, 0.55 - 0.038 * s.b, SZ);

    dotMesh.visible = s.live;
    for (let i = 0; i < DOTS; i++) {
      const u = K.mod(i / DOTS + (s.flow * 1.1) / dotLen, 1);
      dotPath.getPointAt(u, tmp);
      // 몸통 속(좁은 곳)의 점은 작게
      const inBody = tmp.x > -0.57 && tmp.x < 0 && Math.abs(tmp.y - YC) < 0.74 ? 0.6 : 1;
      m4.makeScale(inBody, inBody, inBody).setPosition(tmp);
      dotMesh.setMatrixAt(i, m4);
    }
    dotMesh.instanceMatrix.needsUpdate = true;

    // 공기 떨림: 나팔 속(원리 단계에서 덮개를 떼고 본다) → 입 밖의 소리
    const ages = emitted();
    for (let i = 0; i < 12; i++) {
      // 떨림 하나 = 띠 셋(앞의 것이 진하고 뒤따르는 둘은 얇게)
      const trail = i % 3;
      const p = pulses[i]!;
      const lead = ages[Math.floor(i / 3)];
      const age = lead === undefined ? undefined : lead - 0.11 * trail;
      const inside = age !== undefined && age >= 0 && age < K.TRAVEL && stage === 2;
      p.visible = inside;
      if (inside) {
        const want = (age / K.TRAVEL) * chanLen;
        let j = 1;
        while (j < chan.length - 1 && chanAcc[j]! < want) j++;
        const a = chan[j - 1]!;
        const b = chan[j]!;
        const f = K.clamp((want - chanAcc[j - 1]!) / Math.max(1e-6, chanAcc[j]! - chanAcc[j - 1]!), 0, 1);
        const z = a.z + (b.z - a.z) * f;
        const y = a.y + (b.y - a.y) * f;
        const wid = Math.max(0.06, (a.w + (b.w - a.w) * f) * 0.86);
        // 띠의 긴 쪽(local y)은 길에 직각
        p.position.set(0.33, YC + y, z);
        p.rotation.set(Math.atan2(b.y - a.y, b.z - a.z) * -1, 0, 0);
        p.scale.set(0.24 - 0.04 * trail, wid, 0.06 - 0.018 * trail);
      }
    }
    for (let i = 0; i < 8; i++) {
      // 소리 하나 = 잇따라 나가는 고리 둘
      const w = waves[i]!;
      const age = ages[Math.floor(i / 2)];
      const q = age === undefined ? -1 : (age - K.TRAVEL - 0.26 * (i % 2)) / K.WAVE_LIFE;
      w.visible = q >= 0 && q < 1 && stage !== 1;
      if (w.visible) {
        const r = 0.14 + 0.24 * q;
        w.position.set(0.33, YC - 0.632, 1.03 + 0.5 * q);
        w.scale.set(r, r, r * (1 - 0.6 * q));
      }
    }

    bodyFull.visible = stage !== 1;
    bodyCut.visible = stage === 1;
    innerG.visible = stage === 1;
    diaFullM.visible = stage !== 1;
    hornG.visible = stage !== 1;
    coverG.visible = stage === 0;
    cutWalls.visible = stage === 2;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ═════════════ 화면 글 ═════════════
  const PRINCIPLE = [
    '스위치를 켜면 코일이 전자석이 되어 진동판을 끌어요.',
    '판이 끌려오면 접점이 열려 전류가 끊기고, 판은 다시 튕겨 돌아와요 — 이것이 반복돼요.',
    '떨리는 판이 나팔의 공기를 흔들어 큰 소리가 나요.'
  ];
  /** 정지 단추를 누르면 update 가 오지 않으므로, 멈춘 것을 알아채면 바로 목표 자세로 그린다 */
  const settle = (): void => {
    if (mode === 'auto' || !stopped()) return;
    if (mode === 'return') mode = 'auto';
    apply();
  };
  const notes = (): MovementNote[] => {
    settle();
    const s = state();
    const closed = K.closedAt(s.d);
    const out: MovementNote[] = [];
    out.push({ label: '스위치', value: s.live ? '켬' : '끔' });
    out.push({ label: '접점', value: closed ? '닫힘' : '열림' });
    out.push({ label: '전류', value: s.live && closed ? '흐름' : '끊김' });
    const releasing = mode === 'auto' && K.mod(tm, K.T) >= K.END && s.b > 0.02;
    const pressing = mode === 'auto' && K.mod(tm, K.T) >= K.PRESS_AT && K.mod(tm, K.T) < K.START && !s.live;
    out.push({ label: '단계', value: releasing ? K.PHASES[5] : pressing ? K.PHASES[1] : K.phaseText(s.live, Math.max(0, s.tau), s.d) });
    out.push({ label: '원리', value: PRINCIPLE[stage]! });
    if (stage === 0) out.push({ label: '메모', value: '보라색 화살표 = 누르는 힘, 파란 점 = 전기. 전지는 실제보다 훨씬 작게 그렸어요.' });
    if (stage === 1) out.push({ label: '메모', value: '주황 화살표 = 전자석이 당기는 힘, 초록 화살표 = 판이 되튕기는 힘. 속을 보이려고 앞쪽 반과 나팔을 떼어 냈어요.' });
    if (stage === 2) out.push({ label: '메모', value: '나팔 덮개를 떼어 소용돌이 길을 보였어요. 하늘색 띠는 나아가는 공기의 떨림이에요.' });
    out.push({ label: '메모', value: '실물은 1초에 수백 번 떨려요. 화면에서는 아주 느리게, 움직임과 접점 틈은 크게 그렸어요.' });
    return out;
  };

  const change = (): void => {
    const s = state();
    fromD = s.d;
    fromB = s.b;
  };

  const VIEW0 = { pos: [2.0, 2.68, 3.99] as [number, number, number], target: [-0.62, 1.3, 0.2] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: PRINCIPLE[0]!, view: VIEW0 },
      { id: 'plate', label: '진동판', hint: PRINCIPLE[1]!, view: { pos: [0.1, 1.8, 2.75], target: [-0.28, 1.38, 0] } },
      { id: 'horn', label: '나팔', hint: PRINCIPLE[2]!, view: { pos: [3.6, 1.87, 1.38], target: [0.3, 1.3, 0.12] } }
    ],
    setStage,
    controls: [{ id: 'switch', label: '스위치', min: 0, max: 1, step: 1, value: 0, unit: '' }],
    presets: [
      { label: '끔', values: { switch: 0 } },
      { label: '켬', values: { switch: 1 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'switch') return;
      const want = v >= 0.5;
      if (mode === 'manual' && want === on) return;
      change();
      on = want;
      mode = 'manual';
      if (want) pressT = tm;
      else relT = tm;
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      change();
      mode = 'auto';
      chT = stopped() ? -1e9 : tm;
      apply();
    },
    isManual: () => mode === 'manual',
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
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
