// smart-model 「스마트 팜 모형 만들기」 — 책상 위 작은 온실에 센서 셋과 장치 셋, 제어판. 조절할 것(온도 · 환기 · 수분)을 고르고 센서와 장치를 이어 켜 본다(FV-034, FV-035).
// 쉬움: 센서와 장치만 · 보통: 언제 켤지 규칙도. 실패: 센서 없음 · 장치 없음 · 맞지 않는 센서(온도 센서로 환기를 맞추는 것은 「그렇게도 한다」 로 되묻는다) · 맞지 않는 장치 · 규칙이 거꾸로.
// 그리기 호출: 유리 1 · 전선 2 · 신호 점 1 · 물·바람 점 1 · 팬 1 · 전구 1 · 등 1 · 모형 안 바닥 1 · 그림판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, el, paint as dye } from '../common';
import { EXP, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, type Seg, FlowDots, Lab, LampSet, addRow, backBoard, boardBg, boardBox, boardText, chainRow, mergeGeos, pBox, pCyl, pRod, pickSeg, stage } from '../kit';
import { tomatoG } from '../models';

const D = EXP.model;
const T = STATIONS['smart-model'];
const L = T.labels;
const HX = 0.32;
const HW = 0.52;
/** 센서 셋(온도 · 공기 습도 · 흙 수분)과 장치 셋(전구 · 팬 · 펌프)의 자리 */
const SEN: Pt[] = [[HX - 0.3, 0.36, 0.0], [HX - 0.1, 0.36, 0.0], [HX - 0.22, 0.12, 0.04]];
const DEV: Pt[] = [[HX + 0.1, 0.5, -0.2], [HX + HW - 0.02, 0.33, -0.2], [HX + 0.72, 0.1, 0.12]];
const PANEL: Pt = [-0.72, 0.06, 0.12];
/** 조절할 것마다 처음 잰 값(0~1, 0.4~0.6 이 알맞음) */
const FROM = [0.15, 0.86, 0.14];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stage(c, s, tags, T.title);
  const g: THREE.BufferGeometry[] = [];
  const FR = 0xf2f6f7;
  const [x0, x1, zb, zf] = [HX - HW, HX + HW, -0.42, 0.16];
  const zm = (zb + zf) / 2;
  // 나무 바닥 · 흙 · 뼈대
  g.push(pBox(0xb98a5a, HW * 2 + 0.06, 0.05, zf - zb + 0.06, HX, 0.025, zm), pBox(0x6b4a34, HW * 2 - 0.1, 0.03, 0.34, HX, 0.063, -0.12));
  for (const x of [x0, HX, x1]) {
    g.push(pRod(FR, [x, 0.05, zb], [x, 0.44, zb], 0.01), pRod(FR, [x, 0.05, zf], [x, 0.44, zf], 0.01), pRod(FR, [x, 0.44, zb], [x, 0.6, zm], 0.01), pRod(FR, [x, 0.6, zm], [x, 0.44, zf], 0.01));
  }
  for (const [y, z] of [[0.44, zb], [0.44, zf], [0.6, zm]] as const) g.push(pRod(FR, [x0, y, z], [x1, y, z], 0.01));
  for (const [x, z] of [[-0.36, -0.2], [-0.02, -0.22], [0.3, -0.18]] as const) g.push(...tomatoG(HX + x, 0.075, z, 0.28, x * 11));
  // 센서: 온도계 막대 · 구멍 난 상자 · 흙에 꽂은 두 갈래
  g.push(pRod(FR, [x0, 0.36, 0.0], [HX, 0.36, 0.0], 0.006));
  g.push(pBox(0x3b6fc0, 0.06, 0.09, 0.02, ...SEN[0]!), pCyl(0xe2574a, 0.008, 0.05, 'y', SEN[0]![0], 0.36, 0.013, 10));
  g.push(pBox(0xf8fbfb, 0.08, 0.08, 0.03, ...SEN[1]!), ...[-0.02, 0, 0.02].flatMap((a) => [-0.015, 0.012].map((b) => pBox(0x3a464b, 0.01, 0.01, 0.004, SEN[1]![0] + a, 0.36 + b, 0.016))));
  g.push(pBox(0x3fa35c, 0.06, 0.07, 0.012, SEN[2]![0], 0.14, SEN[2]![2]), pBox(0xd8b04a, 0.014, 0.08, 0.008, SEN[2]![0] - 0.018, 0.075, SEN[2]![2]), pBox(0xd8b04a, 0.014, 0.08, 0.008, SEN[2]![0] + 0.018, 0.075, SEN[2]![2]));
  // 장치: 전구 소켓 · 팬 테 · 물통과 펌프
  g.push(pRod(0x3a464b, [DEV[0]![0], 0.6, zm], [DEV[0]![0], 0.5, zm], 0.006), pCyl(0x3a464b, 0.022, 0.04, 'y', DEV[0]![0], 0.49, zm, 14));
  const ring = new THREE.TorusGeometry(0.095, 0.014, 8, 28);
  ring.rotateY(Math.PI / 2);
  ring.translate(x1, 0.3, -0.2);
  g.push(dye(ring, 0x3a464b),pBox(0x3a464b, 0.02, 0.03, 0.2, x1, 0.19, -0.2));
  g.push(pCyl(0x3a86d4, 0.075, 0.13, 'y', HX + 0.72, 0.065, 0.12, 24), pBox(0x3a464b, 0.07, 0.05, 0.05, HX + 0.72, 0.155, 0.12));
  // 물 관: 펌프 → 온실 안 화분 위
  const pipe: Pt[] = [[HX + 0.72, 0.18, 0.12], [HX + 0.72, 0.24, 0.12], [HX + 0.44, 0.24, 0.05], [HX + 0.3, 0.17, -0.06], [HX - 0.3, 0.17, -0.06]];
  for (let i = 1; i < pipe.length; i++) g.push(pRod(0x5ab0e0, pipe[i - 1]!, pipe[i]!, 0.008));
  // 제어판(쐐기 받침 위 판 + 칩 + 단자)
  g.push(pBox(0x2a7f56, 0.42, 0.02, 0.28, PANEL[0], 0.05, PANEL[2]), pBox(0x22303a, 0.12, 0.02, 0.1, PANEL[0], 0.07, PANEL[2]), pBox(0xd5dbe0, 0.07, 0.03, 0.06, PANEL[0] - 0.19, 0.075, PANEL[2] + 0.04));
  for (const k of [-1, 1]) g.push(pBox(0x22303a, 0.3, 0.022, 0.022, PANEL[0], 0.07, PANEL[2] + k * 0.115), pBox(0x9fb0b7, 0.03, 0.04, 0.03, PANEL[0] + k * 0.18, 0.02, PANEL[2] - 0.1), pBox(0x9fb0b7, 0.03, 0.04, 0.03, PANEL[0] + k * 0.18, 0.02, PANEL[2] + 0.1));
  // 전지: 두 가닥 전선으로 제어판에 이어져 닫힌 길이 된다
  g.push(pBox(0x3a464b, 0.13, 0.11, 0.2, -1.12, 0.055, 0.14), pBox(0xf0b81e, 0.132, 0.03, 0.202, -1.12, 0.08, 0.14));
  for (const [hex, z] of [[0xd23c3c, 0.19], [0x22262b, 0.11]] as const) g.push(pCyl(hex, 0.014, 0.022, 'y', -1.12, 0.12, z, 14), ...[[[-1.12, 0.128, z], [-1.02, 0.128, z]], [[-1.02, 0.128, z], [-0.93, 0.078, 0.15 + (z - 0.15) * 0.4]]].map(([a, b]) => pRod(hex, a as Pt, b as Pt, 0.007)));
  st.put(g, M.paint);
  st.tg(L.cell!, -1.1, 0.06, 0.32);
  st.tg(L.board!, PANEL[0], 0.06, 0.42);
  st.tg(L.st!, HX - 0.42, 0.06, 0.32);
  st.tg(L.sh!, HX - 0.02, 0.06, 0.32);
  st.tg(L.ss!, HX - 0.42, 0.06, 0.5);
  st.tg(L.lamp!, HX + 0.1, 0.68, 0.0);
  st.tg(L.fan!, HX + 0.7, 0.44, -0.1);
  st.tg(L.pump!, HX + 0.68, 0.06, 0.42);

  const glass = new THREE.Mesh(mergePlanes([[HW * 2, 0.39, HX, 0.245, zf + 0.002, 0], [HW * 2, 0.33, HX, 0.52, zm + 0.145, -Math.PI / 2 + 0.505]]), M.glass);
  st.g.add(glass);
  const heatM = new THREE.MeshBasicMaterial({ color: 0xa8c8e8, toneMapped: false });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.02, 0.38), heatM);
  back.position.set(HX, 0.25, zb + 0.004);
  st.g.add(back);
  const bulbM = new THREE.MeshBasicMaterial({ color: 0x8a9094, toneMapped: false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 18, 14), bulbM);
  bulb.position.set(DEV[0]![0], 0.435, zm);
  st.g.add(bulb);
  const fan = st.mesh([pCyl(0x3a464b, 0.02, 0.03, 'x', 0, 0, 0, 14), ...[0, 1, 2, 3].map((k) => {
    const b = pBox(0x5ab0e0, 0.005, 0.065, 0.045, 0, 0.045, 0);
    b.rotateX((k * Math.PI) / 2);
    return b;
  })], M.paint, x1, 0.3, -0.2);

  // ── 전선: 센서 → 제어판, 제어판 → 장치(고른 것만 보인다) ──
  const inP: Pt = [PANEL[0], 0.09, PANEL[2] - 0.115];
  const outP: Pt = [PANEL[0], 0.09, PANEL[2] + 0.115];
  const legIn = SEN.map((p, i): Pt[] => [p, [x0 - 0.05, p[1], 0.03 + i * 0.03], [x0 - 0.1, 0.06, 0.02], [PANEL[0], 0.06, PANEL[2] - 0.17], inP]);
  const legOut: Pt[][] = [
    [outP, [PANEL[0], 0.03, 0.3], [x0 - 0.06, 0.03, 0.24], [x0 - 0.06, 0.62, zm], [DEV[0]![0], 0.62, zm], [DEV[0]![0], 0.5, zm]],
    [outP, [PANEL[0], 0.03, 0.3], [x0 - 0.06, 0.03, 0.24], [x1 + 0.05, 0.03, 0.24], [x1 + 0.05, 0.03, -0.1], [x1 + 0.02, 0.2, -0.2]],
    [outP, [PANEL[0], 0.03, 0.3], [x0 - 0.06, 0.03, 0.24], [HX + 0.72, 0.03, 0.24], [HX + 0.72, 0.15, 0.15]]
  ];
  // 전선은 나가는 길과 돌아오는 길, 두 가닥을 나란히
  const back2 = (p: Pt): Pt => [p[0] + 0.014, p[1] + 0.014, p[2] - 0.014];
  const wireG = (p: Pt[], hex: number): THREE.BufferGeometry => mergeGeos(p.slice(1).flatMap((q, i) => [pRod(hex, p[i]!, q, 0.007), pRod(0x39464c, back2(p[i]!), back2(q), 0.007)]));
  const gIn = legIn.map((p) => wireG(p, 0x8b5cd6));
  const gOut = legOut.map((p) => wireG(p, 0xe07b2e));
  const wIn = new THREE.Mesh(gIn[0]!, M.paint);
  const wOut = new THREE.Mesh(gOut[0]!, M.paint);
  st.g.add(wIn, wOut);
  const flow = new FlowDots([legIn[0]!, legOut[0]!], 9, 0.015, M.signal, st.g, 0.5);
  const water = new FlowDots(
    [
      ...[-0.3, 0, 0.26].map((x): Pt[] => [[HX + x, 0.165, -0.06], [HX + x, 0.08, -0.08]]),
      [[HX - 0.2, 0.3, -0.2], [HX + 0.3, 0.32, -0.2], [HX + HW + 0.3, 0.32, -0.2]]
    ],
    4,
    0.01,
    M.drop,
    st.g,
    0.3
  );
  const lamps = new LampSet([[PANEL[0] - 0.12, 0.075, PANEL[2] + 0.02], [PANEL[0] + 0.12, 0.075, PANEL[2] + 0.02]], new THREE.SphereGeometry(0.014, 12, 8), st.g);

  let goal = 0;
  let sen = -1;
  let dev = -1;
  let rule = 0;
  let val = FROM[0]!;
  let done = [false, false, false];
  /** 0 멈춤 · 1 신호가 가는 중 · 2 장치가 일함 */
  let run = 0;
  /** 신호가 간 데까지(0 없음 · 1 제어판 · 2 장치) */
  let reach = 0;
  const board = backBoard(c, st, { pw: 720, ph: 420, w: 0.98, y: 0.95, x: -0.72, z: -0.62 }, (q, w, h) => {
    boardBg(q, w, h);
    boardText(q, D.meter, 34, 52, 40, '#9fdbe2');
    boardText(q, D.goals[goal]!, w - 34, 52, 46, '#ffd65a', 'right');
    const W = w - 68;
    boardBox(q, 34, 120, W, 80, 14, 'rgba(255,255,255,.13)');
    boardBox(q, 34 + W * 0.4, 120, W * 0.2, 80, 0, 'rgba(95,199,160,.75)');
    boardText(q, D.ok2, 34 + W / 2, 236, 36, '#8fe8c4', 'center');
    if (sen >= 0) boardBox(q, 34 + W * val - 8, 106, 16, 108, 8, '#ffffff');
    boardText(q, D.now[goal]!, w / 2, 340, 42, '#ffffff', 'center', w - 60);
  });

  let goalSeg: Seg | null = null;
  let senSeg: Seg | null = null;
  let devSeg: Seg | null = null;
  let ruleSeg: (Seg & { box: HTMLElement }) | null = null;
  let count: HTMLElement | null = null;
  let chain: ReturnType<typeof chainRow> | null = null;
  const sync = (): void => {
    goalSeg?.set(goal);
    senSeg?.set(sen);
    devSeg?.set(dev);
    ruleSeg?.set(rule);
    if (ruleSeg) ruleSeg.box.style.display = lab.easy ? 'none' : '';
    if (count) count.textContent = fill(D.count, { 수: done.filter(Boolean).length });
    wIn.visible = sen >= 0;
    wOut.visible = dev >= 0;
    if (sen >= 0) {
      wIn.geometry = gIn[sen]!;
      flow.setPath(0, legIn[sen]!);
    }
    if (dev >= 0) {
      wOut.geometry = gOut[dev]!;
      flow.setPath(1, legOut[dev]!);
    }
    board.redraw();
  };
  const halt = (): void => {
    lab.clear();
    run = reach = 0;
    val = FROM[goal]!;
    chain?.set(0);
  };
  const setGoal = (i: number): void => {
    goal = i;
    sen = dev = -1;
    rule = lab.easy ? D.rightRule[i]! : 1 - D.rightRule[i]!;
    halt();
    lab.res?.set('info', D.now[i]!);
    sync();
  };
  const go = (): void => {
    halt();
    const right = lab.easy || lab.demoing || rule === D.rightRule[goal];
    const fail = (t: string, n: number, kind: 'bad' | 'info' = 'bad'): void => {
      chain?.set(n, true);
      lab.res?.set(kind, t);
    };
    if (sen < 0) return fail(D.noSensor, 0);
    run = 1;
    reach = 1;
    if (sen !== goal) {
      const also = D.also[`${goal}-${sen}`];
      return also ? fail(also, 0, 'info') : fail(fill(D.badSensor[goal]!, { 센서: D.sensors[sen]! }), 0);
    }
    if (!right) return fail(D.badRule[goal]!, 1);
    if (dev < 0) return fail(D.noDevice, 2);
    reach = 2;
    if (dev !== goal) return fail(fill(D.badDevice[goal]!, { 장치: D.devices[dev]! }), 2);
    run = 2;
    chain?.set(3);
    lab.res?.set('info', D.now[goal]!);
  };
  const reached = (): void => {
    run = 0;
    reach = 0;
    if (!lab.on) return;
    const byDemo = lab.demoing;
    lab.demoing = false;
    if (!byDemo) done[goal] = true;
    const all = done.every(Boolean);
    lab.res?.set('ok', `${D.ok[goal]} ${all ? D.success : D.more}`);
    if (count) count.textContent = fill(D.count, { 수: done.filter(Boolean).length });
  };

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', UI.wires],
    view: { pos: st.W(0, 1.25, 2.7), target: st.W(0, 0.45, 0) },
    bubbleY: st.top + 1.5,
    controls: (p) => {
      goalSeg = pickSeg(p, D.goal, D.goals, 'goal', (i) => (lab.user(), setGoal(i)));
      const set = (f: () => void): void => {
        lab.user();
        f();
        halt();
        lab.res?.set('', '');
        sync();
      };
      senSeg = pickSeg(p, D.sensor, D.sensors, 'sen', (i) => set(() => (sen = i)), -1);
      devSeg = pickSeg(p, D.device, D.devices, 'dev', (i) => set(() => (dev = i)), -1);
      ruleSeg = pickSeg(p, D.rule, D.rules, 'rule', (i) => set(() => (rule = i)));
      addRow(p.body, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      chain = chainRow(p.body);
      count = el('p', 'fs-count');
      p.body.appendChild(count);
    },
    reset: () => {
      done = [false, false, false];
      goal = 0;
      sen = dev = -1;
      rule = lab.easy ? D.rightRule[0]! : 1 - D.rightRule[0]!;
      halt();
      sync();
    },
    demo: () => {
      lab.after(0.8, () => {
        goal = 2;
        val = FROM[2]!;
        rule = D.rightRule[2]!;
        sync();
      });
      lab.after(1.8, () => {
        sen = 2;
        sync();
      });
      lab.after(2.8, () => {
        dev = 2;
        sync();
      });
      lab.after(3.8, go);
    },
    exit: () => {
      goalSeg = senSeg = devSeg = null;
      ruleSeg = null;
      count = null;
      chain = null;
    }
  });
  sync();

  const COLD = new THREE.Color(0xa8c8e8);
  const FOG = new THREE.Color(0xc4ccc8);
  const OK = new THREE.Color(0xd8f0d0);
  const DRY = new THREE.Color(0xe6d8b8);
  const ON = new THREE.Color(0xffb84a);
  const OFF = new THREE.Color(0x8a9094);
  let auto = 0;
  let rest = 0;
  let tick = 0;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on && run === 0) {
        rest -= d;
        if (rest <= 0) {
          auto = (auto + 1) % 3;
          goal = sen = dev = auto;
          val = FROM[auto]!;
          run = reach = 2;
          rest = 2;
          sync();
        }
      }
      if (run === 2) {
        const to = 0.5;
        val += Math.sign(to - val) * d * 0.12;
        tick += d;
        if (tick > 0.08) {
          tick = 0;
          board.redraw();
        }
        if (Math.abs(val - to) < 0.02) {
          val = to;
          board.redraw();
          reached();
        }
      }
      // 이어 둔 장치는 신호가 닿은 때만 움직인다(맞지 않는 장치도 움직이기는 한다)
      const work = reach === 2 && dev >= 0 ? dev : -1;
      bulbM.color.lerp(work === 0 ? ON : OFF, Math.min(1, d * 8));
      if (work === 1) fan.rotation.x += d * 14;
      water.on[0] = water.on[1] = water.on[2] = work === 2;
      water.on[3] = work === 1;
      water.update(d);
      flow.on[0] = reach >= 1 && sen >= 0;
      flow.on[1] = reach >= 2 && dev >= 0;
      flow.update(d);
      lamps.set(0, reach >= 1 ? 1 : 0);
      lamps.set(1, reach >= 2 ? 1 : 0);
      const k = clamp01(Math.abs(val - 0.5) / 0.35);
      heatM.color.copy(OK).lerp(goal === 0 ? COLD : goal === 1 ? FOG : DRY, k);
    },
    dispose: () => {
      lab.dispose();
      for (const g of [...gIn, ...gOut]) g.dispose(); // 바꿔 끼우는 전선은 지금 달린 것 말고도 모두 버린다
    }
  };
}

/** 유리 여러 장을 한 기하로: [너비, 높이, x, y, z, x축 기울기] */
function mergePlanes(list: [number, number, number, number, number, number][]): THREE.BufferGeometry {
  return mergeGeos(
    list.map(([w, h, x, y, z, rx]) => {
      const p = new THREE.PlaneGeometry(w, h);
      p.rotateX(rx);
      p.translate(x, y, z);
      return p;
    })
  );
}
