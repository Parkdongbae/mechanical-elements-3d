// spark-ac 교류와 변압기 — 발전소 쪽 변압기로 전압을 높여 보내고, 집 쪽에서 낮춰 쓴다. 숫자 없이 막대 길이로 견준다(판정 3).
// 회로는 셋(발전소 고리 · 먼 길 고리 · 집 고리)이고 서로 전선으로 이어져 있지 않다. 교류의 빛 알갱이는 오가고, 직류는 발전소 고리에서만 한쪽으로 흐른다.
// 실패: 안 높임 · 높인 채로 집에 · 안 높이고 낮춤 · 직류(값 표 E1-023: 자석·전류의 힘이 바뀔 때만 전류가 생김).

import * as THREE from 'three';
import { type Ctx, type P3, type Part, Flow, StationLab, frameOf, plinth, register, light, boxG, cylG, helix, tubeG, wireG, mergeGeos, ease, D_COLOR } from '../common';
import { STATIONS, E_AC as E } from '../data';
import { SLOTS } from '../zone';
import { plantGeo } from './lamp';

const T1 = -0.66;
const T2 = 0.72;
const LEG = 0.085;
const CY = 0.17;

type Bar = { set(k: number, text?: string, color?: string): void };

export function buildAc(c: Ctx): Part {
  const t = STATIONS['spark-ac'];
  const s = SLOTS['spark-ac'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  // 발전소와 집
  const pl = plantGeo(-1.25, -0.02, 0.95);
  f.S(pl.brick, M.brick);
  f.S(pl.roof, M.roof);
  f.S(pl.win, M.lens);
  const HX = 1.27;
  f.S(boxG(0.36, 0.24, 0.3, HX, 0.12, 0), M.cream);
  f.S(new THREE.CylinderGeometry(0.001, 0.29, 0.17, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.86).translate(HX, 0.325, 0), M.roof);
  const wm = new THREE.MeshStandardMaterial({ color: 0x4a4638, emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.6 });
  f.g.add(new THREE.Mesh(mergeGeos([boxG(0.08, 0.09, 0.006, HX - 0.09, 0.14, 0.152), boxG(0.08, 0.09, 0.006, HX + 0.09, 0.14, 0.152)]), wm));
  // 철심
  const core = (x: number): THREE.BufferGeometry => mergeGeos([boxG(0.045, 0.28, 0.06, x - LEG, 0.17, 0), boxG(0.045, 0.28, 0.06, x + LEG, 0.17, 0), boxG(0.215, 0.045, 0.06, x, 0.3325, 0), boxG(0.215, 0.045, 0.06, x, 0.0325, 0)]);
  f.S(mergeGeos([core(T1), core(T2)]), M.iron);
  // 코일: 적게 감음 / 많이 감음
  const wind = (x: number, n: number): P3[] => helix([x, CY + 0.075, 0], [x, CY - 0.075, 0], 0.046, n, 12, 0.6);
  const few = [T1 - LEG, T1 + LEG, T2 - LEG, T2 + LEG].map((x) => wind(x, 5));
  const many = [T1 + LEG, T2 - LEG].map((x) => wind(x, 14));
  f.S(tubeG(few[0]!, 0.0075, 5), M.copper);
  f.S(tubeG(few[3]!, 0.0075, 5), M.copper);
  const fewM = [few[1]!, few[2]!].map((p) => new THREE.Mesh(tubeG(p, 0.0075, 5), M.copper));
  const manyM = many.map((p) => new THREE.Mesh(tubeG(p, 0.0045, 5), M.copper));
  f.g.add(...fewM, ...manyM);
  // 발전소 고리
  const a = few[0]!;
  const l1a: P3[] = [[-1.16, 0.2, 0.0], [-0.92, 0.25, 0.02], a[0]!];
  const l1b: P3[] = [a[a.length - 1]!, [-0.92, 0.09, 0.02], [-1.16, 0.06, 0.0]];
  f.S(mergeGeos([wireG(l1a, 0.009), wireG(l1b, 0.009)]), M.wire);
  // 먼 길(전봇대 셋, 위아래 두 가닥)
  const poles: THREE.BufferGeometry[] = [];
  const PXS = [-0.34, 0.03, 0.4];
  for (const x of PXS) poles.push(cylG(0.012, 0.016, 0.62, x, 0, 0, 10), boxG(0.016, 0.018, 0.2, x, 0.585, 0), boxG(0.016, 0.018, 0.2, x, 0.465, 0));
  f.S(mergeGeos(poles), M.woodDark);
  const kn: THREE.BufferGeometry[] = [];
  for (const x of PXS) for (const yy of [0.61, 0.49]) kn.push(cylG(0.011, 0.013, 0.03, x, yy - 0.018, 0.085, 10));
  f.S(mergeGeos(kn), M.white);
  const p1 = few[1]!;
  const p2 = few[2]!;
  const upW: P3[] = [p1[0]!, [T1 + 0.2, 0.3, 0.06], [PXS[0]!, 0.61, 0.085], [(PXS[0]! + PXS[1]!) / 2, 0.585, 0.085], [PXS[1]!, 0.61, 0.085], [(PXS[1]! + PXS[2]!) / 2, 0.585, 0.085], [PXS[2]!, 0.61, 0.085], [T2 - 0.2, 0.3, 0.06], p2[0]!];
  const dnW: P3[] = [p2[p2.length - 1]!, [T2 - 0.2, 0.14, 0.07], [PXS[2]!, 0.49, 0.085], [(PXS[1]! + PXS[2]!) / 2, 0.465, 0.085], [PXS[1]!, 0.49, 0.085], [(PXS[0]! + PXS[1]!) / 2, 0.465, 0.085], [PXS[0]!, 0.49, 0.085], [T1 + 0.2, 0.14, 0.07], p1[p1.length - 1]!];
  const lm = new THREE.MeshStandardMaterial({ color: 0xb4652a, metalness: 0.3, roughness: 0.5, emissive: 0xff4a10, emissiveIntensity: 0 });
  f.g.add(new THREE.Mesh(mergeGeos([wireG(upW, 0.008), wireG(dnW, 0.008)]), lm));
  // 집 고리
  const b = few[3]!;
  const l3a: P3[] = [b[0]!, [0.96, 0.25, 0.03], [HX - 0.1, 0.2, 0.05]];
  const l3b: P3[] = [[HX - 0.1, 0.06, 0.05], [0.96, 0.09, 0.03], b[b.length - 1]!];
  f.S(mergeGeos([wireG(l3a, 0.009), wireG(l3b, 0.009)]), M.wire);
  f.label(t.labels.plant!, -1.25, 0.36, 0.13);
  f.label(t.labels.t1!, T1, 0.43, 0.02);
  f.label(t.labels.t2!, T2, 0.43, 0.02);
  f.label(t.labels.home!, HX, 0.48, 0.02);
  f.label(t.labels.wire!, 0.03, 0.72, 0.03);
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  const thin = (p: P3[]): P3[] => p.filter((_, i) => i % 3 === 0 || i === p.length - 1);
  const F1 = new Flow(c.beads, 16, [...l1a, ...thin(a), ...l1b], f.g.matrixWorld, 0.012);
  const F2 = new Flow(c.beads, 44, [...upW, ...thin(p2), ...dnW, ...thin(p1).reverse()], f.g.matrixWorld, 0.012);
  const F3 = new Flow(c.beads, 16, [...thin(b).reverse(), ...l3a, ...l3b], f.g.matrixWorld, 0.012);
  const S = { ac: true, up: false, down: false, on: false, home: 0, cur: 0, heat: 0, src: 0, ph: 0 };
  /** 보이는 양(견주기용): 전선의 전류·새는 열·집의 불 */
  const goal = (): { cur: number; heat: number; home: number; src: number } => {
    if (!S.on) return { cur: 0, heat: 0, home: 0, src: 0 };
    if (!S.ac) return { cur: 0, heat: 0, home: 0, src: 1 };
    if (S.up && S.down) return { cur: 0.28, heat: 0.08, home: 1, src: 1 };
    if (S.up) return { cur: 0, heat: 0, home: 0, src: 0 };
    if (S.down) return { cur: 0.35, heat: 0.12, home: 0, src: 0.5 };
    return { cur: 1, heat: 1, home: 0.32, src: 1 };
  };
  let bars: Bar[] = [];
  let pk: { set(i: number): void } | null = null;
  let p1u: { set(i: number): void } | null = null;
  let p2u: { set(i: number): void } | null = null;
  let bSend: HTMLButtonElement | null = null;
  const judge = (l: StationLab): void => {
    if (!S.on) return l.say('', '');
    if (!S.ac) l.fail(E.badDc);
    else if (S.up && S.down) l.win(E.ok, E.why, E.whyBad);
    else if (S.up) {
      l.fail(E.badHigh);
      S.on = false;
    } else if (S.down) l.fail(E.badDrop);
    else l.fail(E.badLow);
  };
  const lab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(3.3, 0.95, 0.3),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple', E.bar],
    ui(l, host) {
      const set = (fn: () => void): void => {
        fn();
        if (S.on) judge(l);
        else l.say('', '');
      };
      pk = l.easy ? null : l.pick(host, E.kind, E.kinds, 'kind', (i) => set(() => (S.ac = i === 0)));
      p1u = l.pick(host, E.t1, E.t1s, 'up', (i) => set(() => (S.up = i === 1)));
      p2u = l.pick(host, E.t2, E.t2s, 'down', (i) => set(() => (S.down = i === 1)));
      bSend = l.btn('', 'send', () => {
        S.on = !S.on;
        judge(l);
      });
      l.row(host, bSend);
      bars = [l.bar(host, E.cur), l.bar(host, E.heat), l.bar(host, E.light)];
    },
    paint() {
      pk?.set(S.ac ? 0 : 1);
      p1u?.set(S.up ? 1 : 0);
      p2u?.set(S.down ? 1 : 0);
      if (bSend) {
        bSend.textContent = S.on ? E.stop : E.send;
        bSend.classList.toggle('sk-on', S.on);
      }
      const g = goal();
      bars[0]?.set(g.cur);
      bars[1]?.set(g.heat, '', 'rgba(220,80,40,.85)');
      bars[2]?.set(g.home, '', 'rgba(242,194,48,.9)');
    },
    reset(l) {
      Object.assign(S, { ac: l.easy, up: false, down: false, on: false });
    },
    demo(l) {
      S.ac = true;
      l.after(0.6, () => { S.on = true; l.info(E.badLow); });
      l.after(4.2, () => { S.on = false; S.up = true; l.say('', ''); });
      l.after(5.4, () => (S.down = true));
      l.after(6.6, () => { S.on = true; judge(l); });
      l.after(10, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { ac: true, up: true, down: true, on: true });
    },
    state: () => ({ ac: S.ac, up: S.up, down: S.down, on: S.on, ...goal() })
  });
  lab.s.idle();
  register(c, f, lab);
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      const g = goal();
      S.cur = ease(S.cur, g.cur, dt, 5);
      S.heat = ease(S.heat, g.heat, dt, 3);
      S.home = ease(S.home, g.home, dt, 5);
      S.src = ease(S.src, g.src, dt, 6);
      S.ph += dt * 4.4;
      const v = Math.cos(S.ph);
      // 교류: 오감 / 직류: 발전소 고리만 한쪽으로
      F1.speed = S.ac ? v * S.src * 0.42 : S.src * 0.3;
      F2.speed = v * (0.1 + S.cur * 0.55) * (S.cur > 0.02 ? 1 : 0);
      F3.speed = v * S.home * 0.42;
      // 회로를 끊거나 전류가 없는 고리에는 알갱이를 곧바로 감춘다
      F1.visible = g.src > 0;
      F2.visible = g.cur > 0;
      F3.visible = g.home > 0;
      F1.update(dt);
      F2.update(dt);
      F3.update(dt);
      lm.emissiveIntensity = S.heat * 1.5;
      wm.emissiveIntensity = S.home * 3.2;
      fewM[0]!.visible = !S.up;
      manyM[0]!.visible = S.up;
      fewM[1]!.visible = !S.down;
      manyM[1]!.visible = S.down;
    }
  };
}
