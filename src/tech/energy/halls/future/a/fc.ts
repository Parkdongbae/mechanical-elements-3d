// future-fc 「연료 전지」 — 수소 탱크 → 연료 전지(수소 쪽·가운데 반응 칸·산소 쪽) → 전선 두 가닥 → 전동기, 물은 산소 쪽 아래로 나온다(EV2-010).
// 네 곳(수소 관·공기 들이는 곳·전선·물 관)을 눌러 잇고 돌린다. 하나라도 끊으면 바로 멈추고 까닭을 말한다. 수소를 다 쓰면 멈춘다(모아 두는 장치가 아님).
// 속 보기: 산소 쪽 → 가운데 칸 차례로 옆으로 뗀다(떼는 동안 선과 관은 빼 둔다).
// 그리기 호출: 세 겹 3 + 이은 것 4 + 수소 높이 1 + 날개 1 + 점 4.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, el, photoStand, plinthFor, A_COLOR } from '../common';
import { EXP, STATIONS } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, PROBES, type Pt, type Seg, SMALL, addRow, addStat, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, worldOf } from '../kit';

const D = EXP.fc;
const L = STATIONS['future-fc'].labels;
/** 세 겹의 x(닫힘), 두께, 가운데 높이 */
const LX = [-0.14, 0, 0.14];
const CY = 0.5;
const MX = 0.98;
const MY = 0.42;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  addStat(c, s, top, [boxG(2.5, 0.03, 1.46, 0, 0.015, 0)], M.stoneDark);
  // 수소 탱크, 연료 전지 받침, 전동기 받침, 물그릇
  addStat(c, s, top, [cylG(0.18, 0.72, 'y', -0.98, 0.42, 0, 30)], M.glass);
  addStat(c, s, top, [cylG(0.19, 0.04, 'y', -0.98, 0.05, 0, 30), cylG(0.19, 0.04, 'y', -0.98, 0.79, 0, 30), cylG(0.05, 0.08, 'y', -0.98, 0.85, 0, 18), boxG(0.84, 0.05, 0.5, 0.15, 0.225, -0.02), ...[-0.2, 0.5].flatMap((x) => [-0.2, 0.16].map((z) => rodG([x, 0.03, z], [x, 0.21, z], 0.014)))], M.steel);
  addStat(c, s, top, [boxG(0.12, MY - 0.12, 0.16, MX, (MY - 0.12) / 2 + 0.03, -0.06), cylG(0.115, 0.26, 'z', MX, MY, -0.06, 28), cylG(0.122, 0.03, 'z', MX, MY, 0.05, 28), cylG(0.122, 0.03, 'z', MX, MY, -0.17, 28)], M.iron);
  addStat(c, s, top, [cylG(0.13, 0.02, 'y', 0.14, 0.045, 0.52, 28), new THREE.TorusGeometry(0.13, 0.014, 8, 32).rotateX(Math.PI / 2).translate(0.14, 0.075, 0.52)], M.steel);
  addStat(c, s, top, [cylG(0.118, 0.012, 'y', 0.14, 0.066, 0.52, 28)], M.water);

  // ── 연료 전지 세 겹(속이 비쳐 보이는 판) ──
  const slab = (color: number, w: number): THREE.Mesh => new THREE.Mesh(mergeGeos([boxG(w, 0.48, 0.4, 0, 0, 0)]), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.62, roughness: 0.35, depthWrite: false }));
  const layers = [slab(0x2cc0b4, 0.13), slab(0xf3f6fa, 0.1), slab(0xe86a8a, 0.13)];
  layers.forEach((m, i) => {
    m.position.set(LX[i]!, CY, -0.02);
    m.renderOrder = 2;
  });
  // ── 이은 것 넷 ──
  const h2p: Pt[] = [[-0.8, 0.55, 0], [-0.21, 0.55, 0]];
  const airp: Pt[] = [[0.5, 0.6, 0.42], [0.36, 0.6, 0.26], [0.21, 0.6, 0.04]];
  const wat: Pt[] = [[0.14, 0.26, 0.02], [0.14, 0.15, 0.1], [0.14, 0.15, 0.46], [0.14, 0.07, 0.52]];
  // 전기 길: 수소 쪽 → 전동기 → 산소 쪽(닫힌 길)
  const loop: Pt[] = [[LX[0]!, CY + 0.25, -0.02], [LX[0]!, 1.02, -0.02], [MX - 0.06, 1.02, -0.02], [MX - 0.06, MY + 0.1, -0.02], [MX + 0.06, MY + 0.1, -0.1], [MX + 0.06, 0.92, -0.1], [LX[2]!, 0.92, -0.1], [LX[2]!, CY + 0.25, -0.1]];
  const pipe = (p: Pt[], r: number): THREE.BufferGeometry[] => p.slice(1).map((q, i) => rodG(p[i]!, q, r, 14));
  const parts = [
    new THREE.Mesh(mergeGeos(pipe(h2p, 0.036)), M.glass),
    new THREE.Mesh(mergeGeos([...pipe(airp, 0.036), new THREE.CylinderGeometry(0.09, 0.036, 0.1, 22, 1, true).rotateX(Math.PI / 2).translate(0.5, 0.6, 0.46)]), M.glass),
    new THREE.Mesh(mergeGeos([...pipe(loop.slice(0, 4), 0.011), ...pipe(loop.slice(4), 0.011)]), M.copper),
    new THREE.Mesh(mergeGeos(pipe(wat.slice(0, 3), 0.032)), M.glass)
  ];
  const level = new THREE.Mesh(cylG(0.168, 0.66, 'y', 0, 0.33, 0, 30), M.h2);
  level.position.set(-0.98, 0.08, 0);
  const fan: THREE.BufferGeometry[] = [cylG(0.03, 0.05, 'z', 0, 0, 0, 16)];
  for (let i = 0; i < 4; i++) {
    const b = boxG(0.07, 0.2, 0.01, 0, 0.12, 0);
    b.rotateY(0.5);
    b.rotateZ((i * Math.PI) / 2);
    fan.push(b);
  }
  const rotor = new THREE.Mesh(mergeGeos(fan), M.brass);
  rotor.position.set(MX, MY, 0.12);
  // 수소는 가운데 칸을 지나 산소 쪽까지 간다
  const h2D = new FlowDots([...h2p, [LX[2]!, 0.55, 0]], 13, 0.021, M.h2);
  const airD = new FlowDots([[0.53, 0.6, 0.66], ...airp, [LX[2]!, 0.58, 0.02]], 9, 0.021, M.o2);
  const elecD = new FlowDots(loop, 30, 0.017, M.elec);
  const watD = new FlowDots(wat, 8, 0.02, M.drop);
  g.add(...layers, ...parts, level, rotor, h2D.mesh, airD.mesh, elecD.mesh, watD.mesh);
  photoStand(c, s, top, { lx: 0.62, lz: -0.6, y: 1.32, width: 0.62 });

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.tank!, -0.98, 0.98, 0.05);
  tg(L.air!, 0.42, 0.38, 0.52);
  tg(L.cell!, -0.12, 0.17, 0.27);
  tg(L.motor!, MX, 0.09, 0.2);
  tg(L.drop!, 0.38, 0.07, 0.56);
  tg(L.hs!, -0.42, 0.86, 0.1);
  tg(L.os!, 0.36, 0.84, 0.0);

  // ── 상태 ──
  const link = [false, false, false, false];
  let fuel = 1;
  let open = 0;
  let run = false;
  let linkB: HTMLButtonElement[] = [];
  let tankSeg: Seg | null = null;
  let openSeg: Seg | null = null;
  let openSay: HTMLElement | null = null;
  const paint = (): void => {
    const next = link.indexOf(false);
    linkB.forEach((b, i) => {
      b.classList.toggle('nw-on', link[i]!);
      b.classList.toggle('nw-blink', lab.easy && i === next);
    });
    tankSeg?.set(fuel > 0 ? 1 : 0);
    if (openSay) openSay.textContent = D.openSay[open]!;
  };
  const why = (): string => (open ? D.openFirst : fuel <= 0 ? D.badTank : !link[0] ? D.badH2 : !link[1] ? D.badAir : !link[2] ? D.badWire : !link[3] ? D.badDrop : '');
  const judge = (): void => {
    const w = why();
    run = !w;
    lab.res?.set(w ? 'bad' : 'ok', w || D.success);
  };
  /** 조작이 바뀌었다: 돌던 중이면 바로 다시 따진다(끊으면 멈춘다) */
  const change = (): void => {
    if (run) judge();
    else lab.res?.set('', '');
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['future-fc'],
    exp: D,
    notes: ['simple', 'size', 'bigger'],
    view: { pos: W(0, 1.45, 2.85), target: W(0, 0.55, 0) },
    bubbleY: top + 1.85,
    controls: (p) => {
      p.body.appendChild(el('div', 'nw-sec', D.link));
      const grid = el('div', 'nw-row');
      linkB = D.links.map((t, i) => btn(t, `link${i}`, () => (lab.user(), (link[i] = !link[i]), change())));
      grid.append(...linkB);
      p.body.appendChild(grid);
      tankSeg = pickSeg(p, D.tank, D.tanks, 'tank', (i) => (lab.user(), (fuel = i), change()), 1);
      addRow(p, btn(D.go, 'go', () => (lab.user(), judge(), paint()), 'mk-btn mk-btn-primary'));
      openSeg = pickSeg(p, D.open, D.opens, 'open', (i) => (lab.user(), (open = i), change()));
      openSay = el('p', 'nw-state');
      p.body.appendChild(openSay);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      link.fill(false);
      run = false;
      fuel = lab.easy ? 1 : 0;
      paint();
    },
    reset: () => {
      link.fill(false);
      run = false;
      open = 0;
      openSeg?.set(0);
      fuel = lab.easy ? 1 : 0;
      paint();
    },
    demo: () => {
      fuel = 1;
      paint();
      for (let i = 0; i < 4; i++) lab.after(0.7 + i * 0.8, () => ((link[i] = true), paint()));
      lab.after(4.2, () => ((lab.demoing = false), judge()));
    },
    exit: () => {
      linkB = [];
      tankSeg = openSeg = null;
      openSay = null;
    }
  });
  tags.add(STATIONS['future-fc'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  const live = (): boolean => !lab.on || (run && open === 0 && fuel > 0 && link.every(Boolean));
  PROBES.list.push({ name: 'fc', live, dots: [h2D, airD, elecD, watD] });

  let w = 0;
  let lv = 1;
  const ex = [0, 0, 0];
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (lab.on && run) {
        fuel = Math.max(0, fuel - d / 36);
        if (fuel <= 0) {
          run = false;
          lab.res?.set('bad', D.empty);
          paint();
        }
      }
      lv = ease(lv, lab.on ? fuel : 0.8, d, 5);
      level.scale.y = Math.max(0.004, lv);
      level.visible = lv > 0.01;
      const o = lab.on ? open : 0;
      ex[2] = ease(ex[2]!, o >= 1 ? 0.26 : 0, d, 5);
      ex[1] = ease(ex[1]!, o >= 2 ? 0.13 : 0, d, 5);
      layers.forEach((m, i) => (m.position.x = LX[i]! + ex[i]!));
      parts.forEach((m, i) => (m.visible = !lab.on || (link[i]! && open === 0)));
      const on = live();
      h2D.update(d, on ? 0.35 : 0);
      airD.update(d, on ? 0.35 : 0);
      elecD.update(d, on ? 0.8 : 0);
      watD.update(d, on ? 0.2 : 0);
      w = ease(w, on ? 9 : 0, d, on ? 2 : 4);
      rotor.rotation.z -= w * d;
    },
    dispose: () => lab.dispose()
  };
}
