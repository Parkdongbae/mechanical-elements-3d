// parts-sensor 센서 — 1 빛 센서(왼쪽: 전지 – 빛 센서 – 전류계 한 바퀴), 2 적외선 센서 모듈(오른쪽: 세 줄로 제어 장치에 잇고, 불은 제어 장치가 켠다). 값 표 E2-026~029b.
// 눈금은 체험용: 저항값 비율 r = 1 − 0.92·밝기^0.8, 전류는 저항값에 반비례. 적외선은 거리 ≤ 0.2 + 0.7·감도 일 때 알아챈다.
// 실패: 저항값이 목표 밖(크다/작다) · 물체가 멂(쉬움) · 감도가 낮음(보통).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, boxG, cylG, fitView, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, rodG, schemBoard, wireG, D_COLOR } from '../common';
import { E_SENSOR as E, STATIONS, SYM } from '../data';
import { SLOTS } from '../zone';
import { LED_H, Led, RES_H, RES_PATH, WY, digitalMeter, fixedCells, fixedResistor, hostOf, moved, reversed } from '../gear';
import { HOT, INK, arrowHead, schem, text } from '../sym';

const ratio = (b: number): number => 1 - 0.92 * Math.pow(b, 0.8);
const reachOf = (s: number): number => 0.2 + 0.7 * s;

export function buildSensor(c: Ctx): Part {
  const t = STATIONS['parts-sensor'];
  const s = SLOTS['parts-sensor'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);

  // ── 1 빛 센서 회로 ──
  const BZ = -0.22;
  const FZ = 0.36;
  const CX = -0.62;
  const QX = -0.34;
  const AX = -0.76;
  f.S(boxG(0.52, 0.05, 0.12, CX, 0.025, BZ), M.black);
  fixedCells(c, f, 2, CX, 0.1, BZ);
  const meter = digitalMeter(c, h, AX, FZ);
  // 빛 센서: 둥근 판 위 구불구불한 띠
  f.S(mergeGeos([cylG(0.075, 0.075, 0.03, QX, 0.09, FZ, 26)]), M.cream);
  const snake: P3[] = [];
  for (let i = 0; i < 6; i++) {
    const x = QX - 0.045 + i * 0.018;
    const z = 0.045 - Math.abs(i - 2.5) * 0.007;
    snake.push([x, 0.123, FZ + (i % 2 ? z : -z)], [x, 0.123, FZ + (i % 2 ? -z : z)]);
  }
  f.S(wireG(snake, 0.004), M.red);
  f.S(mergeGeos([-1, 1].map((d) => wireG([[QX + d * 0.12, WY, FZ], [QX + d * 0.04, WY, FZ], [QX + d * 0.04, 0.1, FZ]], 0.007))), M.lead);
  f.S(mergeGeos([-1, 1].map((d) => cylG(0.018, 0.022, 0.062, QX + d * 0.12, 0, FZ, 12))), M.brass);
  const w1: P3[] = [[CX + 0.24, 0.1, BZ], [CX + 0.32, WY, BZ], [-0.12, WY, BZ], [-0.12, WY, FZ], [QX + 0.12, WY, FZ]];
  const w2: P3[] = [[QX - 0.12, WY, FZ], [AX + 0.14, WY, FZ]];
  const w3: P3[] = [[AX - 0.14, WY, FZ], [-1.06, WY, FZ], [-1.06, WY, BZ], [CX - 0.32, WY, BZ], [CX - 0.24, 0.1, BZ]];
  f.S(mergeGeos([w1, w2, w3].map((w) => wireG(w, 0.012))), M.wire);
  const loop = new Flow(c.beads, 34, [[CX + 0.23, 0.156, BZ], ...w1, [QX + 0.05, 0.13, FZ], [QX - 0.05, 0.13, FZ], ...w2, ...w3, [CX - 0.23, 0.156, BZ]], f.g.matrixWorld, 0.0135);
  // 주변의 빛: 갓등과 빛 기둥
  f.S(mergeGeos([cylG(0.05, 0.06, 0.015, QX, 0, 0.07, 18), rodG([QX, 0, 0.07], [QX, 0.52, 0.07], 0.01), rodG([QX, 0.52, 0.07], [QX, 0.5, FZ - 0.04], 0.01)]), M.steel);
  f.S(new THREE.CylinderGeometry(0.03, 0.09, 0.09, 20, 1, true).translate(QX, 0.47, FZ), M.dark);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false });
  const lampMesh = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 10).translate(QX, 0.445, FZ), glow);
  const cone = new THREE.MeshBasicMaterial({ color: 0xffd050, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  f.g.add(lampMesh, new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.3, 24, 1, true).translate(QX, 0.275, FZ), cone));
  f.label(t.labels.battery!, CX, 0.225, BZ);
  f.label(t.labels.meter!, AX, 0.27, FZ + 0.02);
  f.label(t.labels.ldr!, QX, 0.045, FZ + 0.14);
  f.label(t.labels.light!, QX - 0.02, 0.585, FZ - 0.02);

  // ── 2 적외선 센서 모듈 · 제어 장치 · 발광 다이오드 ──
  const TZ = 0.4;
  const X0 = 0.36;
  const TL = 0.7;
  f.S(boxG(0.84, 0.02, 0.15, 0.7, 0.01, TZ), M.grey);
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.13).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: c.bright ? 0xf09a7c : 0xb8583e, toneMapped: false }));
  band.position.set(0.29, 0.0225, TZ);
  f.g.add(band);
  // 센서 모듈(물체 쪽 +x 를 본다)
  f.S(mergeGeos([boxG(0.13, 0.016, 0.16, 0.2, 0.05, TZ - 0.01), boxG(0.016, 0.1, 0.16, 0.257, 0.1, TZ - 0.01)]), M.pcb);
  f.S(boxG(0.1, 0.042, 0.13, 0.2, 0.021, TZ - 0.01), M.dark);
  f.S(new THREE.SphereGeometry(0.022, 14, 10).translate(0.272, 0.11, TZ + 0.03), M.black);
  f.S(new THREE.SphereGeometry(0.022, 14, 10).translate(0.272, 0.11, TZ - 0.04), M.white);
  f.S(boxG(0.05, 0.03, 0.05, 0.19, 0.073, TZ + 0.03), M.blue);
  const knob = rigid([[cylG(0.018, 0.018, 0.014, 0, 0, 0, 14), M.brass], [boxG(0.005, 0.004, 0.03, 0, 0.016, 0), M.dark]]);
  knob.position.set(0.19, 0.088, TZ + 0.03);
  f.g.add(knob);
  const thing = rigid([[boxG(0.08, 0.13, 0.1, 0, 0.065, 0), M.wood], [boxG(0.082, 0.02, 0.102, 0, 0.1, 0), M.cream]]);
  thing.position.set(X0 + TL, 0.02, TZ);
  f.g.add(thing);
  // 제어 장치
  const KX = 0.42;
  const KZ = -0.06;
  f.S(boxG(0.34, 0.04, 0.26, KX, 0.02, KZ), M.blue);
  f.S(mergeGeos([boxG(0.12, 0.022, 0.07, KX, 0.05, KZ), boxG(0.04, 0.03, 0.05, KX - 0.12, 0.05, KZ - 0.05)]), M.black);
  fixedCells(c, f, 1, KX, 0.105, KZ - 0.2);
  f.S(boxG(0.3, 0.055, 0.12, KX, 0.0275, KZ - 0.2), M.black);
  const PZ = KZ + 0.11;
  const SZ = TZ - 0.09;
  const vcc: P3[] = [[KX - 0.09, WY, PZ], [KX - 0.09, WY, PZ + 0.05], [0.15, WY + 0.012, SZ - 0.05], [0.15, WY + 0.012, SZ]];
  const gnd: P3[] = [[KX, WY, PZ], [KX, WY, PZ + 0.07], [0.2, WY + 0.012, SZ - 0.03], [0.2, WY + 0.012, SZ]];
  const sig: P3[] = [[KX + 0.09, WY, PZ], [KX + 0.09, WY, PZ + 0.09], [0.25, WY + 0.012, SZ - 0.01], [0.25, WY + 0.012, SZ]];
  f.S(wireG(vcc, 0.008), M.red);
  f.S(wireG(gnd, 0.008), M.black);
  f.S(wireG(sig, 0.008), M.yellow);
  const inSensor: P3[] = [[0.15, 0.07, TZ]];
  const power = new Flow(c.beads, 12, [...vcc, ...inSensor, [0.2, 0.07, TZ], ...reversed(gnd), [KX - 0.04, 0.065, KZ]], f.g.matrixWorld, 0.0095);
  const signal = new Flow(c.beads, 12, [...reversed(sig), [KX + 0.04, 0.065, KZ], ...gnd, [0.22, 0.07, TZ]], f.g.matrixWorld, 0.0115);
  const LX = 0.84;
  const LZ = KZ - 0.1;
  const RZ = KZ + 0.1;
  const RK = 0.6;
  const led = new Led(c, f.g, LX, LZ);
  led.g.rotation.y = Math.PI;
  fixedResistor(c, f, LX, 0.02, RZ, RK);
  const a1: P3[] = [[KX + 0.15, WY, LZ], [LX - LED_H, WY, LZ]];
  const a2: P3[] = [[LX + LED_H, WY, LZ], [1.04, WY, LZ], [1.04, WY, RZ], [LX + RES_H * RK, WY, RZ]];
  const a3: P3[] = [[LX - RES_H * RK, WY, RZ], [KX + 0.15, WY, RZ]];
  f.S(mergeGeos([a1, a2, a3].map((w) => wireG(w, 0.01))), M.wire);
  const out = new Flow(c.beads, 22, [...a1, ...moved(Led.path(), LX, LZ, Math.PI), ...a2, ...moved(reversed(RES_PATH).map(([x, y, z]) => [x * RK, y * RK, z] as P3), LX, RZ, 0, 0.02), ...a3], f.g.matrixWorld, 0.0125);
  f.label(t.labels.ir!, 0.26, 0.05, TZ + 0.13);
  f.label(t.labels.thing!, 0.94, 0.05, TZ + 0.13);
  f.label(t.labels.ctrl!, KX - 0.02, 0.2, KZ - 0.14);

  const S = { stage: 0, done: [false, false], b: 0.5, step: 0, known: true, d: 0.95, sens: 0.5, read: false, det: false };
  const board = schemBoard(c, f, -0.48, 1.16, 0.58, (g, _W, H) => {
    if (S.stage === 0) {
      const r = ratio(S.b);
      schem(g, 80, 76, 560, H - 74, { top: [{ k: 'battery', n: 2, name: SYM.battery, a: 50 }], bottom: [{ k: 'box', name: SYM.meter, a: 58 }, { k: 'ldr', name: SYM.ldr, a: 58 }] }, { live: true, fs: 30, lw: 7, arrow: 0.08 / r });
      const gx = 630;
      const gw = 340;
      [
        [E.resBar, r, '#cf5f4a'],
        [E.curBar, 0.08 / r, '#e0861a']
      ].forEach(([name, v, col], i) => {
        const y = 140 + i * 190;
        text(g, name as string, gx, y - 38, 34, INK, 'left', gw);
        g.fillStyle = 'rgba(36,72,58,.14)';
        g.fillRect(gx, y, gw, 58);
        if (S.known) {
          g.fillStyle = col as string;
          g.fillRect(gx, y, gw * (v as number), 58);
        } else text(g, '?', gx + gw / 2, y + 30, 46, INK);
        g.strokeStyle = INK;
        g.lineWidth = 4;
        g.strokeRect(gx, y, gw, 58);
        if (i === 0)
          for (const k of [0.25, 0.75]) {
            g.beginPath();
            g.moveTo(gx + gw * k, y - 8);
            g.lineTo(gx + gw * k, y + 66);
            g.stroke();
          }
      });
      return;
    }
    const on = S.read && S.det;
    const box = (x: number, w: number, name: string, hot: boolean): void => {
      g.fillStyle = hot ? 'rgba(255,194,60,.5)' : '#ffffff';
      g.fillRect(x, 150, w, 190);
      g.strokeStyle = INK;
      g.lineWidth = 6;
      g.strokeRect(x, 150, w, 190);
      text(g, name, x + w / 2, 245, 36, INK, 'center', w - 18);
    };
    box(44, 220, t.book[1]!.sym![1]![1], on);
    box(500, 190, t.labels.ctrl!, on);
    box(820, 164, SYM.led, on);
    [
      [t.labels.vcc!, '#c8443a', 180],
      [t.labels.gnd!, '#17191c', 245],
      [t.labels.sig!, '#b98a10', 310]
    ].forEach(([n, col, y]) => {
      g.strokeStyle = col as string;
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(264, y as number);
      g.lineTo(500, y as number);
      g.stroke();
      text(g, n as string, 382, (y as number) - 22, 29, col as string);
    });
    text(g, on ? E.signal : E.noSignal, 382, 372, 34, on ? '#b0640c' : INK);
    if (on) {
      g.fillStyle = HOT;
      arrowHead(g, 385, 310, 0, 20);
    }
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(690, 245);
    g.lineTo(820, 245);
    g.stroke();
    if (on) {
      g.fillStyle = HOT;
      arrowHead(g, 758, 245, 0, 20);
      text(g, E.ledOn, 755, 205, 32, '#b0640c');
    }
  });
  photoStand(c, f, { lx: 0.6, lz: -0.6, width: 0.5 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.38 });

  const views = [f.view(1.95, 1.4, 0.36, -0.42), f.view(1.95, 1.35, 0.34, 0.34)];
  let host: HTMLElement | null = null;
  let stagePick: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let goal: HTMLElement | null = null;
  let slide: { set(v: number): void } | null = null;
  let bars: { set(k: number, text?: string, color?: string): void }[] = [];
  const finish = (l: StationLab, i: number): void => {
    if (!l.demoing) S.done[i] = true;
    l.s.paint?.(l);
  };
  const check = (l: StationLab): void => {
    if (S.step > 1) return;
    S.known = true;
    const r = ratio(S.b);
    if (S.step === 0) {
      if (r > 0.25) return l.fail(E.badDark, E.hintLight);
      S.step = 1;
      return l.info(E.step);
    }
    if (r < 0.75) return l.fail(E.badLight, E.hintLight);
    S.step = 2;
    l.win(E.ok[0]!, undefined, [], () => finish(l, 0));
  };
  const sense = (l: StationLab): void => {
    S.read = true;
    if (S.d <= reachOf(S.sens)) l.win(E.ok[1]!, E.why, E.whyBad, () => finish(l, 1));
    else l.fail(l.easy ? E.badFar : E.badSens, E.hintIr);
  };
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    goal = null;
    bars = [];
    const pct = (v: number): string => `${Math.round(v * 100)}`;
    const add = (label: string, ends: [string, string], value: number, on: (v: number) => void): void => {
      const sl = l.x!.panel.slider({
        label,
        min: 0,
        max: 1,
        step: 0.01,
        value,
        ends,
        format: pct,
        onInput: (v: number) => {
          l.touch();
          on(v);
        }
      });
      host!.appendChild(sl.el);
      slide = sl;
    };
    if (S.stage === 0) {
      goal = document.createElement('div');
      goal.className = 'pt-goal';
      host.appendChild(goal);
      add(E.light, E.lightEnds, S.b, (v) => {
        S.b = v;
        if (!l.easy) S.known = false;
      });
      bars = [l.bar(host, E.resBar), l.bar(host, E.curBar)];
      l.row(host, l.btn(E.check, 'check', () => check(l)));
    } else {
      if (l.easy) add(E.dist, E.distEnds, S.d, (v) => ((S.d = v), (S.read = false), l.kind() === 'bad' && l.say('', '')));
      else add(E.sens, E.sensEnds, S.sens, (v) => ((S.sens = v), (S.read = false), l.kind() === 'bad' && l.say('', '')));
      l.row(host, l.btn(E.sense, 'sense', () => sense(l)));
    }
  };
  const go = (l: StationLab, i: number, focus = true): void => {
    Object.assign(S, { stage: i, b: 0.5, step: 0, known: l.easy, d: l.easy ? 0.95 : 0.7, sens: l.easy ? 0.5 : 0.2, read: false });
    l.setHow(E.how[i]![l.easy ? 0 : 1]);
    l.say('', '');
    if (focus) l.x?.focus(fitView(views[i]!));
    render(l);
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: views[0]!,
    orbit: [1.0, 5],
    how: [E.how[0]![0], E.how[0]![1]],
    notes: [E.bench, 'simple'],
    ui(l, el) {
      stagePick = l.pick(el, '', E.stages, 'stage', (i) => go(l, i));
      host = document.createElement('div');
      el.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${E.stageDone}` : E.stages[i]!));
      if (goal) goal.textContent = E.goals[S.step] ?? '';
    },
    reset(l) {
      S.done = [false, false];
      go(l, 0, false);
      l.x?.focus(fitView(views[0]!));
    },
    demo(l) {
      const move = (at: number, to: number, set: (v: number) => void, from: number): void => {
        for (let i = 1; i <= 20; i++) l.after(at + i * 0.08, () => (set(from + ((to - from) * i) / 20), slide?.set(from + ((to - from) * i) / 20)));
      };
      move(0.5, 0.95, (v) => (S.b = v), 0.5);
      l.after(2.6, () => check(l));
      move(4.4, 0.05, (v) => (S.b = v), 0.95);
      l.after(6.6, () => check(l));
      l.after(9, () => go(l, 1));
      if (l.easy) move(10, 0.3, (v) => (S.d = v), 0.95);
      else move(10, 0.85, (v) => (S.sens = v), 0.2);
      l.after(12.2, () => sense(l));
      l.after(15.5, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { stage: 0, b: 0.7, known: true, d: 0.3, sens: 0.5, read: true });
    },
    closed() {
      host = goal = null;
      stagePick = null;
      slide = null;
      bars = [];
    },
    state: () => ({ stage: S.stage, step: S.step, done: S.done.map(Number).join(''), b: S.b, r: +ratio(S.b).toFixed(2), d: S.d, sens: S.sens, det: S.det, lit: S.read && S.det, beads: loop.running, outBeads: out.running })
  });
  lab.s.idle();
  register(c, f, lab, 1.2);
  const cold = new THREE.Color(0x5a5030);
  const warm = new THREE.Color(0xffe08a);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      const r = ratio(S.b);
      const cur = 0.08 / r;
      glow.color.copy(cold).lerp(warm, S.b);
      cone.opacity = S.b * 0.45;
      const wr = r <= 0.25 ? E.small : r >= 0.75 ? E.big : E.mid;
      const wi = r <= 0.25 ? E.big : r >= 0.75 ? E.small : E.mid;
      meter.set(S.known ? wi : '?');
      loop.run(dt, 0.03 + cur * 0.4);
      S.det = S.d <= reachOf(S.sens);
      const on = S.read && S.det;
      band.scale.x = X0 - 0.29 + reachOf(S.sens) * TL;
      thing.position.x = X0 + S.d * TL;
      knob.rotation.y = 2.2 - S.sens * 4.4;
      power.run(dt, 0.05);
      signal.run(dt, on ? 0.2 : 0);
      out.run(dt, on ? 0.2 : 0);
      led.set(on ? 0.55 : 0);
      bars[0]?.set(S.known ? r : 0, S.known ? wr : '?', 'rgba(207,95,74,.85)');
      bars[1]?.set(S.known ? cur : 0, S.known ? wi : '?', 'rgba(224,134,26,.85)');
      board.sync([S.stage, S.known, Math.round(S.b * 50), on].join());
    }
  };
}
