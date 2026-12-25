// fire-wind 「풍차」 — 날개가 바닥과 나란히 도는 풍차(세로축). 바람(왼쪽 → 오른쪽)이 앞쪽 날개를 밀면 축이 돌고, 축 위 줄 감는 통에 줄이 감겨 추가 올라간다(EV1-006).
// 도는 방향: 앞쪽(+z) 날개가 +x 로 밀리므로 y축 둘레 +. 통의 뒤쪽(−z)은 −x 로 가서 도르래를 넘어온 줄을 끌어당긴다 → 추가 오른다.
// 가림벽은 뒤쪽 날개로 오는 바람을 막는 체험 장치(옛 풍차가 그랬다고 말하지 않는다). 없으면 축 양쪽을 똑같이 밀어 힘이 맞서고 돌지 않는다.
// 실패 둘: 가림벽 없음 · 바람이 약해 무거운 추를 못 듦. 바람이 멈추면 추가 줄을 풀며 내려오고 날개는 거꾸로 돈다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Arrow3, clamp01, ease, photoStand, plinthFor, A_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, FlowDots, Lab, SMALL, addStat, bar, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, v3, worldOf } from '../kit';

const D = EXP.wind;
const L = STATIONS['fire-wind'].labels;
const AX = -0.42;
const R = 0.5;
/** 줄 감는 통 반지름·높이, 도르래 x */
const DR = 0.06;
const DY = 1.24;
const PX = 0.98;
const LOW = 0.02;
const HIGH = 0.82;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // 틀: 뒤 기둥 둘 + 앞으로 나온 팔, 도르래 축
  addStat(
    c,
    s,
    top,
    [
      boxG(0.06, 1.42, 0.06, AX, 0.71, -0.68),
      boxG(0.06, 1.42, 0.06, PX + 0.05, 0.71, -0.68),
      boxG(PX - AX + 0.11, 0.05, 0.06, (AX + PX) / 2 + 0.025, 1.42, -0.68),
      boxG(0.06, 0.05, 0.74, AX, 1.42, -0.32),
      boxG(0.05, 0.05, 0.74, PX, 1.42, -0.36),
      rodG([AX, 1.15, -0.68], [AX, 1.4, -0.42], 0.018),
      rodG([PX, 1.15, -0.68], [PX, 1.4, -0.42], 0.018),
      cylG(0.1, 0.04, 'y', AX, 0.02, 0, 20)
    ],
    M.wood
  );
  addStat(c, s, top, [rodG([PX, DY - 0.05, -0.1], [PX, DY - 0.05, -0.02], 0.008), rodG([PX, 1.4, -0.09], [PX, DY - 0.05, -0.09], 0.008), rodG([PX, 1.4, -0.03], [PX, DY - 0.05, -0.03], 0.008), cylG(0.05, 0.02, 'z', PX, DY - 0.05, -0.06, 20)], M.iron);
  addStat(c, s, top, [cylG(0.14, 0.012, 'y', PX + 0.05, 0.006, -0.06, 24)], M.stone);

  // 도는 것: 세로축 + 통 + 날개 6
  const rot: THREE.BufferGeometry[] = [cylG(0.022, 1.38, 'y', 0, 0.7, 0, 12), cylG(DR, 0.12, 'y', 0, DY, 0, 20), cylG(DR + 0.02, 0.012, 'y', 0, DY - 0.066, 0, 20), cylG(DR + 0.02, 0.012, 'y', 0, DY + 0.066, 0, 20)];
  const sails: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    for (const y of [0.22, 0.98]) {
      const r = rodG([0, y, 0], [R, y, 0], 0.011);
      r.rotateY(a);
      rot.push(r);
    }
    const p = boxG(R - 0.12, 0.72, 0.012, 0.12 + (R - 0.12) / 2, 0.6, 0);
    p.rotateY(a);
    sails.push(p);
  }
  const mill = new THREE.Group();
  mill.position.set(AX, 0, 0);
  mill.add(new THREE.Mesh(mergeGeos(rot), M.woodDark), new THREE.Mesh(mergeGeos(sails), M.paper));
  const wall = new THREE.Mesh(mergeGeos([boxG(0.04, 0.96, 0.52, 0, 0.5, 0), boxG(0.16, 0.03, 0.56, 0, 0.015, 0)]), M.brick);
  wall.position.set(-1.02, 0, -0.33);
  const rope = new THREE.Mesh(rodG([AX, DY, -DR], [PX, DY, -DR], 0.006), M.rope);
  const drop = new THREE.Mesh(cylG(0.006, 1, 'y', 0, -0.5, 0, 6), M.rope);
  drop.position.set(PX + 0.05, DY - 0.05, -DR);
  const load = new THREE.Mesh(mergeGeos([cylG(0.08, 0.14, 'y', 0, 0.07, 0, 20, 0.095), cylG(0.018, 0.06, 'y', 0, 0.17, 0, 10)]), M.iron);
  const front = new FlowDots([[-1.28, 0.62, 0.34], [0.35, 0.62, 0.34], [1.2, 0.66, 0.42]] as Pt[], 9, 0.018, M.wind);
  const back = new FlowDots([[-1.28, 0.62, -0.34], [-1.06, 0.62, -0.34]] as Pt[], 9, 0.018, M.wind);
  const aF = new Arrow3(M.wind, 0.022);
  const aB = new Arrow3(M.wind, 0.022);
  g.add(mill, wall, rope, drop, load, front.mesh, back.mesh, aF.group, aB.group);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.sail!, AX + 0.28, 0.1, 0.5);
  tg(L.shaft!, AX + 0.24, 1.42, 0.1);
  tg(L.wind!, -1.14, 0.82, 0.36);
  tg(L.wall!, -1.1, 1.12, -0.3);
  tg(L.weight!, PX + 0.05, 0.08, 0.24);
  photoStand(c, s, top, { lx: 0.46, lz: -0.55, y: 0.66, width: 0.62, index: 2 });

  // ── 상태 ──
  let wind = 0;
  let walled = false;
  let heavy = false;
  let h = LOW;
  let w = 0;
  let ang = 0;
  let won = false;
  let last = '';
  let segs: Seg[] = [];
  let hBar: Bar | null = null;

  /** 추를 올리는 빠르기(m/s). 0 = 들지 못함 */
  const lift = (): number => (wind === 0 || !walled ? 0 : wind === 1 ? (heavy ? 0 : 0.12) : heavy ? 0.16 : 0.26);
  const say = (): void => {
    if (won) return;
    const v = lift();
    let k: 'bad' | 'info' = 'info';
    let m = '';
    if (wind === 0) m = h > LOW + 0.02 ? D.down : D.idle;
    else if (!walled) [k, m] = ['bad', D.badWall];
    else if (v === 0) [k, m] = ['bad', D.badWeak];
    else m = D.up;
    if (m === last) return;
    last = m;
    lab.res?.set(k, m);
  };
  const change = (): void => {
    won = false;
    last = '';
    say();
  };
  const sync = (): void => {
    segs[0]?.set(wind);
    segs[1]?.set(walled ? 0 : 1);
    segs[2]?.set(heavy ? 1 : 0);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-wind'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(-0.25, 1.95, 2.75), target: W(0, 0.62, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      segs = [
        pickSeg(p, D.wind, D.winds, 'wind', (i) => (lab.user(), (wind = i), change())),
        pickSeg(p, D.wall, D.walls, 'wall', (i) => (lab.user(), (walled = i === 0), change()), 1),
        pickSeg(p, D.weight, D.weights, 'load', (i) => (lab.user(), (heavy = i === 1), change()))
      ];
      hBar = bar(p.body, D.height, 'rgba(92,184,90,.8)');
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    reset: () => {
      wind = 0;
      walled = heavy = won = false;
      h = LOW;
      w = 0;
      last = '';
      sync();
    },
    demo: () => {
      lab.after(0.8, () => ((walled = true), sync()));
      lab.after(1.8, () => ((wind = 2), sync(), change()));
    },
    exit: () => {
      segs = [];
      hBar = null;
    }
  });
  tags.add(STATIONS['fire-wind'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  let idleT = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      let v: number;
      if (lab.on) {
        v = lift();
        if (v === 0 && h > LOW) v = wind === 0 || !walled ? -0.22 : -0.1;
      } else {
        // 전시 모습: 바람이 불었다 멎었다 하며 추가 오르내린다
        idleT = (idleT + d) % 14;
        v = idleT < 8 ? 0.13 : -0.17;
      }
      if ((v > 0 && h >= HIGH) || (v < 0 && h <= LOW)) v = 0;
      w = v === 0 && (h >= HIGH - 1e-3 || h <= LOW + 1e-3) ? 0 : ease(w, v / DR, d, 5);
      h = Math.min(HIGH, Math.max(LOW, h + w * DR * d));
      ang += w * d;
      // 줄이 감긴 길이와 날개가 돈 각은 늘 같다(통 반지름 DR)
      mill.rotation.y = ang;
      const showWall = lab.on ? walled : true;
      wall.visible = showWall;
      const blow = lab.on ? wind : idleT < 8 ? 2 : 0;
      front.update(d, blow * 0.75);
      back.setPath(showWall ? [[-1.28, 0.62, -0.34], [-1.06, 0.62, -0.34]] : [[-1.28, 0.62, -0.34], [0.35, 0.62, -0.34], [0.9, 0.66, -0.4]]);
      back.update(d, showWall ? 0 : blow * 0.75);
      const size = lab.on && heavy ? 1.35 : 0.9;
      load.scale.setScalar(size);
      load.position.set(PX + 0.05, h, -DR);
      drop.scale.y = Math.max(0.01, DY - 0.05 - (h + 0.2 * size));
      const arrows = blow > 0 && (!lab.on || lab.easy);
      const q = 0.03 * Math.sin(t * 5);
      aF.visible = arrows;
      aB.visible = arrows && !showWall;
      if (arrows) {
        const len = 0.18 + 0.1 * blow;
        aF.set(v3(AX - len + q - 0.04, 0.8, 0.56), v3(AX + 0.1 + q, 0.8, 0.56));
        aB.set(v3(AX - len + q - 0.04, 1.06, -0.4), v3(AX + 0.1 + q, 1.06, -0.4));
      }
      if (!lab.on) return;
      hBar?.set(clamp01((h - LOW) / (HIGH - LOW)));
      if (!won && h >= HIGH - 0.002 && wind > 0) {
        won = true;
        last = '';
        lab.demoing = false;
        lab.res?.set('ok', D.success);
      } else if (!won && wind === 0 && last === D.down && h <= LOW + 0.002) say();
    },
    dispose: () => lab.dispose()
  };
}
