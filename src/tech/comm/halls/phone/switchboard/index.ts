// ★ 교환대(phone-switchboard, 주인) — 구역 B 북쪽 큰 전시대. 1878년 무렵 교환대 한 칸을 단순하게 그린 모형:
// 짙은 나무 장 + 위쪽 구멍 판(가입자마다 구멍(잭)·이름판·부르는 불빛) + 앞 선반(이음선 플러그) + 교환원 의자,
// 오른쪽(동쪽)에 「선 수 세기」 그림판(가입자 6·21·50·100명 → 서로 직접 잇는 선 n×(n−1)÷2 와 교환대를 거치는 선 n, 값 표 V2-032).
// 체험(교환원 해 보기): 불이 켜진 사람(건 사람)의 구멍을 눌러 이음선 한쪽을 꽂고 → 받는 사람의 구멍을 눌러 잇기 → 통화가 끝나 깜빡이면 눌러 뽑기.
//   실패: 엉뚱한 사람(빨간 선이 잠깐 이어졌다 빠짐) · 통화 중인 사람(모형 규칙) · 같은 사람 두 번 · 건 사람이 아닌 구멍부터.
//   쉬움(6명·요청 3개·이름 옆 색 표시) / 보통(21명·요청 5개·색 없음·통화가 겹치고 통화 중인 사람이 나옴), 시범 보기(첫 요청 한 건 자동).
// 고르기는 구멍 판(그림판 평면)에 광선을 쏘아 가장 가까운 구멍을 찾는다(작은 구멍을 폰에서도 누르기 쉽게).
// 그리기 호출(체험 밖): 구멍 판 1 · 구멍 테 1 · 불빛 1 · 안쪽 연결선 1~2 · 선 수 판 1 + 정적 묶음(합쳐짐). 이음선·플러그는 꽂힌 것만.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  type Ctx,
  TagBag,
  Board,
  Exp,
  Demo,
  addStation,
  statusLine,
  levelChoice,
  subHead,
  addNote,
  light,
  hangPhoto,
  panelPhotos,
  creamBack,
  inkCss,
  rod,
  B_COLOR,
  BRASS,
  OK_COLOR,
  BAD_COLOR,
  type Status
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H, type Zone } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { NOTE } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import type { SixSpec } from '../../../../shared/sixCard';

const S = TEXT.switchboard;
const SLOT = SLOTS['phone-switchboard']!;
/** 장 가운데(바닥) — 북쪽 벽 쪽으로 조금 물려 앞에 교환원 자리를 둔다 */
const SX = SLOT.pos[0];
const SZ = SLOT.pos[1] - 0.6;
/** 구멍 판: 7칸 × 3줄 */
const COLS = 7;
const ROWS = 3;
const PW = 2.2; // 판 너비 m
const PH = 1.06; // 판 높이 m
const PY = 1.5; // 판 가운데 높이
const FZ = 0.36; // 판 앞면(장 앞면) z
const JX = (i: number): number => (i - (COLS - 1) / 2) * 0.29;
const JY = (r: number): number => PY + 0.33 - r * 0.33 + 0.02;
const CW = 1024;
const CH = Math.round((CW * PH) / PW);
const EASY_COLORS = [0xe0574a, 0xf0a63a, 0xe8d44a, 0x4cc47a, 0x47a6ff, 0xa77ae8];

interface Req {
  a: number;
  b: number;
  state: 'idle' | 'wait' | 'half' | 'talk' | 'ended' | 'done';
  t: number;
  cord: number; // 이음선 자리(-1 없음)
}

export function buildSwitchboard(c: Ctx): Zone {
  const k = c.kit;
  const bright = c.bright;
  const tags = new TagBag(0.07, 'phone:tagsSB');

  // ── 장(정적) ──
  const G = new THREE.Group(); // 움직이는 것들의 부모(장 좌표)
  G.position.set(SX, 0, SZ);
  k.root.add(G);
  const st = new THREE.Group();
  st.position.set(SX, 0, SZ);
  c.statics.add(st);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): void => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    st.add(b);
  };
  const wood = c.M.wood;
  // 아래 몸통(선반 아래 서랍장) · 옆판 · 뒤판 · 지붕 장식
  box(2.6, 0.82, 0.7, 0, 0.41, 0, wood);
  box(0.08, 1.3, 0.7, -1.26, 1.47, 0, wood);
  box(0.08, 1.3, 0.7, 1.26, 1.47, 0, wood);
  box(2.6, 1.3, 0.06, 0, 1.47, -0.32, wood);
  box(2.76, 0.12, 0.8, 0, 2.18, 0.02, wood);
  box(2.8, 0.04, 0.84, 0, 2.26, 0.02, c.M.brass);
  box(2.62, 0.06, 0.06, 0, 0.95, FZ - 0.02, c.M.brass);
  // 앞 선반(이음선 플러그가 놓이는 곳)
  box(2.5, 0.05, 0.42, 0, 0.84, 0.52, c.M.woodLight);
  box(2.5, 0.03, 0.02, 0, 0.875, 0.73, c.M.brass);
  // 서랍 손잡이(황동)
  for (const dx of [-0.8, 0, 0.8]) box(0.12, 0.03, 0.03, dx, 0.5, 0.36, c.M.brass);
  // 선반 위 쉬는 플러그 다섯 쌍(정적)
  const plugGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10);
  const baseGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10);
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(plugGeo, c.M.brass);
      p.position.set(-0.8 + i * 0.4 + s * 0.06, 0.91, 0.6);
      st.add(p);
      const base = new THREE.Mesh(baseGeo, c.M.ebonite);
      base.position.set(-0.8 + i * 0.4 + s * 0.06, 0.88, 0.6);
      st.add(base);
    }
  // 교환원 의자(나무 둥근 의자)
  const chairZ = 1.45;
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 20), c.M.woodLight);
  seat.position.set(0, 0.62, chairZ);
  st.add(seat);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    st.add(rod([Math.cos(a) * 0.2, 0, chairZ + Math.sin(a) * 0.2], [Math.cos(a) * 0.12, 0.6, chairZ + Math.sin(a) * 0.12], 0.018, wood, 6));
  }
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.01, 6, 20), c.M.brass);
  ringC.rotation.x = Math.PI / 2;
  ringC.position.set(0, 0.3, chairZ);
  st.add(ringC);
  k.collider.addBox(SX, SZ + 0.15, 1.42, 0.62);
  k.collider.addCircle(SX, SZ + chairZ, 0.3);

  // ── 안쪽 연결선(장 안, 구멍 판을 떼면 보임) ──
  const inner = new THREE.Group();
  const innerGeos: THREE.BufferGeometry[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let i = 0; i < COLS; i++) {
      const m = rod([JX(i), JY(r), FZ - 0.02], [JX(i) * 0.35, 1.0, -0.22], 0.006, c.M.copper, 4);
      m.updateMatrix();
      innerGeos.push(m.geometry.clone().applyMatrix4(m.matrix));
      m.geometry.dispose();
    }
  inner.add(new THREE.Mesh(mergeGeometries(innerGeos, false)!, c.M.copper));
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.14), c.M.ebonite);
  block.position.set(0, 1.0, -0.22);
  inner.add(block);
  G.add(inner);

  // ── 구멍 판(움직임: 떼어 보기) ──
  const panelG = new THREE.Group();
  G.add(panelG);
  let level: 0 | 1 = 0;
  const N = (): number => (level === 0 ? 6 : 21);
  const jackXY = (j: number): [number, number] => [JX(j % COLS), JY(Math.floor(j / COLS))];
  const toCanvas = (x: number, y: number): [number, number] => [((x + PW / 2) / PW) * CW, ((PY + PH / 2 - y) / PH) * CH];
  const board = new Board(CW, CH, PW, PH, () => {}, bright ? 0.35 : 0.6);
  board.mesh.position.set(0, PY, FZ);
  panelG.add(board.mesh);
  const drawBoard = (): void =>
    board.setDraw((g, w, h) => {
      g.fillStyle = '#2b1a10';
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.12;
      g.strokeStyle = '#000';
      for (let y = 6; y < h; y += 11) {
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 2);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.strokeStyle = css(BRASS);
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      for (let j = 0; j < 21; j++) {
        const [x, y] = jackXY(j);
        const [cx, cy] = toCanvas(x, y);
        const on = j < N();
        g.fillStyle = on ? '#050302' : '#1a110a';
        g.beginPath();
        g.arc(cx, cy, 15, 0, Math.PI * 2);
        g.fill();
        const pw = 112;
        const ph = 38;
        g.fillStyle = on ? (bright ? '#f6ecd6' : '#e9dcc0') : '#3a281a';
        roundRect(g, cx - pw / 2, cy + 30, pw, ph, 6);
        g.fill();
        if (on) {
          g.fillStyle = '#2a1d12';
          g.font = `800 25px ${FONT}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(S.names[j]!, cx + (level === 0 ? 8 : 0), cy + 30 + ph / 2 + 1);
          if (level === 0) {
            g.fillStyle = css(EASY_COLORS[j]!);
            g.beginPath();
            g.arc(cx - pw / 2 + 13, cy + 30 + ph / 2, 8, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    });
  drawBoard();
  const m4 = new THREE.Matrix4();
  // 구멍 테(황동, 인스턴스 1)
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.026, 0.008, 6, 16), c.M.brass, 21);
  for (let j = 0; j < 21; j++) {
    const [x, y] = jackXY(j);
    m4.makeTranslation(x, y, FZ + 0.006);
    rings.setMatrixAt(j, m4);
  }
  panelG.add(rings);
  // 부르는 불빛(구멍 위 작은 등, 인스턴스 1 — 색으로 상태)
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 21);
  for (let j = 0; j < 21; j++) {
    const [x, y] = jackXY(j);
    m4.makeTranslation(x, y + 0.085, FZ + 0.012);
    lamps.setMatrixAt(j, m4);
  }
  const LAMP = { off: new THREE.Color(0x3a2418), dim: new THREE.Color(0x1a100a), call: new THREE.Color(0xffc24a), talk: new THREE.Color(0x5ee08a), end: new THREE.Color(0xff5a48) };
  const lampState: ('off' | 'call' | 'talk' | 'end')[] = new Array(21).fill('off');
  const paintLamps = (t: number): void => {
    const blink = Math.sin(t * 9) > 0;
    for (let j = 0; j < 21; j++) {
      const s = lampState[j]!;
      const col = j >= N() ? LAMP.dim : s === 'call' ? (blink ? LAMP.call : LAMP.off) : s === 'talk' ? LAMP.talk : s === 'end' ? (blink ? LAMP.end : LAMP.off) : LAMP.off;
      lamps.setColorAt(j, col);
    }
    lamps.instanceColor!.needsUpdate = true;
  };
  paintLamps(0);
  panelG.add(lamps);

  // ── 이음선(꽂힌 것만 보임) ──
  const cordG = new THREE.Group();
  cordG.position.set(0, 0.9, 0.6); // 선반 가운데(이름표 자리)
  G.add(cordG);
  const cordMats = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.6, emissive: 0x000000 }));
  const cords: THREE.Mesh[] = cordMats.map((m) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m);
    mesh.visible = false;
    cordG.add(mesh);
    return mesh;
  });
  const plugs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 10).rotateX(Math.PI / 2), c.M.brass, 8);
  plugs.count = 0;
  cordG.add(plugs);
  const cordEnds: ([number, number] | null)[] = [null, null, null, null]; // [잭 a, 잭 b(−1 = 선반 위 끝)]
  const local = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y - 0.9, z - 0.6);
  const paintPlugs = (): void => {
    let n = 0;
    for (const e of cordEnds) {
      if (!e) continue;
      for (const j of e) {
        if (j < 0) continue;
        const [x, y] = jackXY(j);
        const p = local(x, y, FZ + 0.04);
        m4.makeTranslation(p.x, p.y, p.z);
        plugs.setMatrixAt(n++, m4);
      }
    }
    plugs.count = n;
    plugs.instanceMatrix.needsUpdate = true;
  };
  const setCord = (i: number, a: number, b: number, color: number, glow = 0): void => {
    const [ax, ay] = jackXY(a);
    const pa = local(ax, ay, FZ + 0.05);
    let pts: THREE.Vector3[];
    if (b < 0) {
      // 한쪽만 꽂힘: 선반 위에 놓인 끝까지
      pts = [pa, local(ax, ay - 0.15, FZ + 0.12), local(ax * 0.95, 0.98, 0.58), local(ax * 0.85, 0.9, 0.62)];
    } else {
      const [bx, by] = jackXY(b);
      const pb = local(bx, by, FZ + 0.05);
      const low = Math.min(ay, by) - 0.42;
      pts = [pa, local(ax, ay - 0.12, FZ + 0.12), local((ax + bx) / 2, Math.max(0.95, low), 0.6), local(bx, by - 0.12, FZ + 0.12), pb];
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    cords[i]!.geometry.dispose();
    cords[i]!.geometry = new THREE.TubeGeometry(curve, 36, 0.011, 6, false);
    cordMats[i]!.color.set(color);
    cordMats[i]!.emissive.set(color);
    cordMats[i]!.emissiveIntensity = glow;
    cords[i]!.visible = true;
    cordEnds[i] = [a, b];
    paintPlugs();
  };
  const clearCord = (i: number): void => {
    cords[i]!.visible = false;
    cordEnds[i] = null;
    paintPlugs();
  };
  const freeCord = (): number => cordEnds.findIndex((e) => e === null);
  const cordOn = (j: number): number => cordEnds.findIndex((e) => !!e && (e[0] === j || e[1] === j));

  // ── 떼어 보기 ──
  const ex = new Explode(
    [
      { obj: cordG, dir: [0.35, -0.15, 1], dist: 0.55, label: S.tags.cord },
      // 앞(조금 오른쪽)으로: 왼쪽으로 빼면 화면 밖으로 반쯤 나갔다
      { obj: panelG, dir: [0.45, 0.05, 1], dist: 0.75, label: S.tags.jack, labelOffset: [0, PY + PH / 2 + 0.1, FZ] },
      { obj: inner, label: S.tags.inner, labelOffset: [0.3, 1.25, 0.1] }
    ],
    { bright, color: B_COLOR, labelH: 0.1 }
  );
  G.add(ex.labels);

  // ── 선 수 세기 그림판(동쪽, 비스듬히) ──
  const BX = 2.15;
  const BZ = 0.35;
  const BYAW = -0.45;
  const legs = new THREE.Group();
  legs.position.set(SX + BX, 0, SZ + BZ);
  legs.rotation.y = BYAW;
  for (const dx of [-0.42, 0.42]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.95, 0.05), wood);
    l.position.set(dx, 0.97, -0.05);
    l.rotation.x = -0.08;
    legs.add(l);
  }
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.1), c.M.brass);
  ledge.position.set(0, 0.62, 0.02);
  legs.add(ledge);
  c.statics.add(legs);
  k.collider.addCircle(SX + BX, SZ + BZ, 0.5);
  let count = 21;
  const countBoard = new Board(512, 620, 0.92, 1.11, () => {}, bright ? 0.4 : 0.65);
  countBoard.mesh.position.set(SX + BX + Math.sin(BYAW) * 0.03, 1.2, SZ + BZ + Math.cos(BYAW) * 0.03);
  countBoard.mesh.rotation.set(-0.08, BYAW, 0, 'YXZ');
  k.root.add(countBoard.mesh);
  const direct = (n: number): number => (n * (n - 1)) / 2;
  const drawCount = (): void =>
    countBoard.setDraw((g, w, h) => {
      creamBack(g, w, h, bright);
      const ink = inkCss(bright);
      g.fillStyle = ink;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.font = `900 40px ${FONT}`;
      g.fillText(S.boardTitle, w / 2, 22);
      g.font = `800 30px ${FONT}`;
      g.fillText(`${S.count} ${count}명`, w / 2, 74);
      const d = direct(count);
      const top = 150;
      const base = h - 150;
      const maxH = base - top - 40;
      const hv = Math.max(3, (count / d) * maxH);
      const bars: [number, number, number, string, string][] = [
        [w * 0.3, maxH, BAD_COLOR, S.direct, S.lines(d)],
        [w * 0.7, hv, OK_COLOR, S.via, S.lines(count)]
      ];
      for (const [x, bh, col, name, val] of bars) {
        g.fillStyle = css(col);
        g.fillRect(x - 55, base - bh, 110, bh);
        g.fillStyle = ink;
        g.font = `900 34px ${FONT}`;
        g.textBaseline = 'bottom';
        g.fillText(val, x, base - bh - 6);
        g.font = `800 24px ${FONT}`;
        g.textBaseline = 'top';
        g.fillText(name, x, base + 10, w * 0.44);
      }
      g.strokeStyle = ink;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(30, base);
      g.lineTo(w - 30, base);
      g.stroke();
      g.font = `700 20px ${FONT}`;
      g.fillText(S.formula[0], w / 2, base + 48, w - 30);
      g.fillText(S.formula[1], w / 2, base + 74, w - 30);
      g.fillStyle = bright ? '#7a5a2a' : '#e8c98a';
      g.font = `800 20px ${FONT}`;
      g.fillText(NOTE.calc, w / 2, base + 104);
    });
  drawCount();

  // ── 이름표(정적) ──
  tags.add(S.tags.names, [SX - 1.62, 1.12, SZ + FZ + 0.18], { yaw: 0.35, color: B_COLOR });
  tags.add(S.tags.chair, [SX + 0.5, 0.72, SZ + chairZ + 0.1], { color: B_COLOR });
  tags.add(S.tags.board, [SX + BX, 1.95, SZ + BZ + 0.05], { yaw: BYAW, color: B_COLOR });
  tags.add(S.coy, [SX, 2.42, SZ + 0.45], { color: BRASS });
  tags.flush(k.root);

  light(c, [SX + 1.6, ROOM_H - 0.4, SZ + 3.0], [SX, 1.4, SZ + 0.3], { intensity: 210, angle: 0.42, color: 0xffe2bc, shadow: true });
  hangPhoto(c, S.id, [SX - 2.2, 1.6, SZ + 0.1], 0.5, 0.8);

  // ── 체험 상태 ──
  let reqs: Req[] = [];
  let cur = -1; // 지금 받는(wait·half) 요청 번호
  let nextAt = -1; // 다음 요청이 뜨는 시각(게임 시간)
  let gt = 0; // 게임 시간
  let misses = 0;
  let wrongCord = -1;
  let wrongT = 0;
  let finished = false;
  let status: Status | null = null;
  let prog: HTMLElement | null = null;
  let barsDom: { d: { set(k: number, t?: string): void }; v: { set(k: number, t?: string): void } } | null = null;
  let lv: { set(i: number): void } | null = null;
  const demo = new Demo();
  let demoBtn: HTMLButtonElement | null = null;
  let stopPick: (() => void) | null = null;
  const talkTime = (): number => (level === 0 ? 4 : 7);

  const plan = (): Req[] => {
    const list: [number, number][] =
      level === 0
        ? [
            [0, 3],
            [4, 1],
            [2, 5]
          ]
        : [
            [0, 7],
            [12, 3],
            [5, 7],
            [15, 9],
            [18, 2]
          ];
    return list.map(([a, b]) => ({ a, b, state: 'idle', t: 0, cord: -1 }));
  };
  const say = (text: string, kind: 'ok' | 'bad' | 'info' = 'info'): void => status?.set(text, kind);
  const showProg = (): void => {
    if (prog) prog.textContent = S.progress(reqs.filter((r) => r.state === 'done').length, reqs.length, misses);
  };
  const busyJack = (j: number): boolean => cordOn(j) >= 0 && cordOn(j) !== wrongCord;
  const callNext = (): void => {
    const i = reqs.findIndex((r) => r.state === 'idle');
    nextAt = -1;
    if (i < 0) return;
    const r = reqs[i]!;
    r.state = 'wait';
    cur = i;
    lampState[r.a] = 'call';
    say(`${S.request(S.names[r.a]!, S.names[r.b]!)} ${S.waiting}`);
  };
  const reset = (): void => {
    for (let i = 0; i < 4; i++) clearCord(i);
    lampState.fill('off');
    reqs = plan();
    cur = -1;
    gt = 0;
    misses = 0;
    wrongCord = -1;
    finished = false;
    nextAt = 0.8;
    say(level === 0 ? S.easyNote : S.normalNote);
    showProg();
  };
  const finish = (): void => {
    finished = true;
    const n = N();
    say(`${S.done} ${S.doneCount(n, direct(n))}`, 'ok');
    showProg();
  };
  const tap = (j: number): void => {
    if (finished || j >= N()) return;
    // 끝난 통화의 이음선 뽑기
    const ci = cordOn(j);
    if (ci >= 0 && ci !== wrongCord) {
      const r = reqs.find((q) => q.cord === ci && (q.state === 'talk' || q.state === 'ended'));
      if (r && r.state === 'ended') {
        clearCord(ci);
        lampState[r.a] = 'off';
        lampState[r.b] = 'off';
        r.state = 'done';
        r.cord = -1;
        showProg();
        if (reqs.every((q) => q.state === 'done')) {
          finish();
          return;
        }
        say(S.pulled, 'ok');
        if (cur < 0 && nextAt < 0) nextAt = gt + 1.0;
        return;
      }
    }
    const r = cur >= 0 ? reqs[cur]! : null;
    if (!r) {
      if (ci >= 0) say(S.stillTalking, 'bad');
      return;
    }
    if (r.state === 'wait') {
      if (j !== r.a) {
        if (busyJack(j)) say(S.stillTalking, 'bad');
        else {
          misses++;
          say(S.notCaller, 'bad');
          showProg();
        }
        return;
      }
      const fc = freeCord();
      if (fc < 0) return;
      r.cord = fc;
      r.state = 'half';
      setCord(fc, r.a, -1, 0x3a2a22);
      say(S.pickB(S.names[r.a]!, S.names[r.b]!));
      return;
    }
    if (r.state === 'half') {
      if (j === r.a) {
        misses++;
        say(S.self, 'bad');
      } else if (busyJack(j)) {
        misses++;
        say(S.busy, 'bad');
      } else if (j !== r.b) {
        misses++;
        say(S.wrong, 'bad');
        if (wrongCord >= 0) clearCord(wrongCord);
        const fc = freeCord();
        if (fc >= 0) {
          setCord(fc, r.a, j, BAD_COLOR, 0.6);
          wrongCord = fc;
          wrongT = 1.1;
        }
      } else {
        setCord(r.cord, r.a, r.b, 0x7a4a2a, 0.15);
        r.state = 'talk';
        r.t = talkTime();
        lampState[r.a] = 'talk';
        lampState[r.b] = 'talk';
        cur = -1;
        say(S.ok, 'ok');
        if (level === 1) nextAt = gt + 2.5; // 보통: 다음 요청이 통화 중에 들어와 통화가 겹친다
      }
      showProg();
    }
  };

  const stopDemo = (): void => {
    demo.stop();
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };
  const runDemo = (): void => {
    level = 0;
    lv?.set(0);
    drawBoard();
    reset();
    nextAt = -1;
    callNext();
    say(S.demoA);
    const r0 = reqs[0]!;
    demo.start([
      { at: 1.4, run: () => tap(r0.a) },
      { at: 2.0, run: () => say(S.demoB) },
      { at: 3.2, run: () => tap(r0.b) },
      { at: 3.3, run: () => (r0.t = 1.8) },
      { at: 5.6, run: () => say(S.demoC) },
      { at: 6.8, run: () => tap(r0.a) },
      {
        at: 7.6,
        run: () => {
          reset();
          // 끝 안내를 읽을 틈을 둔 뒤 첫 요청을 띄운다(바로 덮이지 않게)
          nextAt = gt + 4.0;
          say(TEXT.ui.demoEnd, 'ok');
          stopDemo();
        }
      }
    ]);
    if (demoBtn) demoBtn.textContent = TEXT.ui.demoStop;
  };

  const setCount = (n: number): void => {
    count = n;
    drawCount();
    const d = direct(n);
    barsDom?.d.set(1, S.lines(d));
    barsDom?.v.set(n / d, S.lines(n));
  };

  // 구멍 판 평면에 광선 → 가장 가까운 구멍(판 위 0.13 m 안)
  const pickTap = (): (() => void) => {
    const el = k.renderer.domElement;
    const ray = new THREE.Raycaster();
    let down: [number, number] | null = null;
    const pd = (e: PointerEvent): void => {
      down = [e.clientX, e.clientY];
    };
    const pu = (e: PointerEvent): void => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8 || demo.running) return;
      down = null;
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), k.camera);
      const hit = ray.intersectObject(board.mesh, false)[0];
      if (!hit) return;
      const lp = panelG.worldToLocal(hit.point.clone());
      let best = -1;
      let bd = 0.13;
      for (let j = 0; j < N(); j++) {
        const [x, y] = jackXY(j);
        const d = Math.hypot(lp.x - x, lp.y - y);
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
      if (best >= 0) tap(best);
    };
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointerup', pu);
    return () => {
      el.removeEventListener('pointerdown', pd);
      el.removeEventListener('pointerup', pu);
    };
  };

  const six: SixSpec = { ...S.six, notes: S.notes };
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    six,
    sixStart: 'use',
    notes: ['shrunk', S.callNote, S.namesNote],
    more: S.more,
    view: { pos: [SX + 1.1, 2.3, SZ + 5.3], target: [SX + 0.95, 1.3, SZ + 0.3] },
    viewPhone: { pos: [SX + 0.1, 3.0, SZ + 5.4], target: [SX + 0.1, 0.95, SZ + 0.3] },
    build(_x, p) {
      status = statusLine(p);
      prog = p.text('', 'mk-exp-note');
      lv = levelChoice(
        p,
        (l) => {
          stopDemo();
          level = l;
          drawBoard();
          reset();
        },
        level
      );
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', gap: '6px', flexWrap: 'wrap' });
      p.body.appendChild(row);
      demoBtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          stopDemo();
          reset();
        } else runDemo();
      });
      const rb = p.button(TEXT.ui.reset, () => {
        stopDemo();
        reset();
      });
      row.append(demoBtn, rb);
      p.text(TEXT.ui.tapHint, 'mk-exp-note');
      subHead(p, S.boardTitle);
      p.choices(S.countOpts, (i) => setCount(S.countVals[i]!), S.countVals.indexOf(count));
      barsDom = { d: p.meter(S.direct), v: p.meter(S.via) };
      addNote(p, 'calc');
      setCount(count);
      explodeSlider(p, ex, TEXT.ui.explode);
      panelPhotos(p, S.id);
      reset();
      stopPick = pickTap();
    },
    update(dt, t) {
      demo.update(dt);
      gt += dt;
      ex.update(dt);
      if (nextAt >= 0 && gt >= nextAt && cur < 0) callNext();
      for (const r of reqs) {
        if (r.state !== 'talk') continue;
        r.t -= dt;
        cordMats[r.cord]!.emissiveIntensity = 0.25 + 0.2 * Math.sin(t * 6);
        if (r.t <= 0) {
          r.state = 'ended';
          lampState[r.a] = 'end';
          lampState[r.b] = 'end';
          cordMats[r.cord]!.emissiveIntensity = 0;
          if (cur < 0 || reqs[cur]!.state === 'wait') say(S.ended(S.names[r.a]!, S.names[r.b]!));
        }
      }
      if (wrongCord >= 0) {
        wrongT -= dt;
        if (wrongT <= 0) {
          clearCord(wrongCord);
          wrongCord = -1;
        }
      }
      paintLamps(t);
    },
    exit() {
      demo.stop();
      stopPick?.();
      stopPick = null;
      ex.set(0, true);
      for (let i = 0; i < 4; i++) clearCord(i);
      lampState.fill('off');
      paintLamps(0);
      reqs = [];
      cur = -1;
      nextAt = -1;
      status = null;
      prog = null;
      barsDom = null;
      demoBtn = null;
      lv = null;
    }
  });

  addStation(c, { id: S.id, title: S.title, pos: [SX, SZ + 2.0], exp, reach: 3.0, bubbleY: 2.6, verb: S.verb });
  // 검증 훅(개발 때만): 구멍 누르기·상태 보기
  if (import.meta.env.DEV) (window as unknown as { __phoneSB?: { tap(j: number): void; state(): unknown } }).__phoneSB = { tap, state: () => ({ level, cur, reqs: reqs.map((r) => ({ ...r })), misses, finished }) };

  return {
    stations: 1,
    update() {},
    dispose() {
      demo.stop();
      stopPick?.();
      for (const m of cordMats) m.dispose();
    }
  };
}
