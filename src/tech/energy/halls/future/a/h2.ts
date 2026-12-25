// future-h2 「수소 에너지」 — 수소를 만드는 세 길(회색·파란색·초록색)을 하나씩 끝까지 따라간다(EV2-011).
// 왼쪽: 화석 연료 통·물 통·물을 나누는 전기(석탄 발전소·태양광·바람 가운데 하나) → 가운데: 수소 만드는 곳 → 오른쪽: 수소 탱크.
// 이산화 탄소는 회색 = 공기로, 파란색 = 저장 통으로, 초록색 = 만드는 곳에서는 없음(전기를 석탄으로 만들면 발전소 굴뚝에서 나온다 — EV2-004).
// 실패: 초록색 길 + 석탄 발전소. 보통에서는 이 경우도 찾아볼 길 넷 가운데 하나다.
// 그리기 호출: 점 8(보이는 것만) + 전기 만드는 것 1 + 바람개비 1 + 수소 높이 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, plinthFor, tag, A_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, PROBES, type Pt, type Seg, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { bladeG, pvMat } from '../power';

const D = EXP.h2;
const L = STATIONS['future-h2'].labels;
const CX = -0.12;
const SRC: [number, number] = [-0.92, -0.42];
const OFF: Pt = [0, 0, 0.02];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것 ──
  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.stoneDark);
  addStat(c, s, top, [cylG(0.17, 0.36, 'y', -0.98, 0.21, 0.06, 28)], M.iron);
  addStat(c, s, top, [0.1, 0.32].map((y) => cylG(0.18, 0.02, 'y', -0.98, y, 0.06, 28)), M.steel);
  addStat(c, s, top, [cylG(0.17, 0.28, 'y', -0.98, 0.17, 0.5, 28)], M.glass);
  addStat(c, s, top, [cylG(0.16, 0.22, 'y', -0.98, 0.145, 0.5, 28)], M.water);
  // 수소 만드는 곳: 유리 통 + 위아래 테
  addStat(c, s, top, [cylG(0.24, 0.5, 'y', CX, 0.3, 0.1, 34)], M.glass);
  addStat(c, s, top, [cylG(0.26, 0.05, 'y', CX, 0.055, 0.1, 34), cylG(0.26, 0.05, 'y', CX, 0.57, 0.1, 34), cylG(0.075, 0.14, 'y', CX, 0.66, 0.1, 20)], M.steel);
  // 관
  const fuel: Pt[] = [[-0.82, 0.24, 0.06], [CX, 0.24, 0.1], [CX, 0.42, 0.1]];
  const water: Pt[] = [[-0.82, 0.14, 0.5], [-0.42, 0.14, 0.5], [-0.42, 0.14, 0.16], [CX, 0.14, 0.12], [CX, 0.4, 0.1]];
  const h2: Pt[] = [[CX, 0.36, 0.1], [0.36, 0.36, 0.22], [0.72, 0.36, 0.3], [0.86, 0.36, 0.3]];
  const air: Pt[] = [[CX, 0.62, 0.1], [CX, 0.86, 0.1], [CX - 0.05, 1.1, 0.08], [CX + 0.05, 1.42, 0.05]];
  const keep: Pt[] = [[CX, 0.62, 0.1], [CX, 0.82, 0.1], [0.86, 0.82, -0.42], [0.86, 0.26, -0.42]];
  const oxy: Pt[] = [[CX + 0.1, 0.5, 0.2], [CX + 0.12, 0.62, 0.38], [CX + 0.14, 0.85, 0.46], [CX + 0.18, 1.1, 0.5]];
  const pipe = (p: Pt[], r: number): THREE.BufferGeometry[] => p.slice(1).map((q, i) => rodG(p[i]!, q, r, 14));
  addStat(c, s, top, [...pipe(fuel.slice(0, 2), 0.035), ...pipe(water.slice(0, 4), 0.035), ...pipe(h2, 0.035), ...pipe(keep, 0.035)], M.glass);
  // 수소 탱크 / 저장 통
  addStat(c, s, top, [new THREE.SphereGeometry(0.21, 30, 20).translate(0.96, 0.34, 0.3)], M.glass);
  addStat(c, s, top, [-1, 1].flatMap((k) => [rodG([0.96 + k * 0.14, 0.03, 0.42], [0.96 + k * 0.12, 0.22, 0.36], 0.013), rodG([0.96 + k * 0.14, 0.03, 0.18], [0.96 + k * 0.12, 0.22, 0.24], 0.013)]), M.steel);
  addStat(c, s, top, [cylG(0.18, 0.4, 'y', 0.86, 0.23, -0.42, 28)], c.P.get('nw:storeCan', () => new THREE.MeshStandardMaterial({ color: 0x5b7fae, roughness: 0.5, metalness: 0.2 })));
  addStat(c, s, top, [cylG(0.19, 0.03, 'y', 0.86, 0.44, -0.42, 28), cylG(0.19, 0.03, 'y', 0.86, 0.06, -0.42, 28)], M.steel);
  // 전선 두 가닥(물을 나누는 전기 → 만드는 곳)
  const wire: Pt[] = [[SRC[0] + 0.26, 0.1, SRC[1]], [-0.42, 0.1, SRC[1]], [-0.42, 0.1, -0.02], [CX - 0.2, 0.1, 0.04]];
  addStat(c, s, top, pairG(wire, 0.0075, OFF), M.copper);

  // ── 바뀌는 것: 전기를 만드는 것 셋 ──
  const [sx, sz] = SRC;
  const coal = new THREE.Mesh(mergeGeos([boxG(0.44, 0.24, 0.26, sx, 0.15, sz), cylG(0.05, 0.62, 'y', sx - 0.13, 0.34, sz, 18, 0.07), boxG(0.18, 0.1, 0.2, sx + 0.1, 0.32, sz)]), M.brick);
  const pvg = boxG(0.5, 0.02, 0.34, 0, 0, 0);
  pvg.rotateX(0.62);
  pvg.translate(sx, 0.22, sz);
  const pv = new THREE.Mesh(pvg, pvMat(c));
  const pvLeg = new THREE.Mesh(mergeGeos([rodG([sx - 0.18, 0.03, sz - 0.08], [sx - 0.18, 0.27, sz - 0.08], 0.012), rodG([sx + 0.18, 0.03, sz - 0.08], [sx + 0.18, 0.27, sz - 0.08], 0.012), rodG([sx - 0.18, 0.03, sz + 0.1], [sx - 0.18, 0.14, sz + 0.1], 0.012), rodG([sx + 0.18, 0.03, sz + 0.1], [sx + 0.18, 0.14, sz + 0.1], 0.012), boxG(0.1, 0.12, 0.1, sx + 0.22, 0.09, sz)]), M.steel);
  const tower = new THREE.Mesh(mergeGeos([cylG(0.016, 0.72, 'y', sx, 0.39, sz, 14, 0.028), boxG(0.06, 0.06, 0.14, sx, 0.76, sz), boxG(0.28, 0.12, 0.14, sx + 0.14, 0.09, sz)]), M.white); // 밑동 상자에서 전선이 나온다
  const rg: THREE.BufferGeometry[] = [cylG(0.024, 0.05, 'z', 0, 0, 0, 16)];
  for (let i = 0; i < 3; i++) {
    const b = bladeG(0.3);
    b.rotateY(-0.6);
    b.translate(0, 0.015, 0);
    b.rotateZ((i * Math.PI * 2) / 3);
    rg.push(b);
  }
  const rotor = new THREE.Mesh(mergeGeos(rg), M.white);
  rotor.position.set(sx, 0.76, sz + 0.1);
  const level = new THREE.Mesh(new THREE.SphereGeometry(0.195, 28, 18), M.h2);
  level.position.set(0.96, 0.34, 0.3);

  const fuelD = new FlowDots(fuel, 9, 0.024, M.coal);
  const waterD = new FlowDots(water, 13, 0.022, M.drop);
  const h2D = new FlowDots(h2, 11, 0.023, M.h2);
  const airD = new FlowDots(air, 9, 0.035, M.co2);
  const keepD = new FlowDots(keep, 18, 0.026, M.co2);
  const oxyD = new FlowDots(oxy, 7, 0.02, M.o2);
  const elecD = new FlowDots(shift(wire, OFF), 12, 0.016, M.elec);
  const stackD = new FlowDots([[sx - 0.13, 0.66, sz], [sx - 0.15, 0.95, sz], [sx - 0.06, 1.36, sz]], 8, 0.035, M.co2);
  g.add(coal, pv, pvLeg, tower, rotor, level, fuelD.mesh, waterD.mesh, h2D.mesh, airD.mesh, keepD.mesh, oxyD.mesh, elecD.mesh, stackD.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.fuel!, -0.98, 0.48, 0.1);
  tg(L.water!, -0.98, 0.07, 0.72);
  tg(L.maker!, CX, 0.075, 0.42);
  tg(L.tank!, 0.96, 0.075, 0.56);
  tg(L.store!, 0.92, 0.6, -0.36);
  tg(L.power!, -0.56, 0.55, -0.5);
  // 나오는 기체의 이름표는 그 기체가 지나는 곳에 붙는다: 회색 = 위로 나가는 곳, 파란색 = 저장 통 가는 관, 초록색 = 산소(석탄 발전소면 굴뚝에도)
  const co2T = tag(L.co2!, 0.055, A_COLOR);
  const o2T = tag(L.o2!, 0.055, A_COLOR);
  o2T.position.set(CX + 0.33, 1.14, 0.46);
  g.add(co2T, o2T);

  // ── 상태 ──
  let route = 0;
  let power = 0;
  /** 따라가기: 0 쉼, 아니면 지난 시간 */
  let run = 0;
  let got = [false, false, false, false];
  let judged = false;
  let won = false;
  let segR: Seg | null = null;
  let segP: Seg | null = null;
  let pBox: HTMLElement | null = null;
  let say: HTMLElement | null = null;
  let list: HTMLElement[] = [];
  const need = (): number => (lab.easy ? 3 : 4);
  const paint = (): void => {
    if (pBox) pBox.style.display = route === 2 ? '' : 'none';
    if (say) {
      say.style.display = lab.easy ? '' : 'none';
      say.textContent = D.say[route]!;
    }
    list.forEach((e, i) => {
      e.style.display = i < need() ? '' : 'none';
      e.textContent = `${got[i] ? '✓' : '○'} ${D.finds[i]}`;
    });
  };
  const change = (): void => {
    run = 0;
    judged = false;
    lab.res?.set('', '');
    paint();
  };
  const judge = (): void => {
    const dirty = route === 2 && power === 0;
    got[dirty ? 3 : route] = true;
    paint();
    if (!won && got.slice(0, need()).every(Boolean)) {
      won = true;
      return void lab.res?.set('ok', D.success);
    }
    if (dirty) lab.res?.set(lab.easy ? 'bad' : 'ok', D.coal);
    else lab.res?.set('ok', [D.grey, D.blue, D.green][route]!);
  };
  const go = (): void => {
    run = 0.001;
    judged = false;
    lab.res?.set('info', D.say[route]!);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-h2'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(0, 1.55, 2.85), target: W(0, 0.5, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      segR = pickSeg(p, D.route, D.routes, 'route', (i) => (lab.user(), (route = i), change()));
      const n0 = p.body.childElementCount;
      segP = pickSeg(p, D.power, D.powers, 'power', (i) => (lab.user(), (power = i), change()));
      pBox = el('div');
      pBox.append(...[...p.body.children].slice(n0));
      p.body.appendChild(pBox);
      say = el('p', 'nw-state');
      p.body.appendChild(say);
      addRow(p, btn(D.go, 'go', () => (lab.user(), go()), 'mk-btn mk-btn-primary'));
      p.body.appendChild(el('div', 'nw-sec', D.find));
      list = [0, 1, 2, 3].map((i) => {
        const e = el('p', 'nw-state');
        e.dataset.k = `find${i}`;
        p.body.appendChild(e);
        return e;
      });
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      got = [false, false, false, false];
      won = false;
      change();
    },
    reset: () => {
      route = power = 0;
      got = [false, false, false, false];
      won = false;
      segR?.set(0);
      segP?.set(0);
      change();
    },
    demo: () => {
      lab.after(0.8, () => ((route = 2), segR?.set(2), paint()));
      lab.after(1.4, go);
      lab.after(7.6, () => ((power = 2), segP?.set(2), change()));
      lab.after(8.4, go);
      lab.after(13, () => (lab.demoing = false));
    },
    exit: () => {
      segR = segP = null;
      pBox = say = null;
      list = [];
    }
  });
  tags.add(STATIONS['future-h2'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  /** 지금 흐르는 단계(살펴보지 않을 때는 초록색 길 + 바람이 늘 흐른다) */
  const now = (): { r: number; p: number; t: number } => (lab.on ? { r: route, p: power, t: run } : { r: 2, p: 2, t: 9 });
  const F = {
    fuel: () => now().t > 0 && now().r < 2,
    water: () => now().t > 0 && now().r === 2,
    h2: () => now().t > 1.1,
    air: () => now().t > 1.1 && now().r === 0,
    keep: () => now().t > 1.1 && now().r === 1,
    stack: () => now().t > 0 && now().r === 2 && now().p === 0
  };
  PROBES.list.push(
    { name: 'h2-fuel', live: F.fuel, dots: [fuelD] },
    { name: 'h2-water', live: F.water, dots: [waterD, elecD] },
    { name: 'h2-out', live: F.h2, dots: [h2D] },
    { name: 'h2-oxygen', live: () => F.h2() && F.water(), dots: [oxyD] },
    { name: 'h2-air', live: F.air, dots: [airD] },
    { name: 'h2-keep', live: F.keep, dots: [keepD] },
    { name: 'h2-stack', live: F.stack, dots: [stackD] }
  );

  let lv = 0.3;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (lab.on && run > 0) {
        run += d;
        if (run > 4 && !judged) {
          judged = true;
          judge();
        }
      }
      const q = now();
      // 다른 길을 볼 때도 고른 것은 (멈춘 채) 서 있다 — 전선이 빈 곳에서 시작해 보이지 않게
      coal.visible = q.p === 0;
      pv.visible = pvLeg.visible = q.p === 1;
      tower.visible = rotor.visible = q.p === 2;
      o2T.visible = q.r === 2;
      co2T.visible = q.r < 2 || q.p === 0;
      if (q.r === 0) co2T.position.set(CX + 0.26, 1.2, 0.08);
      else if (q.r === 1) co2T.position.set(0.36, 0.95, -0.12);
      else co2T.position.set(sx + 0.14, 1.2, sz);
      if (F.water() && q.p === 2) rotor.rotation.z -= d * 3.4;
      fuelD.update(d, F.fuel() ? 0.42 : 0);
      waterD.update(d, F.water() ? 0.42 : 0);
      elecD.update(d, F.water() ? 0.5 : 0);
      h2D.update(d, F.h2() ? 0.42 : 0);
      oxyD.update(d, F.h2() && F.water() ? 0.3 : 0);
      airD.update(d, F.air() ? 0.34 : 0);
      keepD.update(d, F.keep() ? 0.5 : 0);
      stackD.update(d, F.stack() ? 0.34 : 0);
      lv = ease(lv, F.h2() ? 1 : 0.3, d, q.t > 0 ? 0.9 : 6);
      level.scale.setScalar(lv);
    },
    dispose: () => lab.dispose()
  };
}
