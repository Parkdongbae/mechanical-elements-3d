// 182 부풀면 당기는 공기 근육 — 맥키벤 근육으로 팔꿈치를 굽히는 로봇 팔. 설계표 docs/modern100-sheets/182.md · 식 kit/k182.ts. 소리 없음.
// 공기통 → 밸브 → 호스 → 근육(고무 주머니 + 그물 소매). 부풀면 가닥 각이 커지며 짧아지고, 케이블이 아래팔을 당겨 무게추를 든다.
// 좌표: 기둥 축 x = 0, 앞 = +z. 근육 그룹의 원점 = 어깨 핀, 아래(−y)가 근육 방향.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, castIron, chrome, darkSteel, glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k182';

const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const MID = 0.28; // 팔 전체의 가운데 x(받침·카메라를 여기에 맞춘다). 기둥 축 x = 0
const FIT = K.FIT;

// ───────────── 그물 근육 모양 ─────────────
const NS = 60; // 길이 방향 칸
const NF = 48; // 둘레 칸
const WALL = 0.018;
const CUT_I0 = 21; // 속 보기: 앞쪽 반을 잘라 낸 길이 구간(σ .35~.85)
const CUT_I1 = 51;
const CUT_J0 = 12; // φ −90°
const CUT_J1 = 36; // φ +90°
const NSTR = 10; // 한 방향 가닥 수
const NP = 96; // 가닥 한 줄의 마디 수
const NT = 6; // 가닥 단면 각
const STR_R = 0.006;
const WEAVE = 0.0045;
const STR_OFF = STR_R + WEAVE; // 고무 겉 ~ 가닥 가운데

/** 근육 겉(고무) 반지름: 끝은 조임쇠에 물려 R0 그대로, 가운데로 갈수록 R */
function radiusAt(sig: number, R: number): number {
  const e = Math.min(1, Math.max(0, Math.min(sig, 1 - sig) / 0.2));
  return K.R0 + (R - K.R0) * Math.sin((e * Math.PI) / 2);
}

/** 축이 z 인 원기둥(모따기) z0~z1 */
function pinZ(r: number, z0: number, z1: number, x = 0, y = 0, segs = 32): THREE.BufferGeometry {
  const c = Math.min(r * 0.25, 0.006);
  const g = lathe(rodProfile(r, z0, z1, c, c), segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}

function rodY(r: number, y0: number, y1: number, x = 0, z = 0, segs = 32): THREE.BufferGeometry {
  const c = Math.min(r * 0.25, 0.006);
  const g = lathe(rodProfile(r, y0, y1, c, c), segs);
  g.translate(x, 0, z);
  return g;
}

function rodX(r: number, x0: number, x1: number, y = 0, z = 0, segs = 32): THREE.BufferGeometry {
  const c = Math.min(r * 0.25, 0.006);
  const g = lathe(rodProfile(r, x0, x1, c, c), segs);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, y, z);
  return g;
}

function plateZ(shape: THREE.Shape, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0.004, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

function ringZ(R: number, r: number, x: number, y: number, z = 0): THREE.BufferGeometry {
  return new THREE.TorusGeometry(R, r, 10, 28).translate(x, y, z);
}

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
  parent.add(m);
  return m;
}

function arrow(name: string, color: number, len: number, w: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.85);
  const hl = w * 3.2;
  const bar = mesh(new THREE.CylinderGeometry(w * 0.55, w * 0.55, len - hl, 14).translate(0, (len - hl) / 2, 0), m);
  const head = mesh(new THREE.ConeGeometry(w * 1.5, hl, 20).translate(0, len - hl / 2, 0), m);
  bar.castShadow = head.castShadow = false;
  grp.add(bar, head);
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD182(): ModernModel {
  const g = new THREE.Group();
  const stand = floorStand(2.5, 0.8);
  stand.position.x = MID;
  g.add(stand);
  const armG = g; // 부품을 낱개로 두어 검사가 부품끼리의 박힘을 본다

  // ───────────── 재질 ─────────────
  const matFrame = aluminum({ roughness: 0.42 });
  const matFore = paint(0x2f7fd8, { roughness: 0.38, metalness: 0.25 });
  const matPin = darkSteel();
  const matFit = brass();
  const matCable = steel();
  const matBladder = paint(0xe2663a, { roughness: 0.62, metalness: 0 });
  const matBraid = paint(0x262b33, { roughness: 0.38, metalness: 0.3 });
  matBraid.side = THREE.DoubleSide;
  const matMarkStrand = paint(0xffc61a, { roughness: 0.4, metalness: 0.1 });
  matMarkStrand.side = THREE.DoubleSide;
  const matCut = paint(0xf2c79b, { roughness: 0.7, metalness: 0 });
  matCut.side = THREE.DoubleSide;
  const matHose = plastic(0x2b8fd0);
  const matTank = paint(0x5f7183, { roughness: 0.35, metalness: 0.45 });
  const matValve = paint(0x3b434d, { roughness: 0.45, metalness: 0.35 });
  const matKnob = paint(0xd23b32, { roughness: 0.45, metalness: 0.05 });
  const matDial = paint(0xf6f4ee, { roughness: 0.7, metalness: 0 });
  const matWeight = castIron();

  // ───────────── 받침 원판 + 기둥(옆판 두 장 + 사이 통) ─────────────
  {
    const fl: V2[] = [[0, 0.18], [0.23, 0.18], [0.23, 0.235], [0.205, 0.26], [0, 0.26]];
    armG.add(named(mesh(lathe(fl, 48), matValve), 'flange'));
    const bolts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      bolts.push(lathe(rodProfile(0.042 / Math.sqrt(3), -0.015, 0.015, 0, 0.004), 6).translate(0.165 * Math.cos(a), 0.274, 0.165 * Math.sin(a)));
    }
    armG.add(named(mesh(merge(bolts), chrome()), 'flangeBolts'));

    const s = shapeFrom([
      [-0.085, 0.26], [0.085, 0.26], [0.066, 0.5], [0.066, 2.19], [0.25, 2.245], [0.3, 2.27], [0.31, 2.31],
      [0.29, 2.35], [0.24, 2.37], [0.02, 2.405], [-0.04, 2.395], [-0.066, 2.35], [-0.066, 0.5]
    ]);
    s.holes.push(circlePath(0, K.EY, 0.031), circlePath(K.SX, K.SY, 0.019));
    for (const y of [0.66, 1.32, 1.96]) s.holes.push(circlePath(0, y, 0.036));
    armG.add(named(mesh(merge([plateZ(s, 0.1, 0.122), plateZ(s, -0.122, -0.1)]), matFrame), 'column'));
    armG.add(named(mesh(merge([pinZ(0.026, -0.1, 0.1, 0, 0.44), pinZ(0.026, -0.1, 0.1, 0, 1.64), pinZ(0.022, -0.1, 0.1, 0, 2.345)]), matPin), 'spacers'));
    // 어깨 핀(머리 포함)
    armG.add(named(mesh(merge([pinZ(0.018, -0.135, 0.135, K.SX, K.SY), pinZ(0.033, 0.122, 0.142, K.SX, K.SY), pinZ(0.033, -0.142, -0.122, K.SX, K.SY)]), matPin), 'shoulderPin'));
    // 팔꿈치 핀 + 와셔
    armG.add(named(mesh(merge([pinZ(0.03, -0.14, 0.14, 0, K.EY), pinZ(0.052, 0.122, 0.148, 0, K.EY), pinZ(0.052, -0.148, -0.122, 0, K.EY)]), matPin), 'elbowPin'));
    const washer: V2[] = [[0.031, 0], [0.05, 0], [0.05, 0.03], [0.031, 0.03], [0.031, 0]];
    armG.add(named(mesh(merge([lathe(washer, 32).rotateX(Math.PI / 2).translate(0, K.EY, 0.07), lathe(washer, 32).rotateX(Math.PI / 2).translate(0, K.EY, -0.1)]), chrome()), 'washers'));
  }

  // ───────────── 아래팔(팔꿈치가 원점, +x 로 뻗음) ─────────────
  const foreG = named(new THREE.Group(), 'forearm');
  foreG.position.y = K.EY;
  armG.add(foreG);
  {
    const pts: V2[] = [];
    const R1 = 0.08;
    const R2 = 0.05;
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI / 2 + (Math.PI * i) / 16;
      pts.push([R1 * Math.cos(a), R1 * Math.sin(a)]);
    }
    for (let i = 0; i <= 16; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 16;
      pts.push([K.ALEN + R2 * Math.cos(a), R2 * Math.sin(a)]);
    }
    // 케이블 고리가 당기는 핀에 걸린 것이 보이도록 윗면에 홈
    const topAt = (x: number): number => R1 + ((R2 - R1) * x) / K.ALEN;
    pts.push([K.AP + 0.075, topAt(K.AP + 0.075)], [K.AP + 0.056, 0.034], [K.AP + 0.042, 0.027], [K.AP - 0.042, 0.027], [K.AP - 0.056, 0.034],[K.AP - 0.075, topAt(K.AP - 0.075)]);
    const s = shapeFrom(pts);
    s.holes.push(circlePath(0, 0, 0.031), circlePath(K.AP, 0, 0.0185), circlePath(K.ALEN, 0, 0.019));
    for (const [x0, x1, h] of [[0.45, 0.68, 0.028], [0.79, 1.02, 0.024], [1.12, 1.33, 0.02]] as const) {
      const hole = new THREE.Path();
      hole.absarc(x0 + h, 0, h, Math.PI / 2, (3 * Math.PI) / 2, false);
      hole.absarc(x1 - h, 0, h, -Math.PI / 2, Math.PI / 2, false);
      hole.closePath();
      s.holes.push(hole);
    }
    foreG.add(named(mesh(merge([plateZ(s, 0.048, 0.07, 20), plateZ(s, -0.07, -0.048, 20)]), matFore), 'forePlates'));
    foreG.add(named(mesh(merge([pinZ(0.02, -0.048, 0.048, 0.17), pinZ(0.02, -0.048, 0.048, 0.735), pinZ(0.018, -0.048, 0.048, 1.375)]), matFrame), 'foreSpacers'));
    foreG.add(named(mesh(merge([
      pinZ(0.02, -0.085, 0.085, K.AP), pinZ(0.033, 0.07, 0.09, K.AP), pinZ(0.033, -0.09, -0.07, K.AP),
      pinZ(0.018, -0.085, 0.085, K.ALEN), pinZ(0.03, 0.07, 0.09, K.ALEN), pinZ(0.03, -0.09, -0.07, K.ALEN)
    ]), matPin), 'forePins'));
  }

  // ───────────── 근육(원점 = 어깨 핀) ─────────────
  const musG = named(new THREE.Group(), 'muscleG');
  musG.position.set(K.SX, K.SY, 0);
  armG.add(musG);

  // 위 조임쇠: 고리 + 목 + 테 두른 통 + 호스 꼭지
  const ferrule = (): V2[] => [
    [0, 0], [0.055, 0], [0.086, 0.016], [0.094, 0.022], [0.094, 0.036], [0.088, 0.039], [0.088, 0.045], [0.094, 0.048],
    [0.094, 0.066], [0.086, 0.072], [0, 0.072]
  ];
  {
    const cap = lathe(ferrule().map(([r, y]): V2 => [r, y - 0.072]), 48).translate(0, -0.048, 0); // y −.12 ~ −.048
    const top = merge([cap, ringZ(0.032, 0.013, 0, 0), rodY(0.03, -0.05, -0.028), rodX(0.028, -0.135, -0.08, -0.075)]);
    musG.add(named(mesh(top, matFit), 'fitTop'));
  }
  const botG = named(new THREE.Group(), 'fitBottomG'); // 원점 = 아래 고리 핀
  musG.add(botG);
  {
    const cap = lathe(ferrule().map(([r, y]): V2 => [r, y - 0.072]).reverse().map(([r, y]): V2 => [r, -y]), 48).translate(0, 0.048, 0); // y +.048 ~ +.12
    const ear = shapeFrom([[-0.022, 0.05], [-0.022, 0], [-0.016, -0.018], [0, -0.024], [0.016, -0.018], [0.022, 0], [0.022, 0.05]]);
    botG.add(named(mesh(merge([cap, plateZ(ear, 0.014, 0.028), plateZ(ear, -0.028, -0.014)]), matFit), 'fitBottom'));
    botG.add(named(mesh(pinZ(0.014, -0.034, 0.034), matPin), 'fitPin'));
  }

  // 케이블(두 고리 + 줄 + 압착 관) — 길이 일정
  const cableG = named(new THREE.Group(), 'cableG'); // 원점 = 아래 고리 핀
  musG.add(cableG);
  {
    const c = K.CABLE;
    const geo = merge([
      ringZ(0.022, 0.008, 0, 0),
      rodY(0.0095, -(c - 0.038), -0.02),
      rodY(0.017, -0.066, -0.028),
      rodY(0.017, -(c - 0.042), -(c - 0.08)),
      ringZ(0.034, 0.009, 0, -c)
    ]);
    cableG.add(named(mesh(geo, matCable), 'cable'));
  }

  // 고무 주머니: 겉·속 격자 한 벌에 색인 둘(온전 / 앞을 잘라 냄)
  const nv = (NS + 1) * (NF + 1);
  const bPos = new Float32Array(nv * 2 * 3);
  const bNrm = new Float32Array(nv * 2 * 3);
  const posAttr = new THREE.BufferAttribute(bPos, 3);
  const nrmAttr = new THREE.BufferAttribute(bNrm, 3);
  const inWindow = (i: number, j: number): boolean => i >= CUT_I0 && i < CUT_I1 && j >= CUT_J0 && j < CUT_J1;
  const bladderGeo = (cut: boolean): THREE.BufferGeometry => {
    const idx: number[] = [];
    for (let side = 0; side < (cut ? 2 : 1); side++) {
      const base = side * nv;
      for (let i = 0; i < NS; i++) {
        for (let j = 0; j < NF; j++) {
          if (cut && inWindow(i, j)) continue;
          const a = base + i * (NF + 1) + j;
          const b = a + NF + 1;
          if (side === 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
          else idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', posAttr);
    geo.setAttribute('normal', nrmAttr);
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(v3(0, -0.6, 0), 0.8);
    geo.boundingBox = new THREE.Box3(v3(-0.12, -1.1, -0.12), v3(0.12, -0.1, 0.12));
    return geo;
  };
  const geoFull = bladderGeo(false);
  const geoCut = bladderGeo(true);
  const bladder = named(mesh(geoFull, matBladder), 'bladder');
  musG.add(bladder);

  // 잘린 면(두께)
  const cutList: [number, number][] = []; // (i, j) 마디 쌍: 띠의 차례
  const cutStrips: number[][] = [];
  const strip = (nodes: [number, number][]): void => {
    const s: number[] = [];
    for (const n of nodes) {
      s.push(cutList.length);
      cutList.push(n);
    }
    cutStrips.push(s);
  };
  for (const j of [CUT_J0, CUT_J1]) strip(Array.from({ length: CUT_I1 - CUT_I0 + 1 }, (_, k): [number, number] => [CUT_I0 + k, j]));
  for (const i of [CUT_I0, CUT_I1]) strip(Array.from({ length: CUT_J1 - CUT_J0 + 1 }, (_, k): [number, number] => [i, CUT_J0 + k]));
  const cPos = new Float32Array(cutList.length * 2 * 3);
  const cutGeo = new THREE.BufferGeometry();
  {
    const idx: number[] = [];
    for (const s of cutStrips) {
      for (let k = 0; k + 1 < s.length; k++) {
        const a = s[k]! * 2;
        const b = s[k + 1]! * 2;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    cutGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    cutGeo.setIndex(idx);
  }
  const cutMesh = named(mesh(cutGeo, matCut), 'cutFace');
  cutMesh.frustumCulled = false;
  musG.add(cutMesh);

  // 그물 가닥
  interface Strand {
    mesh: THREE.Mesh;
    dirs: { dir: number; k: number }[];
    pos: Float32Array;
    nrm: Float32Array;
    full: number[];
    cut: number[];
  }
  const vpp = (NP + 1) * NT;
  const makeStrands = (name: string, mat: THREE.Material, list: { dir: number; k: number }[]): Strand => {
    const pos = new Float32Array(list.length * vpp * 3);
    const nrm = new Float32Array(list.length * vpp * 3);
    const full: number[] = [];
    const cut: number[] = [];
    list.forEach((st, n) => {
      for (let p = 0; p < NP; p++) {
        const sig = (p + 0.5) / NP;
        let phi = st.dir * TAU * K.TURNS * sig + (TAU * st.k) / NSTR;
        phi = Math.atan2(Math.sin(phi), Math.cos(phi));
        const hidden = sig > CUT_I0 / NS && sig < CUT_I1 / NS && Math.abs(phi) < Math.PI / 2;
        for (let t = 0; t < NT; t++) {
          const t1 = (t + 1) % NT;
          const a = n * vpp + p * NT + t;
          const b = n * vpp + p * NT + t1;
          const c = a + NT;
          const d = b + NT;
          full.push(a, b, c, b, d, c);
          if (!hidden) cut.push(a, b, c, b, d, c);
        }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setIndex(full);
    geo.boundingSphere = new THREE.Sphere(v3(0, -0.6, 0), 0.8);
    geo.boundingBox = new THREE.Box3(v3(-0.14, -1.12, -0.14), v3(0.14, -0.09, 0.14));
    const m = named(mesh(geo, mat), name);
    musG.add(m);
    return { mesh: m, dirs: list, pos, nrm, full, cut };
  };
  const plain: { dir: number; k: number }[] = [];
  for (const dir of [1, -1]) for (let k = 0; k < NSTR; k++) if (k !== 0) plain.push({ dir, k });
  const strands = makeStrands('braid', matBraid, plain);
  const marks = makeStrands('braidMark', matBraid, [{ dir: 1, k: 0 }, { dir: -1, k: 0 }]);
  const fullIndex = [strands, marks].map((s) => new THREE.BufferAttribute(new Uint32Array(s.full), 1));
  const cutIndex = [strands, marks].map((s) => new THREE.BufferAttribute(new Uint32Array(s.cut), 1));

  const cx = new Float32Array(NP + 1);
  const cy = new Float32Array(NP + 1);
  const cz = new Float32Array(NP + 1);
  const tmpT = v3(0, 0, 0);
  const tmpN = v3(0, 0, 0);
  const tmpB = v3(0, 0, 0);
  const fillStrands = (s: Strand, L: number, R: number): void => {
    s.dirs.forEach((st, n) => {
      for (let p = 0; p <= NP; p++) {
        const sig = p / NP;
        const phi = st.dir * TAU * K.TURNS * sig + (TAU * st.k) / NSTR;
        const r = radiusAt(sig, R) + STR_OFF + st.dir * WEAVE * Math.cos(Math.PI * 2 * NSTR * K.TURNS * sig + Math.PI * st.k);
        cx[p] = r * Math.sin(phi);
        cy[p] = -FIT - sig * L;
        cz[p] = r * Math.cos(phi);
      }
      for (let p = 0; p <= NP; p++) {
        const a = Math.max(0, p - 1);
        const b = Math.min(NP, p + 1);
        tmpT.set(cx[b]! - cx[a]!, cy[b]! - cy[a]!, cz[b]! - cz[a]!).normalize();
        tmpN.set(cx[p]!, 0, cz[p]!).normalize();
        tmpB.crossVectors(tmpT, tmpN).normalize();
        tmpN.crossVectors(tmpB, tmpT).normalize();
        for (let t = 0; t < NT; t++) {
          const ang = (t / NT) * TAU;
          const nx = Math.cos(ang) * tmpN.x + Math.sin(ang) * tmpB.x;
          const ny = Math.cos(ang) * tmpN.y + Math.sin(ang) * tmpB.y;
          const nz = Math.cos(ang) * tmpN.z + Math.sin(ang) * tmpB.z;
          const o = (n * vpp + p * NT + t) * 3;
          s.pos[o] = cx[p]! + STR_R * nx;
          s.pos[o + 1] = cy[p]! + STR_R * ny;
          s.pos[o + 2] = cz[p]! + STR_R * nz;
          s.nrm[o] = nx;
          s.nrm[o + 1] = ny;
          s.nrm[o + 2] = nz;
        }
      }
    });
    s.mesh.geometry.getAttribute('position').needsUpdate = true;
    s.mesh.geometry.getAttribute('normal').needsUpdate = true;
  };

  const fillBladder = (L: number, R: number): void => {
    for (let i = 0; i <= NS; i++) {
      const sig = i / NS;
      const r = radiusAt(sig, R);
      const dr = (radiusAt(Math.min(1, sig + 0.005), R) - radiusAt(Math.max(0, sig - 0.005), R)) / (0.01 * L);
      const nl = 1 / Math.hypot(1, dr);
      for (let j = 0; j <= NF; j++) {
        const phi = -Math.PI + (TAU * j) / NF;
        const s = Math.sin(phi);
        const c = Math.cos(phi);
        for (let side = 0; side < 2; side++) {
          const rr = side === 0 ? r : r - WALL;
          const sg = side === 0 ? 1 : -1;
          const o = (side * nv + i * (NF + 1) + j) * 3;
          bPos[o] = rr * s;
          bPos[o + 1] = -FIT - sig * L;
          bPos[o + 2] = rr * c;
          bNrm[o] = sg * s * nl;
          bNrm[o + 1] = sg * dr * nl;
          bNrm[o + 2] = sg * c * nl;
        }
      }
    }
    posAttr.needsUpdate = true;
    nrmAttr.needsUpdate = true;
    cutList.forEach(([i, j], n) => {
      const a = (i * (NF + 1) + j) * 3;
      const b = (nv + i * (NF + 1) + j) * 3;
      for (let k = 0; k < 3; k++) {
        cPos[n * 6 + k] = bPos[a + k]!;
        cPos[n * 6 + 3 + k] = bPos[b + k]!;
      }
    });
    cutGeo.getAttribute('position').needsUpdate = true;
    cutGeo.computeVertexNormals();
    cutGeo.computeBoundingSphere();
    cutGeo.computeBoundingBox();
  };

  // ───────────── 속 공기(점)와 벽을 미는 화살표 ─────────────
  const NAIR = 90;
  const airIn = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 10, 8), glow(0x8fdcff, 0.8), NAIR), 'airInside');
  airIn.userData.noAO = true;
  airIn.frustumCulled = false;
  setMM(airIn, { kind: 'flow' });
  musG.add(airIn);
  const pushArrows: { a: THREE.Group; sig: number; phi: number }[] = [];
  for (const sig of [0.47, 0.62, 0.77]) {
    for (const phi of [-1.75, 1.75, Math.PI]) {
      const a = arrow(`push${pushArrows.length}`, 0x1f6fe0, 0.06, 0.008);
      a.rotation.order = 'YXZ';
      a.rotation.set(Math.PI / 2, phi, 0); // +y → 반지름 방향
      musG.add(a);
      pushArrows.push({ a, sig, phi });
    }
  }

  // ───────────── 공기통 + 밸브 + 압력계 ─────────────
  const TX = -0.56; // 팔 그룹 안 x
  {
    const R = 0.12;
    const h = 0.18;
    const prof: V2[] = [[0, -h - 0.06]];
    for (let i = 1; i <= 10; i++) {
      const a = (Math.PI / 2) * (i / 10);
      prof.push([R * Math.sin(a), -h - 0.06 * Math.cos(a)]);
    }
    prof.push([R, -h + 0.02], [R + 0.006, -h + 0.025], [R + 0.006, -h + 0.04], [R, -h + 0.045]);
    prof.push([R, h - 0.045], [R + 0.006, h - 0.04], [R + 0.006, h - 0.025], [R, h - 0.02]);
    for (let i = 0; i <= 10; i++) {
      const a = (Math.PI / 2) * (i / 10);
      prof.push([R * Math.cos(a), h + 0.06 * Math.sin(a)]);
    }
    const tank = lathe(prof, 48).rotateZ(-Math.PI / 2).translate(TX, 0.35, 0);
    armG.add(named(mesh(tank, matTank), 'tank'));
    const cradle = [0.095, 0.075, 0.055, 0.03, 0, -0.03, -0.055, -0.075, -0.095].map((z): V2 => [z, 0.35 - Math.sqrt(R * R - z * z) + 0.001]);
    const saddle = shapeFrom([[-0.11, 0.18], [0.11, 0.18], ...cradle]);
    const sd = (x: number): THREE.BufferGeometry => extrude(saddle, 0.05, 0.004, 16).rotateY(Math.PI / 2).translate(x, 0, 0);
    armG.add(named(mesh(merge([sd(TX - 0.13), sd(TX + 0.13)]), matValve), 'saddles'));
    const block = extrude(roundedRect(TX - 0.07, 0.485, TX + 0.07, 0.6, 0.022), 0.11, 0.008, 24);
    armG.add(named(mesh(merge([block, rodY(0.035, 0.46, 0.49, TX), rodY(0.03, 0.595, 0.645, TX), lathe(rodProfile(0.066 / Math.sqrt(3), -0.011, 0.011, 0.004, 0.004), 6).translate(TX, 0.608, 0)]), matValve), 'valve'));
    // 배기 소음기(왼쪽)
    armG.add(named(mesh(merge([rodX(0.022, TX - 0.095, TX - 0.065, 0.545), rodX(0.034, TX - 0.15, TX - 0.095, 0.545)]), matFit), 'muffler'));
    // 압력계
    armG.add(named(mesh(merge([rodX(0.018, TX + 0.06, TX + 0.16, 0.545), rodY(0.018, 0.545, 0.62, TX + 0.15), pinZ(0.082, -0.022, 0.022, TX + 0.15, 0.69, 48), ringZ(0.078, 0.009, TX + 0.15, 0.69, 0.022)]), chrome()), 'gauge'));
    armG.add(named(mesh(pinZ(0.07, 0.02, 0.027, TX + 0.15, 0.69, 48), matDial), 'dial'));
    const ticks: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = ((-120 + 30 * i) * Math.PI) / 180;
      ticks.push(new THREE.BoxGeometry(0.005, 0.014, 0.003).translate(0, 0.055, 0).rotateZ(-a).translate(TX + 0.15, 0.69, 0.0285));
    }
    armG.add(named(mesh(merge(ticks), matPin), 'ticks'));
  }
  const needle = named(mesh(merge([extrude(shapeFrom([[-0.006, -0.012], [0.006, -0.012], [0.0015, 0.052], [-0.0015, 0.052]]), 0.005, 0, 4), pinZ(0.01, -0.004, 0.006)]), matKnob), 'needle');
  needle.position.set(TX + 0.15, 0.69, 0.031);
  armG.add(needle);
  const leverG = named(new THREE.Group(), 'lever');
  leverG.position.set(TX, 0.542, 0.066);
  armG.add(leverG);
  leverG.add(named(mesh(merge([pinZ(0.028, -0.008, 0.016), extrude(roundedRect(-0.014, 0, 0.014, 0.15, 0.012), 0.014, 0.003, 12).translate(0, 0, 0.012)]), chrome()), 'leverBar'));
  const knob = named(mesh(new THREE.SphereGeometry(0.033, 24, 16), matKnob), 'leverKnob');
  knob.position.set(0, 0.162, 0.012);
  leverG.add(knob);

  // ───────────── 공기 호스(밸브 → 위 조임쇠 꼭지) ─────────────
  const hoseCurve = new THREE.CatmullRomCurve3(
    [v3(TX, 0.642, 0), v3(TX, 0.8, 0), v3(-0.45, 1.35, 0), v3(-0.31, 2.02, 0), v3(-0.13, 2.22, 0), v3(0.04, 2.226, 0), v3(K.SX - 0.13, K.SY - 0.074, 0)],
    false,
    'centripetal'
  );
  armG.add(named(mesh(new THREE.TubeGeometry(hoseCurve, 120, 0.019, 16), matHose), 'hose'));
  const NFLOW = 12;
  const flow = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.027, 14, 10), glow(0xd8f6ff, 0.75), NFLOW), 'airFlow');
  flow.userData.noAO = true;
  flow.frustumCulled = false;
  setMM(flow, { kind: 'flow' });
  armG.add(flow);
  const NPUFF = 6;
  const puffs = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 12, 8), glow(0x8fdcff, 0.7), NPUFF), 'airOut');
  puffs.userData.noAO = true;
  puffs.frustumCulled = false;
  setMM(puffs, { kind: 'flow' });
  armG.add(puffs);

  // ───────────── 무게추(늘 똑바로 매달림) ─────────────
  const weightG = named(new THREE.Group(), 'weightG');
  armG.add(weightG);
  {
    weightG.add(named(mesh(merge([ringZ(0.026, 0.008, 0, 0), rodY(0.008, -0.08, -0.022), ringZ(0.022, 0.008, 0, -0.095)]), matCable), 'hook'));
    const body: V2[] = [
      [0, -0.285], [0.088, -0.285], [0.104, -0.273], [0.11, -0.258], [0.11, -0.16], [0.098, -0.143], [0.06, -0.131], [0.026, -0.127], [0.02, -0.117], [0, -0.115]
    ];
    weightG.add(named(mesh(lathe(body, 48), matWeight), 'weight'));
    weightG.add(named(mesh(lathe([[0.1101, -0.225], [0.1125, -0.223], [0.1125, -0.197], [0.1101, -0.195]], 48), matFit), 'weightBand'));
  }

  // ───────────── 힘 화살표(힘 단계) ─────────────
  const pullArrow = arrow('pullArrow', 0xf08c1e, 0.25, 0.017);
  const loadArrow = arrow('loadArrow', 0x2f9e6b, 0.22, 0.017);
  loadArrow.rotation.z = Math.PI;
  armG.add(pullArrow, loadArrow);

  // ───────────── 지시선 끝 ─────────────
  const tMuscle = tipMesh('t_muscle', musG, 0.1, -0.5, 0.06);
  const tBraid = tipMesh('t_braid', musG, 0.04, -0.3, 0.1);
  const tBladder = tipMesh('t_bladder', musG, 0.1, -0.7, 0);
  const tAir = tipMesh('t_air', musG, 0, -0.75, 0);
  const tCable = tipMesh('t_cable', cableG, 0, -K.CABLE / 2, 0.01);
  const tWeight = tipMesh('t_weight', weightG, 0.03, -0.19, 0.11);
  const tHose = tipMesh('t_hose', armG, 0, 0, 0);
  tHose.position.copy(hoseCurve.getPointAt(0.38)).setZ(0.02);
  const tValve = tipMesh('t_valve', armG, TX - 0.04, 0.51, 0.07);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    at: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '근육', target: tMuscle, k: 0.6, at: [0.78, 1.9, 0.15] },
    { st: 0, text: '케이블', target: tCable, k: 0.6, at: [0.68, 1.64, 0.15] },
    { st: 0, text: '무게추', target: tWeight, k: 0.6, at: [0, 0, 0.2] },
    { st: 0, text: '공기 호스', target: tHose, k: 0.6, at: [-0.72, 1.72, 0.1] },
    { st: 0, text: '밸브', target: tValve, k: 0.6, at: [-0.76, 0.9, 0.15] },
    { st: 1, text: '그물 관', target: tBraid, k: 0.38, at: [0.62, 2.06, 0.15] },
    { st: 1, text: '고무 주머니', target: tBladder, k: 0.38, at: [0.68, 1.56, 0.15] },
    { st: 1, text: '공기', target: tAir, k: 0.38, at: [-0.09, 1.5, 0.15] },
    { st: 2, text: '케이블', target: tCable, k: 0.5, at: [-0.02, 1.42, 0.2] },
    { st: 2, text: '무게추', target: tWeight, k: 0.5, at: [0, 0, 0.2] }
  ];
  const wraps = TAGS.map((td) => {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(...td.at);
    g.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let clock = 0;
  let stage = 0;
  let manual = false;
  let target = 0;
  let shown = 0;
  let lastUpdate = -1e9;
  let lastL = NaN;
  let lastR = NaN;
  const dummy = new THREE.Object3D();

  const curU = (): number => (manual ? shown : K.uOf(tm));

  const apply = (): void => {
    const p = K.state182(curU());
    const lever = manual ? K.clamp((target - shown) * 8, -1, 1) : K.leverOf(tm);
    // 근육
    musG.rotation.z = Math.atan2(p.dx, -p.dy);
    // 그물·주머니 꼭짓점은 모양이 바뀔 때만 다시 셈한다(가득·빔에서 머무는 동안은 그대로)
    if (p.L !== lastL || p.R !== lastR) {
      lastL = p.L;
      lastR = p.R;
      fillBladder(p.L, p.R);
      fillStrands(strands, p.L, p.R);
      fillStrands(marks, p.L, p.R);
    }
    botG.position.y = -(2 * FIT + p.L);
    cableG.position.y = botG.position.y;
    // 아래팔·무게추
    foreG.rotation.z = p.theta;
    weightG.position.set(p.tx, p.ty, 0);
    // 밸브·압력계
    leverG.rotation.z = -lever * 0.75;
    needle.rotation.z = ((120 - 210 * p.u) * Math.PI) / 180;
    // 호스 속 흐름: 점의 자리는 공기 양에 따라 정해진다(차면 근육 쪽, 빠지면 밸브 쪽, 잠그면 멈춤)
    flow.visible = p.u > 0.01;
    for (let i = 0; i < NFLOW; i++) {
      const s = K.mod(i / NFLOW + p.u * 1.3, 1);
      hoseCurve.getPointAt(s, dummy.position);
      dummy.scale.setScalar(Math.min(1, Math.min(s, 1 - s) * 14 + 0.05));
      dummy.updateMatrix();
      flow.setMatrixAt(i, dummy.matrix);
    }
    flow.instanceMatrix.needsUpdate = true;
    flow.computeBoundingSphere();
    puffs.visible = lever < -0.5 && p.u > 0.02;
    for (let i = 0; i < NPUFF; i++) {
      const f = K.mod(i / NPUFF + (1 - p.u) * 5, 1);
      dummy.position.set(TX - 0.17 - 0.2 * f, 0.545 + 0.07 * f * f + 0.025 * f * Math.sin(i * 2.4), 0.03 * f * Math.cos(i * 1.9));
      dummy.scale.setScalar(0.55 + 0.8 * f * (1 - f) * 2);
      dummy.updateMatrix();
      puffs.setMatrixAt(i, dummy.matrix);
    }
    puffs.instanceMatrix.needsUpdate = true;
    puffs.computeBoundingSphere();
    // 속 공기
    const nAir = Math.round(16 + (NAIR - 16) * p.u);
    airIn.count = nAir;
    for (let i = 0; i < nAir; i++) {
      const sig = 0.06 + 0.88 * K.mod(i * 0.618034 + 0.13, 1);
      const phi = TAU * K.mod(i * 0.324718 + 0.41, 1) + 0.35 * Math.sin(clock * 1.7 + i);
      const rr = (radiusAt(sig, p.R) - WALL - 0.012) * Math.sqrt(K.mod(i * 0.754877 + 0.3, 1));
      dummy.position.set(rr * Math.sin(phi), -FIT - sig * p.L + 0.012 * Math.sin(clock * 2.3 + i * 1.3), rr * Math.cos(phi));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      airIn.setMatrixAt(i, dummy.matrix);
    }
    airIn.instanceMatrix.needsUpdate = true;
    airIn.computeBoundingSphere();
    for (const q of pushArrows) {
      const inner = radiusAt(q.sig, p.R) - WALL - 0.002;
      const len = 0.03 + 0.04 * p.u;
      q.a.scale.set(1, len / 0.06, 1);
      q.a.position.set((inner - len) * Math.sin(q.phi), -FIT - q.sig * p.L, (inner - len) * Math.cos(q.phi));
      q.a.visible = stage === 1 && p.u > 0.05;
    }
    // 힘 화살표
    pullArrow.visible = stage === 2;
    loadArrow.visible = stage === 2;
    pullArrow.position.set(p.px + 0.09, p.py + 0.04, 0.1);
    pullArrow.rotation.z = Math.atan2(p.dx, -p.dy);
    loadArrow.position.set(p.tx + 0.17, p.ty - 0.05, 0.05);
    // 지시선 끝(근육 겉)
    const rOut = radiusAt(0.4, p.R) + STR_OFF;
    tMuscle.position.set(rOut * 0.85, -FIT - 0.4 * p.L, rOut * 0.5);
    const rTop = radiusAt(0.2, p.R) + STR_OFF;
    tBraid.position.set(rTop * 0.6, -FIT - 0.2 * p.L, rTop * 0.8);
    tBladder.position.set(radiusAt(0.66, p.R) - 0.009, -FIT - 0.66 * p.L, 0.004);
    tAir.position.set(-0.025, -FIT - 0.72 * p.L, 0.01);
    // 따라다니는 이름표
    wraps[2]!.position.set(p.tx - 0.02, p.ty + 0.21, 0.2);
    wraps[9]!.position.set(p.tx + 0.02, p.ty + 0.21, 0.2);
  };

  const applyStage = (): void => {
    const cut = stage === 1;
    bladder.geometry = cut ? geoCut : geoFull;
    [strands, marks].forEach((s, n) => s.mesh.geometry.setIndex(cut ? cutIndex[n]! : fullIndex[n]!));
    marks.mesh.material = cut ? matMarkStrand : matBraid;
    cutMesh.visible = cut;
    airIn.visible = cut;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    applyStage();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = K.state182(curU());
    const out: MovementNote[] = [];
    out.push({ label: '근육 길이', value: `${p.L.toFixed(2)}칸` });
    out.push({ label: '굵기', value: `${(2 * p.R).toFixed(2)}칸` });
    out.push({ label: '당긴 거리', value: `${(K.L0 - p.L).toFixed(2)}칸` });
    out.push({ label: '공기', value: `${(p.u * 100).toFixed(0)}%` });
    const principle = ['공기가 들어오면 근육이 부풀어 짧아져요.', '그물 관이 굵어지며 짧아져요.', '짧아진 만큼 무게추를 당겨요.'];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 1) {
      out.push({ label: '메모', value: '속이 보이게 근육 앞쪽을 잘라 냈어요.' });
      out.push({ label: '메모', value: '노란 가닥을 보면 감긴 각이 커지는 것이 보여요.' });
    } else if (stage === 2) {
      out.push({ label: '메모', value: '주황 화살표는 근육이 당기는 힘, 초록 화살표는 추의 무게예요.' });
      out.push({ label: '메모', value: '공기를 빼면 추의 무게가 근육을 다시 늘여요.' });
    } else {
      out.push({ label: '메모', value: '그물 가닥은 수를 줄이고 굵게 그렸어요.' });
      out.push({ label: '메모', value: '하늘색 점은 공기예요.' });
    }
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '공기가 들어오면 근육이 부풀어 짧아져요.', view: { pos: [0.99, 1.73, 3.75], target: [0.3, 1.27, 0] } },
      { id: 'muscle', label: '그물 관', hint: '그물 관이 굵어지며 짧아져요.', view: { pos: [0.3, 1.75, 2.05], target: [0.28, 1.71, 0] } },
      { id: 'pull', label: '힘', hint: '짧아진 만큼 무게추를 당겨요.', view: { pos: [0.93, 1.55, 3.3], target: [0.45, 1.27, 0] } }
    ],
    setStage,
    controls: [{ id: 'air', label: '공기', min: 0, max: 100, step: 10, value: 0, unit: '%' }],
    presets: [
      { label: '꺼짐', values: { air: 0 } },
      { label: '절반', values: { air: 50 } },
      { label: '가득', values: { air: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'air') return;
      if (!manual) shown = K.uOf(tm);
      manual = true;
      target = K.clamp(v, 0, 100) / 100;
      // 정지 중(update 가 오지 않음)이면 바로 그 자세로
      if (performance.now() - lastUpdate > 250) shown = target;
      apply();
    },
    resetControls(): void {
      if (manual) tm = K.timeForU(shown);
      manual = false;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastUpdate = performance.now();
      clock += dt * speed;
      if (manual) {
        const step = 0.8 * dt * speed;
        shown += K.clamp(target - shown, -step, step);
      } else tm += dt * speed;
      apply();
    },
    view: { pos: [0.99, 1.73, 3.75], target: [0.3, 1.27, 0] },
    dispose(): void {
      geoFull.dispose();
      geoCut.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
