// steam-time 「철도와 시각」 — 둥근 받침 위 두 마을 역(서쪽 · 동쪽)과 둘을 잇는 철도(단순하게 그린 모형).
//   역마다 해시계(그림자)와 시계가 있고, 시계는 처음에 「역마다 해로 맞춘 시각」(동쪽일수록 앞서요: 경도 1도마다 4분)이다.
// 체험: 두 역 위치 손잡이 · 해가 지나가는 손잡이 · 「기차 보내기」(시간표 읽기) · 「표준 시각으로 맞추기」.
//   역마다 다른 시각 그대로 기차를 보내면 → 도착 시각이 시간표와 어긋나 헷갈린다(까닭 글). 표준 시각으로 맞춘 뒤 보내면 성공.
//   맞춘 뒤 「해가 뜨는 시각도 같아졌을까요?」(곳마다 그대로예요가 정답).
// 도 값·12:00/12:20 은 체험용 숫자. 시계 판은 다시 그리는 Board 2장, 그림자 2개·해·열차만 움직인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { FONT } from '../../../../../musk/kit/text';
import { type Ctx, type Part, TagBag, Exp, Board, ensureCss, el, resultLine, levelRow, infoInto, light, roundPlinth, ease, D_COLOR, GAS } from '../common';
import { TIME, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const X = TIME.exp;
const H = 0.75;
const STD_LON = 135; // 표준 시각의 기준 경도(체험용 계산)
const DEP_STD = 720; // 시간표의 출발 12:00
const TRAVEL_MIN = 20; // 시간표: 20분 걸려요
const RUN_SECS = 4.5;

const hhmm = (min: number): string => {
  const m = Math.round(((min % 1440) + 1440) % 1440);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

function drawClock(g: CanvasRenderingContext2D, w: number, h: number, min: number, color: string): void {
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(20,22,20,0.94)';
  g.beginPath();
  g.roundRect(0, 0, w, h, 22);
  g.fill();
  g.fillStyle = color;
  g.fillRect(0, 0, w, 10);
  const cx = w / 2;
  const cy = 118;
  const r = 92;
  g.fillStyle = '#f4efe2';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2a2a28';
  g.lineWidth = 5;
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineWidth = i % 3 === 0 ? 6 : 3;
    g.beginPath();
    g.moveTo(cx + Math.sin(a) * (r - 6), cy - Math.cos(a) * (r - 6));
    g.lineTo(cx + Math.sin(a) * (r - (i % 3 === 0 ? 20 : 13)), cy - Math.cos(a) * (r - (i % 3 === 0 ? 20 : 13)));
    g.stroke();
  }
  const mm = ((min % 1440) + 1440) % 1440;
  const hr = ((mm / 60) % 12) / 12;
  const mi = (mm % 60) / 60;
  g.lineCap = 'round';
  g.strokeStyle = '#1a1a18';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.sin(hr * Math.PI * 2) * r * 0.5, cy - Math.cos(hr * Math.PI * 2) * r * 0.5);
  g.stroke();
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.sin(mi * Math.PI * 2) * r * 0.78, cy - Math.cos(mi * Math.PI * 2) * r * 0.78);
  g.stroke();
  g.fillStyle = '#e8c15a';
  g.font = `900 56px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(hhmm(mm), cx, 244);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [x0, z0] = s.pos;
  roundPlinth(c, x0, z0, 1.35, H, true, M.glowD);
  const top = H;
  const xW = x0 - 0.66; // 서쪽 마을(보는 사람 왼쪽)
  const xE = x0 + 0.66; // 동쪽 마을(오른쪽)
  const zB = z0 - 0.5; // 역사 자리
  const zS = z0 + 0.5; // 해시계 자리

  // 철도
  const len = 2.0;
  for (const sg of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.014, 0.012), M.rail);
    r.position.set(x0, top + 0.033, z0 + sg * 0.05);
    c.statics.add(r);
  }
  for (let sx = x0 - len / 2 + 0.03; sx < x0 + len / 2; sx += 0.07) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.14), M.sleeper);
    sl.position.set(sx, top + 0.018, z0);
    c.statics.add(sl);
  }
  const ball = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.012, 0.17), M.stone);
  ball.position.set(x0, top + 0.006, z0);
  c.statics.add(ball);

  // 역사 + 해시계(정적)
  const clockBoards: Board[] = [];
  const clockSlot: { b: Board; x: number }[] = [];
  const mins = [0, 0];
  const lastShown = [-1, -1];
  const colors = ['#e07a52', '#4fb0d6'];
  [xW, xE].forEach((bx, i) => {
    const bld = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.26), M.brick);
    bld.position.set(bx, top + 0.23, zB);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.34), M.ironDark);
    roof.position.set(bx, top + 0.48, zB);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.01), M.woodDark);
    door.position.set(bx + 0.22, top + 0.065, zB + 0.131);
    c.statics.add(bld, roof, door);
    // 해시계 원판 + 눈금 + 막대
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.025, 28), M.stone);
    disc.position.set(bx, top + 0.0125, zS);
    c.statics.add(disc);
    const noon = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.19), M.brassDark);
    noon.position.set(bx, top + 0.027, zS - 0.095);
    c.statics.add(noon);
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const a = (k * 15 * Math.PI) / 180;
      const tk = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.04), M.brassDark);
      tk.position.set(bx + Math.sin(a) * 0.17, top + 0.027, zS - Math.cos(a) * 0.17);
      tk.rotation.y = a;
      c.statics.add(tk);
    }
    const gn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 8), M.brass);
    gn.position.set(bx, top + 0.08, zS);
    c.statics.add(gn);
    // 시계 판
    const b = new Board(256, 288, 0.26, 0.29, (g, w, h) => drawClock(g, w, h, mins[i]!, colors[i]!));
    b.mesh.position.set(bx - 0.04, top + 0.27, zB + 0.133);
    c.kit.root.add(b.mesh);
    clockBoards.push(b);
    clockSlot.push({ b, x: bx });
  });

  // 그림자 둘(움직임)
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x10110f, transparent: true, opacity: 0.7 });
  const shadows = [xW, xE].map(() => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.004, 0.02), shadowMat);
    c.kit.root.add(m);
    return m;
  });
  // 해(체험 속 하늘의 해)
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffc94a });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), sunMat);
  c.kit.root.add(sun);

  // 열차(작은 기관차 + 한 칸)
  const trainG = new THREE.Group();
  {
    const g = new THREE.Group();
    const add = (mat: THREE.Material, w: number, h: number, d: number, px: number, py: number, pz: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      g.add(m);
    };
    add(M.green, 0.22, 0.08, 0.09, 0.1, 0.095, 0);
    add(M.ironDark, 0.24, 0.025, 0.1, 0.1, 0.055, 0);
    add(M.green, 0.07, 0.1, 0.09, 0.18, 0.15, 0);
    add(M.ironDark, 0.03, 0.07, 0.03, 0.03, 0.15, 0);
    add(M.wood, 0.2, 0.08, 0.09, 0.4, 0.1, 0);
    add(M.red, 0.2, 0.012, 0.092, 0.4, 0.07, 0);
    add(M.ironDark, 0.22, 0.012, 0.1, 0.4, 0.145, 0);
    add(M.iron, 0.07, 0.012, 0.012, 0.27, 0.07, 0);
    for (const wx of [0.03, 0.1, 0.17, 0.33, 0.47]) {
      for (const sg of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 12), M.ironDark);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.03 + 0.0, sg * 0.05);
        g.add(w);
      }
    }
    mergeStatic(g);
    trainG.add(g);
  }
  trainG.position.set(xW, top + 0.033, z0);
  trainG.rotation.y = Math.PI; // 앞(굴뚝)이 동쪽(+x)을 보게
  c.kit.root.add(trainG);

  tags.add(TIME.title, [x0, top + 1.05, z0 - 0.1], { yaw: s.yaw, color: D_COLOR });
  tags.add(TIME.labels.west, [xW, top + 0.64, zB + 0.04], { yaw: s.yaw, color: D_COLOR });
  tags.add(TIME.labels.east, [xE, top + 0.64, zB + 0.04], { yaw: s.yaw, color: D_COLOR });
  light(c, [x0, 5.6, z0 + 2.0], [x0, top + 0.3, z0], { intensity: 170, angle: 0.38, lens: 'warm', color: GAS });

  // ── 상태 ──
  const st = {
    lonW: 126,
    lonE: 129,
    T: 720,
    std: false,
    run: -1, // 0 ~ 1 달리는 중
    runT0: 720,
    shown: 0, // 보낸 뒤 도착해서 결과를 알린 횟수
    demo: 0,
    demoT: 0,
    sunAsked: false
  };
  let easy = true;
  let inExp = false;
  let res: ReturnType<typeof resultLine> | null = null;
  let tipEl: HTMLElement | null = null;
  let tableEl: HTMLElement | null = null;
  let stdBtn: HTMLButtonElement | null = null;
  let sunBox: HTMLElement | null = null;
  let sendBtn: HTMLButtonElement | null = null;
  let sunSl: { set(v: number): void; input: HTMLInputElement } | null = null;
  let westSl: { set(v: number): void } | null = null;
  let eastSl: { set(v: number): void } | null = null;
  let modeLine: HTMLElement | null = null;

  const clockMin = (i: number, T: number): number => (st.std ? T : T + 4 * ((i === 0 ? st.lonW : st.lonE) - STD_LON));
  const depTime = (): number => (st.std ? DEP_STD : DEP_STD + 4 * (STD_LON - st.lonW));
  const paintMode = (): void => {
    if (stdBtn) stdBtn.textContent = st.std ? X.back : X.standard;
    if (modeLine) modeLine.textContent = st.std ? X.one : X.local;
    refreshTip();
  };
  const paintTable = (arrived: boolean): void => {
    if (!tableEl) return;
    tableEl.innerHTML = '';
    tableEl.appendChild(el('b', '', X.table));
    tableEl.appendChild(el('div', '', `${X.dep} ${hhmm(DEP_STD)} → ${X.arr} ${hhmm(DEP_STD + TRAVEL_MIN)}`));
    if (arrived) {
      const eastClock = clockMin(1, depTime() + TRAVEL_MIN);
      tableEl.appendChild(el('div', '', `${X.got} ${hhmm(eastClock)}`));
    }
  };
  const resetRun = (): void => {
    st.run = -1;
    res?.set('', '');
    if (sendBtn) sendBtn.disabled = false;
    paintTable(false);
    trainG.position.x = xW;
  };
  const setStd = (v: boolean): void => {
    st.std = v;
    resetRun();
    paintMode();
    if (v && !st.sunAsked) askSunrise();
  };
  const askSunrise = (): void => {
    if (!sunBox || st.demo > 0) return;
    st.sunAsked = true;
    sunBox.innerHTML = '';
    sunBox.appendChild(el('div', 'st-sec', X.sunrise));
    const row = el('div', 'st-grid2');
    X.sunriseChoices.forEach((t, i) => {
      const b = el('button', 'mk-btn', t);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (i === 1) res?.set('ok', X.okSunrise);
        else res?.set('bad', X.failSunrise);
      });
      row.appendChild(b);
    });
    sunBox.appendChild(row);
  };
  const send = (): void => {
    if (st.run >= 0) return;
    resetRun();
    st.T = depTime();
    sunSl?.set(st.T - 660);
    st.runT0 = st.T;
    st.run = 0;
    if (sendBtn) sendBtn.disabled = true;
  };
  const arrive = (): void => {
    st.run = -1;
    paintTable(true);
    if (sendBtn) sendBtn.disabled = false;
    if (st.std) res?.set('ok', X.success);
    else res?.set('bad', X.failLocal);
  };

  const refreshTip = (): void => {
    if (!tipEl) return;
    tipEl.style.display = easy ? '' : 'none';
    tipEl.textContent = easy ? (st.std ? X.perDeg : `${X.perDeg} · ${fill(X.gap, { 수: 4 * (st.lonE - st.lonW) })}`) : '';
  };

  const exp = new Exp({
    title: X.title,
    line: TIME.line,
    desc: TIME.desc,
    view: { pos: [x0, top + 1.15, z0 + 2.1], target: [x0, top + 0.2, z0 - 0.15] },
    orbit: [1.5, 5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      levelRow(p, X.easy, X.normal, (e) => {
        easy = e;
        if (tipEl) tipEl.style.display = e ? '' : 'none';
        refreshTip();
      });
      p.text(X.how);
      westSl = p.slider({
        label: X.west,
        min: 124,
        max: 130,
        step: 1,
        value: st.lonW,
        format: (v) => fill(X.deg, { 수: v }),
        onInput: (v) => {
          st.demo = 0;
          st.lonW = v;
          if (st.lonE <= v) {
            st.lonE = v + 1;
            eastSl?.set(st.lonE);
          }
          resetRun();
          refreshTip();
        }
      });
      eastSl = p.slider({
        label: X.east,
        min: 126,
        max: 132,
        step: 1,
        value: st.lonE,
        format: (v) => fill(X.deg, { 수: v }),
        onInput: (v) => {
          st.demo = 0;
          st.lonE = v;
          if (st.lonW >= v) {
            st.lonW = v - 1;
            westSl?.set(st.lonW);
          }
          resetRun();
          refreshTip();
        }
      });
      sunSl = p.slider({
        label: X.sun,
        min: 0,
        max: 180,
        step: 5,
        value: st.T - 660,
        format: (v) => hhmm(660 + v),
        onInput: (v) => {
          st.demo = 0;
          if (st.run < 0) st.T = 660 + v;
        }
      });
      modeLine = el('div', 'st-sec', X.local);
      p.body.appendChild(modeLine);
      tipEl = el('div', 'st-tip');
      p.body.appendChild(tipEl);
      tableEl = el('div', 'st-tip');
      tableEl.style.display = '';
      p.body.appendChild(tableEl);
      paintTable(false);
      const row = el('div', 'st-row');
      sendBtn = el('button', 'mk-btn mk-btn-primary', X.send);
      sendBtn.type = 'button';
      sendBtn.addEventListener('click', () => {
        st.demo = 0;
        send();
      });
      stdBtn = el('button', 'mk-btn', X.standard);
      stdBtn.type = 'button';
      stdBtn.addEventListener('click', () => {
        st.demo = 0;
        setStd(!st.std);
      });
      row.append(sendBtn, stdBtn);
      p.body.appendChild(row);
      sunBox = el('div');
      p.body.appendChild(sunBox);
      res = resultLine(p.body);
      const r2 = el('div', 'st-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        st.std = false;
        st.sunAsked = true;
        resetRun();
        paintMode();
        st.demo = 1;
        st.demoT = 0;
        res?.set('info', X.demoLine);
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        st.demo = 0;
        st.std = false;
        st.sunAsked = false;
        st.lonW = 126;
        st.lonE = 129;
        st.T = 720;
        westSl?.set(126);
        eastSl?.set(129);
        sunSl?.set(60);
        if (sunBox) sunBox.innerHTML = '';
        resetRun();
        paintMode();
        refreshTip();
      });
      r2.append(demo, again);
      p.body.appendChild(r2);
      p.body.appendChild(noteEl('exp'));
      p.body.appendChild(noteEl('simple'));
      inExp = true;
      st.std = false;
      st.sunAsked = false;
      paintMode();
      refreshTip();
    },
    after: (_x, p) => infoInto(p, STATIONS[TIME.id], D_COLOR),
    exit: () => {
      inExp = false;
      st.demo = 0;
      st.run = -1;
      st.std = false;
      st.sunAsked = false;
      st.lonW = 126;
      st.lonE = 129;
      res = null;
      tipEl = tableEl = stdBtn = sunBox = sendBtn = modeLine = null;
      sunSl = null;
      westSl = null;
      eastSl = null;
      trainG.position.x = xW;
    }
  });
  const station = STATIONS[TIME.id];
  c.kit.station({ id: TIME.id, title: TIME.title, pos: [x0, z0 + 1.75], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.15, experience: exp, desc: station.desc });

  return {
    update(dt, t) {
      const far = c.kit.camera.position.distanceTo(trainG.position) > 18;
      shadows.forEach((m) => (m.visible = !far));
      sun.visible = !far;
      // 걷는 동안에는 해가 천천히 지나간다
      if (!inExp) st.T = 660 + ((t * 6) % 180);
      if (st.run >= 0) {
        st.run += dt / RUN_SECS;
        const k = Math.min(1, st.run);
        st.T = st.runT0 + TRAVEL_MIN * k;
        trainG.position.x = xW + (xE - xW) * k;
        sunSl && (sunSl.input.value = String(Math.round(st.T - 660)));
        if (st.run >= 1) arrive();
      }
      if (st.demo > 0) {
        st.demoT += dt;
        if (st.demo === 1 && st.demoT > 0.8) {
          st.demo = 2;
          st.demoT = 0;
          send();
        } else if (st.demo === 2 && st.run < 0 && st.demoT > 3) {
          st.demo = 3;
          st.demoT = 0;
          setStd(true);
        } else if (st.demo === 3 && st.demoT > 1.2) {
          st.demo = 4;
          st.demoT = 0;
          send();
        } else if (st.demo === 4 && st.run < 0 && st.demoT > 2) st.demo = 0;
      }
      const T = st.T;
      // 시계
      for (let i = 0; i < 2; i++) {
        const m = Math.round(clockMin(i, T));
        if (m !== lastShown[i]) {
          lastShown[i] = m;
          mins[i] = m;
          clockBoards[i]!.redraw();
        }
      }
      // 그림자: 해시계가 읽는 때는 그 역의 해 시각
      [xW, xE].forEach((bx, i) => {
        const lmt = T + 4 * ((i === 0 ? st.lonW : st.lonE) - STD_LON);
        const ha = ((lmt - 720) * 0.25 * Math.PI) / 180;
        const dx = Math.sin(ha);
        const dz = -Math.cos(ha);
        const L = Math.min(0.26, 0.1 / Math.max(0.3, Math.cos(ha)));
        const sm = shadows[i]!;
        sm.scale.set(L, 1, 1);
        sm.position.set(bx + (dx * L) / 2, top + 0.03, zS + (dz * L) / 2);
        sm.rotation.y = -Math.atan2(dz, dx);
      });
      // 해: 두 역의 가운데 경도로 동쪽(오른쪽) → 서쪽(왼쪽)
      const lonMid = (st.lonW + st.lonE) / 2;
      const haMid = (((T + 4 * (lonMid - STD_LON)) - 720) * 0.25 * Math.PI) / 180;
      const sx = x0 - Math.sin(haMid) * 1.5;
      const sy = top + 0.95 + 0.35 * Math.cos(haMid);
      sun.position.x = ease(sun.position.x, sx, dt, 8);
      sun.position.y = ease(sun.position.y, sy, dt, 8);
      sun.position.z = z0 + 0.2;
    },
    dispose() {
      exp.exit();
    }
  };
}
