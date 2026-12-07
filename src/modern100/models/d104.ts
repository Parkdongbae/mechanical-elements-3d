// 104 냉장고의 얼음 만드는 장치 — 물을 얼린 틀을 모터가 뒤집다가 한쪽 끝이 멈춤 턱에 걸려 틀이 비틀리고, 비틀린 틀이 얼음을 밀어내 통으로 떨어뜨린다.
// 설계표 docs/modern100-sheets/104.md · 식은 kit/k104.ts. 자동 움직임은 시각 c(0~18초) 만의 닫힌 식.
// 조작(통 속 얼음)을 건드리면 시간 대신 쌓이는 단계 p 로 돌며, 통이 가득 차면 감지 팔이 더듬은 자리(p 9.6)에서 기다린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k104';
import { mdPluck } from '../sound';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ORANGE = 0xf08c1e;
const WATER = 0x5aaee8;
const ICE = 0xe8f6fd;

/** x 방향으로 잘게 나눈 상자(틀을 비틀 때 휘도록) */
function tbox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const n = Math.max(1, Math.ceil((x1 - x0) / 0.05));
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, n, 1, 1);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 얼음 틀 조각들(축 기준 로컬 좌표). 칸 2×5, 칸 사이 벽 위에 낮은 홈 */
function trayPieces(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  out.push(tbox(-1.2, 1.2, -0.22, -0.18, -0.33, 0.33)); // 바닥
  out.push(tbox(-1.2, 1.2, -0.18, 0, 0.305, 0.33)); // 앞 긴 벽
  out.push(tbox(-1.2, 1.2, -0.18, 0, -0.33, -0.305)); // 뒤 긴 벽
  out.push(tbox(-1.2, -1.07, -0.18, 0, -0.305, 0.305)); // 왼쪽 끝 벽
  out.push(tbox(1.07, 1.2, -0.18, 0, -0.305, 0.305)); // 오른쪽 끝 벽
  // 가운데 벽(두 줄 사이): 낮은 홈이 칸마다 하나씩
  out.push(tbox(-1.07, 1.07, -0.18, -0.05, -0.025, 0.025));
  const edges = [-1.07];
  for (const x of K.ROW_X) edges.push(x - 0.03, x + 0.03);
  edges.push(1.07);
  for (let i = 0; i < edges.length; i += 2) out.push(tbox(edges[i]!, edges[i + 1]!, -0.05, 0, -0.025, 0.025));
  // 칸 사이 벽(x 방향으로 막는 벽) 4개 × 두 줄: 아랫부분 + 홈 양옆
  for (const xd of [-0.66, -0.22, 0.22, 0.66]) {
    for (const zc of K.ROW_Z) {
      const z0 = zc < 0 ? -0.305 : 0.025;
      const z1 = zc < 0 ? -0.025 : 0.305;
      out.push(tbox(xd - 0.03, xd + 0.03, -0.18, -0.05, z0, z1));
      out.push(tbox(xd - 0.03, xd + 0.03, -0.05, 0, z0, zc - 0.03));
      out.push(tbox(xd - 0.03, xd + 0.03, -0.05, 0, zc + 0.03, z1));
    }
  }
  return out;
}

interface TagDef {
  stage: number;
  key: string;
  text: string;
  k: number;
  pos: [number, number, number];
  tip: THREE.Object3D | null;
}

export default function buildD104(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matTray = plastic(0xc9d3db);
  const matAxle = paint(0x8a96a0, { metalness: 0.5 });
  const matOrange = paint(ORANGE);
  const matBracket = paint(0x9aa6ae);
  const matBox = paint(0x7d8a95);
  const matSeat = paint(0x5d6a74);
  const matArm = paint(0x4a5560);
  const matPipe = paint(0xeef2f4);
  const matValve = paint(0x4f6f8a);
  const matVent = paint(0x9aa6ae);
  const matSlit = paint(0x2b343b);
  const matBin = plastic(0xb4c2cd);
  const matIce = new THREE.MeshStandardMaterial({ color: WATER, roughness: 0.35, metalness: 0 });
  const matPile = paint(0xdff0fa, { roughness: 0.5, metalness: 0 });
  const matStream = new THREE.MeshStandardMaterial({ color: WATER, roughness: 0.3, metalness: 0 });
  const cWater = new THREE.Color(WATER);
  const cIce = new THREE.Color(ICE);

  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tipMesh = (name: string, x: number, y: number, z: number): THREE.Mesh => {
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
    tagRoot.add(m);
    return m;
  };

  // ───────────── 고정 부품 ─────────────
  g.add(named(mesh(boxGeo(1.28, 1.7, 2.05, 2.75, -0.3, 0.75), matBox), 'motorBox'));
  g.add(named(mesh(cylGeo('z', 0.12, 0.745, 0.76, 1.49, 2.55, 40), matSeat), 'motorSeat'));
  // 왼쪽 받침은 설계표보다 0.10 바깥에 둔다(돌기와 턱이 보이게 틈을 넓힘)
  g.add(named(mesh(boxGeo(-1.5, -1.4, 2.3, 2.7, -0.3, 0.4), matBracket), 'leftBracket'));
  g.add(named(mesh(boxGeo(-1.41, -1.33, 2.486, 2.546, -0.069, -0.009), matOrange), 'stopBlock'));
  g.add(named(mesh(merge([cylGeo('x', 0.04, 1.18, 1.3, K.AX_Y, K.AX_Z, 24), cylGeo('x', 0.04, -1.42, -1.18, K.AX_Y, K.AX_Z, 24)]), matAxle), 'trayAxles'));
  // 물 넣는 관: 뒤판에서 나와 틀 위로, 끝에서 아래로 짧은 꼭지. 중간에 물 밸브
  // (관은 밸브 앞뒤 두 토막으로 나누어 밸브 몸통과 면으로만 닿게 한다)
  g.add(named(mesh(merge([cylGeo('z', 0.03, -0.3, -0.2, -0.88, 2.92, 20), cylGeo('z', 0.03, -0.08, 0.225, -0.88, 2.92, 20), cylGeo('y', 0.03, 2.88, 2.94, -0.88, 0.2, 20)]), matPipe), 'fillTube'));
  g.add(named(mesh(merge([boxGeo(-0.94, -0.82, 2.86, 2.98, -0.2, -0.08), cylGeo('y', 0.03, 2.98, 3.05, -0.88, -0.14, 20)]), matValve), 'waterValve'));
  // 찬 바람 구멍 판
  g.add(named(mesh(boxGeo(-0.9, 0.9, 3.0, 3.1, -0.3, -0.26), matVent), 'ventPlate'));
  g.add(named(mesh(merge(K.COLD_X.map((x) => boxGeo(x - 0.25, x + 0.25, 3.03, 3.07, -0.262, -0.255))), matSlit), 'ventSlits'));

  // 얼음 통(앞벽은 낮게 해서 더미가 보이게)
  g.add(
    named(
      mesh(
        merge([
          boxGeo(-1.3, 1.3, 0.18, 0.22, -0.2, 0.8),
          boxGeo(-1.26, 1.26, 0.22, 1.6, -0.2, -0.16),
          boxGeo(-1.3, -1.26, 0.22, 1.6, -0.2, 0.8),
          boxGeo(1.26, 1.3, 0.22, 1.6, -0.2, 0.8),
          boxGeo(-1.26, 1.26, 0.22, 0.7, 0.76, 0.8)
        ]),
        matBin
      ),
      'bin'
    )
  );
  // 얼음 더미: 몸통 + 윗면 얼음 30개
  const pileBody = named(mesh(new THREE.BoxGeometry(1, 1, 1), matPile), 'pileBody');
  g.add(pileBody);
  const CUBE = 0.16;
  const cubeGeos = K.PILE_CUBES.map((q) => {
    const cg = new THREE.BoxGeometry(CUBE, CUBE, CUBE);
    cg.rotateY(q.rot);
    cg.translate(q.x, 0, q.z);
    return cg;
  });
  const cubes = named(mesh(merge(cubeGeos), matPile), 'pileCubes');
  g.add(cubes);
  let lastYp = -1;
  const setPile = (yp: number): void => {
    if (Math.abs(yp - lastYp) < 1e-6) return;
    lastYp = yp;
    const top = yp - 0.165;
    const ht = Math.max(0.01, top - 0.215);
    pileBody.scale.set(2.48, ht, 0.88);
    pileBody.position.set(0, 0.215 + ht / 2, 0.3);
    cubes.position.y = yp - 0.085;
  };

  // ───────────── 얼음 틀(x 에 따라 다르게 돌아 비틀린다) ─────────────
  const trayGeo = merge(trayPieces());
  const posA = trayGeo.getAttribute('position') as THREE.BufferAttribute;
  const nrmA = trayGeo.getAttribute('normal') as THREE.BufferAttribute;
  const pos0 = Float32Array.from(posA.array as ArrayLike<number>);
  const nrm0 = Float32Array.from(nrmA.array as ArrayLike<number>);
  const tray = named(mesh(trayGeo, matTray), 'tray');
  tray.position.set(0, K.AX_Y, K.AX_Z);
  tray.frustumCulled = false;
  g.add(tray);
  let lastPm = 1e9;
  let lastPr = 1e9;
  const setTray = (pm: number, pr: number): void => {
    if (Math.abs(pm - lastPm) < 1e-9 && Math.abs(pr - lastPr) < 1e-9) return;
    lastPm = pm;
    lastPr = pr;
    const n = posA.count;
    for (let i = 0; i < n; i++) {
      const x = pos0[i * 3]!;
      const phi = pr + ((pm - pr) * (x + K.TRAY_HALF)) / (2 * K.TRAY_HALF);
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const y = pos0[i * 3 + 1]!;
      const z = pos0[i * 3 + 2]!;
      posA.setXYZ(i, x, y * c - z * s, y * s + z * c);
      const ny = nrm0[i * 3 + 1]!;
      const nz = nrm0[i * 3 + 2]!;
      nrmA.setXYZ(i, nrm0[i * 3]!, ny * c - nz * s, ny * s + nz * c);
    }
    posA.needsUpdate = true;
    nrmA.needsUpdate = true;
    trayGeo.computeBoundingSphere();
  };
  // 멈춤 돌기: 틀 왼쪽 끝면에서 나와 틀의 멈춤 쪽 각 φ_r 로 돈다
  const pinG = named(new THREE.Group(), 'pinG');
  pinG.position.set(0, K.AX_Y, K.AX_Z);
  pinG.add(named(mesh(cylGeo('x', 0.025, -1.36, -1.19, -0.1, 0.33, 20), matOrange), 'stopPin'));
  g.add(pinG);

  // ───────────── 칸의 물·얼음(10개) ─────────────
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const cells: THREE.Mesh[][] = [];
  for (let k = 0; k < 5; k++) {
    const rowArr: THREE.Mesh[] = [];
    for (let r = 0; r < 2; r++) {
      const m = named(mesh(unit, matIce), `cell_${k}_${r}`);
      m.frustumCulled = false;
      g.add(m);
      rowArr.push(m);
    }
    cells.push(rowArr);
  }

  // ───────────── 물줄기, 찬 바람 ─────────────
  const stream = named(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 12), matStream), 'waterStream');
  stream.castShadow = false;
  stream.receiveShadow = false;
  g.add(stream);
  const NS = 8;
  const sDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), glow(0xbfe3fa, 0.5), NS);
  sDots.name = 'streamDots';
  sDots.castShadow = false;
  sDots.receiveShadow = false;
  sDots.frustumCulled = false;
  sDots.userData.noAO = true;
  setMM(sDots, { kind: 'flow' });
  g.add(sDots);
  const NC = Math.floor(K.COLD_LEN / 0.12);
  const cDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), glow(0x2f7fd8, 0.9), NC * 3);
  cDots.name = 'coldAir';
  cDots.castShadow = false;
  cDots.receiveShadow = false;
  cDots.frustumCulled = false;
  cDots.userData.noAO = true;
  setMM(cDots, { kind: 'flow' });
  g.add(cDots);
  const M4 = new THREE.Matrix4();

  // ───────────── 감지 팔(모터 상자의 축에서 돈다) ─────────────
  const armG = named(new THREE.Group(), 'feelerArm');
  armG.position.set(0, K.ARM_PIVOT_Y, K.ARM_PIVOT_Z);
  g.add(armG);
  armG.add(
    named(
      mesh(
        merge([
          boxGeo(1.21, 1.25, -0.72, 0.03, -0.02, 0.02), // 손잡이 판
          cylGeo('x', 0.03, 1.25, 1.285, 0, 0, 16), // 모터 상자로 들어가는 축
          cylGeo('x', K.BAR_R, -1.1, 1.23, -K.ARM_LEN, 0, 16) // 통을 더듬는 막대
        ]),
        matArm
      ),
      'feelerBar'
    )
  );

  // ───────────── 이름표 ─────────────
  const tips = {
    tray0: tipMesh('tipTray0', -0.4, 2.36, 0.63),
    pipe: tipMesh('tipPipe', -0.88, 2.95, 0.05),
    motor: tipMesh('tipMotor', 1.49, 2.55, 0.75),
    bar: tipMesh('tipBar', 0.9, 2.04, 0),
    bin: tipMesh('tipBin', -1.0, 0.6, 0.8),
    ice0: tipMesh('tipIce0', 0, 2.4, 0.6),
    ice1: tipMesh('tipIce1', -0.88, 2.4, 0.6),
    stop: tipMesh('tipStop', -1.37, 2.546, -0.039),
    pin: tipMesh('tipPin', -1.36, 2.4, 0.3),
    tray1: tipMesh('tipTray1', -0.2, 2.34, 0.63),
    handle: tipMesh('tipHandle', 1.25, 2.04, 0),
    pile: tipMesh('tipPile', K.PILE_CUBES[13]!.x, 0.88, K.PILE_CUBES[13]!.z),
    bin2: tipMesh('tipBin2', 1.0, 0.6, 0.8)
  };
  const TAGS: TagDef[] = [
    { stage: 0, key: 'tray', text: '얼음 틀', k: 0.66, pos: [-0.4, 3.05, 0.9], tip: tips.tray0 },
    { stage: 0, key: 'pipe', text: '물 넣는 관', k: 0.62, pos: [-1.75, 3.15, 0.4], tip: tips.pipe },
    { stage: 0, key: 'motor', text: '모터 상자', k: 0.62, pos: [1.85, 3.05, 0.6], tip: tips.motor },
    { stage: 0, key: 'arm', text: '감지 팔', k: 0.62, pos: [1.95, 1.75, 0.9], tip: tips.bar },
    { stage: 0, key: 'bin', text: '얼음 통', k: 0.62, pos: [-1.85, 0.95, 0.9], tip: tips.bin },
    { stage: 0, key: 'ice', text: '얼음', k: 0.58, pos: [0, 0, 0], tip: tips.ice0 },
    { stage: 1, key: 'stop', text: '멈춤 턱', k: 0.52, pos: [-1.45, 3.2, 0.4], tip: tips.stop },
    { stage: 1, key: 'pin', text: '멈춤 돌기', k: 0.52, pos: [-1.5, 1.95, 0.8], tip: tips.pin },
    { stage: 1, key: 'tray', text: '얼음 틀', k: 0.52, pos: [-0.2, 3.05, 0.9], tip: tips.tray1 },
    { stage: 1, key: 'twist', text: '틀이 비틀림', k: 0.5, pos: [0.7, 3.1, 0.6], tip: null },
    { stage: 1, key: 'ice', text: '얼음', k: 0.48, pos: [0, 0, 0], tip: tips.ice1 },
    { stage: 2, key: 'feel', text: '통을 더듬는 중', k: 0.5, pos: [0.4, 2.05, 1.0], tip: null },
    { stage: 2, key: 'arm', text: '감지 팔', k: 0.52, pos: [1.95, 2.35, 1.0], tip: tips.handle },
    { stage: 2, key: 'pile', text: '얼음 더미', k: 0.52, pos: [-0.3, 1.2, 1.0], tip: tips.pile },
    { stage: 2, key: 'bin', text: '얼음 통', k: 0.52, pos: [1.75, 0.85, 1.0], tip: tips.bin2 },
    { stage: 2, key: 'room', text: '통에 자리 있음', k: 0.5, pos: [0.4, 2.05, 1.0], tip: null },
    { stage: 2, key: 'full', text: '통이 가득 참', k: 0.5, pos: [0.4, 2.05, 1.0], tip: null }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.key}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.tip === null ? leaderTo(t, w) : leaderTo(t, def.tip));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0; // 자동 시각
  let stage = 0;
  let manual = false;
  let p = 0; // 조작 중에 쌓이는 단계(1초에 1)
  let b = 0.4; // 조작 값(통 속 얼음 비율)
  let ypTgt = K.pileTop(b);
  let ypCur = ypTgt;
  let lastSpeed = -1;
  let lastUpd = -1e9;
  let lastC = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const waiting = (): boolean => manual && K.isFull(ypCur) && p >= 9.6 && p < 10.2;
  const curC = (): number => (manual ? (waiting() ? 9.6 : p) : K.wrapC(tm));

  let sc = 0; // 마지막으로 그린 때의 값(notes 용)
  let sFull = false;

  const apply = (): void => {
    const c = curC();
    sc = c;
    const yp = ypCur;
    sFull = K.isFull(yp);
    const pm = K.phiM(c);
    const pr = Math.min(pm, K.STOP);
    setTray(pm, pr);
    pinG.rotation.x = pr;
    setPile(yp);
    matIce.color.copy(cWater).lerp(cIce, K.iceMix(c));

    // 칸 속 물·얼음 / 떨어지는 얼음
    for (let k = 0; k < 5; k++) {
      for (let r = 0; r < 2; r++) {
        const m = cells[k]![r]!;
        const s = K.iceAt(k, r as 0 | 1, c, yp);
        m.visible = s.mode === 'tray' ? s.h > 0.002 : s.mode === 'fall' && s.k > 0.01;
        if (!m.visible) continue;
        m.position.set(K.ROW_X[k]!, s.y, s.z);
        m.rotation.x = s.rot;
        m.scale.set(K.ICE_SX * s.k, Math.max(0.002, s.h * s.k), K.ICE_SZ * s.k);
      }
    }

    // 물줄기
    const sOn = K.streamOn(c);
    stream.visible = sOn;
    sDots.visible = sOn;
    if (sOn) {
      const L = 2.88 - (K.AX_Y + K.CELL_BOTTOM + K.waterH(c));
      stream.scale.set(1, L, 1);
      stream.position.set(-0.88, 2.88 - L / 2, 0.2);
      for (let i = 0; i < NS; i++) {
        const off = (1.5 * c + i * 0.08) % L;
        M4.makeTranslation(-0.88, 2.88 - off, 0.2);
        sDots.setMatrixAt(i, M4);
      }
      sDots.instanceMatrix.needsUpdate = true;
    }
    // 찬 바람
    const cOn = K.coldOn(c);
    cDots.visible = cOn;
    if (cOn) {
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < NC; i++) {
          const q = K.coldPoint(0.6 * c + i * 0.12 + j * 0.04);
          M4.makeTranslation(K.COLD_X[j]!, q[0], q[1]);
          cDots.setMatrixAt(j * NC + i, M4);
        }
      }
      cDots.instanceMatrix.needsUpdate = true;
    }

    // 감지 팔
    const gam = K.armGamma(c, yp);
    armG.rotation.x = -gam;
    tips.bar.position.set(1.21, K.ARM_PIVOT_Y - 0.14 * Math.cos(gam), K.ARM_PIVOT_Z + 0.14 * Math.sin(gam));
    const [by, bz] = K.barYZ(gam);
    tips.handle.position.set(0.6, by, bz + K.BAR_R);

    // 지시선 자리
    const tz = K.rotYZ(K.phiAt(c, -0.4), -0.11, 0.33);
    tips.tray0.position.set(-0.4, tz[0], tz[1]);
    const t1 = K.rotYZ(K.phiAt(c, -0.2), -0.11, 0.33);
    tips.tray1.position.set(-0.2, t1[0], t1[1]);
    const pp = K.rotYZ(pr, -0.1, 0.33);
    tips.pin.position.set(-1.36, pp[0], pp[1]);
    tips.pile.position.y = yp - 0.005;
    // 얼음 이름표 자리: 처음엔 앞쪽 칸(로컬 앞 = 줄 1), 빠진 뒤에는 세계에서 앞쪽에 있는 칸(로컬 뒤 = 줄 0)
    const iceFrontCell = (k: number): THREE.Mesh => (c < K.T_REL[k]! ? cells[k]![1]! : cells[k]![0]!);
    const m2 = iceFrontCell(2);
    tips.ice0.position.set(0, m2.position.y, m2.position.z + 0.12);
    const m0 = iceFrontCell(0);
    tips.ice1.position.set(-0.88, m0.position.y, m0.position.z + 0.12);

    // 이름표
    const iceLive = c >= 9 && c <= 13.2;
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (vis) {
        switch (`${def.stage}:${def.key}`) {
          case '0:tray':
            vis = pm <= 5 * DEG;
            break;
          case '0:arm':
            w.position.set(1.95, 1.75, 0.9);
            break;
          case '0:ice':
            vis = iceLive;
            w.position.set(0, m2.position.y + 0.15, m2.position.z + 0.45);
            break;
          case '1:twist':
            vis = pm - pr > 1 * DEG;
            break;
          case '1:ice':
            vis = iceLive;
            w.position.set(-0.88, m0.position.y + 0.12, m0.position.z + 0.35);
            break;
          case '2:feel':
            vis = c >= 9 && c < 9.6;
            break;
          case '2:pile':
            w.position.set(-0.3, yp + 0.35, 1.0);
            break;
          case '2:room':
            vis = c >= 9.6 && c < 10.2 && !sFull;
            break;
          case '2:full':
            vis = c >= 9.6 && c < 10.2 && sFull;
            break;
          default:
            break;
        }
      }
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const setControl = (id: string, v: number): void => {
    if (id !== 'ice') return;
    if (!manual) {
      manual = true;
      p = K.wrapC(tm);
    }
    b = K.clamp(v, 0, 100) / 100;
    ypTgt = K.pileTop(b);
    if (stopped()) ypCur = ypTgt;
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = sc;
    const w = (K.phiM(c) - Math.min(K.phiM(c), K.STOP)) / DEG;
    const armText = c >= 9 && c < 9.6 ? '더듬는 중' : c >= 9.6 && c < 10.2 ? (sFull ? '가득 참' : '자리 있음') : '쉬는 중';
    out.push({ label: '하는 일', value: K.nowText(c, sFull) });
    out.push({ label: '비틀림', value: `${Math.round(w)}°` });
    out.push({ label: '통 속 얼음', value: `${Math.round(((ypTgt - 0.4) / 1.2) * 100)}%` });
    out.push({ label: '감지 팔', value: armText });
    const principle = [
      '물을 넣고 얼린 뒤, 통에 자리가 있으면 틀을 뒤집어 얼음을 떨어뜨려요.',
      '틀 왼쪽 끝 돌기가 멈춤 턱에 걸려도 모터는 오른쪽 끝을 더 돌려요. 그래서 플라스틱 틀이 비틀리고, 칸 벽이 얼음을 밀어내요.',
      '감지 팔이 내려가다가 얼음 더미에 걸리면 끝까지 못 내려가요. 장치는 이것을 보고 통이 가득 찼다고 알고 기다려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '파랑 = 물, 흰빛 하늘 = 얼음, 작은 파란 점 = 찬 바람, 주황 = 부딪히는 멈춤 돌기와 턱이에요.' });
    out.push({ label: '메모', value: '시간을 아주 줄였어요. 실제로는 얼리는 데 오래 걸려요. 물은 수도 밸브가 열려 들어오고, 칸은 모두 같이 차는 것으로 단순하게 그렸어요.' });
    out.push({ label: '메모', value: '멈춤 각도와 비틀리는 양은 보기용 값이에요. 얼음은 한 줄씩 차례로 빠지게 그렸어요.' });
    out.push({ label: '메모', value: '떨어진 얼음은 더미 속으로 가라앉혀 더미 높이를 같게 했어요.' });
    return out;
  };

  const snd = (sp: number): void => {
    const c = curC();
    if (sp > 0 && c > lastC && c - lastC < 0.5) {
      for (let k = 0; k < 5; k++) {
        const tl = K.landTime(k, ypCur);
        if (lastC < tl && c >= tl) mdPluck(1200 + 80 * k, 0.25);
      }
    }
    lastC = c;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '한 바퀴', hint: '물을 넣고, 얼리고, 통을 더듬어 본 뒤, 틀을 뒤집어 얼음을 떨어뜨려요.', view: { pos: [0.3, 4.4, 5.3], target: [0.0, 1.7, 0.25] } },
      // 틀이 비틀리는 것(왼쪽 끝은 턱에 막히고 오른쪽 끝은 모터가 더 돌림)이 보이게 틀의 양 끝을 함께 넣는다. 왼쪽 앞 위에서 봐 턱·돌기는 가깝게
      { id: 'twist', label: '틀이 비틀림', hint: '왼쪽 끝 돌기가 멈춤 턱에 걸린 뒤에도 모터는 더 돌려요. 틀이 비틀려 얼음이 빠져요.', view: { pos: [-1.85, 3.55, 3.7], target: [-0.1, 2.35, 0.2] } },
      { id: 'feel', label: '감지 팔', hint: '감지 팔이 내려가다 얼음 더미에 걸리면 통이 가득 찬 거예요. 그러면 뒤집지 않고 기다려요.', view: { pos: [2.7, 2.2, 3.7], target: [0.4, 1.55, 0.3] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'ice', label: '얼음량 (통 속)', min: 0, max: 100, step: 5, value: 40, unit: '%' }],
    presets: [
      { label: '조금', values: { ice: 20 } },
      { label: '반쯤', values: { ice: 60 } },
      { label: '가득', values: { ice: 95 } }
    ],
    setControl,
    resetControls(): void {
      manual = false;
      b = 0.4;
      ypTgt = K.pileTop(b);
      if (stopped()) ypCur = ypTgt;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const sp = Math.max(0, speed);
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * sp;
      if (manual) {
        if (waiting()) p = 9.6;
        else {
          let np = p + dt * sp;
          if (K.isFull(ypCur) && p < 9.6 && np >= 9.6) np = 9.6;
          p = K.wrapC(np);
        }
      }
      // 더미 높이가 0.5 초 동안 따라간다
      const d = ypTgt - ypCur;
      const step = 2.4 * dt * sp;
      ypCur = Math.abs(d) <= step ? ypTgt : ypCur + Math.sign(d) * step;
      apply();
      snd(sp);
    },
    view: { pos: [0.3, 4.4, 5.3], target: [0.0, 1.7, 0.25] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
