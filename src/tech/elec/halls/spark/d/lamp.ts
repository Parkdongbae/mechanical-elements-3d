// spark-lamp 전구와 발전소 — 발전소 → 앞 전류계 → 탄소 필라멘트 전구 → 뒤 전류계 → 스위치 → 발전소. 뒤 전류계 값을 짐작하고 켜서 확인한다(둘 다 0.3 A, 값 표 E2-042).
// 실패: 짐작이 다름(불은 켜짐) · 돌아오는 전선 뗌(둘 다 0 A, 불이 안 켜짐).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, frameOf, plinth, register, light, photoStand, boxG, cylG, wireG, mergeGeos, ease, D_COLOR } from '../common';
import { STATIONS, E_LAMP as E, UI } from '../data';
import { SLOTS } from '../zone';
import { Bulb, Knife, digitalMeter } from '../parts';

/** 작은 발전소 건물(벽돌 + 굴뚝). 창은 따로(불빛) */
export function plantGeo(x: number, z: number, k = 1): { brick: THREE.BufferGeometry; roof: THREE.BufferGeometry; win: THREE.BufferGeometry } {
  const w: THREE.BufferGeometry[] = [];
  for (const dx of [-0.11, 0, 0.11]) w.push(boxG(0.055 * k, 0.09 * k, 0.006, x + dx * k, 0.13 * k, z + 0.121 * k));
  return {
    brick: mergeGeos([boxG(0.42 * k, 0.24 * k, 0.24 * k, x, 0.12 * k, z), cylG(0.03 * k, 0.045 * k, 0.5 * k, x - 0.13 * k, 0.1 * k, z - 0.05 * k, 14), cylG(0.03 * k, 0.045 * k, 0.5 * k, x + 0.02 * k, 0.1 * k, z - 0.05 * k, 14)]),
    roof: mergeGeos([boxG(0.46 * k, 0.025 * k, 0.28 * k, x, 0.25 * k, z), cylG(0.036 * k, 0.036 * k, 0.02 * k, x - 0.13 * k, 0.6 * k, z - 0.05 * k, 14), cylG(0.036 * k, 0.036 * k, 0.02 * k, x + 0.02 * k, 0.6 * k, z - 0.05 * k, 14)]),
    win: mergeGeos(w)
  };
}

export function buildLamp(c: Ctx): Part {
  const t = STATIONS['spark-lamp'];
  const s = SLOTS['spark-lamp'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const FZ = 0.24;
  const BZ = -0.3;
  const pl = plantGeo(-1.05, -0.12, 1.15);
  f.S(pl.brick, M.brick);
  f.S(pl.roof, M.roof);
  f.S(pl.win, M.lens);
  const a1 = digitalMeter(c, f, -0.5, FZ);
  const a2 = digitalMeter(c, f, 0.58, FZ);
  const bulb = new Bulb(c, f, 0.04, FZ - 0.06, 1.75);
  const knife = new Knife(c, f, 0.46, BZ, 0.2);
  const y = 0.05;
  const w1: P3[] = [[-0.95, 0.06, 0.02], [-0.95, 0.03, FZ], [-0.7, y, FZ], [-0.64, y, FZ]];
  const w2: P3[] = [[-0.36, y, FZ], [-0.26, 0.025, FZ], [-0.18, 0.03, FZ - 0.06], [-0.04, 0.09, FZ - 0.06]];
  const w3: P3[] = [[0.12, 0.09, FZ - 0.06], [0.26, 0.03, FZ - 0.06], [0.34, 0.025, FZ], [0.44, y, FZ]];
  const w4: P3[] = [[0.72, y, FZ], [0.78, y, FZ], [0.88, 0.025, FZ], [0.88, 0.025, BZ], [0.57, 0.06, BZ]];
  const g0 = 0.12;
  const g1 = -0.2;
  const w5: P3[] = [[0.35, 0.06, BZ], [0.28, 0.045, BZ], [g0, 0.045, BZ]];
  const w6: P3[] = [[g1, 0.045, BZ], [-0.6, 0.03, BZ], [-0.8, 0.06, -0.2]];
  f.S(mergeGeos([w1, w2, w3, w4, w5, w6].map((w) => wireG(w, 0.011))), M.wire);
  f.S(mergeGeos([cylG(0.02, 0.024, 0.05, g0, 0, BZ, 12), cylG(0.02, 0.024, 0.05, g1, 0, BZ, 12)]), M.brass);
  const link = new THREE.Group();
  link.position.set(g1, 0.05, BZ);
  link.add(new THREE.Mesh(wireG([[0, 0, 0], [g0 - g1, 0, 0]], 0.013), M.red));
  f.g.add(link);
  f.label(t.labels.plant!, -1.0, 0.41, 0.1);
  f.label(t.labels.a1!, -0.5, 0.28, FZ + 0.02);
  f.label(t.labels.a2!, 0.58, 0.28, FZ + 0.02);
  f.label(t.labels.filament!, 0.04, 0.63, FZ - 0.05);
  f.label(t.labels.back!, -0.32, 0.17, BZ);
  f.label(t.labels.sw!, 0.78, 0.24,BZ - 0.06);
  photoStand(c, f, { lx: 1.16, lz: -0.4, width: 0.36 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.36 });

  const cy = bulb.cy;
  const flow = new Flow(c.beads, 52, [...w1, ...w2, [0.0, cy - 0.03, FZ - 0.06], [0.04, cy + 0.05, FZ - 0.06], [0.08, cy - 0.03, FZ - 0.06], ...w3, ...w4, ...w5, ...w6], f.g.matrixWorld, 0.0145);
  const S = { on: false, joined: true, guess: -1, glow: 0, link: 0 };
  flow.gap([g0, 0.045, BZ], [g1, 0.045, BZ], () => !S.joined).gap([0.36, 0.06, BZ], [0.56, 0.06, BZ], () => !S.on);
  const live = (): boolean => S.on && S.joined;
  let pg: { set(i: number): void } | null = null;
  let bs: HTMLButtonElement[] = [];
  const judge = (l: StationLab): void => {
    if (!S.on) return;
    if (!S.joined) return l.fail(E.badCut);
    if (S.guess < 0) return l.info(E.first);
    if (S.guess === 0) l.win(E.ok, E.why, E.whyBad);
    else l.fail(E.badGuess);
  };
  const lab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(2.4, 0.95, 0.34),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['exp', 'simple'],
    ui(l, host) {
      pg = l.pick(host, E.ask, E.guess, 'g', (i) => {
        S.guess = i;
        if (S.on) judge(l);
        else l.say('', '');
      });
      bs = [
        l.btn('', 'sw', () => {
          if (!S.on && S.guess < 0) return l.info(E.first);
          const had = live();
          S.on = !S.on;
          if (S.on) l.after(0.5, () => judge(l));
          else if (had) l.info(E.off);
          else l.say('', '');
        }),
        l.btn('', 'cut', () => {
          S.joined = !S.joined;
          if (S.on) judge(l);
        })
      ];
      l.row(host, ...bs);
    },
    paint() {
      pg?.set(S.guess);
      if (!bs.length) return;
      bs[0]!.textContent = S.on ? UI.swOff : UI.swOn;
      bs[0]!.classList.toggle('sk-on', S.on);
      bs[1]!.textContent = S.joined ? E.cut : E.join;
    },
    reset() {
      Object.assign(S, { on: false, joined: true, guess: -1 });
    },
    demo(l) {
      l.after(0.8, () => (S.guess = 0));
      l.after(2.0, () => {
        S.on = true;
        l.say('ok', E.ok);
      });
      l.after(6.0, () => {
        S.joined = false;
        l.info(E.badCut);
      });
      l.after(9.5, () => {
        S.joined = true;
        l.say('ok', E.ok);
        l.demoEnd();
      });
    },
    idle() {
      Object.assign(S, { on: true, joined: true, guess: -1 });
    },
    state: () => ({ on: S.on, joined: S.joined, guess: S.guess, glow: +S.glow.toFixed(2) })
  });
  lab.s.idle();
  register(c, f, lab);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      const v = live() ? 1 : 0;
      S.glow = ease(S.glow, v, dt, 8);
      bulb.set(S.glow);
      const txt = v ? '0.3 A' : '0 A';
      a1.set(txt);
      a2.set(txt);
      knife.set(S.on);
      knife.update(dt);
      S.link = ease(S.link, S.joined ? 0 : 1, dt, 8);
      link.rotation.z = S.link * 0.75;
      flow.speed = v * 0.36;
      flow.update(dt);
    }
  };
}
