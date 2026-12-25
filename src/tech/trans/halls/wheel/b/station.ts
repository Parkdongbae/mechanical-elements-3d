// wheel-station 역참과 마패(작업자 b/) — 네모 받침 위 길 하나와 역 셋(뒤), 마패 받침(앞).
// 조작: 「달리기」로 말이 첫 역에서 끝 역까지 길을 달린다. 역 앞에서 「말 바꾸기」(지친 말은 역에 남고 새 말이 달린다), 「말 더 받기」(마패에 새긴 수까지).
// 움직이는 까닭: 달리는 만큼 말의 기운 막대가 줄고, 한 구간(30리)은 버티지만 두 구간은 못 버텨 중간에 멈춘다.
// 갈래: 말을 안 바꿈(failTired) / 마패 수보다 더 받음(failMore) / 끝 역에 닿음(success). 말 수·기운은 연습용·체험용 숫자.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, boxPlinth, light, rigid, el, btn, resultLine, levelRow, infoInto, setHook, photoOnStand, B_COLOR } from '../common';
import { STATION, UI, fill } from '../data';
import type { Slot } from '../zone';
import { frameOf, bake, viewOf } from './local';

const H = 0.8;
const STOPS = [-1.0, 0, 1.0];
const ROAD_Z = 0.08;
/** 마패에 새긴 말의 수(연습용) */
const HORSES = 2;
/** 한 구간(역에서 다음 역)을 달리면 줄어드는 기운(체험용) */
const COST = 0.75;

interface Horse {
  g: THREE.Group;
  legs: THREE.Group[];
}

export function buildStationPost(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const f = frameOf(c, s);
  boxPlinth(c, f.X, f.Z, 1.45, 0.75, H, true, M.glowB, s.yaw);
  const E = STATION.exp;
  const L = STATION.labels;
  const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  };
  const coat = c.P.get('wh:horse', () => new THREE.MeshStandardMaterial({ color: 0x7a4626, roughness: 0.8, metalness: 0 }));
  const coat2 = c.P.get('wh:horse2', () => new THREE.MeshStandardMaterial({ color: 0x3f2b1e, roughness: 0.8, metalness: 0 }));

  /** 말(머리가 +x). 다리는 엇갈려 흔드는 두 묶음 */
  const horse = (body: THREE.Material, rider: boolean): Horse => {
    const g = new THREE.Group();
    g.add(box(0.2, 0.09, 0.085, body, 0, 0.15, 0));
    const neck = box(0.05, 0.12, 0.055, body, 0.11, 0.21, 0);
    neck.rotation.z = -0.55;
    const head = box(0.09, 0.048, 0.05, body, 0.165, 0.262, 0);
    head.rotation.z = -0.3;
    const tail = box(0.025, 0.1, 0.025, M.ironDark, -0.115, 0.13, 0);
    tail.rotation.z = -0.4;
    g.add(neck, head, tail, box(0.015, 0.035, 0.012, body, 0.14, 0.3, 0.018), box(0.015, 0.035, 0.012, body, 0.14, 0.3, -0.018));
    if (rider) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), M.paper);
      h.position.set(-0.005, 0.33, 0);
      g.add(box(0.06, 0.1, 0.06, M.blue, -0.01, 0.245, 0), h, box(0.07, 0.015, 0.07, M.ironDark, -0.005, 0.362, 0), box(0.055, 0.045, 0.11, M.red, -0.055, 0.2, 0));
    }
    const legs = [0, 1].map((k) => {
      const lg = new THREE.Group();
      lg.position.y = 0.115;
      lg.add(box(0.022, 0.115, 0.022, body, k ? -0.075 : 0.075, -0.058, 0.028), box(0.022, 0.115, 0.022, body, k ? 0.075 : -0.075, -0.058, -0.028));
      rigid([lg]);
      g.add(lg);
      return lg;
    });
    rigid([g], legs);
    return { g, legs };
  };

  // ── 정적: 길, 역 셋, 울타리와 쉬는 말, 마패, 이름표 ──
  const st = new THREE.Group();
  f.root.add(st);
  st.add(box(2.7, 0.014, 0.24, M.earth, 0, H + 0.007, ROAD_Z));
  for (const dz of [-0.13, 0.13]) st.add(box(2.7, 0.018, 0.016, M.gravel, 0, H + 0.009, ROAD_Z + dz));
  for (const x of STOPS) {
    const z = -0.34;
    st.add(box(0.42, 0.035, 0.3, M.stone, x, H + 0.018, z), box(0.3, 0.15, 0.2, M.paper, x, H + 0.11, z));
    for (const dx of [-0.15, 0, 0.15]) st.add(box(0.022, 0.16, 0.022, M.woodDark, x + dx, H + 0.115, z + 0.1));
    st.add(box(0.07, 0.11, 0.01, M.wood, x + 0.07, H + 0.09, z + 0.103));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.13, 4), M.ironDark);
    roof.rotation.y = Math.PI / 4;
    const hold = new THREE.Group();
    hold.scale.set(1.1, 1, 0.78);
    hold.position.set(x, H + 0.255, z);
    hold.add(roof);
    st.add(hold);
    // 역 앞 길의 표시 판
    st.add(box(0.26, 0.006, 0.24, M.glowB, x, H + 0.0135, ROAD_Z));
  }
  // 가운데 역 옆 울타리와 쉬는 말
  for (const x of [0.25, 0.43, 0.61]) st.add(box(0.022, 0.1, 0.022, M.wood, x, H + 0.05, -0.18));
  st.add(box(0.38, 0.016, 0.016, M.wood, 0.43, H + 0.085, -0.18));
  const rest = horse(coat2, false);
  rest.g.position.set(0.43, H + 0.002, -0.34);
  st.add(rest.g);
  // 마패: 구리 패와 말 그림
  const mx = -1.18;
  const mz = 0.5;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 28), M.brass);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(mx, H + 0.17, mz);
  st.add(disc, box(0.16, 0.035, 0.09, M.woodDark, mx, H + 0.018, mz), box(0.025, 0.04, 0.02, M.brass, mx, H + 0.305, mz));
  for (let k = 0; k < HORSES; k++) {
    const y = H + 0.205 - k * 0.085;
    const z = mz + 0.016;
    st.add(box(0.075, 0.028, 0.008, M.woodDark, mx - 0.008, y, z), box(0.02, 0.035, 0.008, M.woodDark, mx + 0.04, y + 0.022, z));
    for (const dx of [-0.038, -0.02, 0.008, 0.024]) st.add(box(0.008, 0.028, 0.008, M.woodDark, mx + dx, y - 0.026, z));
  }
  f.tag(tags, L.mapae, mx, H + 0.4, mz, B_COLOR);
  f.tag(tags, fill(E.horses, { 수: HORSES }), -0.68, H + 0.04, 0.66, B_COLOR, 1.15);
  f.tag(tags, L.stn, -0.5, H + 0.45, -0.3, B_COLOR);
  f.tag(tags, L.horse, 0.45, H + 0.38, -0.3, B_COLOR);
  f.tag(tags, L.next, 1.05, H + 0.46, -0.3, B_COLOR);
  f.tag(tags, L.road, -0.55, H + 0.03, 0.32, B_COLOR, 1.15);
  f.tag(tags, E.gap, 0.52, H + 0.03, 0.34, B_COLOR, 1.15);
  bake(c, f, st);

  // ── 움직임 ──
  const ride = horse(coat, true);
  const led = horse(coat2, false);
  const left = horse(coat, false);
  for (const h of [ride, led, left]) f.root.add(h.g);
  const barMat = new THREE.MeshBasicMaterial({ color: 0x4fbf5a });
  const bar = box(0.22, 0.026, 0.02, barMat);
  f.root.add(bar);

  photoOnStand(c, s, -1.0, H + 0.92, -0.7, 0.5);
  light(c, f.W(0, 5.4, 2.2), [f.X, H, f.Z], { intensity: 150, angle: 0.36 });

  // ── 상태 ──
  let px = STOPS[0]!;
  let energy = 1;
  let mode: 'idle' | 'run' | 'tired' | 'arrived' = 'idle';
  let got = 1;
  let changedAt = -1;
  let easy = true;
  let fast = 1;
  let demo = false;
  let phase = 0;
  let outcome: '' | 'success' | 'tired' | 'more' = '';
  let lastResult = '';
  let ui: { res: ReturnType<typeof resultLine>; change: HTMLButtonElement; ride: HTMLButtonElement; meter: { set(k: number, text?: string): void } } | null = null;

  const at = (): number => STOPS.findIndex((x) => Math.abs(px - x) <= (easy ? 0.18 : 0.13));
  const say = (kind: 'ok' | 'bad' | 'info', text: string): void => {
    lastResult = text;
    ui?.res.set(kind, text);
  };
  const pose = (): void => {
    const run = mode === 'run';
    const bob = run ? Math.abs(Math.sin(phase)) * 0.018 : 0;
    ride.g.position.set(px, H + 0.014 + bob, ROAD_Z);
    ride.g.rotation.z = mode === 'tired' ? -0.07 : 0;
    ride.legs.forEach((l, k) => (l.rotation.z = run ? Math.sin(phase + k * Math.PI) * 0.45 : 0));
    led.g.visible = got > 1;
    led.g.position.set(px - 0.28, H + 0.014 + bob, ROAD_Z);
    led.legs.forEach((l, k) => (l.rotation.z = run ? Math.sin(phase + 1 + k * Math.PI) * 0.45 : 0));
    left.g.visible = changedAt >= 0;
    if (changedAt >= 0) left.g.position.set(STOPS[changedAt]! - 0.1, H + 0.014, -0.1);
    bar.position.set(px - 0.11 * (1 - energy), H + 0.45, ROAD_Z);
    bar.scale.x = Math.max(0.02, energy);
    barMat.color.setHex(energy > 0.5 ? 0x4fbf5a : energy > 0.25 ? 0xe0a030 : 0xd8442e);
    ui?.meter.set(energy);
  };
  const reset = (): void => {
    px = STOPS[0]!;
    energy = 1;
    mode = 'idle';
    got = 1;
    changedAt = -1;
    demo = false;
    outcome = '';
    lastResult = '';
    ui?.res.set('', '');
    pose();
  };
  const go = (): void => {
    if (mode === 'arrived' || mode === 'tired') reset();
    mode = 'run';
    ui?.res.set('', '');
  };
  const change = (): void => {
    const k = at();
    if (mode === 'arrived') return;
    if (k < 0) {
      say('info', E.notStn);
      return;
    }
    changedAt = k;
    energy = 1;
    if (mode === 'tired') mode = 'idle';
    pose();
  };
  const ask = (): void => {
    if (at() < 0) {
      say('info', E.notStn);
      return;
    }
    if (got < HORSES) got++;
    else {
      outcome = 'more';
      say('bad', E.failMore);
    }
    pose();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    go();
    say('info', E.demo);
  };

  const exp = new Exp({
    title: STATION.title,
    line: STATION.line,
    desc: STATION.desc,
    view: viewOf(s, H, 3.8, 1.9, 0.45),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      pp.body.appendChild(el('div', 'wh-count', fill(E.horses, { 수: HORSES })));
      const meter = pp.meter(E.energy);
      const r1 = el('div', 'wh-row');
      pp.body.appendChild(r1);
      const rideB = btn(r1, E.ride, go, true);
      const changeB = btn(r1, E.change, change, true);
      btn(r1, E.ask, ask);
      const r2 = el('div', 'wh-row');
      pp.body.appendChild(r2);
      btn(r2, UI.demo, startDemo);
      btn(r2, UI.reset, reset);
      const res = resultLine(pp.body);
      ui = { res, change: changeB, ride: rideB, meter };
      setHook('__whStation', hook);
      reset();
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('practice'), ' ', noteEl('simple'));
      pp.body.appendChild(n);
      infoInto(pp, { id: STATION.id, title: STATION.title, line: STATION.line, desc: [], six: STATION.six, also: STATION.also, more: STATION.more }, B_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whStation', null);
      reset();
    }
  });

  const hook = {
    state: () => ({ px: +px.toFixed(3), energy: +energy.toFixed(3), mode, got, changedAt, at: at(), outcome, result: lastResult, done: mode === 'arrived' || mode === 'tired' }),
    set fast(v: number) {
      fast = v;
    },
    ride: go,
    change,
    ask,
    demo: startDemo,
    reset
  };

  addStation(c, { id: STATION.id, title: STATION.title, pos: [f.X + f.fx * 1.2, f.Z + f.fz * 1.2], exp, reach: 2.6, bubbleY: H + 1.4, verb: '말 달리기' });
  pose();

  return {
    update(dt) {
      const d = dt * fast;
      ui?.change.classList.toggle('wh-blink', easy && at() === 1 && changedAt !== 1 && mode !== 'arrived');
      ui?.ride.classList.toggle('wh-blink', easy && mode === 'idle');
      if (mode !== 'run') return;
      // 지치면 느려지다가 멈춘다
      const speed = (easy ? 0.19 : 0.24) * (energy < 0.25 ? 0.3 + energy * 2.8 : 1);
      const dx = Math.min(speed * d, STOPS[2]! - px);
      px += dx;
      energy = Math.max(0, energy - dx * COST);
      phase += d * 13 * Math.max(0.35, Math.min(1, energy * 2.5));
      if (demo && changedAt !== 1 && px >= STOPS[1]! - 0.02) change();
      if (energy <= 0.012) {
        mode = 'tired';
        demo = false;
        outcome = 'tired';
        say('bad', E.failTired);
      } else if (px >= STOPS[2]! - 1e-4) {
        mode = 'arrived';
        demo = false;
        outcome = 'success';
        say('ok', E.success);
      }
      pose();
    },
    dispose() {
      setHook('__whStation', null);
    }
  };
}
