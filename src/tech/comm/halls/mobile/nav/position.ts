// ★ mobile-position 위성 거리로 내 자리 찾기(하늘에서 길 찾기 구역의 주인공 체험).
// 받침 위: 비스듬한 지도 탁자(그림판 — 위성 넷의 발밑 표시와 거리 원, 내 자리 점), 천장에서 매단 지피에스 위성 모형 넷
// (켜면 위성 → 바로 아래 = 거리 원의 가운데에 옅은 선, 자리를 찾으면 위성 → 내 수신기로 신호 선과 내려가는 점),
// 지도 위 수신기 모형(학생이 지도를 누른 자리로 옮겨 감). 신호는 위성에서 수신기 쪽으로만 간다(수신기가 계산).
// 평면 지도로 단순하게 그린 모형이에요 — 실제 거리는 공 껍질 모양이라 자리를 잡는 데 위성 3개, 시계를 바로잡는 데 1개가 더 필요해요(값 표 V3-114).
// 쉬움: 위성 1개 → 원 위 어디든, 2개 → 두 점, 3개 → 한 점. 보통: 수신기 시계가 틀리면 모든 원이 같은 만큼 커져서
// 세 원이 한 점에서 만나지 않음 → 넷째 위성을 켜고 「시계 바로잡기」 → 원이 함께 줄어 다시 한 점에서 만남.
// 지도의 거리 숫자(칸)는 체험용 숫자예요.

import * as THREE from 'three';
import {
  type Ctx,
  type TagBag,
  type Part,
  type Status,
  Exp,
  addStation,
  statusLine,
  light,
  boxPlinth,
  Board,
  levelChoice,
  Demo,
  addNote,
  pickOn,
  hangPhoto,
  panelPhotos,
  testHook,
  tableWedge,
  localToWorld,
  rod,
  C_COLOR,
  SIGNAL,
  OK_COLOR,
  BAD_COLOR
} from '../common';
import { TEXT } from '../data';
import { SLOTS, ROOM_H } from '../zone';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { emissive } from '../../../../../musk/kit/mats';

const S = TEXT.position;
const SLOT = SLOTS['mobile-position']!;
/** 지도 크기(칸) */
const MW = 16;
const MH = 11;
/** 내 진짜 자리(칸) — 학생에게는 보이지 않음 */
const P: [number, number] = [9.3, 5.2];
/** 위성 넷의 발밑 자리(칸) */
const SATS: [number, number][] = [
  [3.0, 8.6],
  [13.6, 9.0],
  [5.6, 1.5],
  [14.4, 2.2]
];
const COLS = ['#ff8a3d', '#4fb3ff', '#c07cff', '#3fcf8e'];
const COLN = [0xff8a3d, 0x4fb3ff, 0xc07cff, 0x3fcf8e];
/** 맞았다고 보는 어긋남(칸) */
const TOL = 0.5;
const BIAS_MAX = 2.4;
/** 지도 탁자 그림판 크기(m)와 기울기 */
const BW = 1.9;
const BH = (BW * MH) / MW;
const TILT = 0.4;
const TABLE_Y = 1.13;

const dist = (a: [number, number], b: [number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const R0 = SATS.map((s) => dist(s, P));

export function buildPosition(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  const G = new THREE.Group();
  G.position.set(X, 0, Z);
  G.rotation.y = yaw;
  k.root.add(G);
  boxPlinth(c, X, Z, 1.05, 0.62, 0.86, yaw);

  // ── 상태 ──
  const on = [false, false, false, false];
  let bias = 0; // 수신기 시계의 틀림(체험용, 칸)
  let fixing = false;
  let fixedOnce = false;
  let me: [number, number] | null = null;
  let level: 0 | 1 = 0;
  let worst = -1;
  let solved = false;
  const nOn = (): number => on.filter(Boolean).length;
  const radius = (i: number): number => R0[i]! + bias;

  // ── 지도 그림판(비스듬한 탁자 윗면) ──
  const PW = 1100;
  const PH = Math.round((PW * MH) / MW);
  const toPx = (m: [number, number]): [number, number] => [(m[0] / MW) * PW, (1 - m[1] / MH) * PH];
  const board = new Board(PW, PH, BW, BH, (g, w, h) => paint(g, w, h), c.bright ? 0.45 : 0.7);
  function paint(g: CanvasRenderingContext2D, w: number, h: number): void {
    // 바탕: 옅은 땅 지도(들·강·길은 단순한 그림)
    g.fillStyle = c.bright ? '#eef0e4' : '#1c2a26';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = c.bright ? 'rgba(80,140,200,0.55)' : 'rgba(120,180,230,0.5)';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(0, h * 0.72);
    g.bezierCurveTo(w * 0.3, h * 0.55, w * 0.5, h * 0.95, w, h * 0.7);
    g.stroke();
    g.strokeStyle = c.bright ? 'rgba(150,130,100,0.5)' : 'rgba(200,190,160,0.35)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(w * 0.1, 0);
    g.lineTo(w * 0.45, h);
    g.moveTo(0, h * 0.3);
    g.lineTo(w, h * 0.42);
    g.stroke();
    // 칸 격자
    g.strokeStyle = c.bright ? 'rgba(40,60,70,0.14)' : 'rgba(200,230,240,0.12)';
    g.lineWidth = 2;
    for (let i = 1; i < MW; i++) {
      g.beginPath();
      g.moveTo((i / MW) * w, 0);
      g.lineTo((i / MW) * w, h);
      g.stroke();
    }
    for (let j = 1; j < MH; j++) {
      g.beginPath();
      g.moveTo(0, (j / MH) * h);
      g.lineTo(w, (j / MH) * h);
      g.stroke();
    }
    g.strokeStyle = css(C_COLOR);
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    // 거리 원
    const pxPerU = w / MW;
    SATS.forEach((s, i) => {
      const [sx, sy] = toPx(s);
      // 위성 발밑 표시(번호)
      g.fillStyle = COLS[i]!;
      g.globalAlpha = on[i] ? 1 : 0.35;
      g.beginPath();
      g.arc(sx, sy, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0b1020';
      g.font = `900 24px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), sx, sy + 1);
      g.globalAlpha = 1;
      if (!on[i]) return;
      g.strokeStyle = i === worst ? css(BAD_COLOR) : COLS[i]!;
      g.lineWidth = i === worst ? 9 : 6;
      g.beginPath();
      g.arc(sx, sy, radius(i) * pxPerU, 0, Math.PI * 2);
      g.stroke();
    });
    // 위성 둘만 켰을 때: 두 원이 만나는 두 점
    const idx = on.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
    if (idx.length === 2) {
      for (const q of meet(idx[0]!, idx[1]!)) {
        const [qx, qy] = toPx(q);
        g.strokeStyle = c.bright ? '#1a2a3a' : '#ffffff';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(qx, qy, 14, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // 내 자리
    if (me) {
      const [mx, my] = toPx(me);
      g.fillStyle = solved ? css(OK_COLOR) : c.bright ? '#1a2a3a' : '#ffffff';
      g.beginPath();
      g.arc(mx, my, 12, 0, Math.PI * 2);
      g.fill();
      g.font = `900 26px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'bottom';
      g.fillText(S.me, mx + 14, my - 8);
    }
    // 위 띠: 제목 + 거리(체험용 숫자)
    g.fillStyle = c.bright ? 'rgba(255,255,255,0.86)' : 'rgba(10,18,30,0.8)';
    roundRect(g, 14, 14, w - 28, 62, 12);
    g.fill();
    g.fillStyle = c.bright ? '#14202c' : '#eef4ff';
    g.font = `900 30px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(S.boardTitle, 32, 45);
    g.font = `800 22px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(S.formula, w - 30, 45, w * 0.5);
  }

  /** 켠 두 원이 만나는 점(없으면 빈 배열) */
  function meet(i: number, j: number): [number, number][] {
    const a = SATS[i]!;
    const b = SATS[j]!;
    const r1 = radius(i);
    const r2 = radius(j);
    const d = dist(a, b);
    if (d > r1 + r2 || d < Math.abs(r1 - r2) || d === 0) return [];
    const l = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const hh = Math.sqrt(Math.max(0, r1 * r1 - l * l));
    const ux = (b[0] - a[0]) / d;
    const uy = (b[1] - a[1]) / d;
    const mx = a[0] + ux * l;
    const my = a[1] + uy * l;
    return [
      [mx - uy * hh, my + ux * hh],
      [mx + uy * hh, my - ux * hh]
    ];
  }

  // 탁자(정적): 비스듬한 윗판 틀 + 다리는 받침이 대신함
  const table = new THREE.Group();
  table.position.set(0, TABLE_Y, 0.05);
  table.rotation.x = -Math.PI / 2 + TILT;
  G.add(table);
  board.mesh.position.z = 0.026;
  table.add(board.mesh);
  const frameM = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.08, BH + 0.08, 0.04), c.M.frame);
  frameM.position.set(...localToWorld(X, Z, yaw, 0, TABLE_Y, 0.05));
  frameM.rotation.set(-Math.PI / 2 + TILT, 0, 0, 'YXZ');
  frameM.rotation.y = yaw;
  c.statics.add(frameM);
  // 탁자를 받치는 쐐기(받침 윗면 → 비스듬한 판 뒤쪽)
  tableWedge(c, X, Z, yaw, TABLE_Y, TILT, BW, BH, 0.05, 0.86);

  /** 지도 칸 좌표 → G 지역 좌표(지도 윗면 위) */
  const mapToLocal = (m: [number, number], lift = 0): THREE.Vector3 => {
    const v = new THREE.Vector3((m[0] / MW - 0.5) * BW, (m[1] / MH - 0.5) * BH, 0.026 + lift);
    v.applyEuler(table.rotation);
    return v.add(table.position);
  };

  // ── 지피에스 위성 모형 넷(천장에서 매닮) + 신호 선 ──
  const satGeoBody = new THREE.BoxGeometry(0.16, 0.2, 0.16);
  const satGeoWing = new THREE.BoxGeometry(0.62, 0.008, 0.18);
  const satPos: THREE.Vector3[] = [];
  const glowMats = COLN.map((col, i) => c.P.get(`mo:gpsGlow${i}`, () => emissive(col, c.bright ? 1.6 : 2.6)));
  const offMat = c.P.get('mo:gpsOff', () => new THREE.MeshStandardMaterial({ color: 0x55606c, roughness: 0.5 }));
  const lamps: THREE.Mesh[] = [];
  SATS.forEach((s, i) => {
    const base = mapToLocal(s);
    const p = new THREE.Vector3(base.x * 1.15, 2.05 + (i % 2) * 0.3, base.z * 0.9 - 0.35);
    satPos.push(p);
    const w = localToWorld(X, Z, yaw, p.x, p.y, p.z);
    const body = new THREE.Mesh(satGeoBody, c.M.foil);
    body.position.set(...w);
    body.rotation.y = yaw + 0.4 * (i - 1.5);
    const wing = new THREE.Mesh(satGeoWing, c.M.solar);
    wing.position.set(...w);
    wing.rotation.y = body.rotation.y;
    c.statics.add(body, wing);
    c.statics.add(rod([w[0], w[1] + 0.1, w[2]], [w[0], ROOM_H - 0.05, w[2]], 0.004, c.M.alu, 4));
    // 켜짐 등(위성 아래 작은 공 — 켜면 그 위성 색)
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), offMat);
    lamp.position.set(p.x, p.y - 0.15, p.z);
    G.add(lamp);
    lamps.push(lamp);
  });
  // 선 여덟 개: 앞 넷 = 위성 → 바로 아래(거리 원의 가운데, 가는 선), 뒤 넷 = 자리를 찾은 뒤 위성 → 내 수신기(신호가 오는 길)
  const segGeo = new THREE.BufferGeometry();
  segGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 2 * 3), 3));
  segGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(8 * 2 * 3), 3));
  const segs = new THREE.LineSegments(segGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
  segs.frustumCulled = false;
  G.add(segs);
  // 신호 점(자리를 찾은 뒤 위성 → 수신기로 내려가는 점 넷 — 한 번에 그림)
  const pulses = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 10, 8), c.M.signal, 4);
  pulses.frustumCulled = false;
  pulses.visible = false;
  G.add(pulses);
  let pulseT = 0;

  // ── 수신기 모형(지도 위 내 자리) ──
  const recv = new THREE.Group();
  const rb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.025), c.M.rubber);
  rb.position.z = 0.02;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.07), c.P.get('mo:recvScr', () => emissive(SIGNAL, c.bright ? 1.4 : 2.4)));
  scr.position.set(0, 0.01, 0.0335);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 6), c.M.rubber);
  ant.position.set(0.025, 0.075, 0.02);
  recv.add(rb, scr, ant);
  recv.visible = false;
  board.mesh.add(recv);

  const redraw = (): void => {
    // 신호 선: 켠 위성 → 발밑
    const pa = segGeo.attributes.position as THREE.BufferAttribute;
    const ca = segGeo.attributes.color as THREE.BufferAttribute;
    const col = new THREE.Color();
    const rx = me && solved ? mapToLocal(me, 0.06) : null;
    SATS.forEach((s, i) => {
      const a = satPos[i]!;
      const b = on[i] ? mapToLocal(s, 0.01) : a;
      pa.setXYZ(i * 2, a.x, a.y - 0.15, a.z);
      pa.setXYZ(i * 2 + 1, b.x, b.y, b.z);
      // 가운데 표시 선은 옅게(신호가 가는 길이 아님)
      col.set(COLN[i]!).multiplyScalar(0.55);
      ca.setXYZ(i * 2, col.r, col.g, col.b);
      ca.setXYZ(i * 2 + 1, col.r, col.g, col.b);
      const r = rx && on[i] ? rx : a;
      pa.setXYZ(8 + i * 2, a.x, a.y - 0.15, a.z);
      pa.setXYZ(8 + i * 2 + 1, r.x, r.y, r.z);
      col.set(COLN[i]!);
      ca.setXYZ(8 + i * 2, col.r, col.g, col.b);
      ca.setXYZ(8 + i * 2 + 1, col.r, col.g, col.b);
      lamps[i]!.material = on[i] ? glowMats[i]! : offMat;
    });
    pulses.visible = !!rx;
    pa.needsUpdate = true;
    ca.needsUpdate = true;
    if (me) {
      recv.visible = true;
      recv.position.set((me[0] / MW - 0.5) * BW, (me[1] / MH - 0.5) * BH, 0);
    } else recv.visible = false;
    board.redraw();
  };
  redraw();

  // ── 판정 ──
  let status: Status | null = null;
  let distEl: HTMLElement | null = null;
  let satBtns: HTMLButtonElement[] = [];
  let biasRow: HTMLElement | null = null;
  let biasUi: { set(v: number): void } | null = null;
  let fixBtn: HTMLButtonElement | null = null;
  let levelUi: { set(i: number): void } | null = null;
  let demoBtn: HTMLButtonElement | null = null;
  const demo = new Demo();
  const countMsg = (): string => [S.none, S.one, S.two, S.three, S.four][nOn()]!;
  const paintDist = (): void => {
    if (!distEl) return;
    const rows = SATS.map((_s, i) => (on[i] ? S.distRow(i + 1, radius(i).toFixed(1)) : '')).filter(Boolean);
    distEl.textContent = rows.length ? rows.join(' · ') : '';
    satBtns.forEach((b, i) => {
      b.textContent = `${S.sat(i + 1)} ${on[i] ? S.on : S.off}`;
      b.classList.toggle('is-on', on[i]!);
      b.style.borderColor = on[i] ? COLS[i]! : '';
    });
  };
  const judge = (): void => {
    worst = -1;
    solved = false;
    const n = nOn();
    if (!me) {
      status?.set(n ? `${countMsg()} ${S.placeHint}` : S.hint);
      return;
    }
    if (n < 3) {
      status?.set(n === 0 ? S.hint : `${countMsg()} ${S.needMore}`, 'bad');
      return;
    }
    if (bias > 0.05) {
      status?.set(S.clockBad, 'bad');
      return;
    }
    let we = 0;
    SATS.forEach((s, i) => {
      if (!on[i]) return;
      const e = Math.abs(dist(me!, s) - radius(i));
      if (e > we) {
        we = e;
        worst = i;
      }
    });
    if (we <= TOL) {
      worst = -1;
      solved = true;
      status?.set(`${S.ok} ${S.signal}`, 'ok');
    } else status?.set(`${S.sat(worst + 1)}: ${S.off1}`, 'bad');
  };
  const update = (): void => {
    paintDist();
    judge();
    redraw();
  };
  const toggle = (i: number, v?: boolean): void => {
    on[i] = v ?? !on[i];
    update();
    if (!me) status?.set(nOn() >= 3 && bias > 0.05 ? S.clockBad : `${countMsg()}${nOn() ? ' ' + S.placeHint : ''}`, nOn() >= 3 && bias > 0.05 ? 'bad' : 'info');
  };
  const place = (m: [number, number]): void => {
    me = [Math.max(0, Math.min(MW, m[0])), Math.max(0, Math.min(MH, m[1]))];
    update();
  };
  const setBias = (v: number, fromUi = false): void => {
    bias = v;
    if (!fromUi) biasUi?.set(v);
    update();
    if (bias > 0.05 && nOn() >= 3 && !me) status?.set(S.clockBad, 'bad');
  };
  const fix = (): void => {
    if (!on[3] || nOn() < 4) {
      status?.set(S.fixNeed4, 'bad');
      return;
    }
    if (bias <= 0.05) {
      status?.set(S.four);
      return;
    }
    fixing = true;
    status?.set(S.fixing);
  };
  const setLevel = (lv: 0 | 1): void => {
    level = lv;
    if (biasRow) biasRow.style.display = lv === 1 ? '' : 'none';
    if (lv === 0) setBias(0);
    else status?.set(S.normalNote);
  };
  const reset = (): void => {
    on.fill(false);
    me = null;
    bias = 0;
    fixing = false;
    biasUi?.set(0);
    update();
    status?.set(S.hint);
  };
  const startDemo = (): void => {
    reset();
    levelUi?.set(0);
    setLevel(0);
    demo.start([
      { at: 0.6, run: () => toggle(0, true) },
      { at: 2.8, run: () => toggle(1, true) },
      { at: 5.0, run: () => toggle(2, true) },
      { at: 7.0, run: () => place([P[0], P[1]]) },
      { at: 9.6, run: () => (levelUi?.set(1), setLevel(1)) },
      { at: 10.2, run: () => setBias(1.6) },
      { at: 12.6, run: () => toggle(3, true) },
      { at: 14.4, run: () => fix() },
      { at: 18.2, run: () => status?.set(TEXT.ui.demoEnd, 'ok') }
    ]);
    if (demoBtn) demoBtn.textContent = TEXT.ui.demoStop;
  };
  const stopDemo = (): void => {
    demo.stop();
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };

  let unpick: (() => void) | null = null;
  const exp = new Exp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    notes: [S.flatNote, 'exp'],
    more: S.more,
    view: { pos: [X + 0.5, 3.2, Z - 3.1], target: [X + 0.5, 1.35, Z + 0.1] },
    viewPhone: { pos: [X, 4.0, Z - 5.6], target: [X, 1.25, Z + 0.2] },
    build(_x, p) {
      status = statusLine(p);
      levelUi = levelChoice(p, (lv) => {
        stopDemo();
        setLevel(lv);
      }, level);
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(row);
      satBtns = SATS.map((_s, i) => {
        const b = p.button(S.sat(i + 1), () => {
          stopDemo();
          toggle(i);
        });
        row.appendChild(b);
        return b;
      });
      distEl = p.text('', 'mk-exp-note');
      biasRow = document.createElement('div');
      p.body.appendChild(biasRow);
      const bs = p.slider({ label: S.clockErr, min: 0, max: BIAS_MAX, step: 0.1, value: bias, format: (v) => (v < 0.05 ? S.clockEnds[0] : `${S.clockEnds[1]} ${v.toFixed(1)}칸`), ends: S.clockEnds, onInput: (v) => {
        stopDemo();
        fixing = false;
        setBias(v, true);
      } });
      biasUi = bs;
      biasRow.appendChild(bs.el);
      fixBtn = p.button(S.fix, () => {
        stopDemo();
        fix();
      }, true);
      biasRow.appendChild(fixBtn);
      biasRow.style.display = level === 1 ? '' : 'none';
      const row2 = document.createElement('div');
      Object.assign(row2.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      p.body.appendChild(row2);
      demoBtn = p.button(TEXT.ui.demo, () => (demo.running ? stopDemo() : startDemo()));
      row2.append(demoBtn, p.button(TEXT.ui.reset, () => {
        stopDemo();
        reset();
      }));
      addNote(p, 'exp');
      panelPhotos(p, S.id);
      paintDist();
      status.set(S.hint);
      unpick = pickOn(c, [board.mesh], (hit) => {
        if (!hit.uv) return;
        stopDemo();
        place([hit.uv.x * MW, hit.uv.y * MH]);
      });
    },
    update(dt) {
      demo.update(dt);
      if (!demo.running && demoBtn && demoBtn.textContent === TEXT.ui.demoStop) demoBtn.textContent = TEXT.ui.demo;
      if (fixing) {
        bias = Math.max(0, bias - dt * 1.4);
        biasUi?.set(Math.round(bias * 10) / 10);
        paintDist();
        redraw();
        if (bias <= 0) {
          fixing = false;
          fixedOnce = true;
          update();
          if (!solved) status?.set(S.fixed + ' ' + S.placeHint, 'ok');
          else status?.set(`${S.fixed} ${S.ok} ${S.signal}`, 'ok');
        }
      }
    },
    exit() {
      stopDemo();
      unpick?.();
      unpick = null;
      status = null;
      distEl = null;
      satBtns = [];
      biasRow = null;
      biasUi = null;
      fixBtn = null;
      levelUi = null;
      demoBtn = null;
    }
  });
  void fixBtn;
  void fixedOnce;
  addStation(c, { id: S.id, title: S.title, pos: [X, Z - 1.9], exp, reach: 3.0, bubbleY: 2.4 });

  // 이름표(정적)
  tags.add(S.tags.map, localToWorld(X, Z, yaw, 0, TABLE_Y + 0.62, -0.5), { yaw, color: C_COLOR });
  tags.add(S.tags.sat, localToWorld(X, Z, yaw, satPos[1]!.x, satPos[1]!.y + 0.22, satPos[1]!.z), { yaw, color: C_COLOR });
  tags.add(S.tags.line, localToWorld(X, Z, yaw, satPos[0]!.x + 0.12, satPos[0]!.y - 0.5, satPos[0]!.z + 0.1), { yaw, color: SIGNAL });
  light(c, [X, ROOM_H - 0.4, Z - 2.8], [X, TABLE_Y, Z], { intensity: 190, angle: 0.5, lens: 'cool', color: 0xe6f6ff });
  hangPhoto(c, S.id, [X + 2.1, 1.75, 11.86], Math.PI, 0.95);

  testHook(S.id, {
    one: () => {
      stopDemo();
      reset();
      toggle(0, true);
    },
    two: () => {
      stopDemo();
      toggle(1, true);
    },
    three: () => {
      stopDemo();
      toggle(2, true);
    },
    wrong: () => {
      stopDemo();
      place([4.5, 4.2]);
    },
    right: () => {
      stopDemo();
      place([P[0], P[1]]);
    },
    clock: () => {
      stopDemo();
      levelUi?.set(1);
      setLevel(1);
      setBias(1.6);
    },
    four: () => {
      stopDemo();
      toggle(3, true);
    },
    fix: () => {
      stopDemo();
      fix();
    },
    demo: () => startDemo()
  });

  const pm = new THREE.Matrix4();
  const pv = new THREE.Vector3();
  return {
    stations: 1,
    update(dt) {
      if (!pulses.visible || !me) return;
      pulseT = (pulseT + dt * 0.7) % 1;
      const rx = mapToLocal(me, 0.06);
      SATS.forEach((_s, i) => {
        const a = satPos[i]!;
        if (!on[i]) pm.makeScale(0.0001, 0.0001, 0.0001);
        else {
          pv.set(a.x, a.y - 0.15, a.z).lerp(rx, (pulseT + i * 0.23) % 1);
          pm.makeTranslation(pv.x, pv.y, pv.z);
        }
        pulses.setMatrixAt(i, pm);
      });
      pulses.instanceMatrix.needsUpdate = true;
    }
  };
}
