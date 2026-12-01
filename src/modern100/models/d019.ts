// 019 어린이 보호 뚜껑 — 그냥 돌리면 겉 뚜껑이 비스듬한 톱니를 타고 넘어 헛돌고, 누르고 돌리면 곧은 걸림 돌기가 걸림 기둥을 밀어 속 뚜껑이 함께 풀린다.
// 설계표 docs/modern100-sheets/019.md · 식은 kit/k019.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 회전축은 x 0, z 0 의 세로선. 각 a 의 점은 (r cos a, y, −r sin a), 앞은 a = 270°. 위에서 보아 반시계가 rotation.y 의 + = 여는 쪽.
// 도는 톱니·기둥·돌기·받침은 모양이 되풀이되는 각(톱니 45°, 돌기·받침 90°)으로 접어 돌린다 — 겹치는 모양이 같아 눈에는 같고, 이름표 지시선이 부품을 따라간다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, threadedRod, trapezoidThread, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k019';
import { DEG, boxGeo, boxMesh, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const CUT = 0xf2c79b;
const HAND = 0x7a4fd0;
const FORCE = 0xe03a2e;

// ───────────── 띠(단면 4점을 이어 붙인 닫힌 입체) ─────────────
interface Band {
  geo: THREE.BufferGeometry;
  /** 정점마다 단면 번호 × 4 + 점 번호 */
  refs: Int32Array;
}

/** 단면(4점 고리) 목록을 이어 붙인다. 삼각형마다 바깥이 앞면이 되게 방향을 맞추고, 모서리는 깎지 않는다(평평한 면) */
function buildBand(secs: K.P3[][]): Band {
  const J = secs.length;
  const P = (r: number): K.P3 => secs[Math.floor(r / 4)]![r % 4]!;
  const cen = (s: K.P3[]): K.P3 => {
    let x = 0;
    let y = 0;
    let z = 0;
    for (const p of s) {
      x += p[0];
      y += p[1];
      z += p[2];
    }
    return [x / s.length, y / s.length, z / s.length];
  };
  const refs: number[] = [];
  const tri = (ra: number, rb: number, rc: number, hint: K.P3): void => {
    const a = P(ra);
    const b = P(rb);
    const c = P(rc);
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const wx = c[0] - a[0];
    const wy = c[1] - a[1];
    const wz = c[2] - a[2];
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) refs.push(ra, rc, rb);
    else refs.push(ra, rb, rc);
  };
  const cens = secs.map(cen);
  for (let j = 0; j < J - 1; j++) {
    const mid: K.P3 = [(cens[j]![0] + cens[j + 1]![0]) / 2, (cens[j]![1] + cens[j + 1]![1]) / 2, (cens[j]![2] + cens[j + 1]![2]) / 2];
    for (let m = 0; m < 4; m++) {
      const m1 = (m + 1) % 4;
      const qs = [P(j * 4 + m), P(j * 4 + m1), P((j + 1) * 4 + m1), P((j + 1) * 4 + m)];
      const q = cen(qs);
      const hint: K.P3 = [q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]];
      tri(j * 4 + m, j * 4 + m1, (j + 1) * 4 + m1, hint);
      tri(j * 4 + m, (j + 1) * 4 + m1, (j + 1) * 4 + m, hint);
    }
  }
  for (const [j, jn] of [[0, 1], [J - 1, J - 2]] as const) {
    const a = cens[j]!;
    const b = cens[jn]!;
    const hint: K.P3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    tri(j * 4, j * 4 + 1, j * 4 + 2, hint);
    tri(j * 4, j * 4 + 2, j * 4 + 3, hint);
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(refs.length * 3);
  for (let i = 0; i < refs.length; i++) {
    const p = P(refs[i]!);
    pos[i * 3] = p[0];
    pos[i * 3 + 1] = p[1];
    pos[i * 3 + 2] = p[2];
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return { geo, refs: Int32Array.from(refs) };
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다. s 배 가늘게 */
function makeArrow(len: number, color: number, name: string, s = 1): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const hl = 0.12 * s;
  const sl = Math.max(0.01, len - hl);
  const sg = new THREE.CylinderGeometry(0.022 * s, 0.022 * s, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.06 * s, hl, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - hl / 2, 0, 0);
  for (const g of [sg, hg]) {
    const m = mesh(g, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 위치·방향을 잡는 껍데기 그룹(화살표는 +x 방향) */
function holder(parent: THREE.Object3D, arrow: THREE.Group, name: string): THREE.Group {
  const h = new THREE.Group();
  h.name = name;
  h.add(arrow);
  parent.add(h);
  return h;
}

export default function buildD019(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 3.2));

  // ───────────── 재질 ─────────────
  const matBottle = plastic(0xd9a860, { roughness: 0.35, grain: false });
  const matBottleThread = plastic(0xb9803b, { roughness: 0.45, grain: false });
  const matYellow = paint(0xf2c230, { roughness: 0.5, metalness: 0 });
  const matInner = plastic(BLUE, { grain: false });
  const matTooth = plastic(0x8cc1f5, { grain: false });
  const matPost = plastic(0x1d4f8c, { grain: false });
  const matOuter = plastic(ORANGE, { grain: false });
  const matLug = plastic(0xc6531c, { grain: false });
  const matLeg = plastic(GREEN, { grain: false });
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });

  const shade = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    return m;
  };

  // ───────────── 병(고정) ─────────────
  const bottleProfile: V2[] = [[0, 0.18], [1.24, 0.18], [1.3, 0.24], [1.3, 0.98], [1.12, 1.11], [0.795, 1.12], [0.795, 2.15], [0, 2.15]];
  g.add(named(mesh(lathe(bottleProfile, 96), matBottle), 'bottle'));
  g.add(
    named(
      mesh(
        threadedRod({ rMajor: 0.875, depth: 0.075, pitch: K.PITCH, y0: 1.55, y1: 2.12, u0: 0, segs: 96, capBottom: true, capTop: true, ...trapezoidThread(0.583333, 0.208333) }),
        matBottleThread
      ),
      'bottleThread'
    )
  );
  g.add(shade(boxMesh(-0.025, 0.025, 0.72, 0.96, 1.296, 1.306, matYellow, 'bottleMark')));

  // ───────────── 속 뚜껑 ─────────────
  const innerG = new THREE.Group(); // position.y = h
  innerG.name = 'innerG';
  const innerStatic = new THREE.Group(); // 오르내리기만 한다
  innerStatic.name = 'innerStatic';
  const innerSpin = new THREE.Group(); // rotation.y = I
  innerSpin.name = 'innerSpin';
  const innerTeeth = new THREE.Group(); // rotation.y = I 를 45° 로 접은 값
  innerTeeth.name = 'innerTeeth';
  innerG.add(innerStatic, innerSpin, innerTeeth);
  g.add(innerG);
  {
    // 천장(둥글어 돌려도 모양이 같으므로 돌리지 않는다)
    const top = new THREE.CylinderGeometry(1.0, 1.0, 0.08, 96);
    top.translate(0, 2.19, 0);
    innerStatic.add(named(mesh(top, matInner), 'innerTop'));
    // 옆벽의 뒤쪽 절반과 잘린 면
    innerStatic.add(named(mesh(lathe(tubeProfile(0.9, 1.0, 1.55, 2.15, 0), 96, Math.PI / 2, Math.PI), matInner), 'innerSkirtHalf'));
    for (const sg of [-1, 1]) {
      const m = boxMesh(sg > 0 ? 0.9 : -1.0, sg > 0 ? 1.0 : -0.9, 1.55, 2.15, 0, 0.004, matCut, 'innerSkirtCut');
      m.castShadow = false;
      innerStatic.add(m);
    }
    // 흰 표시(돌아 보이게)
    innerSpin.add(shade(named(mesh(boxGeo(1.0, 1.005, 2.165, 2.215, -0.025, 0.025).rotateY(270 * DEG), matWhite), 'innerMark')));

    // 비스듬한 톱니: 45°마다 하나, 윗면이 여는 쪽(a 가 커지는 쪽)으로 올라가고 끝은 곧은 벽
    const teeth: THREE.BufferGeometry[] = [];
    for (let k = 0; k < K.TOOTH_N; k++) teeth.push(buildBand(K.toothSections(k)).geo);
    innerTeeth.add(named(mesh(merge(teeth), matTooth), 'ratchet'));
    // 걸림 기둥 8개(폭 17°, 두 옆면은 곧다)
    const posts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const pg = extrude(annularSector(0.52, 0.72, (80 + 45 * k) * DEG, (97 + 45 * k) * DEG), 0.212, 0, 8);
      pg.rotateX(-Math.PI / 2);
      pg.translate(0, 2.334, 0);
      posts.push(pg);
    }
    const postMesh = named(mesh(merge(posts), matPost), 'drivePost');
    innerTeeth.add(postMesh);
    // 지시선이 닿는 자리: 앞쪽 기둥 바깥면의 위쪽(기둥 밑동은 톱니에 가려 톱니를 가리키는 것처럼 보인다)
    const tip = named(
      new THREE.Mesh(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
        new THREE.MeshBasicMaterial({ visible: false })
      ),
      'drivePostTip'
    );
    const aPost = 268.5 * DEG; // 넷째 기둥(260~277°)의 가운데
    tip.position.set(0.721 * Math.cos(aPost), 2.39, -0.721 * Math.sin(aPost));
    postMesh.add(tip);
  }

  // ───────────── 속 뚜껑 나사산 조각(세계에 고정) ─────────────
  const stubsG = new THREE.Group();
  stubsG.name = 'stubs';
  g.add(stubsG);
  const stubMeshes: THREE.Group[] = [];
  K.STUBS.forEach((s, idx) => {
    const secs: K.P3[][] = [];
    const NSEG = 5;
    for (let q = 0; q <= NSEG; q++) {
      const th = s.th0 + s.dir * (K.STUB_SPAN * q) / NSEG;
      const yc = K.stubCenter(s, th);
      const sn = Math.sin(th * DEG);
      const cs = Math.cos(th * DEG);
      secs.push(K.STUB_PROFILE.map(([r, dy]) => [r * sn, yc + dy, r * cs] as K.P3));
    }
    const grp = new THREE.Group();
    grp.name = `capThreadStubG${idx}`;
    grp.add(shade(named(mesh(buildBand(secs).geo, matInner), `capThreadStub${idx}`)));
    // 자른 면(z = 0)의 살구색 판
    const y0 = K.PITCH * s.n;
    const sx = s.th0 === 90 ? 1 : -1;
    const sh = new THREE.Shape();
    K.STUB_PROFILE.forEach(([r, dy], i) => (i === 0 ? sh.moveTo(sx * r, y0 + dy) : sh.lineTo(sx * r, y0 + dy)));
    sh.closePath();
    const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false });
    grp.add(shade(named(new THREE.Mesh(pg, matCut), `capThreadCut${idx}`)));
    stubsG.add(grp);
    stubMeshes.push(grp);
  });

  // ───────────── 겉 뚜껑 ─────────────
  const outerG = new THREE.Group(); // position.y = 2.23 + h + g (천장 아랫면)
  outerG.name = 'outerG';
  const outerStatic = new THREE.Group();
  outerStatic.name = 'outerStatic';
  const outerSpin = new THREE.Group(); // rotation.y = O
  outerSpin.name = 'outerSpin';
  const outerTeeth = new THREE.Group(); // rotation.y = O 를 90° 로 접은 값
  outerTeeth.name = 'outerTeeth';
  outerG.add(outerStatic, outerSpin, outerTeeth);
  g.add(outerG);

  const outerLook = new THREE.Group(); // 0단계: 온전한 옆벽
  outerLook.name = 'outerLook';
  const outerHalf = new THREE.Group(); // 1·2단계: 앞쪽 옆벽을 잘라 낸 모양
  outerHalf.name = 'outerHalf';
  outerStatic.add(outerLook, outerHalf);
  const outerSkirtProfile: V2[] = [[0.94, -1.34], [1.16, -1.34], [1.16, 0], [1.06, 0], [1.06, -1.29], [0.94, -1.29], [0.94, -1.34]];
  {
    const top = new THREE.CylinderGeometry(1.16, 1.16, 0.08, 96);
    top.translate(0, 0.04, 0);
    outerStatic.add(named(mesh(top, matOuter), 'outerTop'));
    outerSpin.add(shade(named(mesh(boxGeo(0.15, 1.05, 0.08, 0.084, -0.03, 0.03).rotateY(270 * DEG), matWhite), 'outerLine')));
    outerSpin.add(shade(named(mesh(boxGeo(1.16, 1.166, 0.01, 0.07, -0.03, 0.03).rotateY(270 * DEG), matWhite), 'outerMark')));

    // 0단계: 온전한 옆벽 + 세로 홈무늬(36개)와 옆의 흰 줄
    outerLook.add(named(mesh(lathe(outerSkirtProfile, 96), matOuter), 'outerSkirtFull'));
    const grooves: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 36; k++) grooves.push(boxGeo(1.155, 1.18, -1.22, -0.12, -0.012, 0.012).rotateY(k * 10 * DEG));
    outerLook.add(shade(named(mesh(merge(grooves), matOuter), 'outerGrooves')));
    outerSpin.add(shade(named(mesh(boxGeo(1.156, 1.186, -1.1, -0.15, -0.03, 0.03).rotateY(270 * DEG), matWhite), 'outerSideLine')));

    // 1·2단계: 뒤쪽 절반과 잘린 면
    outerHalf.add(named(mesh(lathe(outerSkirtProfile, 96, Math.PI / 2, Math.PI), matOuter), 'outerSkirtHalf'));
    const cutBoxes = (list: number[][], name: string): THREE.Mesh => {
      const m = named(mesh(merge(list.map((b) => boxGeo(b[0]!, b[1]!, b[2]!, b[3]!, 0, 0.004))), matCut), name);
      m.castShadow = false;
      return m;
    };
    outerHalf.add(
      cutBoxes(
        [
          [1.06, 1.16, -1.34, 0],
          [-1.16, -1.06, -1.34, 0]
        ],
        'outerSkirtCut'
      ),
      cutBoxes(
        [
          [0.94, 1.06, -1.34, -1.29],
          [-1.06, -0.94, -1.34, -1.29]
        ],
        'retainLip'
      )
    );
  }

  // 걸림 돌기 4개(폭 14°, 두 옆면은 곧다)
  const lugs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const lg = extrude(annularSector(0.54, 0.7, (53 + 90 * i) * DEG, (67 + 90 * i) * DEG), 0.262, 0, 6);
    lg.rotateX(-Math.PI / 2);
    lg.translate(0, -0.129, 0);
    const m = named(mesh(lg, matLug), `driveLug${i}`);
    outerTeeth.add(m);
    lugs.push(m);
  }
  // 탄성 받침 4개(버퍼 하나를 네 메시가 함께 쓴다)
  const legBand = buildBand(K.legSections(K.X0, K.GAP0));
  const legPos = legBand.geo.getAttribute('position') as THREE.BufferAttribute;
  const legs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = named(mesh(legBand.geo, matLeg), `flexLeg${i}`);
    m.rotation.y = i * 90 * DEG;
    outerTeeth.add(m);
    legs.push(m);
  }
  let lastK = 0;
  const refreshLegs = (Kp: number): void => {
    const gamma = K.GAP0 - K.PRESS_DROP * Kp;
    const X = K.legX(gamma);
    const arr = legPos.array as Float32Array;
    const refs = legBand.refs;
    for (let i = 0; i < refs.length; i++) {
      const r = refs[i]!;
      K.legVertex(Math.floor(r / 4), r % 4, X, gamma, arr, i * 3);
    }
    legPos.needsUpdate = true;
    legBand.geo.computeVertexNormals();
    legBand.geo.computeBoundingSphere();
    legBand.geo.computeBoundingBox();
    lastK = Kp;
  };

  // ───────────── 화살표 ─────────────
  const pressArrows: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const h = holder(g, makeArrow(0.32, HAND, `pressArrow${sx > 0 ? 'R' : 'L'}`), `pressHolder${sx > 0 ? 'R' : 'L'}`);
    h.rotation.z = -Math.PI / 2;
    pressArrows.push(h);
  }
  const turnOpen = holder(g, makeArrow(0.4, HAND, 'turnOpen'), 'turnOpenH');
  const turnClose = holder(g, makeArrow(0.4, HAND, 'turnClose'), 'turnCloseH');
  turnClose.rotation.y = Math.PI;
  const lugPush: THREE.Group[] = [];
  const legPush: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (67 + 90 * i) * DEG;
    const h = holder(outerTeeth, makeArrow(0.18, FORCE, `lugPush${i}`, 0.8), `lugPushH${i}`);
    h.position.set(0.62 * Math.cos(a), -0.16, -0.62 * Math.sin(a));
    h.rotation.y = a + Math.PI / 2;
    lugPush.push(h);
    const b = 90 * i * DEG;
    const h2 = holder(outerTeeth, makeArrow(0.18, FORCE, `legPush${i}`, 0.8), `legPushH${i}`);
    h2.position.set(0.99 * Math.cos(b), -0.46, -0.99 * Math.sin(b));
    h2.rotation.y = b - Math.PI / 2;
    legPush.push(h2);
  }
  const legLift: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const h = holder(g, makeArrow(0.22, GREEN, `legLift${sx > 0 ? 'R' : 'L'}`, 0.8), `legLiftH${sx > 0 ? 'R' : 'L'}`);
    h.rotation.z = Math.PI / 2;
    legLift.push(h);
  }

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    /** 속 뚜껑이 올라간 높이 h 를 따라 오르내리는가 */
    follow: boolean;
    target: string;
    scale: number;
    /** 겉 뚜껑이 멈춰 있을 때만 보이는가 */
    rest?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '겉 뚜껑', pos: [1.65, 2.45, 0], follow: true, target: 'outerSkirtFull', scale: 0.65 },
    { stage: 0, text: '병', pos: [1.65, 0.7, 0.2], follow: false, target: 'bottle', scale: 0.65 },
    { stage: 0, text: '겉 뚜껑의 흰 줄', pos: [-1.75, 2.4, 0], follow: true, target: 'outerLine', scale: 0.65 },
    { stage: 0, text: '병의 노란 줄', pos: [-1.65, 0.9, 0.3], follow: false, target: 'bottleMark', scale: 0.65 },
    { stage: 1, text: '겉 뚜껑', pos: [1.48, 2.7, 0], follow: true, target: 'outerTop', scale: 0.52 },
    { stage: 1, text: '속 뚜껑', pos: [-1.5, 2.12, 0], follow: true, target: 'innerTop', scale: 0.52 },
    { stage: 1, text: '탄성 받침', pos: [-1.5, 2.6, 0.2], follow: true, target: 'flexLeg2', scale: 0.52, rest: true },
    { stage: 1, text: '병 나사', pos: [1.48, 1.85, 0.2], follow: false, target: 'bottleThread', scale: 0.52 },
    { stage: 1, text: '빠짐막이 턱', pos: [1.48, 1.38, 0], follow: false, target: 'retainLip', scale: 0.52 },
    { stage: 1, text: '병', pos: [-1.5, 0.95, 0.2], follow: false, target: 'bottle', scale: 0.52 },
    { stage: 2, text: '탄성 받침', pos: [-1.0, 2.52, 0.55], follow: true, target: 'flexLeg2', scale: 0.3, rest: true },
    { stage: 2, text: '깊은 걸림 돌기', pos: [1.0, 2.52, 0.55], follow: true, target: 'driveLug3', scale: 0.3, rest: true },
    { stage: 2, text: '비스듬한 톱니', pos: [-0.6, 1.98, 1.0], follow: true, target: 'ratchet', scale: 0.3 },
    { stage: 2, text: '걸림 기둥', pos: [0.55, 1.98, 1.0], follow: true, target: 'drivePostTip', scale: 0.3 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const st = K.newState();
  let cNow = 0;

  const setStageVis = (): void => {
    const s = stage;
    innerG.visible = s >= 1;
    stubsG.visible = s >= 1;
    outerLook.visible = s === 0;
    outerSpin.getObjectByName('outerSideLine')!.visible = s === 0;
    outerHalf.visible = s >= 1;
    outerTeeth.visible = s >= 1;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === s;
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    cNow = c;
    K.state(c, st);
    const { O, I, K: Kp, g: gap, h } = st;
    innerG.position.y = h;
    innerSpin.rotation.y = K.mod(I, 360) * DEG;
    innerTeeth.rotation.y = K.mod(I, K.TOOTH_DEG) * DEG;
    const oy = K.CEIL + h + gap;
    outerG.position.y = oy;
    outerSpin.rotation.y = K.mod(O, 360) * DEG;
    outerTeeth.rotation.y = K.mod(O, 90) * DEG;
    if (Math.abs(Kp - lastK) > 1e-9) refreshLegs(Kp);

    // 속 뚜껑 나사산 조각
    const N = I / 360;
    for (let i = 0; i < stubMeshes.length; i++) stubMeshes[i]!.visible = K.stubVisible(i, N);

    // 화살표
    const pressOn = c >= 4.9 && c <= 9.4;
    for (let i = 0; i < 2; i++) {
      pressArrows[i]!.visible = pressOn;
      pressArrows[i]!.position.set(i === 0 ? -0.95 : 0.95, oy + 0.08, 0.64);
    }
    const openOn = (c >= 0.5 && c <= 4.7) || (c >= 5.9 && c <= 9.0);
    turnOpen.visible = openOn;
    turnOpen.position.set(-0.2, oy + 0.04, 1.24);
    const closeOn = c >= 10.3 && c <= 14.2;
    turnClose.visible = closeOn;
    turnClose.position.set(0.2, oy + 0.04, 1.24);
    const lugOn = stage >= 1 && c >= 5.9 && c < 9.0 && O > 373;
    const legOn = stage >= 1 && c >= 10.3 && c < 14.2 && O < 720;
    const fo = K.mod(O, 90);
    for (let i = 0; i < 4; i++) {
      // 지금 화면 앞쪽(세계 z > 0.25)에 있는 것만 보인다
      const za = -0.62 * Math.sin((67 + 90 * i + fo) * DEG);
      lugPush[i]!.visible = lugOn && za > 0.25;
      const zb = -0.99 * Math.sin((90 * i + fo) * DEG);
      legPush[i]!.visible = legOn && zb > 0.25;
    }
    const liftOn = stage >= 1 && c >= 9.3 && c <= 9.9;
    for (let i = 0; i < 2; i++) {
      legLift[i]!.visible = liftOn;
      legLift[i]!.position.set(i === 0 ? -0.45 : 0.45, oy, 0.9);
    }

    // 이름표
    const still = c < 0.5 || (c >= 4.7 && c <= 5.9) || (c >= 9.0 && c <= 10.3) || c >= 14.2;
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      const w = tagWraps[i]!;
      w.position.y = d.pos[1] + (d.follow ? h : 0);
      if (d.rest === true) w.visible = TAGS[i]!.stage === stage && still;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = cNow;
    const { O, I, K: Kp, h } = st;
    out.push({ label: '겉 뚜껑이 돈 각', value: `${(c < 10.3 ? O : O - 733).toFixed(0)}°` });
    out.push({ label: '속 뚜껑이 닫힌 자리에서 돈 수', value: `${(I / 360).toFixed(2)}바퀴` });
    out.push({ label: '올라간 높이', value: `피치의 ${((100 * h) / K.PITCH).toFixed(0)}%` });
    out.push({ label: '누름', value: Kp < 1e-6 ? '안 누름' : Kp > 1 - 1e-6 ? '꾹 누름' : '누르는 중' });
    out.push({
      label: '지금',
      value: c < 0.5 || c >= 14.2 ? '닫힌 채 쉼' : c < 4.7 ? '헛도는 중' : c < 5.9 ? '누르는 중' : c < 9.0 ? '누르고 여는 중' : c < 10.3 ? '손을 떼는 중' : '누르지 않고 닫는 중'
    });
    const principle = [
      '그냥 열려고 돌리면 겉 뚜껑만 헛돌아요. 누르고 돌리면 속 뚜껑이 함께 돌면서 나사를 따라 올라가요. 올라간 높이는 피치(나사 한 바퀴의 높이) × 속 뚜껑이 돈 수예요.',
      '누르지 않고 닫을 때는 탄성 받침의 끝이 톱니의 곧은 면에 걸려서 속 뚜껑도 함께 돌아요. 나사는 누르고 열 때와 닫을 때만 움직여요.',
      '그냥 열려고 돌리면 받침이 비스듬한 면을 타고 넘어요. 누르면 비스듬한 톱니가 아니라 곧은 걸림 돌기가 기둥의 곧은 면을 밀어요. 그래서 미끄러지지 않고 힘을 전해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '어린이 보호 뚜껑도 아이가 열 수 있어요. 약과 세제는 꼭 어린이의 손과 눈이 닿지 않는 곳에 두세요.' });
    out.push({ label: '메모', value: '크게 확대하고 톱니와 나사 피치를 키웠어요. 톱니 등의 수는 예이고, 움직임은 느려요. 여는 장면은 한 바퀴만 보였어요. 눌러도 돌기가 기둥 위에 걸리면, 조금 돌려 자리를 맞춰야 해요.' });
    out.push({ label: '메모', value: '누르고 여는 구조는 제품마다 달라요. 여기서는 비스듬한 톱니와 곧은 걸림 돌기의 일을 나눈 뚜껑을 골랐어요. 속 보기는 앞쪽 옆벽을 잘라 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '흰 줄과 높이를 보세요. 그냥 열려고 돌리면 헛돌고, 누르고 돌려야 위로 풀려요.', view: { pos: [0.7, 3.8, 5.7], target: [0, 1.6, 0] } },
      { id: 'inside', label: '속 보기', hint: '파란 속 뚜껑이 언제 함께 도는지 보세요. 닫을 때는 누르지 않아도 함께 돌아요.', view: { pos: [0.25, 2.5, 4.2], target: [0, 2.05, 0] } },
      { id: 'teeth', label: '톱니 확대', hint: '초록 받침은 비스듬한 톱니를 타고 넘어요. 누르면 붉은 걸림 돌기가 남색 기둥을 밀어요.', view: { pos: [0, 2.9, 3.4], target: [0, 2.6, 0.6] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.7, 3.8, 5.7], target: [0, 1.6, 0] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      legBand.geo.dispose();
    }
  };
}
