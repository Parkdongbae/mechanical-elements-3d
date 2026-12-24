// radio-wt-build 무선 전신 ② 불꽃 송신기와 코히러(기둥 묶음 2/4 — 여섯 물음 「어떻게 만들었나」 + 체험 「점 하나 보내고 받기」).
// 한 탁자 위(멀리 놓은 두 장치를 가까이 끌어와 그림): 왼쪽 보내는 쪽 = 전건 → 전지 → 유도 코일 → 두 금속 공 사이 불꽃 틈, 높은 금속판 안테나와 땅 연결.
// 오른쪽 받는 쪽 = 안테나·땅 연결 → 코히러(유리관·은 마개 둘·니켈 가루) → 계전기 → 센 전지 → 받아 적는 기계, 그리고 관을 톡 치는 망치(값 표 V2-077~083).
// 흐름이 끝까지 보인다: 전건을 누르는 동안 코일이 울고 틈에서 불꽃 → 안테나에서 물결 → 받는 안테나에 닿으면 가루가 엉겨(평소에는 흩어져 있음) 전기가 통함
//   (관 둘레 빛) → 계전기가 딸깍 → 받아 적는 기계가 종이 띠에 찍음 → 전건을 떼면 망치가 톡 쳐서 가루가 흩어지고 찍기가 멈춤.
// 망치를 끄면 가루가 엉긴 채라 계속 전기가 통해 찍기가 멈추지 않는다(다음 신호가 구별되지 않음). 안테나 높이를 낮추면 받는 곳의 범위(받침 위 원)가 줄어
// 받는 안테나에 닿지 않는다(「높을수록 더 멀리」 — 숫자 없음, V2-083). 쉬움: 망치 켜짐, 점 하나. 보통: 점 셋을 연달아.

import * as THREE from 'three';
import {
  packGroup,
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  Demo,
  addStation,
  statusLine,
  holdButton,
  levelChoice,
  subHead,
  addNote,
  light,
  woodPlinth,
  rod,
  sideView,
  fitView,
  tagSheet,
  Board,
  testHook,
  panelPhotos,
  WaveRings,
  Spark,
  buzz,
  beep,
  rng,
  ease,
  B_COLOR,
  WAVE,
  OK_COLOR
} from '../common';
import { TEXT, fill } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { Explode, explodeSlider } from '../../../../shared/explode';
import type { ExperienceCtx } from '../../../../../musk/types';

const S = TEXT.wtBuild;
const SLOT = SLOTS['radio-wt-build']!;
const TOP = 0.78;
const AX_T = -0.55; // 보내는 안테나 기둥 x
const AX_R = 0.55; // 받는 안테나 기둥 x
const AZ = -0.42;
const COH = new THREE.Vector3(0.95, TOP + 0.24, 0.12); // 코히러 가운데
const COH_L = 0.2; // 관 길이
const NF = 70; // 가루 알갱이 수

export function buildBuild(c: Ctx, _tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = SLOT.yaw;
  k.root.add(G);
  const st = new THREE.Group();
  st.position.copy(G.position);
  st.rotation.y = SLOT.yaw;
  c.statics.add(st);
  woodPlinth(c, X, Z, 2.0, 0.65, TOP, SLOT.yaw);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = st): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };
  const W = (a: [number, number, number], b: [number, number, number], to: THREE.Object3D = st): THREE.Mesh => {
    const m = rod(a, b, 0.004, c.M.cord, 5);
    to.add(m);
    return m;
  };

  // ═════ 보내는 쪽(왼쪽) ═════
  // 전건(나무 받침 + 황동 누름쇠 + 손잡이) — 누름쇠는 움직임
  add(new THREE.BoxGeometry(0.22, 0.03, 0.1), c.M.wood, -1.62, TOP + 0.015, 0.32);
  const key = new THREE.Group();
  add(new THREE.BoxGeometry(0.2, 0.012, 0.025), c.M.brass, 0.08, 0, 0, key);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), c.M.ebonite, 0.17, 0.016, 0, key);
  key.position.set(-1.7, TOP + 0.05, 0.32);
  G.add(key);
  packGroup(key);
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8), c.M.brass, -1.55, TOP + 0.04, 0.32); // 접점
  // 전지(유리병 셋)
  for (let i = 0; i < 3; i++) {
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 14), c.M.glass, -1.72 + i * 0.1, TOP + 0.07, -0.12);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), c.M.copper, -1.72 + i * 0.1, TOP + 0.1, -0.12);
  }
  // 유도 코일
  add(new THREE.BoxGeometry(0.46, 0.04, 0.2), c.M.wood, -1.1, TOP + 0.02, -0.12);
  const winding = add(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 22), c.M.coil, -1.1, TOP + 0.12, -0.12);
  winding.rotation.z = Math.PI / 2;
  for (const dx of [-0.18, 0.18]) add(new THREE.BoxGeometry(0.025, 0.17, 0.17), c.M.wood, -1.1 + dx, TOP + 0.11, -0.12);
  // 불꽃 틈: 유리 기둥 둘 위의 황동 공 둘
  const gapY = TOP + 0.32;
  for (const dx of [-0.06, 0.06]) {
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.28, 8), c.M.glass, -0.72 + dx * 1.4, TOP + 0.14, 0.05);
    add(new THREE.SphereGeometry(0.035, 18, 12), c.M.brass, -0.72 + dx, gapY, 0.05);
  }
  add(new THREE.BoxGeometry(0.26, 0.03, 0.1), c.M.wood, -0.72, TOP + 0.015, 0.05);
  const txSpark = new Spark(c, new THREE.Vector3(-0.72 - 0.025, gapY, 0.05), new THREE.Vector3(-0.72 + 0.025, gapY, 0.05), 1.4);
  G.add(txSpark.group);
  // 선: 전건 → 전지 → 코일, 코일 → 두 공
  W([-1.55, TOP + 0.05, 0.32], [-1.72, TOP + 0.17, -0.12]);
  W([-1.52, TOP + 0.17, -0.12], [-1.28, TOP + 0.12, -0.12]);
  W([-1.62, TOP + 0.04, 0.37], [-1.28, TOP + 0.06, -0.05]);
  W([-0.92, TOP + 0.16, -0.12], [-0.79, gapY, 0.05]);
  W([-0.92, TOP + 0.08, -0.12], [-0.65, gapY, 0.05]);

  // 안테나: 기둥 + 높이 바꾸는 금속판(움직임) + 땅 연결 말뚝
  const mastMat = c.M.wood;
  const plateMat = c.P.get('rd:plate', () => new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.3, metalness: 0.85 }));
  const makeAntenna = (x: number): THREE.Group => {
    add(new THREE.CylinderGeometry(0.012, 0.016, 1.55, 8), mastMat, x, TOP + 0.775, AZ);
    add(new THREE.BoxGeometry(0.06, 0.01, 0.06), c.M.iron, x, TOP + 0.005, AZ);
    const plate = new THREE.Group();
    add(new THREE.BoxGeometry(0.34, 0.24, 0.01), plateMat, 0, 0, 0.03, plate);
    plate.position.set(x, TOP + 1.25, AZ);
    G.add(plate);
    // 땅 연결: 받침 앞으로 내려가는 선 + 말뚝
    add(new THREE.CylinderGeometry(0.01, 0.004, 0.08, 6), c.M.iron, x + 0.18, TOP + 0.04, 0.5);
    return plate;
  };
  const plateT = makeAntenna(AX_T);
  const plateR = makeAntenna(AX_R);
  // 안테나 선(판 → 틈 / 판 → 코히러)은 판 높이를 따라 다시 만든다
  let antWireT: THREE.Mesh | null = null;
  let antWireR: THREE.Mesh | null = null;
  W([-0.65, gapY, 0.05], [AX_T + 0.18, TOP + 0.06, 0.5]);
  W([COH.x + COH_L / 2 + 0.02, COH.y, COH.z], [AX_R + 0.18, TOP + 0.06, 0.5]);

  // ═════ 받는 쪽(오른쪽) ═════
  // 코히러: 두 받침 + 유리관 + 은 마개 둘 + 니켈 가루(알갱이)
  add(new THREE.BoxGeometry(0.32, 0.03, 0.1), c.M.wood, COH.x, TOP + 0.015, COH.z);
  for (const dx of [-0.13, 0.13]) add(new THREE.CylinderGeometry(0.008, 0.008, COH.y - TOP - 0.02, 6), c.M.brass, COH.x + dx, (COH.y + TOP) / 2, COH.z);
  const tubeG = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, COH_L, 18, 1, true), c.M.glass);
  tube.rotation.z = Math.PI / 2;
  tubeG.add(tube);
  const silver = c.P.get('rd:silver', () => new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.25, metalness: 0.95 }));
  const plugL = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.07, 14), silver);
  plugL.rotation.z = Math.PI / 2;
  plugL.position.set(COH.x - 0.045, COH.y, COH.z);
  const plugR = plugL.clone();
  plugR.position.x = COH.x + 0.045;
  G.add(plugL, plugR);
  // 가루: 평소에는 관 아래쪽에 흩어져 있고, 전파가 닿으면 두 마개 사이에 줄지어 엉긴다
  const filings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0045, 0.0045, 0.0045), c.P.get('rd:nickel', () => new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.5, metalness: 0.6 })), NF);
  const loose: THREE.Vector3[] = [];
  const chain: THREE.Vector3[] = [];
  const r = rng(11);
  for (let i = 0; i < NF; i++) {
    loose.push(new THREE.Vector3((r() - 0.5) * 0.018, -0.012 + r() * 0.008, (r() - 0.5) * 0.024));
    chain.push(new THREE.Vector3((r() - 0.5) * 0.018, (r() - 0.5) * 0.006, (r() - 0.5) * 0.006));
  }
  tubeG.add(filings);
  const cohGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 16, 1, true), c.M.current);
  cohGlow.rotation.z = Math.PI / 2;
  cohGlow.visible = false;
  tubeG.add(cohGlow);
  tubeG.position.copy(COH);
  G.add(tubeG);
  // 망치(초인종 망치 같은 작은 망치): 받침 + 팔(돌아감) + 머리
  add(new THREE.BoxGeometry(0.05, 0.08, 0.05), c.M.iron, COH.x + 0.02, TOP + 0.04, COH.z + 0.14);
  const tapper = new THREE.Group();
  add(new THREE.BoxGeometry(0.006, 0.12, 0.006), c.M.iron, 0, 0.06, 0, tapper);
  add(new THREE.SphereGeometry(0.012, 10, 8), c.M.brass, 0, 0.12, 0, tapper);
  tapper.position.set(COH.x + 0.02, TOP + 0.08, COH.z + 0.1);
  tapper.rotation.x = -0.45;
  G.add(tapper);
  packGroup(tapper);
  // 계전기: 받침 + 전자석 + 쇳조각(딸깍 움직임)
  add(new THREE.BoxGeometry(0.16, 0.03, 0.12), c.M.wood, 1.3, TOP + 0.015, 0.12);
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 14), c.M.coil, 1.27, TOP + 0.065, 0.12);
  const armature = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.03), c.M.iron);
  armature.position.set(1.3, TOP + 0.115, 0.12);
  G.add(armature);
  // 센 전지(유리병 둘)
  for (let i = 0; i < 2; i++) {
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 14), c.M.glass, 1.25 + i * 0.1, TOP + 0.07, -0.2);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), c.M.copper, 1.25 + i * 0.1, TOP + 0.1, -0.2);
  }
  // 받아 적는 기계: 나무 상자 + 종이 띠 두루마리 + 찍는 바늘(움직임) + 흐르는 종이 띠(그림판)
  add(new THREE.BoxGeometry(0.26, 0.12, 0.16), c.M.wood, 1.66, TOP + 0.06, 0.12);
  const roll = add(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 16), c.M.paper, 1.58, TOP + 0.16, 0.12);
  roll.rotation.x = Math.PI / 2;
  const stylus = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.05, 0.006), c.M.iron);
  stylus.position.set(1.68, TOP + 0.17, 0.2);
  G.add(stylus);
  // 받는 쪽 선: 코히러 → 계전기 → 센 전지 → 받아 적는 기계
  W([COH.x - COH_L / 2 - 0.02, COH.y, COH.z], [AX_R, TOP + 1.1, AZ + 0.02]);
  W([COH.x + 0.12, TOP + 0.03, COH.z], [1.24, TOP + 0.03, 0.12]);
  W([1.36, TOP + 0.03, 0.12], [1.28, TOP + 0.17, -0.2]);
  W([1.38, TOP + 0.17, -0.2], [1.6, TOP + 0.1, 0.06]);
  // 종이 띠(찍힌 점·줄)
  const marks: [number, number][] = []; // [시작 시각, 끝 시각(진행 중이면 -1)]
  let tapeT = 0;
  const TAPE_SEC = 6; // 띠에 보이는 시간
  const tape = new Board(1024, 96, 0.72, 0.068, (g, w, h) => {
    g.fillStyle = c.bright ? '#fbf3e2' : '#efe3c8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a1410';
    const x0 = tapeT - TAPE_SEC;
    for (const [a, b] of marks) {
      const e = b < 0 ? tapeT : b;
      if (e < x0) continue;
      const pa = ((Math.max(a, x0) - x0) / TAPE_SEC) * w;
      const pb = ((e - x0) / TAPE_SEC) * w;
      g.fillRect(pa, h / 2 - 9, Math.max(14, pb - pa), 18);
    }
  }, 0.5);
  tape.mesh.rotation.x = -Math.PI / 2;
  tape.mesh.position.set(1.66 - 0.36 + 0.13, TOP + 0.125, 0.12);
  G.add(tape.mesh);

  // ── 물결 · 받는 범위 원 ──
  const rings = new WaveRings(WAVE, 10, 0.025);
  rings.reach = 2.2;
  rings.speed = 1.6;
  rings.every = 0.14;
  G.add(rings.mesh);
  const rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 72), c.P.get('rd:range', () => new THREE.MeshBasicMaterial({ color: B_COLOR, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })));
  rangeRing.rotation.x = -Math.PI / 2;
  rangeRing.position.set(AX_T, TOP + 0.006, AZ);
  rangeRing.renderOrder = 3;
  G.add(rangeRing);

  // ── 이름표 · 분해 보기 ──
  const T1 = S.tagsSend;
  const T2 = S.tagsRecv;
  const tagMesh = tagSheet(
    [
      { text: S.sendSide, pos: [-1.1, TOP + 0.62, 0.3], color: B_COLOR },
      { text: S.recvSide, pos: [1.1, TOP + 0.62, 0.3], color: B_COLOR },
      { text: T1.key, pos: [-1.64, TOP + 0.13, 0.42], color: B_COLOR },
      { text: T1.battery, pos: [-1.62, TOP + 0.27, -0.12], color: B_COLOR },
      { text: T1.coil, pos: [-1.1, TOP + 0.27, -0.12], color: B_COLOR },
      { text: T1.gap, pos: [-0.72, gapY + 0.1, 0.08], color: B_COLOR },
      { text: T1.ground, pos: [AX_T + 0.18, TOP + 0.13, 0.55], color: B_COLOR },
      { text: T2.coherer, pos: [COH.x, COH.y + 0.09, COH.z + 0.05], color: B_COLOR },
      { text: T2.relay, pos: [1.3, TOP + 0.2, 0.2], color: B_COLOR },
      { text: T2.battery, pos: [1.3, TOP + 0.27, -0.2], color: B_COLOR },
      { text: T2.recorder, pos: [1.66, TOP + 0.26, 0.26], color: B_COLOR },
      { text: T2.tapper, pos: [COH.x + 0.12, TOP + 0.1, COH.z + 0.2], color: B_COLOR },
      { text: T2.ground, pos: [AX_R + 0.18, TOP + 0.13, 0.55], color: B_COLOR },
      { text: T1.antenna, pos: [AX_T, TOP + 0.62, AZ + 0.06], color: B_COLOR },
      { text: T2.antenna, pos: [AX_R, TOP + 0.62, AZ + 0.06], color: B_COLOR }
    ],
    0.045
  );
  G.add(tagMesh);
  const ex = new Explode(
    [
      { obj: tubeG, dir: [0, 1, 0.5], dist: 0.16, label: S.explodeTags.tube },
      { obj: plugL, dir: [-1, 0.3, 0], dist: 0.12, label: S.explodeTags.plug },
      { obj: plugR, dir: [1, 0.3, 0], dist: 0.12, label: S.explodeTags.plug },
      { obj: armature, dir: [0, 1, 0], dist: 0.1, label: T2.relay },
      { obj: tapper, dir: [0, -0.3, 1], dist: 0.14, label: T2.tapper }
    ],
    { bright: c.bright, color: B_COLOR, labelH: 0.032 }
  );
  G.add(ex.labels);

  light(c, [X - 0.6, ROOM_H - 0.4, Z - 3.2], [X, 1.1, Z], { intensity: 210, angle: 0.48 });
  // 벽 사진은 두지 않는다(그리기 횟수 — 사진은 체험 창 「사진」에서 봐요)

  // ── 상태 ──
  let level: 0 | 1 = 0;
  let keyDown = false;
  let tapperOn = true;
  let height = 0.85; // 0~1
  let conducting = false;
  let cohK = 0; // 가루 엉김 0~1
  let tapT = 0; // 망치 동작 남은 시간
  let waveAt = -1; // 물결이 받는 안테나에 닿을 때까지 남은 시간
  let releasedEarly = false; // 물결이 닿기 전에 전건을 뗐음
  let count = 0;
  let stuckSeen = false;
  let status: Status | null = null;
  let levelSeg: { set(i: number): void } | null = null;
  let tapBtn: HTMLButtonElement | null = null;
  let hSlider: { set(v: number): void } | null = null;
  let ctx: ExperienceCtx | null = null;
  let zoomOn = false;
  let zoomBtn: HTMLButtonElement | null = null;
  let lastMsg = '';
  let sparkT = 0;
  const demo = new Demo();
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const range = (): number => 0.55 + height * 1.25;
  const inRange = (): boolean => range() >= AX_R - AX_T;
  const placeAntennas = (): void => {
    const y = TOP + 0.75 + height * 0.7;
    plateT.position.y = y;
    plateR.position.y = y;
    if (antWireT) {
      G.remove(antWireT);
      antWireT.geometry.dispose();
    }
    if (antWireR) {
      G.remove(antWireR);
      antWireR.geometry.dispose();
    }
    antWireT = W([-0.79, gapY, 0.05], [AX_T, y - 0.12, AZ + 0.03], G);
    antWireR = W([COH.x - COH_L / 2 - 0.02, COH.y, COH.z], [AX_R, y - 0.12, AZ + 0.03], G);
    rings.mesh.position.set(AX_T, y, AZ);
    const rr = range();
    rangeRing.scale.setScalar(rr);
    (rangeRing.material as THREE.MeshBasicMaterial).color.set(inRange() ? OK_COLOR : B_COLOR);
  };
  const setTapper = (on: boolean): void => {
    tapperOn = on;
    if (tapBtn) tapBtn.textContent = `${S.tapper}: ${on ? S.tapperOn : S.tapperOff}`;
  };
  const press = (down: boolean): void => {
    if (down === keyDown) return;
    keyDown = down;
    if (down) {
      buzz(0.35, 0.05);
      waveAt = 0.15;
    } else if (waveAt >= 0) {
      // 아주 짧게 눌러(보통의 클릭) 물결이 아직 닿기 전에 뗐어도, 이미 떠난 물결은 닿아 점 하나가 찍혀야 한다
      releasedEarly = true;
    } else {
      afterRelease();
    }
  };
  // 전건을 뗀 뒤: 망치가 톡(켜져 있으면), 꺼져 있으면 가루가 엉긴 채로 남는다
  const afterRelease = (): void => {
    if (conducting && tapperOn) tapT = 0.28;
    else if (conducting && !tapperOn) {
      stuckSeen = true;
      say(S.stuck, 'bad');
    }
  };
  const startMark = (): void => {
    if (marks.length && marks[marks.length - 1]![1] < 0) return;
    marks.push([tapeT, -1]);
    beep(760, 0.06, 0.06);
  };
  const endMark = (): void => {
    const m = marks[marks.length - 1];
    if (m && m[1] < 0) {
      m[1] = tapeT;
      count++;
      afterMark();
    }
  };
  const afterMark = (): void => {
    if (level === 0) say(S.okEasy, 'ok');
    else if (count >= 3 && !stuckSeen) say(S.ok, 'ok');
    else say(fill(S.got, { n: count }), 'info');
  };
  const applyLevel = (l: 0 | 1): void => {
    level = l;
    levelSeg?.set(l);
    count = 0;
    stuckSeen = false;
    conducting = false;
    tapT = 0;
    waveAt = -1;
    releasedEarly = false;
    marks.length = 0;
    setTapper(true);
    say(l === 0 ? S.taskEasy : S.taskNormal);
  };
  const mainView = () => sideView(X, 1.05, Z, SLOT.yaw, 3.9, 0.85, 0.05);
  const cohView = () => {
    const p = COH.clone();
    G.updateMatrixWorld(true);
    G.localToWorld(p);
    const fw = new THREE.Vector3(Math.sin(SLOT.yaw), 0, Math.cos(SLOT.yaw));
    return { pos: [p.x + fw.x * 0.42, p.y + 0.2, p.z + fw.z * 0.42] as [number, number, number], target: [p.x, p.y - 0.01, p.z] as [number, number, number] };
  };
  const setZoom = (on: boolean): void => {
    zoomOn = on;
    if (zoomBtn) zoomBtn.textContent = on ? S.zoomOff : S.zoom;
    ctx?.focus(on ? cohView() : fitView(mainView()), 0.7);
  };

  const mtx = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  const step = (dt: number): void => {
    tapeT += dt;
    // 보내는 쪽
    key.rotation.z = ease(key.rotation.z, keyDown ? -0.12 : 0, dt, 20);
    if (keyDown) {
      sparkT -= dt;
      if (sparkT <= 0) {
        sparkT = 0.06 + Math.random() * 0.05;
        txSpark.flash(1, 1.4);
      }
      rings.emitting = true;
    } else rings.emitting = false;
    if (waveAt >= 0) {
      waveAt -= dt;
      if (waveAt < 0 && inRange()) {
        conducting = true;
      } else if (waveAt < 0 && !inRange()) say(S.low, 'bad');
      if (waveAt < 0 && releasedEarly) {
        releasedEarly = false;
        afterRelease();
        if (tapT > 0) tapT += 0.1; // 짧은 점도 띠에 보이도록 조금 더 머문다
      }
    }
    // 망치
    if (tapT > 0) {
      tapT -= dt;
      tapper.rotation.x = -0.45 + Math.sin(Math.max(0, Math.min(1, (0.28 - tapT) / 0.28)) * Math.PI) * 0.35;
      if (tapT <= 0.14 && conducting) {
        conducting = false;
        beep(1400, 0.03, 0.05);
      }
      if (tapT <= 0) tapper.rotation.x = -0.45;
    }
    // 가루
    cohK = ease(cohK, conducting ? 1 : 0, dt, 14);
    for (let i = 0; i < NF; i++) {
      tmp.copy(loose[i]!).lerp(chain[i]!, cohK);
      mtx.makeTranslation(tmp.x, tmp.y, tmp.z);
      filings.setMatrixAt(i, mtx);
    }
    filings.instanceMatrix.needsUpdate = true;
    cohGlow.visible = cohK > 0.6;
    // 계전기·받아 적는 기계
    armature.rotation.z = ease(armature.rotation.z, conducting ? -0.12 : 0, dt, 25);
    stylus.position.y = ease(stylus.position.y, conducting ? TOP + 0.14 : TOP + 0.17, dt, 25);
    if (conducting) startMark();
    else endMark();
    tape.redraw();
    txSpark.update(dt);
    rings.update(dt);
    ex.update(dt);
    tagMesh.visible = ex.value < 0.12 && !zoomOn;
  };

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: [...S.desc, S.modelNote],
    six: S.six,
    sixStart: 'build',
    notes: ['simple', 'size', 'shrunk'],
    more: S.more,
    view: mainView(),
    viewPhone: { pos: [X, 2.8, Z - 6.6], target: [X, 1.0, Z] },
    orbit: [0.35, 7],
    build(x, p) {
      ctx = x;
      status = statusLine(p);
      say(S.hint);
      levelSeg = levelChoice(p, (l) => applyLevel(l), level);
      holdButton(p, S.key, (d) => (demo.stop(), press(d)));
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      tapBtn = p.button('', () => setTapper(!tapperOn));
      zoomBtn = p.button(S.zoom, () => setZoom(!zoomOn));
      row.append(tapBtn, zoomBtn);
      p.body.appendChild(row);
      setTapper(tapperOn);
      hSlider = p.slider({ label: S.height, min: 0, max: 100, value: Math.round(height * 100), format: () => S.heightNote, ends: S.heightEnds, onInput: (v) => ((height = v / 100), placeAntennas()) });
      subHead(p, TEXT.ui.explode);
      explodeSlider(p, ex, TEXT.ui.explode);
      p.button(TEXT.ui.demo, () => {
        applyLevel(level);
        height = 0.85;
        hSlider?.set(85);
        placeAntennas();
        say(S.demoNote);
        demo.start([
          { at: 0.4, run: () => press(true) },
          { at: 1.6, run: () => press(false) },
          { at: 2.6, run: () => press(true) },
          { at: 3.0, run: () => press(false) },
          { at: 4.2, run: () => say(TEXT.ui.demoEnd, 'ok') }
        ]);
      });
      addNote(p, S.heightNote);
      panelPhotos(p, S.id);
      applyLevel(level);
    },
    update(dt) {
      demo.update(dt);
    },
    exit() {
      demo.stop();
      press(false);
      conducting = false;
      tapT = 0;
      tapper.rotation.x = -0.45;
      ex.set(0, true);
      if (zoomOn) zoomOn = false;
      status = null;
      levelSeg = null;
      tapBtn = null;
      zoomBtn = null;
      hSlider = null;
      ctx = null;
      lastMsg = '';
      level = 0;
      setTapper(true);
      height = 0.85;
      placeAntennas();
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.35], exp, reach: 3.0, bubbleY: 2.4 });
  placeAntennas();
  testHook(S.id, {
    dot: () => {
      applyLevel(0);
      press(true);
      setTimeout(() => press(false), 500);
    },
    noTapper: () => {
      applyLevel(1);
      setTapper(false);
      press(true);
      setTimeout(() => press(false), 400);
      setTimeout(() => press(true), 900);
      setTimeout(() => press(false), 1200);
    },
    low: () => {
      applyLevel(0);
      height = 0.05;
      hSlider?.set(5);
      placeAntennas();
      press(true);
      setTimeout(() => press(false), 900);
    },
    three: () => {
      applyLevel(1);
      height = 0.85;
      hSlider?.set(85);
      placeAntennas();
      [0, 700, 1400].forEach((t0) => {
        setTimeout(() => press(true), t0);
        setTimeout(() => press(false), t0 + 350);
      });
    },
    zoom: () => setZoom(true)
  });
  return {
    stations: 1,
    update(dt) {
      step(dt);
    }
  };
}
