// signal-beacon-route 다섯 갈래 길과 남산(봉수 기둥 묶음 3/3 — 어디에 처음 썼나 · 그 뒤 어떻게 바뀌었나).
// 비스듬한 지도 탁자: 단순하게 줄인 한반도 윤곽 위에 다섯 갈래 길, 출발 지점 다섯, 남산 봉수대 다섯, 병조.
// 조작: 갈래마다 「…에서 불 올리기」 → 불이 길을 따라 남산의 제 봉수대로(남은 갈래 수), 다섯 모두 닿으면 병조에 알림.
// 안개 끼우기(한 갈래 가운데) → 그 갈래는 가운데서 끊김. 보통: 처음 닿은 갈래가 남산 몇 번째 봉수대에 닿았는지 묻기.
// 지도·길은 줄여 그린 것 — 꼬리표 「단순하게 줄였어요」+ 지도 아래 글.

import * as THREE from 'three';
import { type Ctx, type TagBag, Exp, Board, Demo, addStation, statusLine, light, woodPlinth, frontView, levelChoice, pickOn, A_COLOR, FIRE, type Status } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { FONT } from '../../../../../musk/kit/text';
import type { Part } from './index';
import type { ExpPanel } from '../../../../../musk/kit/ui';

const T = TEXT.beaconRoute;
const SLOT = SLOTS['signal-beacon-route']!;
const TOP = 0.86;
const PW = 900;
const PH = 1160;
const MW = 1.3; // 지도 판 너비(m)
const MH = (MW * PH) / PW;
const TILT = 0.62; // 판 기울기(눕힘에서 일으킨 각)

type P2 = [number, number];
// 0~1 좌표(오른쪽 x, 아래 y) — 단순하게 줄인 윤곽
const OUTLINE: P2[] = [
  [0.12, 0.3], [0.2, 0.24], [0.3, 0.18], [0.4, 0.13], [0.5, 0.1], [0.6, 0.07], [0.7, 0.05], [0.8, 0.03], [0.88, 0.05],
  [0.82, 0.13], [0.74, 0.2], [0.68, 0.28], [0.66, 0.35], [0.7, 0.44], [0.77, 0.55], [0.81, 0.67], [0.81, 0.78], [0.78, 0.87],
  [0.7, 0.9], [0.6, 0.92], [0.5, 0.93], [0.4, 0.93], [0.31, 0.9], [0.28, 0.83], [0.31, 0.75], [0.33, 0.67], [0.3, 0.6],
  [0.35, 0.54], [0.32, 0.49], [0.26, 0.44], [0.2, 0.39], [0.14, 0.34]
];
const NAMSAN: P2 = [0.43, 0.52];
const OFFICE: P2 = [0.5, 0.57];
const SLOT_OFF: P2[] = [
  [0.018, -0.028],
  [-0.004, -0.034],
  [-0.03, -0.012],
  [0.03, 0.01],
  [-0.01, 0.026]
];
const START: P2[] = [
  [0.86, 0.065],
  [0.42, 0.14],
  [0.15, 0.3],
  [0.77, 0.865],
  [0.44, 0.92]
];
const MID: P2[][] = [
  [[0.74, 0.21], [0.6, 0.36]],
  [[0.41, 0.28], [0.42, 0.42]],
  [[0.26, 0.38], [0.36, 0.46]],
  [[0.68, 0.71], [0.54, 0.6]],
  [[0.45, 0.78], [0.41, 0.63]]
];
const ROUTES: P2[][] = START.map((s, i) => [s, ...MID[i]!, [NAMSAN[0] + SLOT_OFF[i]![0], NAMSAN[1] + SLOT_OFF[i]![1]]]);

function lens(r: P2[]): number[] {
  const out = [0];
  for (let i = 1; i < r.length; i++) out.push(out[i - 1]! + Math.hypot(r[i]![0] - r[i - 1]![0], r[i]![1] - r[i - 1]![1]));
  return out;
}
const LENS = ROUTES.map(lens);
function at(i: number, k: number): P2 {
  const r = ROUTES[i]!;
  const L = LENS[i]!;
  const d = k * L[L.length - 1]!;
  for (let j = 1; j < r.length; j++) {
    if (d <= L[j]! || j === r.length - 1) {
      const u = Math.min(1, (d - L[j - 1]!) / Math.max(1e-6, L[j]! - L[j - 1]!));
      return [r[j - 1]![0] + (r[j]![0] - r[j - 1]![0]) * u, r[j - 1]![1] + (r[j]![1] - r[j - 1]![1]) * u];
    }
  }
  return r[r.length - 1]!;
}

interface MapState {
  prog: number[]; // −1 = 아직, 0~1
  fog: number; // −1 = 없음
  t: number;
}

function drawMap(g: CanvasRenderingContext2D, w: number, h: number, s: MapState, bright: boolean): void {
  const X = (p: P2): number => p[0] * w;
  const Y = (p: P2): number => p[1] * h;
  // 종이
  g.fillStyle = '#e4d2a8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,90,50,0.08)';
  for (let i = 0; i < 260; i++) g.fillRect((i * 97) % w, (i * 151) % h, 3, 3);
  // 바다 결
  g.strokeStyle = 'rgba(70,110,140,0.25)';
  g.lineWidth = 2;
  for (let y = 40; y < h; y += 46) {
    g.beginPath();
    for (let x = 0; x <= w; x += 20) g.lineTo(x, y + Math.sin(x / 40 + y) * 4);
    g.stroke();
  }
  // 땅
  g.beginPath();
  OUTLINE.forEach((p, i) => (i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))));
  g.closePath();
  g.fillStyle = '#c9b07a';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#6a4a2a';
  g.stroke();
  // 길(점선)
  ROUTES.forEach((r, i) => {
    g.setLineDash([16, 12]);
    g.lineWidth = 6;
    g.strokeStyle = s.fog === i ? 'rgba(90,90,100,0.55)' : 'rgba(150,70,30,0.75)';
    g.beginPath();
    r.forEach((p, j) => (j ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))));
    g.stroke();
    g.setLineDash([]);
    // 지나온 길(불빛)
    const k = s.prog[i]!;
    if (k > 0) {
      g.lineWidth = 10;
      g.strokeStyle = '#ff7a1a';
      g.beginPath();
      const n = 40;
      for (let q = 0; q <= n; q++) {
        const pp = at(i, (k * q) / n);
        if (q) g.lineTo(X(pp), Y(pp));
        else g.moveTo(X(pp), Y(pp));
      }
      g.stroke();
      if (k < 1) {
        const p = at(i, k);
        const fl = 18 + 5 * Math.sin(s.t * 12 + i);
        const gr = g.createRadialGradient(X(p), Y(p), 0, X(p), Y(p), fl * 2);
        gr.addColorStop(0, 'rgba(255,230,120,1)');
        gr.addColorStop(0.4, 'rgba(255,120,30,0.9)');
        gr.addColorStop(1, 'rgba(255,120,30,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(X(p), Y(p), fl * 2, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  // 안개(갈래 가운데)
  if (s.fog >= 0) {
    const p = at(s.fog, 0.5);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = 'rgba(245,245,245,0.75)';
      g.beginPath();
      g.arc(X(p) + Math.cos(k * 1.1) * 26, Y(p) + Math.sin(k * 1.7) * 16, 30, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#44505c';
    g.font = `800 28px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(TEXT.ui.fog, X(p), Y(p) + 10);
  }
  // 출발 지점
  g.textBaseline = 'middle';
  START.forEach((p, i) => {
    g.fillStyle = s.prog[i]! >= 0 ? '#ff7a1a' : '#8a3a1a';
    g.beginPath();
    g.arc(X(p), Y(p), 14, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#3a2010';
    g.stroke();
    const st = T.starts[i]!;
    g.font = `800 30px ${FONT}`;
    const left = p[0] > 0.6 || i === 4;
    g.textAlign = left ? 'right' : 'left';
    const tx = X(p) + (left ? -22 : 22);
    const ty = Y(p) + (i === 3 ? -40 : i === 4 ? -46 : -4);
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(239,226,194,0.95)';
    g.strokeText(st.name, tx, ty);
    g.fillStyle = '#2a1a0e';
    g.fillText(st.name, tx, ty);
    g.font = `700 22px ${FONT}`;
    g.strokeText(st.where, tx, ty + 28);
    g.fillStyle = '#5a4030';
    g.fillText(st.where, tx, ty + 28);
  });
  // 남산 봉수대 다섯
  SLOT_OFF.forEach((o, i) => {
    const p: P2 = [NAMSAN[0] + o[0], NAMSAN[1] + o[1]];
    const lit = s.prog[i]! >= 1;
    g.fillStyle = lit ? '#ff7a1a' : '#6a5a48';
    g.beginPath();
    g.arc(X(p), Y(p), 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.font = `800 15px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(String(i + 1), X(p), Y(p) + 1);
  });
  g.textAlign = 'right';
  g.font = `800 30px ${FONT}`;
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(239,226,194,0.95)';
  g.strokeText(T.namsan, X(NAMSAN) - 60, Y(NAMSAN) - 4);
  g.fillStyle = '#2a1a0e';
  g.fillText(T.namsan, X(NAMSAN) - 60, Y(NAMSAN) - 4);
  // 병조
  const all = s.prog.every((k) => k >= 1);
  g.fillStyle = all ? '#c9a24a' : '#7a6a58';
  g.fillRect(X(OFFICE) - 18, Y(OFFICE) - 12, 36, 24);
  g.textAlign = 'left';
  g.font = `800 28px ${FONT}`;
  g.strokeText(T.office, X(OFFICE) + 26, Y(OFFICE) + 2);
  g.fillStyle = '#2a1a0e';
  g.fillText(T.office, X(OFFICE) + 26, Y(OFFICE) + 2);
  // 아래 글(줄여 그림)
  g.textAlign = 'center';
  g.font = `700 26px ${FONT}`;
  g.fillStyle = '#5a4030';
  g.fillText(T.mapNote, w / 2, h - 30);
  void bright;
}

export function buildBeaconRoute(c: Ctx, tags: TagBag): Part {
  const [X, Z] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, X, Z, 0.95, 0.75, TOP, yaw);
  const s: MapState = { prog: [-1, -1, -1, -1, -1], fog: -1, t: 0 };
  const board = new Board(PW, PH, MW, MH, (g, w, h) => drawMap(g, w, h, s, c.bright), c.bright ? 0.06 : 0.3);
  // 조명에 하얗게 바래지 않도록 빛을 받지 않는 재질로(그린 색 그대로)
  (board.mesh.material as THREE.Material).dispose();
  board.mesh.material = new THREE.MeshBasicMaterial({ map: board.tex, color: c.bright ? 0xe8e0d0 : 0xb8aa98 });
  // 탁자 위 비스듬한 판: 뒤 모서리를 들어 올림(보는 사람 = +z 쪽)
  const holder = new THREE.Group();
  holder.position.set(X, TOP + 0.05, Z);
  holder.rotation.y = yaw;
  c.kit.root.add(holder);
  board.mesh.rotation.x = -Math.PI / 2 + TILT;
  board.mesh.position.set(0, Math.sin(TILT) * MH * 0.5, -Math.cos(TILT) * MH * 0.5 + 0.5);
  holder.add(board.mesh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(MW + 0.08, MH + 0.08, 0.04), c.M.woodDark);
  back.rotation.x = board.mesh.rotation.x;
  back.position.copy(board.mesh.position).add(new THREE.Vector3(0, -Math.cos(TILT) * 0.025, -Math.sin(TILT) * 0.025));
  holder.add(back);
  tags.add(T.title, [X - Math.sin(yaw) * 0.6, TOP + 1.75, Z - Math.cos(yaw) * 0.6], { yaw, color: A_COLOR });
  light(c, [X, 4.2, Z + 2.0], [X, TOP + 0.5, Z], { intensity: 60, angle: 0.45, color: 0xfff0d8 });

  let lv: 0 | 1 = 0;
  let st: Status | null = null;
  let open = false;
  let asked = false;
  let askHost: HTMLElement | null = null;
  let fogPicking = false;
  let doneSaid = false;
  const sendBtns: HTMLButtonElement[] = [];
  const cut = [false, false, false, false, false];
  let lastNow = 0;
  let panel: ExpPanel | null = null;
  let lastDraw = 0;
  let dirty = false;
  let fogBtn: HTMLButtonElement | null = null;
  let demoBtn: HTMLButtonElement | null = null;
  let unpick: (() => void) | null = null;
  const demo = new Demo();
  const stopDemo = (): void => {
    demo.stop();
    if (demoBtn) demoBtn.textContent = TEXT.ui.demo;
  };

  const reset = (): void => {
    s.prog = [-1, -1, -1, -1, -1];
    s.fog = -1;
    asked = false;
    doneSaid = false;
    fogPicking = false;
    if (askHost) askHost.innerHTML = '';
    if (fogBtn) fogBtn.textContent = T.fogBtn;
    sendBtns.forEach((b, i) => (b.textContent = T.sendFrom(T.starts[i]!.name)));
    board.redraw();
  };
  const left = (): number => s.prog.filter((k) => k < 0).length;

  const send = (i: number): void => {
    if (fogPicking) {
      s.fog = i;
      fogPicking = false;
      if (fogBtn) fogBtn.textContent = T.fogOff;
      st?.set(T.pickHint, 'info');
      board.redraw();
      return;
    }
    if (s.prog[i]! >= 0) return;
    s.prog[i] = 0;
    st?.set(`${T.sendFrom(T.starts[i]!.name)} · ${T.countLeft(left())}`, 'info');
  };

  const ask = (i: number): void => {
    if (!askHost || asked || !panel) return;
    asked = true;
    askHost.innerHTML = '';
    const h = document.createElement('div');
    h.textContent = T.askTitle;
    Object.assign(h.style, { font: `800 14px ${FONT}`, margin: '8px 0 4px' });
    askHost.appendChild(h);
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', gap: '6px', flexWrap: 'wrap' });
    for (let k = 0; k < 5; k++) {
      const b = panel!.button(`${k + 1}`, () => st?.set(k === i ? T.askRight : T.askWrong, k === i ? 'ok' : 'bad'));
      b.style.minWidth = '44px';
      row.appendChild(b);
    }
    askHost.appendChild(row);
  };

  const exp = new Exp({
    title: T.title,
    line: T.line,
    desc: T.desc,
    view: frontView(X, TOP + 0.55, Z, yaw, 2.2, 1.0),
    build(_x, p) {
      open = true;
      panel = p;
      levelChoice(p, (l) => {
        lv = l;
        reset();
        st?.set(T.pickHint, 'info');
      }, lv);
      sendBtns.length = 0;
      // 지도의 출발 지점을 눌러도 불을 올린다(판의 uv → 가장 가까운 출발 지점)
      unpick?.();
      unpick = pickOn(c, [board.mesh], (hit) => {
        if (!hit.uv) return;
        const u = hit.uv.x;
        const v = 1 - hit.uv.y;
        let best = -1;
        let bd = 0.07;
        START.forEach((q, i) => {
          const d = Math.hypot(q[0] - u, q[1] - v);
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        if (best >= 0) {
          stopDemo();
          send(best);
        }
      });
      const row = document.createElement('div');
      Object.assign(row.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      T.starts.forEach((sp, i) => {
        const b = p.button(T.sendFrom(sp.name), () => {
          stopDemo();
          send(i);
        });
        row.appendChild(b);
        sendBtns.push(b);
      });
      p.body.appendChild(row);
      const row2 = document.createElement('div');
      Object.assign(row2.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' });
      fogBtn = p.button(T.fogBtn, () => {
        if (s.fog >= 0 || fogPicking) {
          s.fog = -1;
          fogPicking = false;
          if (fogBtn) fogBtn.textContent = T.fogBtn;
          board.redraw();
          st?.set(T.pickHint, 'info');
        } else {
          fogPicking = true;
          if (fogBtn) fogBtn.textContent = T.fogOff;
          st?.set(T.fogPick, 'info');
        }
      });
      row2.appendChild(fogBtn);
      demoBtn = p.button(TEXT.ui.demo, () => {
        if (demo.running) {
          stopDemo();
          return;
        }
        // 시범: 의주에서 남산까지 → 안개 낀 갈래(동래 응봉)에서 끊김
        reset();
        demo.start([
          { at: 0, run: () => (send(2), st?.set(T.demoSteps[0]!, 'info')) },
          {
            at: 3.6,
            run: () => {
              s.fog = 3;
              if (fogBtn) fogBtn.textContent = T.fogOff;
              send(3);
              st?.set(T.demoSteps[1]!, 'info');
              board.redraw();
            }
          },
          { at: 6.4, run: () => (st?.set(`${T.bad} ${TEXT.ui.demoEnd}`, 'bad'), demoBtn && (demoBtn.textContent = TEXT.ui.demo)) }
        ]);
        demoBtn!.textContent = TEXT.ui.demoStop;
      });
      row2.appendChild(demoBtn);
      row2.appendChild(p.button(TEXT.ui.reset, () => {
        stopDemo();
        reset();
        st?.set(T.pickHint, 'info');
      }));
      p.body.appendChild(row2);
      st = statusLine(p);
      st.set(T.pickHint, 'info');
      askHost = document.createElement('div');
      p.body.appendChild(askHost);
    },
    six: T.six,
    sixStart: 'use',
    notes: ['simple', T.mapNote],
    more: T.more,
    update(dt0, t) {
      s.t = t;
      demo.update(dt0);
      // 그리기가 무거워 프레임이 느려도 같은 빠르기로 가도록 실제 시계로 잰다
      const now = performance.now();
      const dt = Math.min(0.25, (now - (lastNow || now)) / 1000);
      lastNow = now;
      let moving = false;
      for (let i = 0; i < 5; i++) {
        const k = s.prog[i]!;
        if (k < 0 || k >= 1) continue;
        const stop = s.fog === i && k <= 0.5 ? 0.5 : 1;
        if (k >= stop) {
          if (!cut[i]) {
            cut[i] = true;
            st?.set(T.bad, 'bad');
          }
          continue;
        }
        cut[i] = false;
        moving = true;
        s.prog[i] = Math.min(stop, k + dt * 0.4);
        if (s.prog[i]! >= 1) {
          st?.set(`${lv === 1 && !asked ? T.arrivedPlain(T.starts[i]!.name) : T.arrived(T.starts[i]!.name, i)} ${T.countLeft(left())}`, 'ok');
          if (lv === 1) ask(i);
        }
      }
      if (!doneSaid && s.prog.every((k) => k >= 1)) {
        doneSaid = true;
        st?.set(T.ok, 'ok');
      }
      if ((moving || s.fog >= 0) && now - lastDraw > 70) {
        lastDraw = now;
        board.redraw();
      } else if (!moving && dirty) board.redraw();
      dirty = moving;
    },
    exit() {
      open = false;
      lastNow = 0;
      reset();
      st = null;
      askHost = null;
      fogBtn = null;
      panel = null;
      stopDemo();
      demoBtn = null;
      unpick?.();
      unpick = null;
    }
  });
  addStation(c, { id: T.id, title: T.title, pos: [X, Z + 0.4], exp, reach: 3.0, bubbleY: 2.4 });
  void open;
  void FIRE;

  return { stations: 1, update() {} };
}
