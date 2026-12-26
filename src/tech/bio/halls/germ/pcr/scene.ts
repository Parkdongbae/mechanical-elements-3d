// ★ 유전자 증폭 검사 — 전용 장면 「실험대」. 왼쪽 = 검체 상자, 오른쪽 = 늘리는 장비(되풀이 바퀴), 가운데 = 늘어나는 디엔에이, 뒤 = 확인 화면.
// 2단계(온도 세 단계): 뜨겁게 = 두 가닥이 갈라짐 → 식히기 = 짧은 시작 조각이 붙음 → 다시 데우기 = 시작 조각에서 새 가닥(밝은색)이 이어짐.
// 두 가닥은 화살촉이 서로 반대이고, 새 가닥은 늘 화살촉 쪽으로 자란다. 짝은 A-T, G-C 만(TOP 에서 셈해 만든다). 되풀이되는 것은 InstancedMesh 로 그린다.
// 3·4단계: 가운데 그릇에 알갱이 일부만 보이고, 화면에 그래프를 그린다(보통 눈금 / 10배씩 늘어나는 눈금).

import * as THREE from 'three';
import { type Ctx, Board, TagBag, canvasTex, clamp01, ease, txt, D_COLOR } from '../common';
import { PCR, STATIONS, UI, fill } from '../data';
import { type Pt, Swarm, boxG, cylG, latheG, paint, paintAll, sphG, tubeG } from '../kit';
import { LINE, MAX, amount, say } from './sim';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);
const L = STATIONS['germ-pcr'].labels;
const TY = 0.8;
const MX = 1.08; // 장비
const SX = -1.12; // 검체 상자
const MID = 1.44; // 디엔에이 가운데 높이
const MAXS = 32; // 가닥 수(16개 × 2)
const OLD = 0x2f6fc4;
const NEW = 0xffc93a;
/** 위 가닥의 염기(화살촉 = 오른쪽). 아래 가닥은 짝으로 셈하고 화살촉이 왼쪽이다 */
const TOP = 'GATCCTGAAC';
const PAIR: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };
const BASES = ['A', 'T', 'G', 'C'];
const BASE_COL = ['#3f8f5a', '#c8563e', '#7a58b8', '#1f8598'];
const NB2 = TOP.length;
/** 시작 조각의 길이(가닥 길이의 몫 = 염기 셋) */
const PRIME = 3 / NB2;

export interface PcrState {
  stage: number;
  easy: boolean;
  slots: number[];
  /** 2단계: 디엔에이 수·돌린 횟수 */
  n: number;
  turns: number;
  /** 2단계: 지금 온도 단계(0 뜨겁게 · 1 식히기 · 2 다시 데우기, −1 = 아직) */
  temp: number;
  /** 3·4단계: 그래프에 그린 횟수(0 = 아직), 찾는 유전자가 있는가, 눈금 */
  cyc: number;
  has: boolean;
  scale: number;
  name: string;
}

export interface PcrScene {
  group: THREE.Group;
  show(o: PcrState): void;
  /** 가닥을 처음(1개)으로 */
  fresh(): void;
  /** 뜨겁게: 두 가닥이 갈라진다 */
  heat(): void;
  /** 식히기: 짧은 시작 조각이 붙는다 */
  cool(): void;
  /** 다시 데우기: 시작 조각에서 새 가닥이 이어진다 */
  grow(): void;
  /** 3단계: 바퀴를 돌리며 k 0~1 만큼 그린다 */
  run(k: number): void;
  spin(on: boolean): void;
  update(dt: number, t: number): void;
}

/** 실험대·장비·검체 상자(마당과 전용 장면이 함께 쓴다) */
export function benchG(): THREE.BufferGeometry[] {
  const tubes = [0, 1, 2, 3].map((i) => latheG([[0, 0], [0.022, 0.03], [0.03, 0.08], [0.03, 0.15], [0, 0.15]], SX - 0.135 + i * 0.09, TY + 0.07, 0.12, 14));
  return [
    paint(0xe9eeec, boxG(3.3, 0.06, 1.3, 0, TY - 0.03, 0)),
    paint(0x5f6f78, boxG(0.9, TY - 0.12, 1.1, -1.1, (TY - 0.06) / 2, -0.04), boxG(0.9, TY - 0.12, 1.1, 1.1, (TY - 0.06) / 2, -0.04), boxG(1.4, 0.4, 0.05, 0, TY - 0.27, -0.5)),
    paint(0xaeb9be, ...[-1.32, -0.88, 0.88, 1.32].flatMap((x) => [0.2, 0.5].map((y) => boxG(0.36, 0.24, 0.02, x, y, 0.515)))),
    paint(0x3a444a, ...[-1.32, -0.88, 0.88, 1.32].flatMap((x) => [0.26, 0.56].map((y) => boxG(0.14, 0.02, 0.03, x, y, 0.535)))),
    // 검체 상자(시험관 꽂이)
    paint(0x4a88d0, boxG(0.46, 0.05, 0.22, SX, TY + 0.025, 0.12), boxG(0.46, 0.02, 0.22, SX, TY + 0.14, 0.12), boxG(0.03, 0.14, 0.22, SX - 0.215, TY + 0.07, 0.12), boxG(0.03, 0.14, 0.22, SX + 0.215, TY + 0.07, 0.12)),
    paint(0xd7ecf2, ...tubes),
    paint(0xe58a3a, ...[0, 1, 2, 3].map((i) => cylG(0.034, 0.035, 'y', SX - 0.135 + i * 0.09, TY + 0.235, 0.12, 14))),
    // 늘리는 장비: 몸통 + 비스듬한 뚜껑
    paint(0xf2f5f4, boxG(0.74, 0.62, 0.5, MX, TY + 0.33, -0.12)),
    paint(0x2f7fb0, boxG(0.78, 0.07, 0.54, MX, TY + 0.675, -0.12), boxG(0.74, 0.05, 0.5, MX, TY + 0.025, -0.12)),
    paint(0x3a444a, cylG(0.265, 0.03, 'z', MX, TY + 0.345, 0.135, 44))
  ];
}
/** 바퀴의 세 칸(위에서 왼쪽으로 도는 차례): 뜨겁게 · 식히기 · 다시 데우기. 오른쪽으로 1/3 바퀴 돌 때마다 다음 칸이 위로 온다 */
const THIRD = (Math.PI * 2) / 3;
const TEMP_COL = ['#d8563a', '#3a7fc4', '#c98a1e'];
function wheelTex(): THREE.CanvasTexture {
  return canvasTex(512, 512, (g) => {
    TEMP_COL.forEach((col, i) => {
      g.save();
      g.translate(256, 256);
      g.rotate(-i * THIRD);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 256, -Math.PI / 2 - THIRD / 2, -Math.PI / 2 + THIRD / 2);
      g.closePath();
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 8;
      g.stroke();
      // 위로 왔을 때 바로 읽히게 칸마다 돌려 적는다
      txt(g, PCR.wheel[i]!, 0, -148, 74, '#ffffff', 'center', 900, 300);
      g.restore();
    });
    g.fillStyle = '#f2f5f4';
    g.beginPath();
    g.arc(256, 256, 34, 0, 7);
    g.fill();
  });
}
export function wheelMesh(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.245, 44), new THREE.MeshBasicMaterial({ map: wheelTex(), toneMapped: false }));
  m.position.set(MX, TY + 0.345, 0.153);
  return m;
}

export function buildPcrScene(c: Ctx): PcrScene {
  // 전용 장면은 어두운 모드에서도 불 켠 실험실이라 방보다 밝은 꼭짓점 색 재질을 따로 쓴다
  const vc = c.P.get('gm:pcrVc', () => Object.assign(c.M.vc.clone(), { color: new THREE.Color(1, 1, 1).multiplyScalar(c.bright ? 1 : 0.8) }));
  const g = new THREE.Group();
  g.name = 'germ:pcrScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  const skyT = canvasTex(16, 256, (q) => {
    const gr = q.createLinearGradient(0, 0, 0, 256);
    for (const [k, col] of [[0, '#9cc9cf'], [0.45, '#cfe6e4'], [0.52, '#e9efe6'], [1, '#e9efe6']] as const) gr.addColorStop(k, col);
    q.fillStyle = gr;
    q.fillRect(0, 0, 16, 256);
  });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(18, 32, 20), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, toneMapped: false, fog: false })));
  // 실험실: 바닥, 뒷벽 아래 판벽과 선반
  const far: THREE.BufferGeometry[] = [paint(0xc9d8d2, new THREE.CircleGeometry(17.9, 48).rotateX(-Math.PI / 2)), paint(0x8fb3ad, boxG(16, 1.1, 0.1, 0, 0.55, -4.2)), paint(0xe6efe9, boxG(16, 4.2, 0.08, 0, 3.2, -4.25)), paint(0x5f7f7a, boxG(16, 0.07, 0.16, 0, 1.13, -4.16))];
  for (const x of [-4.2, 4.2]) {
    far.push(paint(0x9a6a3c, boxG(2.6, 0.06, 0.4, x, 1.9, -4.0), boxG(2.6, 0.06, 0.4, x, 2.6, -4.0)));
    for (let i = 0; i < 8; i++)
      for (const y of [1.93, 2.63]) far.push(paint([0xb5702c, 0x4f8f62, 0x4a7fa6, 0xf2f5f4][(i + (y > 2 ? 1 : 0)) % 4]!, latheG([[0, 0], [0.09, 0], [0.09, 0.2], [0.04, 0.28], [0.04, 0.34], [0, 0.34]], x - 1.1 + i * 0.31, y, -4.0, 14)));
  }
  const farM = new THREE.Mesh(paintAll(far), vc);
  farM.receiveShadow = true;
  g.add(farM);
  const bench = new THREE.Mesh(paintAll([...benchG(), paint(0xd8563a, new THREE.ConeGeometry(0.035, 0.07, 4).rotateZ(Math.PI).translate(MX, TY + 0.625, 0.16))]), vc);
  bench.castShadow = bench.receiveShadow = true;
  g.add(bench);
  const wheel = wheelMesh();
  g.add(wheel);

  // ── 가운데: 디엔에이 가닥(2단계) ──
  const dnaG = new THREE.Group();
  dnaG.position.x = -0.13; // 오른쪽 장비와 겹쳐 보이지 않게
  g.add(dnaG);
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    dnaG.add(m);
    return m;
  };
  // 뼈대(자라는 쪽 끝이 +x, 시작 끝이 원점)와 화살촉
  const backs = inst(boxG(1, 1, 0.035, 0.5, 0, 0), new THREE.MeshStandardMaterial({ roughness: 0.45 }), MAXS);
  const tips = inst(new THREE.CylinderGeometry(0, 1, 1.5, 4).rotateY(Math.PI / 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.5), new THREE.MeshStandardMaterial({ roughness: 0.45 }), MAXS);
  // 염기: 글자마다 InstancedMesh 하나
  const teeth = BASES.map((b, i) =>
    inst(
      new THREE.BoxGeometry(1, 1, 0.026),
      new THREE.MeshBasicMaterial({
        map: canvasTex(64, 64, (q) => {
          q.fillStyle = BASE_COL[i]!;
          q.fillRect(0, 0, 64, 64);
          txt(q, b, 32, 35, 50, '#ffffff', 'center', 900);
        }),
        toneMapped: false
      }),
      MAXS * NB2
    )
  );
  interface St {
    /** 위 가닥인가(화살촉 오른쪽) */
    up: boolean;
    x: number;
    y: number;
    /** 가닥 길이, 두 가닥 사이의 반 */
    w: number;
    h: number;
    /** 자란 만큼과 목표(0~1) */
    k: number;
    to: number;
    fresh: boolean;
  }
  /** 두 칸(위 가닥, 아래 가닥)이 디엔에이 한 개. 갈라진 동안에는 한쪽이 비어 있다 */
  let list: [St | null, St | null][] = [];
  let col0 = '';
  /** n 개일 때 i 번째 자리 [x, y, 가닥 길이, 두 가닥 사이의 반] */
  const cell = (i: number, n: number): [number, number, number, number] => {
    const rows = Math.min(n, 4);
    const cols = n / rows;
    const w = cols === 1 ? 1.15 : cols === 2 ? 0.62 : 0.31;
    const cx = (i % cols) - (cols - 1) / 2;
    const cy = (rows - 1) / 2 - Math.floor(i / cols);
    return [cx * (w + 0.07), MID + cy * (n <= 2 ? 0.42 : 0.235), w, n === 1 ? 0.13 : n === 2 ? 0.115 : 0.074];
  };
  const mk = (up: boolean, at: [number, number, number, number], k: number, to: number, fresh: boolean): St => ({ up, x: at[0], y: at[1], w: at[2], h: at[3], k, to, fresh });
  // ── 가운데: 그릇과 알갱이(3·4단계) ──
  const bowl = new THREE.Group();
  g.add(bowl);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 40, 1, true).translate(0, TY + 0.32, 0.1), new THREE.MeshStandardMaterial({ color: 0x9fcfdc, transparent: true, opacity: 0.28, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false }));
  glass.renderOrder = 4;
  const foot = new THREE.Mesh(paintAll([paint(0x5f7f7a, cylG(0.47, 0.05, 'y', 0, TY + 0.025, 0.1, 40)), paint(0xd7ecf2, cylG(0.42, 0.02, 'y', 0, TY + 0.06, 0.1, 40))]), vc);
  bowl.add(glass, foot);
  const NB = 320;
  const bits = new Swarm(NB, 0.017, new THREE.MeshStandardMaterial({ color: NEW, emissive: NEW, emissiveIntensity: 0.35, roughness: 0.5 }), (i) => {
    const a = i * 2.39996;
    const q = Math.sqrt(((i * 0.618) % 1) * 0.98 + 0.01) * 0.38;
    return [Math.cos(a) * q, TY + 0.1 + (i / NB) * 0.42, 0.1 + Math.sin(a) * q];
  }, 0.01, 2.2);
  bowl.add(bits.mesh);

  const bag = new TagBag(0.075);
  bag.add(L.sample!, [SX, TY + 0.05, 0.62], { color: D_COLOR });
  bag.add(L.machine!, [MX, TY + 0.05, 0.62], { color: D_COLOR });
  bag.add(L.wheel!, [MX, TY + 0.8, 0.02], { color: D_COLOR });
  bag.add(L.dna!, [0, TY - 0.12, 0.67], { color: D_COLOR });
  bag.flush(g, 'germ:pcrTags');

  const hemi = new THREE.HemisphereLight(0xffffff, 0xa9b8b0, c.bright ? 1.8 : 1.35);
  const key = new THREE.DirectionalLight(0xfff6e6, 2.0);
  key.position.set(-3.5, 6, 4.5);
  key.target.position.set(0, 0.9, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    const k = key.shadow.camera;
    k.left = k.bottom = -2.8;
    k.right = k.top = 2.8;
    k.near = 1;
    k.far = 16;
  }
  g.add(hemi, key, key.target);

  // ── 확인 화면 ──
  let st: PcrState | null = null;
  let runK = 1;
  const board = new Board(1200, 640, 2.7, 1.44, (q, w, h) => {
    q.fillStyle = '#12283a';
    q.fillRect(0, 0, w, h);
    if (!st) return;
    txt(q, PCR.board, 46, 56, 44, '#ffffff', 'left', 900);
    if (st.stage === 0) {
      for (let i = 0; i < 3; i++) {
        const x = 46 + i * 386;
        const id = st.slots[i];
        q.fillStyle = id === undefined ? 'rgba(255,255,255,.08)' : '#2f6fa8';
        q.beginPath();
        q.roundRect(x, 210, 310, 220, 22);
        q.fill();
        q.strokeStyle = 'rgba(255,255,255,.4)';
        q.lineWidth = 4;
        q.stroke();
        txt(q, UI.nth[i]!, x + 155, 172, 32, '#a9cfe6', 'center');
        txt(q, id === undefined ? '?' : PCR.cards[id]!, x + 155, 320, id === undefined ? 74 : 46, '#ffffff', 'center', 900, 280);
        if (i < 2) txt(q, '→', x + 348, 320, 60, '#ffc93a', 'center', 900);
      }
      if (st.easy) txt(q, PCR.hint, w / 2, 530, 34, '#cfe4f0', 'center', 800, w - 90);
      return;
    }
    if (st.stage === 1) {
      txt(q, PCR.s2legend, w - 46, 56, 30, '#ffc93a', 'right');
      const goal = st.easy ? 3 : 4;
      txt(q, `${PCR.s2board}: ${st.turns} / ${goal}`, 46, 136, 38, '#cfe4f0');
      if (st.easy) txt(q, fill(PCR.now, { 수: st.n }), w - 46, 136, 44, '#ffffff', 'right', 900);
      // 왼쪽: 온도 세 단계의 높낮이(숫자 없이 차례만). 보통에서는 지나온 칸만 보인다
      txt(q, PCR.tempTitle, 46, 208, 30, '#cfe4f0');
      const ty = [300, 490, 390];
      ty.forEach((y, i) => {
        const on = st!.temp === i;
        if (!st!.easy && (st!.temp < i || st!.temp < 0)) return;
        const x = 46 + i * 170;
        q.fillStyle = on ? TEMP_COL[i]! : 'rgba(255,255,255,.2)';
        q.fillRect(x, y, 160, 14);
        txt(q, PCR.wheel[i]!, x + 80, y - 28, 32, on ? '#ffffff' : '#a9c4d4', 'center', 900, 165);
        if (st!.easy) txt(q, PCR.tempWhat[i]!, x + 80, y + 42, 26, on ? '#ffffff' : '#a9c4d4', 'center', 800, 165);
      });
      // 오른쪽: 횟수마다 두 배가 되는 막대
      for (let i = 0; i <= goal; i++) {
        const x = 660 + i * (460 / goal);
        const on = i <= st.turns;
        const bh = (310 * Math.pow(2, i)) / Math.pow(2, goal);
        q.fillStyle = on ? '#ffc93a' : 'rgba(255,255,255,.1)';
        q.fillRect(x - 34, 560 - bh, 68, bh);
        if (on && st.easy) txt(q, fill(PCR.count, { 수: Math.pow(2, i) }), x, 560 - bh - 26, 32, '#ffffff', 'center', 900);
        txt(q, fill(PCR.cyc, { 수: i }), x, 596, 30, '#cfe4f0', 'center');
      }
      return;
    }
    // 그래프
    const log = st.stage === 3 && st.scale === 1;
    const x0 = log ? 190 : 80;
    const x1 = w - 60;
    const y0 = h - 96;
    const y1 = 150;
    const X = (n: number): number => x0 + (n / MAX) * (x1 - x0);
    const TOP = 2.2e9;
    const Y = (v: number): number => y0 - (log ? Math.log10(Math.max(1, v)) / 12.3 : v / TOP) * (y0 - y1);
    q.strokeStyle = 'rgba(255,255,255,.55)';
    q.lineWidth = 4;
    q.beginPath();
    q.moveTo(x0, y1 - 10);
    q.lineTo(x0, y0);
    q.lineTo(x1, y0);
    q.stroke();
    for (let n = 0; n <= MAX; n += 10) txt(q, String(n), X(n), y0 + 28, 28, '#cfe4f0', 'center');
    txt(q, PCR.axisX, (x0 + x1) / 2, h - 30, 28, '#cfe4f0', 'center');
    if (log) {
      [0, 4, 8, 12].forEach((e, i) => txt(q, PCR.ticks[i]!, x0 - 24, Y(Math.pow(10, e)), 26, '#cfe4f0', 'right'));
      // 작은 눈금: 한 칸 올라갈 때마다 10배
      q.lineWidth = 3;
      q.beginPath();
      for (let e = 0; e <= 12; e++) {
        q.moveTo(x0 - (e % 4 ? 9 : 17), Y(Math.pow(10, e)));
        q.lineTo(x0, Y(Math.pow(10, e)));
      }
      q.stroke();
    }
    q.setLineDash([16, 10]);
    q.strokeStyle = '#ff9a7a';
    q.beginPath();
    q.moveTo(x0, Y(LINE));
    q.lineTo(x1, Y(LINE));
    q.stroke();
    q.setLineDash([]);
    txt(q, PCR.line, x0 + 18, Y(LINE) - 24, 28, '#ffb79f');
    if (st.name) txt(q, st.name, w - 46, 56, 34, '#ffc93a', 'right');
    if (!st.cyc) {
      txt(q, PCR.wait, (x0 + x1) / 2, (y0 + Y(LINE)) / 2, 34, '#cfe4f0', 'center');
      return;
    }
    const end = st.cyc * runK;
    q.save();
    q.beginPath();
    q.rect(x0, y1 - 22, x1 - x0 + 20, y0 - y1 + 30);
    q.clip();
    q.strokeStyle = '#ffc93a';
    q.lineWidth = 8;
    q.lineJoin = 'round';
    q.beginPath();
    for (let n = 0; n <= end + 0.001; n += 0.2) {
      const y = st.has ? Y(Math.pow(2, n)) : y0 - 3;
      if (n) q.lineTo(X(n), Math.max(y1 - 200, y));
      else q.moveTo(X(n), y);
    }
    q.stroke();
    q.restore();
    if (runK < 1) return;
    const v = amount(st.has, st.cyc);
    if (st.stage === 2) {
      const on = v >= LINE;
      txt(q, on ? PCR.signal : PCR.noSignal, 46, 112, 34, on ? '#7be89a' : '#cfe4f0', 'left', 900);
      if (st.easy) txt(q, `${fill(PCR.times, { 수: st.cyc })} · ${say(v)}`, w - 46, 112, 32, '#ffffff', 'right', 900);
    } else txt(q, PCR.scales[st.scale]!, 46, 112, 32, '#cfe4f0');
  });
  board.mesh.position.set(0, 2.72, -1.15);
  g.add(board.mesh);
  g.add(new THREE.Mesh(paintAll([paint(0x3a444a, boxG(2.82, 1.56, 0.06, 0, 2.72, -1.19), boxG(0.08, 2.0, 0.07, -1.2, 1.0, -1.2), boxG(0.08, 2.0, 0.07, 1.2, 1.0, -1.2))]), vc));

  // ── 움직임 ──
  let third = 0; // 바퀴가 돈 칸 수(칸 하나 = 1/3 바퀴)
  let ang = 0;
  let spinning = false;
  const paintC = (): void => {
    const all = list.flat().filter((s) => s !== null);
    const k = all.map((s) => (s.fresh ? 1 : 0)).join('');
    if (k === col0) return;
    col0 = k;
    const q = new THREE.Color();
    for (const m of [backs, tips]) {
      for (let i = 0; i < MAXS; i++) m.setColorAt(i, q.set(all[i]?.fresh ? NEW : OLD));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
  const fresh = (): void => {
    const at = cell(0, 1);
    list = [[mk(true, at, 1, 1, false), mk(false, at, 1, 1, false)]];
    third = Math.round(third / 3) * 3;
    paintC();
  };
  fresh();
  const Q0 = new THREE.Quaternion();
  const QZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
  const P3 = new THREE.Vector3();
  const S3 = new THREE.Vector3();
  const M4 = new THREE.Matrix4();
  let key0 = '';
  return {
    group: g,
    fresh,
    heat() {
      third++;
      // 갈라진 가닥이 저마다 한 자리씩 차지한다(위 가닥, 아래 가닥 차례)
      list = list.flatMap(([a, b]): [St | null, St | null][] => [[a, null], [null, b]]);
      // 빠르게 눌러 아직 이어지던 가닥도 다 이어진 꼴로 갈라진다(한 가닥이 틀 없이 자라 보이지 않게)
      for (const s of list.flat())
        if (s) {
          s.fresh = false;
          s.k = s.to;
        }
      paintC();
    },
    cool() {
      third++;
      const n = list.length;
      list = list.map(([a, b], i) => {
        const at = cell(i, n);
        return [a ?? mk(true, at, 0, PRIME, true), b ?? mk(false, at, 0, PRIME, true)];
      });
      paintC();
    },
    grow() {
      third++;
      for (const s of list.flat()) if (s) s.to = 1;
    },
    run(k) {
      runK = k;
      board.redraw();
    },
    spin(on) {
      spinning = on;
    },
    show(o) {
      const k = JSON.stringify(o);
      if (k === key0) return;
      key0 = k;
      st = o;
      runK = 1;
      board.redraw();
    },
    update(dt, t) {
      if (spinning) ang -= dt * 9;
      else {
        // 멈출 때: 온도 단계의 칸이 화살표 아래에 오게 맞춘다(처음 = 「다시 데우기」 칸)
        const goal = -third * THIRD;
        if (Math.abs(ang - goal) > 7) ang = goal + ((ang - goal) % (Math.PI * 2));
        ang = ease(ang, goal, dt, 7);
      }
      wheel.rotation.z = ang - 2 * THIRD;
      dnaG.visible = !!st && st.stage <= 1;
      bowl.visible = !!st && st.stage >= 2;
      if (dnaG.visible) {
        const n = list.length;
        const cnt = [0, 0, 0, 0];
        let ns = 0;
        list.forEach((duo, c0) => {
          const at = cell(c0, n);
          const bob = Math.sin(t * 1.6 + c0) * 0.004;
          for (const s of duo) {
            if (!s) continue;
            s.x = ease(s.x, at[0], dt, 5);
            s.y = ease(s.y, at[1], dt, 5);
            s.w = ease(s.w, at[2], dt, 5);
            s.h = ease(s.h, at[3], dt, 5);
            s.k = Math.abs(s.to - s.k) < 0.004 ? s.to : ease(s.k, s.to, dt, 3.2);
            const dir = s.up ? 1 : -1;
            const thick = Math.min(0.03, s.h * 0.28);
            const y = s.y + bob + dir * s.h;
            const x0 = s.x - (dir * s.w) / 2; // 시작 끝
            const len = Math.max(1e-4, s.w * s.k);
            const q = s.up ? Q0 : QZ;
            backs.setMatrixAt(ns, M4.compose(P3.set(x0, y, 0.1), q, S3.set(len, thick, 1)));
            // 화살촉은 자라는 끝에
            const hd = Math.max(1e-4, thick * 1.05 * Math.min(1, s.k * 8));
            tips.setMatrixAt(ns++, M4.compose(P3.set(x0 + dir * (len + hd * 0.5), y, 0.1), q, S3.set(hd, hd, hd)));
            // 염기: 뼈대에서 가운데로 나와 짝과 만난다(짝 사이는 조금 띄운다)
            const step = s.w / NB2;
            const tall = s.h - thick / 2 - 0.004;
            for (let j = 0; j < NB2; j++) {
              if ((j + 0.7) / NB2 > s.k) break;
              const col = s.up ? j : NB2 - 1 - j; // 왼쪽에서 센 자리
              const b = s.up ? TOP[col]! : PAIR[TOP[col]!]!;
              const m = BASES.indexOf(b);
              teeth[m]!.setMatrixAt(cnt[m]!++, M4.compose(P3.set(s.x - s.w / 2 + (col + 0.5) * step, s.y + bob + dir * (0.004 + tall / 2), 0.1), Q0, S3.set(step * 0.78, tall, 1)));
            }
          }
        });
        backs.count = tips.count = ns;
        teeth.forEach((m, i) => {
          m.count = Math.max(1, cnt[i]!);
          m.visible = cnt[i]! > 0;
          m.instanceMatrix.needsUpdate = true;
        });
        backs.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = true;
      }
      if (bowl.visible) bits.update(t, st!.has ? clamp01((st!.cyc * runK) / MAX) * NB : 0);
    }
  };
}

/** 마당 뒤쪽에 세운 커다란 디엔에이 모형(두 가닥과 마디). z 에 빼기: 오른쪽으로 감기는 나선(실제 디엔에이와 같은 방향) */
export function helixG(x: number, z: number, h: number, r: number): THREE.BufferGeometry[] {
  const pts = (ph: number): Pt[] => Array.from({ length: 33 }, (_, i) => [x + Math.cos((i / 32) * Math.PI * 4 + ph) * r, 0.24 + (i / 32) * h, z - Math.sin((i / 32) * Math.PI * 4 + ph) * r]);
  const a = pts(0);
  const b = pts(Math.PI);
  const rungs = a.filter((_, i) => i % 2 === 1).map((p, i) => tubeG([p, b[i * 2 + 1]!], 0.018, 2));
  return [paint(0x2f6fc4, tubeG(a, 0.045, 90)), paint(0xe0a92e, tubeG(b, 0.045, 90)), paint(0xb9c6cc, ...rungs), paint(0x5f3a20, cylG(r + 0.16, 0.16, 'y', x, 0.08, z, 32)), paint(0xb9c6cc, cylG(0.03, h + 0.2, 'y', x, 0.12 + h / 2, z, 10), sphG(0.06, x, 0.26 + h, z, 14))];
}
