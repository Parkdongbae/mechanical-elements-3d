// semi-tube 진공관 — 1 한쪽 흐름(이극관: 판이 + 일 때만 전류, 교류 → 한 방향), 2 격자로 다스리기(작은 신호 → 큰 판 전류). 값 표 E1-043~049.
// 전류의 방향 알갱이는 쓰지 않는다: 파란 알갱이 = 유리관 속 전자, 전선은 전류가 흐르는 동안만 빛난다(전자와 전류의 방향을 견주지 않는다 — 판정 11).
// 판 전류 I = 필라멘트가 뜨겁고 판이 + 일 때만, 판 전압 × 격자가 열린 만큼. I 가 0 인 프레임에는 판으로 가던 전자도 모두 필라멘트 곁으로 돌아가 있다.
// 실패: 식은 필라멘트 · 판이 − · 격자가 세게 막음.

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Dots, Scope, StationLab, boxG, clamp01, cylG, el, frameOf, light, mergeGeos, photoStand, plinth, register, rigid, rodG, standBoard, tagSheet, wireG, A_COLOR } from '../common';
import { E_TUBE as E, STATIONS, UI } from '../data';
import { SLOTS } from '../zone';
import { KNIFE_H, Knife, Needle, acFace, acParts, fixedCells, hostOf } from '../gear';
import { batteryParts } from '../common';

const NE = 44;
const PERIOD = 2.2;

export function buildTube(c: Ctx): Part {
  const t = STATIONS['semi-tube'];
  const s = SLOTS['semi-tube'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const h = hostOf(f);
  /** plate 0 = −, 1 = +, 2 = 교류 / grid 0 = 세게 막기, 1 = 조금, 2 = 신호 */
  const S = { stage: 0, heat: true, plate: 0, grid: 0, ph: 0, vp: 0, sig: 0, cur: 0, hot: false, seenP: false, seenM: false, watch: 0, won: false, done: [false, false] };

  f.S(boxG(2.72, 0.02, 1.34, 0, 0.01, 0.07), M.pcb);
  const y = 0.07;
  const TX = -0.42;
  const TZ = 0.12;
  // ── 유리관 ──
  f.S(cylG(0.27, 0.29, 0.1, TX, 0.02, TZ, 36), M.black);
  const env = new THREE.Mesh(
    mergeGeos([new THREE.CylinderGeometry(0.26, 0.26, 0.46, 36, 1, true).translate(TX, 0.35, TZ), new THREE.SphereGeometry(0.26, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(TX, 0.58, TZ)]),
    M.glass
  );
  env.renderOrder = 2;
  f.g.add(env);
  const FX = TX - 0.17;
  const PX = TX + 0.17;
  const fil: P3[] = [[FX, 0.12, TZ - 0.09]];
  for (let i = 0; i <= 8; i++) fil.push([FX, 0.2 + i * 0.045, TZ + (i % 2 ? 0.07 : -0.07)]);
  fil.push([FX, 0.58, TZ + 0.1], [FX, 0.12, TZ + 0.1]);
  const filMat = new THREE.MeshStandardMaterial({ color: 0x6a5a4c, emissive: 0xff6a1c, emissiveIntensity: 0, roughness: 0.7 });
  f.g.add(new THREE.Mesh(wireG(fil, 0.007), filMat));
  f.S(mergeGeos([boxG(0.014, 0.4, 0.2, PX, 0.39, TZ), rodG([PX, 0.12, TZ], [PX, 0.2, TZ], 0.01)]), M.steel);

  // ── 데우는 고리(왼쪽) ──
  const HZ = 0.42;
  const HB = 0.04;
  fixedCells(c, (g, m) => f.S(g, m), 1, -1.02, HZ, 0.1);
  const knife = new Knife(c, h, -1.0, HB, 0.02);
  const pinA: P3 = [TX - 0.25, y, TZ + 0.1];
  const pinB: P3 = [TX - 0.25, y, TZ - 0.09];
  const heatMat = new THREE.MeshStandardMaterial({ color: 0xb4652a, emissive: 0xff7a14, emissiveIntensity: 0, roughness: 0.5, metalness: 0.2 });
  f.g.add(
    new THREE.Mesh(
      mergeGeos([
        wireG([[-0.9, 0.1, HZ], [-0.82, y, HZ], [-0.76, y, HZ], [-0.76, y, pinA[2]], pinA], 0.011),
        wireG([pinB, [-0.8, y, pinB[2]], [-0.8, y, HB], [-1.0 + KNIFE_H, 0.075, HB]], 0.011),
        wireG([[-1.0 - KNIFE_H, 0.075, HB], [-1.27, y, HB], [-1.27, y, HZ], [-1.2, y, HZ], [-1.14, 0.1, HZ]], 0.011)
      ]),
      heatMat
    )
  );

  // ── 판 전류의 고리(오른쪽·뒤) ──
  const GZ = 0.16;
  const MX = 0.3;
  const VX = 0.92;
  const VH = 0.27;
  const meter = new Needle(c, h, MX, GZ, 0.02);
  const pinP: P3 = [TX + 0.26, y, GZ];
  const pinK: P3 = [TX - 0.12, y, TZ - 0.25];
  const curMat = heatMat.clone();
  f.g.add(
    new THREE.Mesh(
      mergeGeos([
        wireG([pinP, [MX - 0.17, y, GZ]], 0.011),
        wireG([[MX + 0.17, y, GZ], [VX - VH, y, GZ]], 0.011),
        wireG([[VX + VH, y, GZ], [1.27, y, GZ], [1.27, y, -0.34], [pinK[0], y, -0.34], pinK], 0.011)
      ]),
      curMat
    )
  );
  f.S(mergeGeos([-VH, VH].map((d) => cylG(0.02, 0.025, 0.07, VX + d, 0.02, GZ, 14))), M.brass);
  // 전지(뒤집힘)와 교류 상자
  const bat = rigid([...batteryParts(M, 2, 0, 0.1, 0), [boxG(0.52, 0.05, 0.13, 0, 0.045, 0), M.black], [mergeGeos([rodG([-0.24, 0.1, 0], [-VH, y, 0], 0.01), rodG([0.24, 0.1, 0], [VH, y, 0], 0.01)]), M.wire]]);
  bat.position.set(VX, 0, GZ);
  const ac = rigid([...acParts(M), [mergeGeos([rodG([-0.2, 0.05, 0], [-VH, 0.05, 0], 0.01), rodG([0.2, 0.05, 0], [VH, 0.05, 0], 0.01)]), M.wire]]);
  ac.add(acFace(0, 0, 0));
  ac.position.set(VX, 0.02, GZ);
  f.g.add(bat, ac);

  // ── 격자와 작은 신호 상자(2단계) ──
  const grid = new THREE.Group();
  const bars: THREE.BufferGeometry[] = [-0.1, 0.1].map((d) => rodG([TX, 0.12, TZ + d], [TX, 0.6, TZ + d], 0.007));
  for (let i = 0; i < 9; i++) bars.push(rodG([TX, 0.2 + i * 0.046, TZ - 0.1], [TX, 0.2 + i * 0.046, TZ + 0.1], 0.004, 6));
  const SZ = 0.56;
  grid.add(
    rigid([
      [mergeGeos(bars), M.lead],
      [boxG(0.24, 0.09, 0.12, TX, 0.065, SZ), M.blue],
      [mergeGeos([wireG([[TX + 0.12, y, SZ], [TX + 0.22, y, SZ], [TX + 0.22, y, TZ + 0.28], [TX + 0.12, y, TZ + 0.24]], 0.008), wireG([[TX - 0.12, y, SZ], [TX - 0.22, y, SZ], [TX - 0.22, y, TZ + 0.16]], 0.008)]), M.lead]
    ])
  );
  grid.add(tagSheet([{ text: t.labels.signal!, pos: [TX, 0.055, SZ + 0.07], color: A_COLOR }, { text: t.labels.grid!, pos: [TX, 0.84, TZ + 0.12], color: A_COLOR }], 0.045));
  f.g.add(grid);

  f.label(t.labels.heat!, -1.02, 0.045, HZ + 0.13);
  f.label(t.labels.heater!, FX - 0.24, 0.72, TZ + 0.1);
  f.label(t.labels.plate!, PX + 0.14, 0.72, TZ + 0.1);
  f.label(t.labels.meter!, MX, 0.045, GZ + 0.14);
  f.label(t.labels.source!, VX, 0.045, GZ + 0.18);

  // ── 전자 ──
  const el0 = new Dots(f.g, NE, c.bright ? 0x1f7be0 : 0x66b4ff, 0.0125);
  const P = Array.from({ length: NE }, (_, i) => ({ u: (i * 0.618) % 1, y: 0.22 + ((i * 0.382) % 1) * 0.34, z: TZ - 0.075 + ((i * 0.727) % 1) * 0.15, go: false, s: i * 1.7 }));

  const scope = new Scope(c, 1.12, 0.56, A_COLOR, [E.scope.source, E.scope.cur], '0');
  standBoard(c, f, scope.board, 0.6, 1.12, 0.56, { lz: -0.62 });
  photoStand(c, f, { lx: -1.12, lz: -0.6, width: 0.56, index: 1, y: 0.92 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.38 });

  const show = (): void => {
    bat.visible = S.plate !== 2;
    ac.visible = S.plate === 2;
    // 판(왼쪽 단자)이 + 가 되려면 전지의 + 가 왼쪽
    bat.rotation.y = S.plate === 1 ? Math.PI : 0;
    grid.visible = S.stage === 1;
    scope.names = S.stage ? [E.scope.signal, E.scope.cur] : [E.scope.source, E.scope.cur];
    scope.clear();
    S.watch = 0;
  };

  const judge = (l: StationLab): void => {
    S.won = false;
    if (l.asking()) l.wipe();
    if (!S.heat) return l.fail(E.badCold, E.hintCold);
    if (S.plate === 0) {
      S.seenM = true;
      return l.fail(E.badMinus, E.hintMinus);
    }
    if (S.stage === 1) {
      if (S.grid === 0) return l.fail(E.badBlock, E.hintBlock);
      if (S.grid === 1) return l.info(E.half);
      return l.say('', '');
    }
    if (S.plate === 1) {
      S.seenP = true;
      return l.info(`${E.plus} ${!l.easy && !S.seenM ? E.nextMinus : E.nextAc}`);
    }
    if (!l.easy && !S.seenP) return l.info(E.nextPlus);
    if (!l.easy && !S.seenM) return l.info(E.nextMinus);
    l.say('', '');
  };
  const set = (l: StationLab, o: Partial<typeof S>): void => {
    Object.assign(S, o);
    knife.want = S.heat;
    show();
    judge(l);
  };
  const go = (l: StationLab, i: number): void => {
    Object.assign(S, { stage: i, heat: l.easy, plate: i === 1 && l.easy ? 1 : 0, grid: 0, ph: 0, seenP: false, seenM: false, won: false });
    knife.snap(S.heat);
    show();
    l.wipe();
    l.setHow(E.how[i]![l.easy ? 0 : 1]!);
    render(l);
  };

  let host: HTMLElement | null = null;
  let stagePick: ReturnType<StationLab['pick']> | null = null;
  let paints: (() => void)[] = [];
  const render = (l: StationLab): void => {
    if (!host) return;
    host.innerHTML = '';
    paints = [];
    const b = l.btn('', 'heat', () => set(l, { heat: !S.heat }));
    l.row(host, b);
    paints.push(() => {
      b.textContent = S.heat ? E.heatOff : E.heatOn;
      b.classList.toggle('se-on', S.heat);
    });
    const p = l.pick(host, E.plate, S.stage ? E.plates.slice(0, 2) : E.plates, 'plate', (i) => set(l, { plate: i, ph: 0 }));
    paints.push(() => p.set(S.plate));
    if (S.stage) {
      const q = l.pick(host, E.grid, E.grids, 'grid', (i) => set(l, { grid: i, ph: 0 }));
      paints.push(() => q.set(S.grid));
    }
    host.append(el('p', 'mk-exp-note', E.note), el('p', 'mk-exp-note', E.slow));
  };

  const lab: StationLab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.75, 1.45, 0.38),
    orbit: [1.2, 5],
    how: [E.how[0]![0]!, E.how[0]![1]!],
    notes: ['simple'],
    ui(l, box) {
      stagePick = l.pick(box, '', E.stages, 'stage', (i) => go(l, i));
      host = el('div');
      box.appendChild(host);
    },
    paint() {
      stagePick?.set(S.stage);
      stagePick?.list.forEach((b, i) => (b.textContent = S.done[i] ? `${E.stages[i]} · ${UI.done}` : E.stages[i]!));
      for (const p of paints) p();
    },
    reset(l) {
      S.done = [false, false];
      go(l, 0);
    },
    demo(l) {
      if (!l.easy) l.after(0.8, () => set(l, { heat: true }));
      l.after(2.6, () => set(l, { plate: 1 }));
      l.after(6, () => set(l, { plate: 2, ph: 0 }));
      l.after(12.5, () => go(l, 1));
      l.after(13, () => set(l, { heat: true, plate: 1 }));
      l.after(15.5, () => set(l, { grid: 1 }));
      l.after(18, () => set(l, { grid: 2, ph: 0 }));
      l.after(24.5, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { stage: 0, heat: true, plate: 2, grid: 0, won: true });
      knife.snap(true);
      show();
    },
    closed() {
      host = null;
      stagePick = null;
      paints = [];
    },
    state: () => ({ stage: S.stage, done: S.done.map(Number).join(''), heat: S.heat, hot: S.hot, plate: S.plate, grid: S.grid, cur: S.cur, live: S.cur > 0, vp: S.vp, across: P.filter((p) => p.u > 0.42).length })
  });
  lab.s.idle();
  register(c, f, lab, 1.25);
  return {
    update(dt0, time) {
      const dt = lab.step(dt0);
      knife.update(dt);
      S.hot = knife.closed;
      S.ph = (S.ph + dt / PERIOD) % 1;
      const wave = Math.sin(S.ph * Math.PI * 2);
      S.vp = S.plate === 0 ? -1 : S.plate === 1 ? 1 : wave;
      // 격자 전압: 세게 막기 −0.9, 조금 −0.3, 신호 −0.3 ± 0.2 → 판 전류는 그보다 크게 움직인다
      S.sig = S.grid === 0 ? -0.9 : S.grid === 1 ? -0.3 : -0.3 + 0.2 * wave;
      const open = S.stage ? clamp01(0.5 + (S.sig + 0.3) * 2.1) : 1;
      S.cur = S.hot && S.vp > 0 ? S.vp * open : 0;
      filMat.emissiveIntensity = S.hot ? 3 : 0;
      heatMat.emissiveIntensity = S.hot ? 0.75 : 0;
      curMat.emissiveIntensity = S.cur > 0 ? 0.15 + S.cur * 1.3 : 0;
      meter.set(S.cur * 0.9, dt);
      P.forEach((p, i) => {
        if (S.cur <= 0) {
          p.go = false;
          p.u = 0;
        } else if (p.go) {
          p.u += dt * 0.85;
          if (p.u >= 1) {
            p.u = 0;
            p.go = false;
          }
        } else if (((i * 0.618) % 1) < S.cur && Math.random() < dt * 5) p.go = true;
        // 떠나지 못한 전자는 필라멘트 곁에서 서성인다
        const u = p.go ? Math.max(0.05, p.u) : 0.05 + 0.13 * Math.abs(Math.sin(time * 1.4 + p.s));
        el0.at(i, FX + 0.012 + u * (PX - FX - 0.024), p.y, p.z, S.hot);
      });
      scope.push(dt, S.stage ? (S.sig + 0.3) * 1.2 : S.vp, S.cur);
      if (!lab.isOpen() || S.won) return;
      const ready = S.hot && (S.stage ? S.plate === 1 && S.grid === 2 : S.plate === 2 && (lab.easy || (S.seenP && S.seenM)));
      if (!ready) return;
      S.watch += dt;
      if (S.watch < PERIOD * 1.15) return;
      S.won = true;
      const i = S.stage;
      const done = (): void => {
        if (!lab.demoing) S.done[i] = true;
        lab.s.paint?.(lab);
      };
      if (i) lab.win(E.okGrid, E.whyGrid, E.whyGridBad, done);
      else lab.win(E.ok, E.why, E.whyBad, done);
    }
  };
}
