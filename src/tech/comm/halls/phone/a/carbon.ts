// phone-carbon 탄소 송화기(기둥 묶음 ④ 발전 · 원리 체험) — 단순하게 그린 모형, 크기는 실제와 다르다.
// 투명한 통 안의 탄소 알갱이(InstancedMesh) 위에 얇은 쇠 떨림판. 손잡이로 떨림판을 누르는 힘을 바꾸면 알갱이가 빽빽해졌다 느슨해지고,
// 바깥 전지가 흘려 주는 전류(고리를 따라 흐르는 점의 크기)와 그래프가 함께 오르내린다. 전지를 끄면 조절할 전류가 없다(점이 멈추고 그래프가 바닥).
// 판정: 「목소리의 떨림이 바깥 전지의 큰 전류를 조절하므로 더 센 신호가 돼요」까지만 — 몇 배 같은 숫자는 쓰지 않는다.
// 보통: 점선 목표 모양을 8초 동안 따라 하기(맞춘 정도 % 는 체험용 숫자).

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  Exp,
  Demo,
  addStation,
  statusLine,
  levelChoice,
  light,
  hangPhoto,
  panelPhotos,
  woodPlinth,
  rod,
  ease,
  frontView,
  rng,
  A_COLOR,
  CURRENT,
  type Status
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { ScopeBoard, FlowLoop, testHook } from './util';
import type { Part } from './index';

const S = TEXT.carbon;
const SLOT = SLOTS['phone-carbon']!;
const TOP = 0.8;
const CX = -0.35; // 송화기 가운데 x
const CY = TOP + 0.32; // 통 가운데 높이
const R = 0.13; // 통 반지름
const H = 0.12; // 통 높이
const N = 90; // 알갱이 수
const TRACE = 8; // 따라 하기 시간(초)

export function buildCarbon(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  k.root.add(G);
  const st = new THREE.Group();
  st.position.set(X, 0, Z);
  c.statics.add(st);
  woodPlinth(c, X, Z, 1.25, 0.5, TOP);

  // 받침대 + 통(유리 벽 · 황동 바닥) — 통을 옆으로 세워 앞에서 알갱이가 보이게(축 = z)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, CY - TOP - R, 0.06), c.M.brass);
  stand.position.set(CX, (TOP + CY - R) / 2, -0.05);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.24), c.M.wood);
  foot.position.set(CX, TOP + 0.02, -0.02);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 32, 1, true), c.M.glass);
  wall.rotation.x = Math.PI / 2;
  wall.position.set(CX, CY, 0);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.01, R + 0.01, 0.012, 32), c.M.brass);
  back.rotation.x = Math.PI / 2;
  back.position.set(CX, CY, -H / 2 - 0.006);
  st.add(stand, foot, wall, back);
  // 떨림판(움직임): 통 앞면을 막는 얇은 쇠판 — 누르면 −z 로 들어감
  const diaMat = c.P.get('ph:carbonDia', () => new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.55, roughness: 0.35, transparent: true, opacity: 0.55 }));
  const dia = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.006, 32), diaMat);
  dia.rotation.x = Math.PI / 2;
  G.add(dia);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.014, 0.008, 8, 32), c.M.brass);
  ring.position.set(CX, CY, H / 2 + 0.01);
  st.add(ring);
  // 누르는 손가락 대신 작은 누름 막대(움직임)
  const pusher = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10), c.M.ebonite);
  pusher.rotation.x = Math.PI / 2;
  G.add(pusher);

  // 탄소 알갱이
  const grainMat = c.P.get('ph:grain', () => new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.9 }));
  const grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.014, 0), grainMat, N);
  grains.frustumCulled = false;
  G.add(grains);
  const rand = rng(1876);
  const seeds: [number, number, number][] = [];
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (R - 0.018);
    seeds.push([Math.cos(a) * r, Math.sin(a) * r, rand()]);
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const placeGrains = (press: number, jit: number): void => {
    // 알갱이가 차지하는 깊이: 느슨함 H−0.01 → 빽빽함 H*0.55
    const depth = (H - 0.012) * (1 - 0.45 * press);
    for (let i = 0; i < N; i++) {
      const [x, y, u] = seeds[i]!;
      const z = -H / 2 + 0.008 + u * depth;
      q.setFromEuler(new THREE.Euler(i, i * 2, 0));
      const j = jit * Math.sin(i * 7.1);
      m4.compose(new THREE.Vector3(CX + x + j * 0.002, CY + y, z), q, new THREE.Vector3(1, 1, 1));
      grains.setMatrixAt(i, m4);
    }
    grains.instanceMatrix.needsUpdate = true;
    dia.position.set(CX, CY, -H / 2 + 0.008 + depth + 0.012);
    pusher.position.set(CX, CY, dia.position.z + 0.085);
  };

  // 바깥 전지(유리병 둘) + 선 고리: 전지 → 통 뒤 황동 → 알갱이 → 떨림판 → 선 → 받는 쪽(오른쪽 상자) → 전지
  const batG = new THREE.Group();
  for (const dx of [0, 0.16]) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 16), c.M.glass);
    jar.position.set(dx, 0.08, 0);
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 16), c.P.get('ph:batLiquid', () => new THREE.MeshStandardMaterial({ color: 0x6f8fa0, roughness: 0.3 })));
    liq.position.set(dx, 0.055, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 8), c.M.copper);
    pole.position.set(dx, 0.12, 0);
    batG.add(jar, liq, pole);
  }
  batG.position.set(0.25, TOP, -0.28);
  st.add(batG);
  const recvBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), c.M.wood);
  recvBox.position.set(0.85, TOP + 0.09, 0.05);
  const recvHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.08, 18, 1, true), c.M.ebonite);
  recvHorn.rotation.x = Math.PI / 2;
  recvHorn.position.set(0.85, TOP + 0.11, 0.18);
  st.add(recvBox, recvHorn);
  const P = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const loop = [
    P(0.25, TOP + 0.24, -0.28),
    P(CX + 0.05, CY - 0.02, -H / 2 - 0.03),
    P(CX, CY, -H / 2 + 0.03),
    P(CX, CY + 0.02, H / 2 - 0.01),
    P(CX + 0.08, CY + R + 0.04, H / 2 + 0.02),
    P(0.3, CY + 0.18, 0.04),
    P(0.78, TOP + 0.2, 0.04),
    P(0.85, TOP + 0.19, 0.0),
    P(0.92, TOP + 0.2, -0.04),
    P(0.7, TOP + 0.26, -0.24),
    P(0.41, TOP + 0.24, -0.28)
  ];
  const wireCurve = new THREE.CatmullRomCurve3(loop, true, 'catmullrom', 0.05);
  st.add(new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 120, 0.005, 6, true), c.M.cord));
  const flow = new FlowLoop(c, loop, 40, 0.012);
  G.add(flow.mesh);
  // 그래프판
  const scope = new ScopeBoard(c.bright, [[S.graph, CURRENT]], 0.9, 0.5, 160);
  scope.board.mesh.position.set(0.55, 1.5, -0.42);
  G.add(scope.board.mesh);
  const bk = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.03), c.M.wood);
  bk.position.set(0.55, 1.5, -0.44);
  st.add(bk, rod([0.55, TOP, -0.44], [0.55, 1.22, -0.44], 0.018, c.M.brass, 8));

  const toW = (lx: number, ly: number, lz: number): [number, number, number] => [X + lx, ly, Z + lz];
  tags.add(S.tags.diaphragm, toW(CX - 0.2, CY + 0.17, 0.12), { color: A_COLOR });
  tags.add(S.tags.grain, toW(CX - 0.28, CY - 0.06, 0.08), { color: A_COLOR });
  tags.add(S.tags.cup, toW(CX + 0.02, CY - R - 0.06, 0.12), { color: A_COLOR });
  tags.add(S.tags.battery, toW(0.33, TOP + 0.33, -0.26), { color: A_COLOR });
  tags.add(S.tags.line, toW(0.6, TOP + 0.33, 0.06), { color: A_COLOR });
  light(c, [X - 1.0, ROOM_H - 0.4, Z + 2.6], [X, 1.2, Z], { intensity: 170, angle: 0.4 });
  hangPhoto(c, S.id, [X + 2.2, 1.7, -11.85], 0, 0.8);

  // ── 상태 ──
  let press = 0.3; // 손잡이 값
  let pv = 0.3; // 보이는 값(부드럽게)
  let batOn = true;
  let level: 0 | 1 = 0;
  let status: Status | null = null;
  let slider: { set(v: number): void } | null = null;
  let batSeg: { set(i: number): void } | null = null;
  let lastMsg = '';
  let acc = 0;
  let still = 0; // 손잡이를 안 움직인 시간
  let lastPress = press;
  let moved = 0; // 움직인 양 누적
  let tracing = -1; // 따라 하기 경과(초), −1 = 안 함
  let traced = false; // 따라 하기 결과를 보여 주는 중
  let endHold = 0; // 시범 끝 글을 남겨 두는 남은 시간(초)
  const tSamples: number[] = [];
  let scoreEl: HTMLElement | null = null;
  const demo = new Demo();
  const targetPress = (u: number): number => 0.5 + 0.38 * Math.sin(u * Math.PI * 4 - Math.PI / 2);
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => {
    if (text === lastMsg) return;
    lastMsg = text;
    status?.set(text, kind);
  };
  const current = (): number => (batOn ? 0.25 + 0.75 * pv : 0);
  const setPress = (v: number): void => {
    press = v;
    slider?.set(Math.round(v * 100));
  };
  const setBat = (on: boolean): void => {
    batOn = on;
    batSeg?.set(on ? 0 : 1);
    lastMsg = '';
  };

  const step = (dt: number): void => {
    pv = ease(pv, press, dt, 12);
    placeGrains(pv, 0);
    const cur = current();
    flow.on = batOn;
    flow.speed = 0.08 + 0.12 * cur;
    flow.size = () => 0.6 + 1.1 * cur;
    flow.update(dt);
    moved += Math.abs(press - lastPress);
    still = Math.abs(press - lastPress) > 0.002 ? 0 : still + dt;
    lastPress = press;
    acc += dt;
    while (acc >= 0.05) {
      acc -= 0.05;
      scope.push([cur]);
      if (tracing >= 0) tSamples.push(pv);
    }
    scope.draw();
    if (tracing >= 0) {
      tracing += dt;
      if (tracing >= TRACE) finishTrace();
      return;
    }
    if (!status) return;
    if (endHold > 0) {
      endHold -= dt; // 「시범이 끝났어요」를 4초 동안 덮지 않는다
      return;
    }
    if (!batOn) say(S.noPower, 'bad');
    else if (traced) return; // 따라 하기 결과 글을 덮지 않는다(다음 따라 하기·난이도 바꾸기 전까지)
    else if (moved > 1.2) say(S.ok, 'ok');
    else if (still > 3 && moved > 0.05) say(S.flat, 'bad');
  };
  const startTrace = (): void => {
    demo.stop();
    setBat(true);
    tracing = 0;
    traced = false;
    endHold = 0;
    tSamples.length = 0;
    scope.clear();
    if (scoreEl) scoreEl.textContent = '';
    say(S.traceHint);
  };
  const finishTrace = (): void => {
    tracing = -1;
    const n = tSamples.length;
    if (!n) return;
    traced = true;
    let err = 0;
    tSamples.forEach((v, i) => (err += Math.abs(v - targetPress(i / Math.max(1, n - 1)))));
    err /= n;
    const kk = Math.max(0, Math.min(100, Math.round(100 * (1 - err / 0.4))));
    if (scoreEl) scoreEl.textContent = S.traceScore(kk);
    say(kk >= 70 ? S.traceOk : S.traceBad, kk >= 70 ? 'ok' : 'bad');
  };
  const setLevel = (l: 0 | 1): void => {
    level = l;
    traced = false;
    tracing = -1;
    scope.target = l === 1 ? (u) => 0.25 + 0.75 * targetPress(u) : null;
    traceBtn && (traceBtn.style.display = l === 1 ? '' : 'none');
    say(l === 1 ? S.traceHint : S.hint);
  };
  let traceBtn: HTMLButtonElement | null = null;

  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six: S.six,
    sixStart: 'build',
    notes: ['simple', 'size', 'exp', S.noNumber],
    view: frontView(X + 0.15, 1.25, Z, 0, 2.5, 0.45),
    viewPhone: { pos: [X + 0.1, 2.3, Z + 4.6], target: [X + 0.1, 0.95, Z] },
    build(_x, p) {
      status = statusLine(p);
      levelChoice(p, (l) => setLevel(l), level);
      slider = p.slider({ label: S.press, min: 0, max: 100, value: Math.round(press * 100), format: (v) => `${v}%`, ends: S.pressEnds, onInput: (v) => (press = v / 100) });
      batSeg = p.choices(S.batteryOpts, (i) => setBat(i === 0), batOn ? 0 : 1);
      traceBtn = p.button(S.traceStart, () => startTrace(), true);
      scoreEl = p.text('', 'mk-exp-note');
      p.button(TEXT.ui.demo, () => {
        setBat(true);
        moved = 0;
        traced = false;
        tracing = -1;
        demo.start([
          ...Array.from({ length: 12 }, (_, i) => ({ at: i * 0.4, run: () => setPress(i % 2 ? 0.15 : 0.9) })),
          { at: 5, run: () => setBat(false) },
          { at: 6.5, run: () => (setBat(true), say(TEXT.ui.demoEnd, 'ok'), (endHold = 4)) }
        ]);
      });
      setLevel(level);
      panelPhotos(p, S.id);
    },
    update(dt) {
      demo.update(dt);
      step(dt);
    },
    exit() {
      demo.stop();
      tracing = -1;
      traced = false;
      status = null;
      slider = null;
      batSeg = null;
      traceBtn = null;
      scoreEl = null;
      lastMsg = '';
      moved = 0;
      setBat(true);
    }
  });
  addStation(c, { id: S.id, title: S.title, pos: [X, Z + 1.3], exp, reach: 2.6, bubbleY: 2.2 });
  placeGrains(pv, 0);
  flow.update(0);
  testHook(S.id, {
    fail: () => setBat(false),
    ok: () => {
      setBat(true);
      moved = 2;
      setPress(0.9);
    },
    trace: () => {
      setLevel(1);
      startTrace();
    }
  });
  return {
    stations: 1,
    update(dt) {
      if (!status) {
        flow.on = true;
        flow.size = () => 0.6 + 1.1 * current();
        flow.update(dt * 0.6);
      }
    }
  };
}
