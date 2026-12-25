// spark-faraday 돌게 하기와 전기 만들기 — 세 장치를 나란히: ① 전류가 흐르는 전선이 자석 둘레를 돈다 ② 쇠고리(흘리고 끊는 순간만 바늘이 움직임) ③ 자석과 코일.
// 실패: 자석 뺌 · 전류 없음 · 자석을 가만히 둠. 세 장치를 모두 하면 끝.
// ① 방향: 자석 위쪽이 엔극, 전선의 전류는 위에서 아래로 → 위에서 보아 +x 에서 +z 쪽으로 돈다(전류 × 자기장). 액체는 「전기가 통하는 액체」로만 적는다.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, frameOf, plinth, register, light, photoStand, batteryParts, boxG, cylG, helix, rodG, tubeG, wireG, mergeGeos, rigid, ease, B_COLOR } from '../common';
import { STATIONS, E_FARADAY as E } from '../data';
import { SLOTS } from '../zone';
import { Knife, NeedleMeter } from '../parts';

const AX = -1.0;
const RX = -0.12;
const CX = 0.86;
const TOP = 0.52;

export function buildFaraday(c: Ctx): Part {
  const t = STATIONS['spark-faraday'];
  const s = SLOTS['spark-faraday'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));

  // ── ① 도는 전선 ──
  f.S(cylG(0.17, 0.15, 0.09, AX, 0, 0.08, 32), M.cream);
  f.S(cylG(0.15, 0.15, 0.006, AX, 0.088, 0.08, 32), c.P.get('spark:liquid', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9fb3bd : 0x6d7d86, metalness: 0.5, roughness: 0.15 })));
  const mag1 = rigid([[cylG(0.026, 0.026, 0.12, 0, -0.12, 0, 16), M.blue], [cylG(0.026, 0.026, 0.12, 0, 0, 0, 16), M.red]]);
  f.g.add(mag1);
  const POST = AX - 0.27;
  f.S(mergeGeos([cylG(0.014, 0.018, TOP, POST, 0, 0.08), cylG(0.06, 0.07, 0.02, POST, 0, 0.08)]), M.wood);
  f.S(wireG([[POST, TOP, 0.08], [AX, TOP, 0.08], [AX, TOP - 0.03, 0.08]], 0.011), M.copper);
  const hang = new THREE.Group();
  hang.position.set(AX, TOP - 0.03, 0.08);
  const hr = 0.095;
  hang.add(new THREE.Mesh(mergeGeos([rodG([0, 0, 0], [hr, -(TOP - 0.03 - 0.085), 0], 0.008), new THREE.SphereGeometry(0.014, 12, 8)]), M.copper));
  f.g.add(hang);
  for (const [g, m] of batteryParts(M, 1, AX - 0.05, 0.05, -0.32, 0.24, 0.045)) f.S(g, m);
  // 전지(+ 가 오른쪽) → 뒤의 스위치 → 기둥 위 → 전선 → 액체 → 그릇 뒤 단자 → 전지(−)
  const KZ = -0.47;
  const knife1 = new Knife(c, f, AX, KZ, 0.16);
  const wa0: P3[] = [[AX + 0.07, 0.05, -0.32], [AX + 0.15, 0.04, -0.38], [AX + 0.15, 0.05, KZ], [AX + 0.09, 0.06, KZ]];
  const wa1: P3[] = [[AX - 0.09, 0.06, KZ], [POST - 0.02, 0.02, KZ + 0.03], [POST, 0.03, 0.05], [POST, TOP, 0.08]];
  const wa: P3[] = [...wa0, ...wa1];
  const wb: P3[] = [[AX, 0.03, -0.07], [AX - 0.02, 0.02, -0.16], [AX - 0.22, 0.02, -0.22], [AX - 0.22, 0.05, -0.32], [AX - 0.17, 0.05, -0.32]];
  f.S(mergeGeos([wa0, wa1, wb].map((w) => wireG(w, 0.009))), M.wire);

  // ── ② 쇠고리 ──
  const RY = 0.27;
  const RR = 0.13;
  f.S(new THREE.TorusGeometry(RR, 0.026, 14, 48).translate(RX, RY, 0.05), M.iron);
  f.S(boxG(0.12, 0.12, 0.08, RX, 0.06, 0.05), M.wood);
  const wind = (a0: number, a1: number, turns: number): P3[] => {
    const out: P3[] = [];
    const n = turns * 10;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const b = (i / 10) * Math.PI * 2;
      const rr = RR + Math.cos(b) * 0.036;
      out.push([RX + Math.cos(a) * rr, RY + Math.sin(a) * rr, 0.05 + Math.sin(b) * 0.036]);
    }
    return out;
  };
  const left = wind(Math.PI * 0.72, Math.PI * 1.28, 9);
  const right = wind(Math.PI * 0.28, -Math.PI * 0.28, 9);
  f.S(tubeG(left, 0.0065, 5), M.copper);
  f.S(tubeG(right, 0.0065, 5), M.copper);
  const RBX = RX - 0.42;
  const rb = batteryParts(M, 1, 0, 0, 0, 0.2, 0.042);
  for (const [g, m] of rb) f.S(g.rotateY(Math.PI / 2).translate(RBX, 0.05, 0.0), m);
  const knife = new Knife(c, f, RX - 0.24, 0.3, 0.14);
  // 전지(+ 가 뒤쪽) → 왼쪽 코일 위 → 코일 아래 → 스위치 → 전지(−, 앞쪽)
  const l0 = left[0]!;
  const l1 = left[left.length - 1]!;
  const wc: P3[] = [[RBX, 0.05, -0.1], [RBX, 0.05, -0.16], [RBX + 0.1, l0[1], -0.12], [l0[0] - 0.03, l0[1], 0.02], l0];
  const wd: P3[] = [l1, [l1[0] - 0.05, 0.04, 0.12], [RX - 0.1, 0.02, 0.22], [RX - 0.1, 0.05, 0.3], [RX - 0.17, 0.06, 0.3]];
  const we: P3[] = [[RX - 0.31, 0.06, 0.3], [RBX, 0.04, 0.3], [RBX, 0.05, 0.1]];
  f.S(mergeGeos([wc, wd, we].map((w) => wireG(w, 0.008))), M.wire);
  const m2 = new NeedleMeter(c, f, RX + 0.38, 0.14, 0.0);
  const r0 = right[0]!;
  const r1 = right[right.length - 1]!;
  const wf: P3[] = [r0, [r0[0] + 0.05, r0[1], 0.05], [RX + 0.28, 0.28, 0.0], [RX + 0.3, 0.25, 0]];
  const wg: P3[] = [[RX + 0.27, 0.05, 0.05], [RX + 0.2, 0.03, 0.05], r1];
  f.S(mergeGeos([wf, wg].map((w) => wireG(w, 0.008))), M.wire);

  // ── ③ 자석과 코일 ──
  const cy = 0.15;
  const cz = 0.16;
  f.S(tubeG(helix([CX - 0.1, cy, cz], [CX + 0.1, cy, cz], 0.07, 12, 14), 0.008, 5), M.copper);
  f.S(mergeGeos([boxG(0.02, 0.08, 0.12, CX - 0.08, 0.04, cz), boxG(0.02, 0.08, 0.12, CX + 0.08, 0.04, cz)]), M.wood);
  const m3 = new NeedleMeter(c, f, CX - 0.06, 0.14, -0.22);
  f.S(mergeGeos([wireG([[CX - 0.1, cy + 0.07, cz], [CX - 0.22, 0.03, 0.05], [CX - 0.19, 0.05, -0.2]], 0.008), wireG([[CX + 0.1, cy + 0.07, cz], [CX + 0.12, 0.03, 0.0], [CX + 0.07, 0.05, -0.2]], 0.008)]), M.wire);
  const mag3 = rigid([[boxG(0.15, 0.045, 0.045, -0.075, 0, 0), M.red], [boxG(0.15, 0.045, 0.045, 0.075, 0, 0), M.blue]]);
  f.g.add(mag3);

  f.label(t.labels.magnet!, AX + 0.0, 0.05, 0.27);
  f.label(t.labels.wire!, AX + 0.05, TOP + 0.08, 0.1);
  f.label(t.labels.ring!, RX, 0.5, 0.05);
  f.label(t.labels.meter!, RX + 0.38, 0.32, 0.03);
  f.label(t.labels.battery!, RBX - 0.02, 0.17, 0.06);
  f.label(t.labels.coil!, CX, 0.05, cz + 0.12);
  f.label(t.labels.magnet!, CX + 0.33, 0.27, cz);
  photoStand(c, f, { lx: 1.2, lz: -0.5, width: 0.32, y: 0.62 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.38 });

  const flowA = new Flow(c.beads, 22, [...wa, ...wb], f.g.matrixWorld, 0.0125);
  const flowB = new Flow(c.beads, 26, [...wc, ...left.filter((_, i) => i % 2 === 0), ...wd, ...we, [RBX, 0.09, 0]], f.g.matrixWorld, 0.0125);
  const S = { mode: 0, run: false, mag: true, ang: 0, spin: 0, magK: 1, ring: false, pulse: 0, pos: 0, to: 0, v3: 0, done: [false, false, false], busy: false };
  flowA.gap([AX - 0.08, 0.06, KZ], [AX + 0.08, 0.06, KZ], () => !S.run);
  flowB.gap([RX - 0.31, 0.06, 0.3], [RX - 0.17, 0.06, 0.3], () => !S.ring);
  const tick = (l: StationLab, i: number): void => {
    S.done[i] = true;
    if (S.done.every(Boolean)) l.after(l.demoing ? 0.6 : 1.6, () => l.win(E.ok, E.why, E.whyBad));
  };
  const runs = (l: StationLab): void => {
    if (S.run && S.mag) {
      l.after(0.9, () => {
        if (S.run && S.mag) {
          if (S.mode === 0) l.info(E.spin);
          tick(l, 0);
        }
      });
    } else if (S.run) l.fail(E.badNoMag);
    else l.fail(E.badNoCur);
  };
  const ring = (l: StationLab): void => {
    S.ring = !S.ring;
    S.pulse = S.ring ? 1 : -1;
    l.say('', '');
    l.after(0.9, () => {
      l.info(S.ring ? E.ringPulse : E.ringDone);
      if (!S.ring) tick(l, 1);
    });
  };
  const move = (l: StationLab, to: number): void => {
    if (Math.abs(S.to - to) < 0.01) return l.fail(E.badHold);
    S.to = to;
    l.say('', '');
    l.after(1.0, () => {
      l.info(to ? E.pushed : E.pulled);
      if (!to) tick(l, 2);
    });
  };
  let modes: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let box: HTMLElement | null = null;
  let shown = -1;
  let labels: (() => void) | null = null;
  const mode = (l: StationLab, m: number): void => {
    S.mode = m;
    if (!box || shown === m) return;
    shown = m;
    box.innerHTML = '';
    if (m === 0) {
      const a = l.btn('', 'run', () => {
        S.run = !S.run;
        if (S.run) runs(l);
        else l.info(E.spinStop);
      });
      const b = l.btn('', 'mag', () => {
        S.mag = !S.mag;
        runs(l);
      });
      l.row(box, a, b);
      labels = () => {
        a.textContent = S.run ? E.runOff : E.runOn;
        b.textContent = S.mag ? E.magOut : E.magIn;
      };
    } else if (m === 1) {
      const a = l.btn('', 'ring', () => ring(l));
      l.row(box, a);
      labels = () => (a.textContent = S.ring ? E.ringOff : E.ringOn);
    } else {
      l.row(box, l.btn(E.push, 'push', () => move(l, 1)), l.btn(E.hold, 'hold', () => { S.to = S.pos; l.fail(E.badHold); }), l.btn(E.pull, 'pull', () => move(l, 0)));
      labels = null;
    }
  };
  const lab = new StationLab(c, {
    t,
    color: B_COLOR,
    view: f.view(2.85, 1.2, 0.24, -0.02),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      modes = l.pick(host, '', E.modes, 'mode', (i) => {
        l.say('', '');
        mode(l, i);
      });
      box = document.createElement('div');
      host.appendChild(box);
      shown = -1;
    },
    paint() {
      modes?.set(S.mode);
      modes?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.modes[i]} · ${E.done}` : E.modes[i]!));
      labels?.();
    },
    reset(l) {
      Object.assign(S, { run: false, mag: l.easy, ring: false, pulse: 0, to: 0, done: [false, false, false] });
      mode(l, 0);
    },
    demo(l) {
      S.mag = true;
      l.after(0.6, () => { S.run = true; runs(l); });
      l.after(4.2, () => mode(l, 1));
      l.after(4.8, () => ring(l));
      l.after(7.4, () => ring(l));
      l.after(9.6, () => mode(l, 2));
      l.after(10.2, () => move(l, 1));
      l.after(12.8, () => move(l, 0));
      l.after(16, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { mode: 0, run: true, mag: true, ring: false, pulse: 0, to: 0 });
    },
    state: () => ({ mode: S.mode, run: S.run, mag: S.mag, ring: S.ring, to: S.to, done: S.done.join(), v3: +S.v3.toFixed(2) })
  });
  lab.s.idle();
  register(c, f, lab);
  let auto = 0;
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      if (!lab.isOpen()) {
        // 관람 중: 자석이 천천히 드나든다
        auto += dt;
        S.to = Math.floor(auto / 2.6) % 2;
      }
      S.spin = ease(S.spin, S.run && S.mag ? 2.4 : 0, dt, 4);
      S.ang += S.spin * dt;
      hang.rotation.y = -S.ang;
      S.magK = ease(S.magK, S.mag ? 1 : 0, dt, 6);
      const k = S.magK;
      mag1.position.set(AX + (1 - k) * 0.24, 0.13 + Math.sin(k * Math.PI) * 0.16 - (1 - k) * 0.103, 0.08 + (1 - k) * 0.2);
      mag1.rotation.x = (1 - k) * (Math.PI / 2);
      const ex = AX + Math.cos(S.ang) * hr;
      const ez = 0.08 + Math.sin(S.ang) * hr;
      flowA.setPath([...wa, [AX, TOP, 0.08], [ex, 0.09, ez], [AX, 0.05, -0.02], ...wb, [AX - 0.05, 0.097, -0.32]]);
      flowA.speed = S.run ? 0.32 : 0;
      flowA.update(dt);
      knife1.set(S.run);
      knife1.update(dt);
      knife.set(S.ring);
      knife.update(dt);
      flowB.speed = S.ring ? 0.32 : 0;
      flowB.update(dt);
      S.pulse *= Math.exp(-dt * 3.2);
      m2.value = S.pulse;
      m2.update(dt);
      const p0 = S.pos;
      S.pos += Math.max(-1, Math.min(1, (S.to - S.pos) * 6)) * dt * 1.5;
      S.v3 = dt > 0 ? (S.pos - p0) / dt / 1.6 : 0;
      mag3.position.set(CX + 0.34 - S.pos * 0.3, cy, cz);
      m3.value = S.v3;
      m3.update(dt);
    }
  };
}
