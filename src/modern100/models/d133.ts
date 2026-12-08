// 133 부드러운 공기 집게 — 손가락 셋은 늘지 않는 안쪽 층과 주름 방이 줄지은 바깥쪽으로 이루어진 고무다. 방에 눌린 공기를 넣으면 방들이 부풀어 서로 밀어
// 바깥쪽만 길어지고, 길이가 그대로인 안쪽 층 쪽(물건 쪽)으로 손가락이 굽는다. 물건에 닿으면 더 굽지 않고, 더 넣은 공기는 쥐는 힘이 된다.
// 설계표 docs/modern100-sheets/133.md · 식은 kit/k133.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초).
// 조작(공기 압력·물건 크기)은 모든 단계에서 되고, 정지 중에도 화면·notes·화살표가 바로 바뀐다. 「자동으로 보기」는 같은 자세의 자동 시각으로 이어 붙인다.
// 좌표는 세계 좌표(바닥 틀 윗면 y 0.18). 손가락 i 의 그룹은 (0, y0, 0) 에서 rotation.y = γi, 그 로컬 (x = r, y = 허브 아래면 기준, z = 옆).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k133';

const CUT = 0xf2c79b;
/** 첫 단계의 카메라(설계표의 [1.90, 1.95, 3.60] → [−0.25, 1.15, 0] 은 오르내림 모터가 화면 위로 잘려 위·뒤로 옮겼다) */
const V0: { pos: [number, number, number]; target: [number, number, number] } = { pos: [2.0, 2.2, 3.9], target: [-0.3, 1.5, 0] };
const SKY = 0x7fc8ff;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 모양 점·구멍으로 만든 수평 입체 y0 ~ y1 (모양의 y = 세계 z) */
function prism(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, 48);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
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
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// ───────────── 손가락 층(미리 만든 버퍼, 곡률이 바뀔 때 정점을 고쳐 쓴다) ─────────────
const NS = 24;

interface LayerBuf {
  body: THREE.BufferGeometry;
  cut: THREE.BufferGeometry | null;
  update(k: number): void;
}

/** 안쪽 면에서 n0 ~ n1 두께의 층. half 이면 옆 방향 −w/2 ~ 0(z ≤ 0 쪽)만, 잘린 면은 따로 */
function makeLayer(n0: number, n1: number, half: boolean): LayerBuf {
  const faces = half ? [0, 2, 3] : [0, 1, 2, 3];
  const perFace = (NS + 1) * 2;
  const capBase = faces.length * perFace;
  const nV = capBase + 8;
  const pos = new Float32Array(nV * 3);
  const idx: number[] = [];
  for (let fi = 0; fi < faces.length; fi++) {
    const base = fi * perFace;
    for (let m = 0; m < NS; m++) {
      const a = base + 2 * m;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  idx.push(capBase, capBase + 1, capBase + 2, capBase, capBase + 2, capBase + 3);
  idx.push(capBase + 4, capBase + 6, capBase + 5, capBase + 4, capBase + 7, capBase + 6);
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  body.setIndex(idx);

  let cut: THREE.BufferGeometry | null = null;
  let cutPos: Float32Array | null = null;
  if (half) {
    cutPos = new Float32Array(perFace * 3);
    const ci: number[] = [];
    for (let m = 0; m < NS; m++) {
      const a = 2 * m;
      ci.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    cut = new THREE.BufferGeometry();
    cut.setAttribute('position', new THREE.BufferAttribute(cutPos, 3));
    const nr = new Float32Array(perFace * 3);
    for (let v = 0; v < perFace; v++) nr[v * 3 + 2] = 1;
    cut.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
    cut.setIndex(ci);
  }

  const I: [number, number] = [0, 0];
  const Nv: [number, number] = [0, 0];
  const cr = new Float32Array(12);
  const update = (k: number): void => {
    for (let m = 0; m <= NS; m++) {
      const s = (m / NS) * K.LF;
      K.inner(k, s, I);
      K.normal(k, s, Nv);
      const w = K.wAt(s);
      const lo = -w / 2;
      const hi = half ? 0 : w / 2;
      // 모서리 0: (n0, lo) · 1: (n0, hi) · 2: (n1, hi) · 3: (n1, lo)
      const ns = [n0, n0, n1, n1];
      const ls = [lo, hi, hi, lo];
      for (let c = 0; c < 4; c++) {
        cr[c * 3] = I[0] + ns[c]! * Nv[0];
        cr[c * 3 + 1] = I[1] + ns[c]! * Nv[1];
        cr[c * 3 + 2] = ls[c]!;
      }
      for (let fi = 0; fi < faces.length; fi++) {
        const e = faces[fi]!;
        const e2 = (e + 1) % 4;
        const o = (fi * perFace + 2 * m) * 3;
        for (let q = 0; q < 3; q++) {
          pos[o + q] = cr[e * 3 + q]!;
          pos[o + 3 + q] = cr[e2 * 3 + q]!;
        }
      }
      if (m === 0 || m === NS) {
        const o = (capBase + (m === 0 ? 0 : 4)) * 3;
        for (let q = 0; q < 12; q++) pos[o + q] = cr[q]!;
      }
      if (cutPos) {
        for (let q = 0; q < 3; q++) {
          cutPos[2 * m * 3 + q] = cr[3 + q]!;
          cutPos[(2 * m + 1) * 3 + q] = cr[6 + q]!;
        }
      }
    }
    (body.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    body.computeVertexNormals();
    body.computeBoundingSphere();
    if (cut && cutPos) {
      (cut.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      cut.computeBoundingSphere();
    }
  };
  update(0);
  return { body, cut, update };
}

/** 공기 길 띠: 잘린 면(옆 0)보다 앞(+z .002)에, 바탕층의 n .040 ~ .050, s .03 ~ .56 */
function makeAirStrip(): { geo: THREE.BufferGeometry; update(k: number): void } {
  const nV = (NS + 1) * 2;
  const pos = new Float32Array(nV * 3);
  const idx: number[] = [];
  for (let m = 0; m < NS; m++) {
    const a = 2 * m;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nr = new Float32Array(nV * 3);
  for (let v = 0; v < nV; v++) nr[v * 3 + 2] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  geo.setIndex(idx);
  const P: [number, number, number] = [0, 0, 0];
  const update = (k: number): void => {
    for (let m = 0; m <= NS; m++) {
      const s = 0.03 + (m / NS) * (0.56 - 0.03);
      K.surf(k, s, 0.04, 0.002, P);
      pos.set(P, 2 * m * 3);
      K.surf(k, s, 0.05, 0.002, P);
      pos.set(P, (2 * m + 1) * 3);
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeBoundingSphere();
  };
  update(0);
  return { geo, update };
}

// ───────────── 늘어진 관(24칸 × 8각 버퍼) ─────────────
const TS = 24;
const TSIDE = 8;
const TUBE_R = 0.025;

interface LoopBuf {
  geo: THREE.BufferGeometry;
  /** 곡선 위 25 점(x, y)과 누적 길이 */
  px: Float64Array;
  py: Float64Array;
  cum: Float64Array;
  update(y0: number): void;
}

function makeLoop(): LoopBuf {
  const nV = (TS + 1) * TSIDE;
  const pos = new Float32Array(nV * 3);
  const idx: number[] = [];
  for (let m = 0; m < TS; m++) {
    for (let a = 0; a < TSIDE; a++) {
      const a2 = (a + 1) % TSIDE;
      const p0 = m * TSIDE + a;
      const p1 = m * TSIDE + a2;
      const q0 = (m + 1) * TSIDE + a;
      const q1 = (m + 1) * TSIDE + a2;
      idx.push(p0, p1, q1, p0, q1, q0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const px = new Float64Array(TS + 1);
  const py = new Float64Array(TS + 1);
  const cum = new Float64Array(TS + 1);
  const pt: [number, number] = [0, 0];
  const update = (y0: number): void => {
    for (let m = 0; m <= TS; m++) {
      K.loopAt(y0, m / TS, pt);
      px[m] = pt[0];
      py[m] = pt[1];
      cum[m] = m === 0 ? 0 : cum[m - 1]! + Math.hypot(px[m]! - px[m - 1]!, py[m]! - py[m - 1]!);
    }
    for (let m = 0; m <= TS; m++) {
      const a = Math.max(0, m - 1);
      const b = Math.min(TS, m + 1);
      let tx = px[b]! - px[a]!;
      let ty = py[b]! - py[a]!;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      const nx = -ty;
      const ny = tx;
      for (let s = 0; s < TSIDE; s++) {
        const ph = (s / TSIDE) * Math.PI * 2;
        const c = Math.cos(ph);
        const sn = Math.sin(ph);
        const o = (m * TSIDE + s) * 3;
        pos[o] = px[m]! + TUBE_R * c * nx;
        pos[o + 1] = py[m]! + TUBE_R * c * ny;
        pos[o + 2] = TUBE_R * sn;
      }
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  update(K.Y_HIGH);
  return { geo, px, py, cum, update };
}

// ───────────── 화살표(방끼리 미는 힘) ─────────────
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

const HEAD_L = 0.03;

function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.007, 0.007, 1, 10);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.016, HEAD_L, 14);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(HEAD_L / 2, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, bar, head };
}

function setArrowLen(a: Arrow, len: number): void {
  const l = Math.max(0.004, len - HEAD_L);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

// ───────────── 상태 ─────────────
interface St {
  y0: number;
  p: number;
  lift: number;
  dir: number;
  I: number;
  O: number;
}

interface TagDef {
  stage: number;
  text: string;
  k: number;
  pos: [number, number, number];
  target: string | null;
  dyn?: () => [number, number, number];
  show?: () => boolean;
}

export default function buildD133(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 3.0));

  // ───────────── 재질 ─────────────
  const matLight = paint(0xc9d1d8);
  const matBase = paint(0x9aa6b0);
  const matGuide = paint(0x8fa2af);
  const matMotor = paint(0x4d5a64);
  const matHub = paint(0x8fa2af);
  const matClamp = paint(0x56606a);
  const matPedestal = paint(0xb8c2ca);
  const matFruit = paint(0xd8473a, { roughness: 0.5 });
  const matStem = paint(0x3a8f3e);
  const matValve = paint(0x647f90);
  const matPipe = paint(0x4d5a64);
  const matSilencer = paint(0x7d8a96);
  const matHole = paint(0x1d242a);
  const matTube = paint(0x2f7fd8, { roughness: 0.4 });
  matTube.side = THREE.DoubleSide;
  const matRod = steel();
  const matInext = paint(0xeef0f2, { roughness: 0.45 });
  matInext.side = THREE.DoubleSide;
  const matRubber = paint(0x1f7f75, { roughness: 0.55 });
  matRubber.side = THREE.DoubleSide;
  const matChamber = paint(0x2a9d8f, { roughness: 0.5 });
  const matCut = paint(CUT, { roughness: 0.6 });
  matCut.side = THREE.DoubleSide;
  const matCutWhite = paint(0xeef0f2, { roughness: 0.6 });
  matCutWhite.side = THREE.DoubleSide;
  const matAir = new THREE.MeshStandardMaterial({ color: 0xe8f2f8, roughness: 0.4, metalness: 0 });
  matAir.side = THREE.DoubleSide;
  const matStrip = new THREE.MeshStandardMaterial({ color: 0xe8f2f8, roughness: 0.4, metalness: 0 });
  matStrip.side = THREE.DoubleSide;
  const matLamp = new THREE.MeshStandardMaterial({ color: 0x7d8a96, emissive: 0x7d8a96, emissiveIntensity: 0.6, roughness: 0.4, metalness: 0 });
  const airPale = new THREE.Color(0xe8f2f8);
  const airSky = new THREE.Color(SKY);

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], name: string): THREE.Mesh => named(mesh(geo, mat as THREE.Material), name);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = mk(geo, mat, name);
    parent.add(m);
    return m;
  };

  // ───────────── 고정 부품 ─────────────
  add(boxGeo(-1.5, -1.22, 0.18, 0.22, -0.25, 0.25), matBase, 'columnBase');
  add(boxGeo(-1.38, -1.22, 0.22, 2.3, -0.08, 0.08), matLight, 'column');
  add(boxGeo(-1.38, 0.2, 2.3, 2.45, -0.1, 0.1), matLight, 'arm');
  add(cylGeo('y', 0.09, 2.45, 2.7, 0, 0, 40), matMotor, 'liftMotor');
  {
    // 안내 상자: 막대(r .05)가 지나는 구멍(r .06)이 뚫린 네모 통. 위는 팔 아래에 닿아 막힌다
    const s = shapeFrom([[-0.12, -0.12], [0.12, -0.12], [0.12, 0.12], [-0.12, 0.12]]);
    s.holes.push(circlePath(0, 0, 0.06));
    add(prism(s, 1.7, 2.3), matGuide, 'guide');
  }
  add(merge([cylGeo('y', 0.09, 0.18, 0.43, 0, 0, 32), cylGeo('y', 0.1, 0.43, 0.45, 0, 0, 40)]), matPedestal, 'pedestal');

  // 밸브 · 공급 관 · 배기구
  add(boxGeo(-1.21, -0.95, 0.18, 0.4, -0.13, 0.13), matValve, 'valve');
  const lamp = named(mesh(cylGeo('y', 0.025, 0.4, 0.42, -1.0, 0.06, 20), matLamp), 'valveLamp');
  g.add(lamp);
  add(cylGeo('z', 0.02, K.SUP_Z1, K.SUP_Z0, K.SUP_X, K.SUP_Y, 24), matPipe, 'supplyPipe');
  add(cylGeo('z', 0.026, K.SUP_Z0, K.SUP_Z0 + 0.03, K.SUP_X, K.SUP_Y + 0.006, 24), matSilencer, 'supplyCap');
  add(cylGeo('x', 0.03, -0.95, K.EXH_X0, K.EXH_Y, 0, 24), matSilencer, 'silencer');
  {
    // 배기구 끝면의 작은 구멍 무늬(0.002 내밀어 그린다)
    const holes: THREE.BufferGeometry[] = [cylGeo('x', 0.006, K.EXH_X0, K.EXH_X0 + 0.002, K.EXH_Y, 0, 12)];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      holes.push(cylGeo('x', 0.005, K.EXH_X0, K.EXH_X0 + 0.002, K.EXH_Y + 0.018 * Math.cos(a), 0.018 * Math.sin(a), 10));
    }
    add(merge(holes), matHole, 'silencerHoles');
  }

  // 공기 관: 고정 부분(밸브 윗면 → 기둥 면 → 팔 아랫면 → F)
  add(
    merge([
      cylGeo('y', TUBE_R, K.TUBE_Y0, K.TUBE_Y1, K.TUBE_X, 0, 24),
      cylGeo('x', TUBE_R, K.TUBE_X, K.F_PT[0], K.TUBE_Y1, 0, 24),
      new THREE.SphereGeometry(TUBE_R, 20, 14).translate(K.TUBE_X, K.TUBE_Y1, 0),
      new THREE.SphereGeometry(TUBE_R, 20, 14).translate(K.F_PT[0], K.F_PT[1], 0)
    ]),
    matTube,
    'tubeUp'
  );

  // 늘어진 관(버퍼를 고쳐 쓴다)
  const loop = makeLoop();
  const tubeLoop = named(mesh(loop.geo, matTube), 'tubeLoop');
  tubeLoop.frustumCulled = false;
  g.add(tubeLoop);

  // ───────────── 허브·막대·손가락(y0 따라 오르내린다) ─────────────
  // (큰 묶음 상자가 이름표를 가린다고 잘못 잡히지 않게 허브·막대·손가락 그룹은 모두 g 에 바로 두고 y 만 따로 옮긴다)
  const risers: THREE.Object3D[] = [];
  const hub = mk(cylGeo('y', 0.5, 0, 0.14, 0, 0, 72), matHub, 'hub');
  const rod = mk(cylGeo('y', 0.05, 0.13, 0.84, 0, 0, 32), matRod, 'rod');
  const inlet = mk(cylGeo('y', 0.04, 0.14, 0.17, -0.2, 0, 24), matTube, 'hubInlet');
  g.add(hub, rod, inlet);
  risers.push(hub, rod, inlet);

  // 손가락 셋
  const unitRBox = rboxGeo(-0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 0.15, 0.05);
  const inextFull = makeLayer(0, K.N_IN, false);
  const baseFull = makeLayer(K.N_IN, K.N_BASE, false);
  const inextHalf = makeLayer(0, K.N_IN, true);
  const baseHalf = makeLayer(K.N_IN, K.N_BASE, true);
  const strip = makeAirStrip();
  const clampGeo = boxGeo(0.28, 0.5, -0.04, 0, -0.09, 0.09);
  const clampHalfGeo = boxGeo(0.28, 0.5, -0.04, 0, -0.09, 0);

  const fingerG: THREE.Group[] = [];
  const chFull: THREE.Mesh[][] = [];
  for (let i = 0; i < 3; i++) {
    const fg = named(new THREE.Group(), `finger${i}`);
    fg.rotation.y = K.GAMMAS[i]!;
    g.add(fg);
    risers.push(fg);
    fingerG.push(fg);
    fg.add(mk(inextFull.body, matInext, `finger${i}Inext`));
    fg.add(mk(baseFull.body, matRubber, `finger${i}Base`));
    const list: THREE.Mesh[] = [];
    for (let c = 0; c < K.NCH; c++) {
      const m = mk(unitRBox, matChamber, `finger${i}Chamber${c}`);
      fg.add(m);
      list.push(m);
    }
    chFull.push(list);
    fg.add(mk(clampGeo, matClamp, `finger${i}Clamp`));
  }
  // 손가락 0 의 반쪽(z ≤ 0): 잘린 면 살구, 늘지 않는 층의 잘린 면은 제 색(흰색)
  const f0 = fingerG[0]!;
  const halfSet = named(new THREE.Group(), 'finger0Half');
  f0.add(halfSet);
  halfSet.add(mk(inextHalf.body, matInext, 'finger0InextHalf'));
  halfSet.add(mk(inextHalf.cut!, matCutWhite, 'finger0InextCut'));
  halfSet.add(mk(baseHalf.body, matRubber, 'finger0BaseHalf'));
  halfSet.add(mk(baseHalf.cut!, matCut, 'finger0BaseCut'));
  halfSet.add(mk(strip.geo, matStrip, 'finger0AirStrip'));
  halfSet.add(mk(clampHalfGeo, [matClamp, matClamp, matClamp, matClamp, matCut, matClamp], 'finger0ClampHalf'));
  const fullSet0: THREE.Object3D[] = [f0.children[0]!, f0.children[1]!, ...chFull[0]!, f0.children[2 + K.NCH]!];

  // 반쪽 방 일곱: 벽 .015 의 빈 상자(잘린 면 살구), 속은 눌린 공기
  const WALL = 0.015;
  interface HalfCh {
    grp: THREE.Group;
    top: THREE.Mesh;
    bot: THREE.Mesh;
    endA: THREE.Mesh;
    endB: THREE.Mesh;
    back: THREE.Mesh;
    air: THREE.Mesh;
  }
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const wallMats = [matChamber, matChamber, matChamber, matChamber, matCut, matChamber];
  const halfCh: HalfCh[] = [];
  for (let c = 0; c < K.NCH; c++) {
    const grp = named(new THREE.Group(), `finger0HalfChamber${c}`);
    const wall = (nm: string): THREE.Mesh => {
      const m = mk(unitBox, wallMats, `${nm}${c}`);
      grp.add(m);
      return m;
    };
    const top = wall('halfTop');
    const bot = wall('halfBottom');
    const endA = wall('halfEndA');
    const endB = wall('halfEndB');
    const back = mk(unitBox, matChamber, `halfBack${c}`);
    grp.add(back);
    const air = mk(unitBox, matAir, `halfAir${c}`);
    air.castShadow = false;
    grp.add(air);
    halfSet.add(grp);
    halfCh.push({ grp, top, bot, endA, endB, back, air });
  }

  // 손가락 0 의 지시선 자리(곡률에 따라 매 프레임 옮긴다)
  const tipCh3 = tipMesh('tipChamber3', f0, 0, 0, 0);
  const tipCh4 = tipMesh('tipChamber4', f0, 0, 0, 0);
  const tipBase = tipMesh('tipBase30', f0, 0, 0, 0);
  const tipInext = tipMesh('tipInextCut', f0, 0, 0, 0);
  const tipStrip = tipMesh('tipAirStrip', f0, 0, 0, 0);
  const tipPush = tipMesh('tipPushArrow', f0, 0, 0, 0);
  const tipLoop = tipMesh('tipLoopMid', g, 0, 0, 0);
  tipMesh('tipTubeUp', g, K.TUBE_X, 1.6, 0);

  // ───────────── 물건과 받침대 ─────────────
  const fruitG = named(new THREE.Group(), 'fruitG');
  g.add(fruitG);
  const fruitMesh = mk(new THREE.SphereGeometry(1, 56, 40), matFruit, 'fruit');
  fruitG.add(fruitMesh);
  const stem = mk(cylGeo('y', 0.05, -0.01, 0.01, 0, 0, 24), matStem, 'fruitStem');
  fruitG.add(stem);

  // ───────────── 흐름 점 ─────────────
  const dotGeo = new THREE.SphereGeometry(0.02, 12, 8);
  const mkDots = (name: string, n: number, color: number, xray: boolean): THREE.InstancedMesh => {
    const mat = glow(color, 1.0);
    if (xray) {
      mat.depthTest = false;
      mat.depthWrite = false;
    }
    const im = new THREE.InstancedMesh(dotGeo, mat, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.noAO = true;
    if (xray) im.renderOrder = 7;
    setMM(im, { kind: 'flow' });
    g.add(im);
    return im;
  };
  const dotsTube = mkDots('airDotsTube', K.N_PIPE_DOTS, 0x6ec6ff, false);
  const dotsX = mkDots('airDotsInside', K.N_PIPE_DOTS, 0x6ec6ff, true);
  const dotsSup = mkDots('airDotsSupply', K.N_SUPPLY_DOTS, 0x6ec6ff, false);
  const dotsExh = mkDots('airDotsExhaust', K.N_EXHAUST_DOTS, 0x9fb3c8, false);

  // ───────────── 화살표(2단계, 손가락 0 의 이웃 방 사이 여섯 곳) ─────────────
  const arrowG = named(new THREE.Group(), 'pushArrows');
  g.add(arrowG);
  risers.push(arrowG);
  const arrowsL: Arrow[] = [];
  const arrowsR: Arrow[] = [];
  for (let b = 0; b < K.NCH - 1; b++) {
    const a = makeArrow(`pushArrowL${b}`, 0xe03a2e);
    const c = makeArrow(`pushArrowR${b}`, 0xe03a2e);
    arrowG.add(a.grp, c.grp);
    arrowsL.push(a);
    arrowsR.push(c);
  }

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const fp: [number, number, number] = [0, 0, 0];
  /** 손가락 0 의 한 점(세계): 안쪽 면 s · 법선 n · 옆 l */
  const fw = (s: number, n: number, l: number): [number, number, number] => {
    K.surf(cur.k, s, n, l, fp);
    return [fp[0], cur.y0 + fp[1], fp[2]];
  };

  let tagDefs: TagDef[] = [];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  const buildTags = (): void => {
    tagDefs = [
      { stage: 0, text: '고무 손가락', k: 0.62, pos: [0, 0, 0], target: 'tipChamber3', dyn: () => { const q = fw(K.sCh(3), 0.06 + K.hcOf(cur.p) / 2, 0); return [q[0] + 0.45, q[1] + 0.1, q[2] + 0.2]; } },
      { stage: 0, text: '물건(무른 과일)', k: 0.6, pos: [0, 0, 0], target: 'fruit', dyn: () => [-0.8, cur.yc + 0.12, 0.55] },
      { stage: 0, text: '허브', k: 0.58, pos: [0, 0, 0], target: 'hub', dyn: () => [0.85, cur.y0 + 0.3, 0.3] },
      { stage: 0, text: '오르내림 장치', k: 0.58, pos: [0.55, 1.95, 0.35], target: 'guide' },
      { stage: 0, text: '오르내림 모터', k: 0.58, pos: [0.6, 2.6, 0.25], target: 'liftMotor' },
      { stage: 0, text: '공기 관', k: 0.56, pos: [-0.95, 1.65, 0.35], target: 'tipTubeUp' },
      { stage: 1, text: '밸브', k: 0.56, pos: [-0.95, 0.72, 0.55], target: 'valve' },
      { stage: 1, text: '압축 공기 들어옴', k: 0.52, pos: [-1.55, 0.45, 1.2], target: 'supplyPipe' },
      { stage: 1, text: '공기 빠짐(배기구)', k: 0.52, pos: [-0.4, 0.42, 0.45], target: 'silencer' },
      { stage: 1, text: '늘어진 관', k: 0.52, pos: [0, 0, 0], target: 'tipLoopMid', dyn: () => [-0.95, cur.y0 + 0.75, 0.35] },
      { stage: 1, text: '손가락 속 공기 길', k: 0.5, pos: [0, 0, 0], target: 'tipBase30', dyn: () => { const q = fw(0.3, 0.045, 0); return [q[0] + 0.4, q[1] + 0.05, q[2] + 0.25]; } },
      { stage: 2, text: '주름 방(부풂)', k: 0.48, pos: [0, 0, 0], target: 'tipChamber4', dyn: () => { const q = fw(K.sCh(4), 0.06 + K.hcOf(cur.p) / 2, 0); return [q[0] + 0.32, q[1] - 0.02, q[2] + 0.1]; } },
      { stage: 2, text: '늘지 않는 층', k: 0.48, pos: [0, 0, 0], target: 'tipInextCut', dyn: () => { const q = fw(0.52, 0.015, 0); return [q[0] + 0.1, q[1] - 0.22, q[2] + 0.16]; } },
      { stage: 2, text: '공기 길', k: 0.46, pos: [0, 0, 0], target: 'tipAirStrip', dyn: () => { const q = fw(0.15, 0.045, 0); return [q[0] - 0.28, q[1] + 0.08, q[2] + 0.1]; } },
      { stage: 2, text: '방끼리 미는 힘', k: 0.44, pos: [0, 0, 0], target: 'tipPushArrow', dyn: () => { const q = fw(K.sCh(2) + 0.0375, 0.06 + K.hcOf(cur.p) - 0.025, 0); return [q[0] + 0.28, q[1] + 0.12, q[2] + 0.12]; }, show: () => cur.p >= 0.05 }
    ];
    for (const def of tagDefs) {
      const w = new THREE.Group();
      w.name = `tagWrap_${def.stage}_${def.text}`;
      const t = tag(def.text, v3(0, 0, 0));
      w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
      w.scale.set(def.k, def.k, 1);
      w.position.set(def.pos[0], def.pos[1], def.pos[2]);
      tagRoot.add(w);
      wraps.push({ w, def });
    }
  };

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  // 물건 크기: 목표 rfT, 지금 rf(재생 중에는 부드럽게 따라간다)
  let rfT = 0.2;
  let rf = 0.2;

  // 조작 상태
  let manual = false;
  let returning = false;
  let mt = 0;
  const man = { y0: K.Y_LOW, p: 0, fl: 0, tgt: 0, y0From: K.Y_LOW, fl0: 0, descT: 0, descDone: true, I: 0, O: 0, dir: 0, lastDir: 1 };
  const ret = { t0: 0, dy: 0, dl: 0, dI: 0, dO: 0 };
  const DESC_T = 0.8;
  const RET_T = 0.6;
  const P_RATE = 0.8;

  const autoSt = (): St => {
    const a = K.autoAt(tm);
    return { y0: a.y0, p: a.p, lift: a.lift, dir: a.dir, I: a.qIn, O: a.qOut };
  };
  const manSt = (): St => ({ y0: man.y0, p: man.p, lift: man.fl, dir: man.dir, I: man.I, O: man.O });
  const retSt = (): St => {
    const a = autoSt();
    const f = 1 - K.S((mt - ret.t0) / RET_T);
    return { y0: a.y0 + ret.dy * f, p: a.p, lift: a.lift + ret.dl * f, dir: a.dir, I: a.I + ret.dI * f, O: a.O + ret.dO * f };
  };
  const state = (): St => {
    if (manual && returning && mt - ret.t0 >= RET_T) {
      manual = false;
      returning = false;
    }
    if (!manual) return autoSt();
    return returning ? retSt() : manSt();
  };

  interface Cur extends St {
    k: number;
    yc: number;
    touch: boolean;
  }
  const cur: Cur = { y0: K.Y_HIGH, p: 0, lift: 0, dir: 0, I: 0, O: 0, k: 0, yc: 0.65, touch: false };

  // 층·방의 지금 상태(중복 계산을 피한다)
  let lastK = -1;
  let lastP = -1;
  let lastY0 = -1;
  let lastRf = -1;
  const I2: [number, number] = [0, 0];
  const N2: [number, number] = [0, 0];

  const updateChambers = (k: number, p: number): void => {
    const hc = K.hcOf(p);
    const air = airPale.clone().lerp(airSky, 0.2 + 0.5 * p);
    matAir.color.copy(air);
    matStrip.color.copy(air);
    for (let c = 0; c < K.NCH; c++) {
      const s = K.sCh(c);
      K.inner(k, s, I2);
      K.normal(k, s, N2);
      const n = K.N_BASE + hc / 2;
      const cx = I2[0] + n * N2[0];
      const cy = I2[1] + n * N2[1];
      const rotZ = -Math.PI / 2 - k * s;
      const L = K.lenOf(p, k);
      const W = K.wAt(s) - 0.01;
      for (let i = 0; i < 3; i++) {
        const m = chFull[i]![c]!;
        m.position.set(cx, cy, 0);
        m.rotation.z = rotZ;
        m.scale.set(L, hc, W);
      }
      const h = halfCh[c]!;
      h.grp.position.set(cx, cy, 0);
      h.grp.rotation.z = rotZ;
      h.top.position.set(0, hc / 2 - WALL / 2, -W / 4);
      h.top.scale.set(L, WALL, W / 2);
      h.bot.position.set(0, -hc / 2 + WALL / 2, -W / 4);
      h.bot.scale.set(L, WALL, W / 2);
      h.endA.position.set(-L / 2 + WALL / 2, 0, -W / 4);
      h.endA.scale.set(WALL, hc - 2 * WALL, W / 2);
      h.endB.position.set(L / 2 - WALL / 2, 0, -W / 4);
      h.endB.scale.set(WALL, hc - 2 * WALL, W / 2);
      h.back.position.set(0, 0, -W / 2 + WALL / 2);
      h.back.scale.set(L - 2 * WALL, hc - 2 * WALL, WALL);
      h.air.position.set(0, 0, (-W / 2 + WALL) / 2);
      h.air.scale.set(L - 2 * WALL, hc - 2 * WALL, W / 2 - WALL);
    }
    // 화살표: 이웃 방 사이 경계에서 양쪽으로
    const len = 0.022 + 0.014 * p;
    for (let b = 0; b < K.NCH - 1; b++) {
      const sb = K.sCh(b) + 0.0375;
      K.inner(k, sb, I2);
      K.normal(k, sb, N2);
      const n = K.N_BASE + hc - 0.025;
      const x = I2[0] + n * N2[0];
      const y = I2[1] + n * N2[1];
      const th = -Math.PI / 2 - k * sb;
      const aL = arrowsL[b]!;
      const aR = arrowsR[b]!;
      aR.grp.position.set(x, y, 0.004);
      aR.grp.rotation.z = th;
      setArrowLen(aR, len);
      aL.grp.position.set(x, y, 0.004);
      aL.grp.rotation.z = th + Math.PI;
      setArrowLen(aL, len);
    }
  };

  // 흐름 점이 지나는 길
  const dm = new THREE.Matrix4();
  const setDot = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sc: number): void => {
    dm.makeScale(Math.max(sc, 1e-4), Math.max(sc, 1e-4), Math.max(sc, 1e-4));
    dm.setPosition(x, y, z);
    im.setMatrixAt(i, dm);
  };
  const SC_TUBE = [1.5, 1.8, 1.8];
  const SC_X = [0.9, 1.2, 1.0];
  const placeDots = (): void => {
    const y0 = cur.y0;
    const k = cur.k;
    const [hx, hy] = K.hPt(y0);
    const L1 = K.TUBE_Y1 - K.TUBE_Y0;
    const L2 = K.F_PT[0] - K.TUBE_X;
    const L3 = loop.cum[TS]!;
    const L4 = Math.hypot(0.2, hy - (y0 + 0.07));
    const L5 = Math.hypot(0.38, 0.07);
    const L6 = 0.56 * (1 + 0.045 * k);
    const tot = L1 + L2 + L3 + L4 + L5 + L6;
    let nT = 0;
    let nX = 0;
    const scT = SC_TUBE[stage]!;
    const scX = SC_X[stage]!;
    const sp: [number, number, number] = [0, 0, 0];
    for (let j = 0; j < K.N_PIPE_DOTS; j++) {
      const u = K.frac(j / K.N_PIPE_DOTS + cur.p);
      const D = u * tot;
      const fade = K.endFade(u);
      const i = j % 3;
      const gm = K.GAMMAS[i]!;
      if (D < L1) {
        setDot(dotsTube, nT++, K.TUBE_X, K.TUBE_Y0 + D, 0, scT * fade);
      } else if (D < L1 + L2) {
        setDot(dotsTube, nT++, K.TUBE_X + (D - L1), K.TUBE_Y1, 0, scT * fade);
      } else if (D < L1 + L2 + L3) {
        const d = D - L1 - L2;
        let m = 0;
        while (m < TS - 1 && loop.cum[m + 1]! < d) m++;
        const seg = loop.cum[m + 1]! - loop.cum[m]!;
        const f = seg > 0 ? (d - loop.cum[m]!) / seg : 0;
        setDot(dotsTube, nT++, loop.px[m]! + (loop.px[m + 1]! - loop.px[m]!) * f, loop.py[m]! + (loop.py[m + 1]! - loop.py[m]!) * f, 0, scT * fade);
      } else if (D < L1 + L2 + L3 + L4) {
        const f = (D - L1 - L2 - L3) / L4;
        setDot(dotsX, nX++, hx + (0 - hx) * f, hy + (y0 + 0.07 - hy) * f, 0, scX * fade);
      } else if (D < L1 + L2 + L3 + L4 + L5) {
        const f = (D - L1 - L2 - L3 - L4) / L5;
        const rx = 0.38 * Math.cos(gm);
        const rz = -0.38 * Math.sin(gm);
        setDot(dotsX, nX++, rx * f, y0 + 0.07 + (y0 - (y0 + 0.07)) * f, rz * f, scX * fade);
      } else if (i === 0) {
        // 손가락 속 공기 길은 손가락 0(오른쪽) 것만 겹쳐 그린다. 손가락 1·2 의 길은 고무 속이라 보이지 않는다
        // (겹쳐 그리면 앞의 열매·다른 손가락 겉에 붙은 거품처럼 보였다)
        const d = D - (tot - L6);
        const s = Math.min(0.56, d / (1 + 0.045 * k));
        K.surf(k, s, 0.045, 0, sp);
        const ex = Math.cos(gm);
        const ez = -Math.sin(gm);
        setDot(dotsX, nX++, sp[0] * ex, y0 + sp[1], sp[0] * ez, scX * fade);
      }
    }
    dotsTube.count = nT;
    dotsX.count = nX;
    dotsTube.instanceMatrix.needsUpdate = true;
    dotsX.instanceMatrix.needsUpdate = true;

    // 공급 점: 마개 쪽 → 밸브 뒷면, 넣는 동안만 흐르고 그 밖에는 그 자리에 선다
    const scS = 1.5;
    for (let j = 0; j < K.N_SUPPLY_DOTS; j++) {
      const u = K.frac(j / K.N_SUPPLY_DOTS + cur.I);
      setDot(dotsSup, j, K.SUP_X, K.SUP_Y, K.SUP_Z0 + (K.SUP_Z1 - K.SUP_Z0) * u, scS * K.endFade(u));
    }
    dotsSup.instanceMatrix.needsUpdate = true;
    // 배기 점: 빼는 동안만 보인다(밖으로 나가는 공기)
    const venting = cur.dir < 0;
    dotsExh.visible = venting;
    if (venting) {
      for (let j = 0; j < K.N_EXHAUST_DOTS; j++) {
        const u = K.frac(j / K.N_EXHAUST_DOTS + cur.O);
        const zz = (j % 2 === 0 ? 1 : -1) * 0.04 * u * ((j % 3) / 2);
        setDot(dotsExh, j, K.EXH_X0 + K.EXH_LEN * u, K.EXH_Y + (((j * 5) % 3) - 1) * 0.015 * u, zz, K.endFade(u));
      }
      dotsExh.instanceMatrix.needsUpdate = true;
    }
  };

  const apply = (): void => {
    const s = state();
    const kc = K.kcOf(rf);
    const k = Math.min(s.p * K.KMAX, kc);
    cur.y0 = s.y0;
    cur.p = s.p;
    cur.lift = s.lift;
    cur.dir = s.dir;
    cur.I = s.I;
    cur.O = s.O;
    cur.k = k;
    cur.touch = s.p * K.KMAX >= kc - 1e-9;
    cur.yc = 0.45 + rf + s.lift;

    for (const o of risers) o.position.y = s.y0;
    if (Math.abs(k - lastK) > 1e-7) {
      inextFull.update(k);
      baseFull.update(k);
      inextHalf.update(k);
      baseHalf.update(k);
      strip.update(k);
    }
    if (Math.abs(k - lastK) > 1e-7 || Math.abs(s.p - lastP) > 1e-7) updateChambers(k, s.p);
    lastK = k;
    lastP = s.p;
    if (Math.abs(s.y0 - lastY0) > 1e-7) {
      loop.update(s.y0);
      lastY0 = s.y0;
    }
    if (rf !== lastRf) {
      fruitMesh.scale.setScalar(rf);
      stem.position.y = rf + 0.004;
      lastRf = rf;
    }
    fruitG.position.set(0, cur.yc, 0);

    // 밸브 등: 넣는 동안 초록, 빼는 동안 주황, 그 밖 회색(막음)
    const lampC = s.dir > 0 ? 0x2fae5a : s.dir < 0 ? 0xf08c1e : 0x7d8a96;
    matLamp.color.set(lampC);
    matLamp.emissive.set(lampC);

    // 단계별 보이기
    const half = stage === 2;
    halfSet.visible = half;
    for (const o of fullSet0) o.visible = !half;
    arrowG.visible = half && s.p >= 0.05;
    dotsX.visible = stage > 0; // 첫 단계에서는 허브·손가락 속 점을 그리지 않는다(관 끝에서 허브로 들어간 것으로 본다)

    // 지시선 자리
    const q: [number, number, number] = [0, 0, 0];
    K.surf(k, K.sCh(3), K.N_BASE + K.hcOf(s.p), 0, q);
    tipCh3.position.set(q[0], q[1], 0);
    K.surf(k, K.sCh(4), K.N_BASE + K.hcOf(s.p), -(K.wAt(K.sCh(4)) - 0.01) / 4, q);
    tipCh4.position.set(q[0], q[1], q[2]);
    K.surf(k, 0.3, 0.045, K.wAt(0.3) / 2, q);
    tipBase.position.set(q[0], q[1], q[2]);
    K.surf(k, 0.52, 0.015, 0, q);
    tipInext.position.set(q[0], q[1], q[2]);
    K.surf(k, 0.15, 0.045, 0.002, q);
    tipStrip.position.set(q[0], q[1], q[2]);
    K.surf(k, K.sCh(2) + 0.0375, K.N_BASE + K.hcOf(s.p) - 0.025, 0.004, q);
    tipPush.position.set(q[0], q[1], q[2]);
    {
      const m = TS / 2;
      tipLoop.position.set(loop.px[m]!, loop.py[m]!, 0);
    }

    placeDots();

    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (def.show !== undefined) vis = vis && def.show();
      if (def.dyn !== undefined) {
        const p = def.dyn();
        w.position.set(p[0], p[1], p[2]);
      }
      w.visible = vis;
    }
  };

  buildTags();

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const presets = [
    { label: '빼기', values: { press: 0 } as Record<string, number> },
    { label: '닿을 만큼', values: { press: K.touchPct(0.2) } as Record<string, number> },
    { label: '꽉', values: { press: 100 } as Record<string, number> },
    { label: '작게', values: { size: 15 } as Record<string, number> },
    { label: '보통', values: { size: 20 } as Record<string, number> },
    { label: '크게', values: { size: 22 } as Record<string, number> }
  ];

  /** 수동 조작을 바로 목표 자세에 놓는다(정지 중) */
  const snapManual = (): void => {
    if (man.tgt > man.p) man.lastDir = 1;
    else if (man.tgt < man.p) man.lastDir = -1;
    man.y0 = K.Y_LOW;
    man.fl = 0;
    man.descDone = true;
    man.p = man.tgt;
    man.dir = 0;
  };
  // 재생 중으로 보고 받은 조작도 곧바로 정지가 되면(정지 단추를 누르고 0.25초 안에 조작) update 가 다시 오지 않는다.
  // 0.3초 뒤 다시 보고 정지가 되었으면 그 자리에서 끝 자세로 놓는다(전에는 손가락이 굽은 채 멈춰 있었다)
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  const settleLater = (): void => {
    if (settleTimer !== null) clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = null;
      if (!stopped()) return;
      rf = rfT;
      if (manual && returning) {
        manual = false;
        returning = false;
      } else if (manual) snapManual();
      apply();
    }, 300);
  };

  const setControl = (id: string, v: number): void => {
    if (id === 'size') {
      rfT = K.clamp(Math.round(v), 15, 22) / 100;
      presets[1]!.values.press = K.touchPct(rfT);
      if (stopped()) rf = rfT;
      else settleLater();
      apply();
      return;
    }
    if (id !== 'press') return;
    const tgt = K.clamp(v, 0, 100) / 100;
    if (!manual || returning) {
      // 자동(또는 돌아가는 중) 자세에서 이어 받는다
      const now = state();
      const a = K.autoAt(tm);
      man.y0 = now.y0;
      man.p = now.p;
      man.fl = now.lift;
      man.I = now.I;
      man.O = now.O;
      man.dir = now.dir;
      const cc = K.mod(tm, K.T);
      man.lastDir = a.dir !== 0 ? a.dir : cc >= 7 || cc < 2 ? -1 : 1;
      man.descDone = man.y0 <= K.Y_LOW + 1e-6;
      man.y0From = man.y0;
      man.fl0 = man.fl;
      man.descT = 0;
      manual = true;
      returning = false;
    }
    man.tgt = tgt;
    // 정지 중이거나 아직 움직인 적이 없으면 바로 목표 자세
    if (stopped()) snapManual();
    else settleLater();
    apply();
  };

  const stepManual = (dt: number): void => {
    if (!man.descDone) {
      man.descT += dt;
      const u = man.descT / DESC_T;
      man.y0 = man.y0From + (K.Y_LOW - man.y0From) * K.S(u);
      man.fl = Math.min(man.fl0, Math.max(0, man.y0 - K.Y_LOW));
      if (u >= 1) {
        man.descDone = true;
        man.y0 = K.Y_LOW;
        man.fl = 0;
      }
      man.dir = 0;
      return;
    }
    const d = K.clamp(man.tgt - man.p, -P_RATE * dt, P_RATE * dt);
    man.p = K.clamp(man.p + d, 0, 1);
    if (d > 0) {
      man.I += d;
      man.lastDir = 1;
    } else if (d < 0) {
      man.O -= d;
      man.lastDir = -1;
    }
    man.dir = d > 0 ? 1 : d < 0 ? -1 : 0;
  };

  const wrapHalf = (x: number): number => x - Math.round(x);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const s = cur;
    const out: MovementNote[] = [];
    out.push({ label: '공기 압력(모형)', value: `${Math.round(100 * s.p)}%` });
    out.push({ label: '손가락이 굽은 각', value: `${((s.k * K.LF) / K.DEG).toFixed(0)}°` });
    out.push({ label: '물건에 닿음', value: s.touch ? '닿음(더 넣은 공기는 쥐는 힘)' : '아직' });
    out.push({ label: '밸브', value: s.dir > 0 ? '넣음' : s.dir < 0 ? '뺌' : '막음' });
    out.push({ label: '바깥쪽 길이 ÷ 안쪽 길이', value: (1 + s.k * 0.19).toFixed(2) });
    const principle = [
      '공기를 넣으면 손가락이 굽어 물건을 감싸요. 닿은 뒤에는 모양을 따라 붙어 무른 물건도 상처 없이 들어요.',
      '밸브가 눌린 공기를 관으로 보내 손가락의 방에 넣어요. 뺄 때는 방의 공기가 관을 거쳐 배기구로 나가요.',
      '방이 부풀면 서로 밀어 바깥쪽이 길어져요. 안쪽의 흰 층은 늘지 않아 길이가 그대로라 그쪽으로 굽어요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '색: 하늘색 점과 하늘색 방 속은 눌린 공기, 회청색 점은 빠져나가는 공기예요. 밸브 등은 초록이 넣음, 주황이 뺌이에요.' });
    out.push({ label: '메모', value: '손가락이 원 모양으로 굽는다고 단순하게 보았어요. 고무가 눌려 찌그러지는 것은 그리지 않았어요. 압력 %와 각은 모형 값이에요.' });
    out.push({ label: '메모', value: '공기 압축기와 밸브의 속, 오르내림 장치 속 나사를 뺐어요. 물건을 들었다가 같은 받침대에 다시 내려놓아요.' });
    if (stage > 0) out.push({ label: '메모', value: '공기 점은 관보다 크게 그렸어요. 허브 속과 오른쪽 손가락 속을 지나는 점은 겉에 겹쳐 그렸어요. 다른 두 손가락 속의 공기 길은 고무에 가려 그리지 않았어요.' });
    if (stage === 2) {
      out.push({ label: '메모', value: '오른쪽 손가락 하나를 반으로 잘라 속을 보여 줘요. 잘린 면은 살구색이고, 늘지 않는 층은 흰색 그대로예요. 방 속 하늘색은 눌린 공기(진할수록 압력이 높아요)이고, 빨간 화살표는 방끼리 미는 힘이에요.' });
    }
    return out;
  };

  const followRef: [number, number, number] = [0, 0, 0];

  return {
    group: g,
    stages: [
      { id: 'grip', label: '감싸 쥐고 들기', hint: '공기를 넣으면 고무 손가락 셋이 안쪽으로 굽어 물건을 감싸요. 닿은 뒤에는 더 굽지 않아요.', view: V0 },
      { id: 'air', label: '공기가 가는 길', hint: '하늘색 점이 공기예요. 넣을 때는 밸브에서 손가락으로, 뺄 때는 손가락에서 배기구로 가요.', view: { pos: [1.6, 2.1, 4.2], target: [-0.45, 1.3, -0.2] } },
      { id: 'bend', label: '굽는 까닭', hint: '부푼 방들이 서로 밀어 바깥쪽이 길어져요. 안쪽의 흰 층은 늘지 않아 그쪽으로 굽어요.', view: { pos: [0.75, 0.8, 1.55], target: [0.28, 0.72, 0] } }
    ],
    setStage,
    controls: [
      { id: 'press', label: '공기 압력', min: 0, max: 100, step: 5, value: 0, unit: '%' },
      { id: 'size', label: '물건 크기', min: 15, max: 22, step: 1, value: 20 }
    ],
    presets,
    setControl,
    resetControls(): void {
      rfT = 0.2;
      presets[1]!.values.press = K.touchPct(rfT);
      if (stopped()) rf = rfT;
      else settleLater();
      if (!manual || returning) {
        apply();
        return;
      }
      const c = K.autoTimeFor(man.p, man.lastDir);
      if (stopped()) {
        tm = tm - K.mod(tm, K.T) + c;
        manual = false;
        apply();
        return;
      }
      const old = manSt();
      tm = tm - K.mod(tm, K.T) + c;
      const a = K.autoAt(tm);
      ret.dy = old.y0 - a.y0;
      ret.dl = old.lift - a.lift;
      ret.dI = wrapHalf(old.I - a.qIn);
      ret.dO = wrapHalf(old.O - a.qOut);
      ret.t0 = mt;
      returning = true;
      settleLater();
      apply();
    },
    isManual: () => manual && !returning,
    followPoint(): readonly [number, number, number] | null {
      if (stage !== 2) return null;
      followRef[1] = cur.y0 - K.Y_LOW;
      return followRef;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const sim = dt * speed;
      tm += sim;
      // 수동 조작·이어 붙이기는 목표로 가는 움직임이라 시간이 거꾸로 가도(역회전·뒤로 건너뛰기) 앞으로 간다
      // (전에는 음수 시간에서 clamp 의 아래·위가 뒤집혀 압력이 1 을 넘어 끝없이 커지고 방이 허브에 박혔다)
      const simA = Math.abs(sim);
      mt += simA;
      if (manual && !returning) stepManual(simA);
      // 물건 크기는 재생 중 부드럽게
      if (rf !== rfT) {
        const a = 1 - Math.exp(-dt / 0.1);
        rf += (rfT - rf) * a;
        if (Math.abs(rfT - rf) < 1e-4) rf = rfT;
      }
      apply();
    },
    view: V0,
    dispose(): void {
      if (settleTimer !== null) clearTimeout(settleTimer);
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
