// renew-windpower 「풍력 발전」 — 바람은 앞(+z)에서 뒤(−z)로 분다. 날개는 기둥 앞에서 바람을 받는다(기둥 뒤에서 받지 않는다).
// 날개 → 축 → 상자 속 발전기 → 기둥 속 전선 → 바다 밑·땅속 전선 → 마을 전등 셋. 왼쪽 땅 위와 오른쪽 바다 위 가운데 한 곳에 세운다(EV2-015).
// 셈(체험용): 바람 1·2·3(바다 위는 한 단계 세게) × 각도 몫(나란히 0 · 비스듬히 2 · 납작하게 0) → 전등 4·6·8 에서 하나씩.
// 실패: 바람이 약함(EV2-020) / 날개가 나란함 / 날개가 납작함 / 땅 위라 모자람.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, ease, photoStand, plinthFor, tagSheet, B_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, Lab, SMALL, addRow, addStat, bar, boxG, cylG, FlowDots, localGroup, mergeGeos, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { Village, bladeG, genG } from '../power';

const D = EXP.wind;
const L = STATIONS['renew-windpower'].labels;
const PX = [-0.42, 0.72];
const TZ = -0.12;
const HUB = 1.0;
const R = 0.52;
const SHARE = [0, 2, 0];
/** 전선 두 가닥의 반 간격 */
const OFF: Pt = [0.014, 0, 0.014];
/** 날개 각도(뿌리에서 끝으로 가는 축 둘레): 나란히 = 90°, 비스듬히 = 약 34°, 납작하게 = 0°. 음수라야 −z 로 부는 바람이 앞에서 보아 시계 방향으로 민다 */
const PITCH = [-Math.PI / 2, -0.6, 0];

/** 창 안 그림: 위에서 내려다본 날개 한 장. 바람은 아래(앞)에서 위(뒤)로, 점선 = 날개가 도는 면(늘 바람을 마주 봄), 굵은 막대 = 날개 한 장의 각도(3D 와 같은 쪽으로 튼다) */
function cutView(parent: HTMLElement): (i: number) => void {
  const C = D.cut;
  const box = document.createElement('div');
  box.dataset.k = 'cut';
  parent.appendChild(box);
  const arrow = (x: number, y: number, dx: number, dy: number, col: string): string => {
    const n = Math.hypot(dx, dy);
    const ux = dx / n;
    const uy = dy / n;
    const ex = x + dx;
    const ey = y + dy;
    return `<path d="M${x} ${y}L${ex - ux * 7} ${ey - uy * 7}" stroke="${col}" stroke-width="4" fill="none"/><path d="M${ex} ${ey}L${ex - ux * 11 - uy * 7} ${ey - uy * 11 + ux * 7}L${ex - ux * 11 + uy * 7} ${ey - uy * 11 - ux * 7}Z" fill="${col}"/>`;
  };
  return (i) => {
    const deg = [90, 34, 0][i]!;
    const push = i === 1 ? arrow(172, 50, 52, 0, '#f2c230') : i === 2 ? arrow(150, 42, 0, -32, '#ff8a70') : '';
    const at = i === 1 ? 'x="232" y="43"' : i === 2 ? 'x="164" y="20"' : 'x="176" y="26"';
    box.innerHTML = `<svg viewBox="0 0 320 112" role="img" aria-label="${C.cap}" style="display:block;width:100%;height:112px;flex:none" font-size="13" font-weight="800"><path d="M20 50H306" stroke="currentColor" stroke-opacity=".55" stroke-width="2" stroke-dasharray="6 6"/>${[70, 110, 190, 230].map((x) => arrow(x, 104, 0, -34, '#6cc4ea')).join('')}<rect x="112" y="45" width="76" height="10" rx="5" fill="#f3efe4" stroke="#5a6470" stroke-width="2" transform="rotate(${deg} 150 50)"/>${push}<text x="20" y="42" fill="currentColor">${C.plane}</text><text x="20" y="92" fill="#6cc4ea">${C.wind}</text><text ${at} fill="currentColor">${C.push[i]}</text></svg><p class="mk-exp-note" style="margin:2px 0 6px">${C.cap}</p>`;
  };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 땅(왼쪽)과 바다(오른쪽) ──
  addStat(c, s, top, [boxG(1.42, 0.1, 1.46, -0.55, 0.05, 0)], M.grass);
  addStat(c, s, top, [boxG(0.06, 0.09, 1.46, 0.18, 0.045, 0)], M.stoneDark);
  addStat(c, s, top, [boxG(1.05, 0.02, 1.46, 0.735, 0.01, 0)], M.soil);
  addStat(c, s, top, [boxG(1.05, 0.06, 1.46, 0.735, 0.05, 0)], M.water);
  // 세울 자리 둘: 땅 위 받침, 바닷속에 박은 받침 기둥
  addStat(c, s, top, [cylG(0.11, 0.03, 'y', PX[0]!, 0.115, TZ, 28)], M.stoneDark);
  addStat(c, s, top, [cylG(0.05, 0.14, 'y', PX[1]!, 0.09, TZ, 20), cylG(0.08, 0.012, 'y', PX[1]!, 0.165, TZ, 24)], c.P.get('rn:yellow', () => new THREE.MeshStandardMaterial({ color: 0xe8b52a, roughness: 0.6 })));
  // 마을
  const homes: Pt[] = [
    [-1.08, 0.1, 0.34],
    [-0.8, 0.1, 0.44],
    [-0.52, 0.1, 0.5]
  ];
  const town = new Village(c, s, top, homes, 0.19);
  // 전선 길(땅과 바다 바닥 위)
  const cable = (i: number): Pt[] => [
    [PX[i]!, 0.128, TZ + 0.06],
    [PX[i]!, i ? 0.03 : 0.112, 0.3],
    ...(i ? ([[0.22, 0.03, 0.3], [0.15, 0.112, 0.3]] as Pt[]) : []),
    [-0.45, 0.112, 0.3],
    [-1.08, 0.112, 0.2]
  ];
  // 전선은 두 가닥(발전기에서 나가 집들을 거쳐 되돌아오는 닫힌 길) — 집마다 뒤쪽으로 두 가닥이 들어간다
  addStat(
    c,
    s,
    top,
    [
      ...[0, 1].flatMap((i) => pairG(cable(i), 0.006, OFF)),
      ...homes.flatMap(([x, , z]) => {
        const zw = 0.3 - ((-0.45 - x) / 0.63) * 0.1;
        return [-1, 1].map((k) => rodG([x + k * 0.03, 0.118, zw + k * OFF[2]], [x + k * 0.03, 0.118, z - 0.08], 0.005));
      })
    ],
    M.copper
  );

  // ── 풍력 발전기(기둥 + 상자 + 날개) ──
  const rig = new THREE.Group();
  const tower = new THREE.Mesh(cylG(0.026, HUB - 0.13, 'y', 0, (HUB - 0.13) / 2, 0, 20, 0.044), M.wall);
  const shell = boxG(0.12, 0.13, 0.32, 0, HUB - 0.06, -0.06);
  const skin = new THREE.Mesh(shell, M.glass);
  skin.renderOrder = 4;
  const gn = genG(0, 0, 0, 0.044, -0.06);
  for (const q of [...gn.iron, ...gn.copper]) {
    q.rotateY(Math.PI / 2);
    q.translate(0, HUB - 0.06, -0.12);
  }
  rig.add(tower, skin, new THREE.Mesh(mergeGeos(gn.iron), M.iron), new THREE.Mesh(mergeGeos(gn.copper), M.copper));
  const rotor = new THREE.Group();
  rotor.position.set(0, HUB - 0.06, 0.13);
  rotor.add(new THREE.Mesh(mergeGeos([cylG(0.035, 0.05, 'z', 0, 0, 0, 20), new THREE.SphereGeometry(0.035, 18, 12).translate(0, 0, 0.025), cylG(0.011, 0.2, 'z', 0, 0, -0.1, 10)]), M.steel));
  const bladeGeo = bladeG(R);
  const blades = [0, 1, 2].map((i) => {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    const b = new THREE.Mesh(bladeGeo, M.wall);
    b.position.y = 0.03;
    arm.add(b);
    rotor.add(arm);
    return b;
  });
  rig.add(rotor);
  // 바람 점: 앞에서 뒤로 여러 줄
  const winds = [-0.42, 0, 0.42].map((dx, i) => new FlowDots([[dx, 0, 0.9], [dx, 0, -0.6]], 9, 0.0155 + (i === 1 ? 0.002 : 0), M.wind));
  const windG = new THREE.Group();
  winds.forEach((w, i) => {
    w.mesh.position.y = HUB - 0.06 + (i === 1 ? 0.24 : -0.12);
    windG.add(w.mesh);
  });
  const elec = new FlowDots(shift(cable(0), OFF), 16, 0.015, M.elec);
  g.add(rig, windG, elec.mesh, town.win.mesh);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.land!, -0.42, 0.055, 0.745);
  tg(L.sea!, 0.74, 0.055, 0.745);
  tg(L.lamp!, -1.02, 0.42, 0.42);
  // 움직이는 발전기에 붙는 이름표는 발전기를 따라간다
  const names = new THREE.Group();
  g.add(names);
  photoStand(c, s, top, { lx: -1.0, lz: -0.6, y: 0.78, width: 0.46, index: 2 });
  photoStand(c, s, top, { lx: 0.24, lz: -0.66, y: 0.56, width: 0.42, index: 0 });

  // ── 상태 ──
  let wind = 0;
  let pitch = 0;
  let place = 0;
  let x = PX[0]!;
  let w = 0;
  let ph = PITCH[0]!;
  let segs: Seg[] = [];
  let pb: Bar | null = null;
  let windRow: HTMLElement[] = [];
  let goal: HTMLElement | null = null;
  let cut: ((i: number) => void) | null = null;

  const make = (): number => Math.min(8, (wind + 1 + place) * SHARE[pitch]!);
  const lampsOf = (v: number): number => (v >= 7.9 ? 3 : v >= 5.9 ? 2 : v >= 3.9 ? 1 : 0);
  const change = (): void => {
    lab.res?.set('', '');
  };
  const sync = (): void => {
    segs[0]?.set(wind);
    segs[1]?.set(pitch);
    segs[2]?.set(place);
    cut?.(pitch);
  };
  const judge = (): void => {
    lab.demoing = false;
    const n = lampsOf(make());
    if (pitch === 0) lab.res?.set('bad', D.badFeather);
    else if (pitch === 2) lab.res?.set('bad', D.badFlat);
    else if (lab.easy ? n === 3 : n >= 2) lab.res?.set('ok', lab.easy ? D.success : D.successN);
    else if (n === 0) lab.res?.set('bad', D.badWeak);
    else lab.res?.set('bad', fill(place === 0 ? D.badMore : D.badMoreWind, { 수: n }));
  };
  const level = (): void => {
    const fix = !lab.easy;
    if (fix) wind = 1;
    windRow.forEach((e) => (e.style.display = fix ? 'none' : ''));
    if (goal) goal.style.display = fix ? '' : 'none';
    change();
    sync();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-windpower'],
    exp: D,
    notes: ['exp', 'simple', 'size'],
    view: { pos: W(-0.75, 1.7, 2.95), target: W(0.05, 0.62, 0) },
    bubbleY: top + 1.8,
    controls: (p) => {
      goal = p.body.appendChild(document.createElement('p'));
      goal.className = 'rn-tip';
      goal.textContent = D.howN;
      const n0 = p.body.childElementCount;
      const a = pickSeg(p, D.wind, D.winds, 'wind', (i) => (lab.user(), (wind = i), change()));
      windRow = [...p.body.children].slice(n0) as HTMLElement[];
      const b = pickSeg(p, D.pitch, D.pitches, 'pitch', (i) => (lab.user(), (pitch = i), change(), sync()));
      cut = cutView(p.body);
      segs = [a, b, pickSeg(p, D.place, D.places, 'place', (i) => (lab.user(), (place = i), change()))];
      pb = bar(p.body, D.bar, 'rgba(224,173,42,.85)');
      addRow(p, btn(D.go, 'go', () => (lab.user(), judge()), 'mk-btn mk-btn-primary'));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level,
    reset: () => {
      wind = pitch = place = 0;
      level();
    },
    demo: () => {
      lab.after(0.8, () => ((pitch = 1), sync()));
      if (lab.easy) lab.after(2.0, () => ((wind = 2), sync()));
      lab.after(3.4, () => ((place = 1), sync()));
      lab.after(6.4, judge);
    },
    exit: () => {
      segs = [];
      pb = null;
      windRow = [];
      goal = null;
      cut = null;
    }
  });
  tags.add(STATIONS['renew-windpower'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });
  // 발전기 이름표 묶음(발전기와 함께 옮겨 간다)
  names.add(
    tagSheet(
      [
        { text: L.blade!, pos: [0.02, HUB + 0.54, 0.16], color: B_COLOR },
        { text: L.box!, pos: [0.24, HUB - 0.42, 0.05], color: B_COLOR },
        { text: L.tower!, pos: [0.17, 0.34, 0.05], color: B_COLOR },
        { text: L.wind!, pos: [-0.74, HUB + 0.2, 0.75], color: B_COLOR }
      ],
      0.055
    )
  );

  let was = -1;
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const pl = lab.on ? place : 0;
      const pt = lab.on ? pitch : 1;
      const wd = lab.on ? wind + 1 + place : 3;
      const v = Math.min(8, wd * SHARE[pt]!);
      x = ease(x, PX[pl]!, d, 4);
      const lift = Math.sin(Math.min(1, Math.abs(x - PX[pl]!) / 1.14) * Math.PI) * 0.12;
      rig.position.set(x, 0.13 + (x - PX[0]!) * 0.035 + lift, TZ);
      windG.position.set(x, 0.13, TZ);
      names.position.set(x, 0.13, TZ);
      ph = ease(ph, PITCH[pt]!, d, 6);
      for (const b of blades) b.rotation.y = ph;
      w = ease(w, Math.abs(x - PX[pl]!) > 0.05 ? 0 : v * 0.55, d, 1.4);
      if (w < 0.03) w = 0;
      // 앞(+z)에서 보아 시계 방향: 비스듬한 날개를 바람이 옆으로 민다
      rotor.rotation.z -= w * d;
      winds.forEach((q) => q.update(d, 0.25 + wd * 0.3));
      const n = lampsOf((w / 0.55) * 1.03);
      town.count(n);
      if (pl !== was) {
        was = pl;
        elec.setPath(shift(cable(pl), OFF));
      }
      elec.update(d, n > 0 ? 0.35 + n * 0.12 : 0);
      pb?.set(w / 0.55 / 8);
    },
    dispose: () => lab.dispose()
  };
}
