// spark-korea 전기가 우리나라에 오다 — 카드 넷(전등·전기 회사·전차·발전소)을 1887·1898·1899·1900년 자리에 놓는다(값 표 E1-072~077).
// 맞으면 그 자리의 작은 모형이 올라오고 불이 들어온다. 틀리면 카드가 제자리로 돌아오고 까닭이 나온다. 회사 이름은 가린 꼴 그대로(값 표 비고).

import * as THREE from 'three';
import { type Ctx, type Part, StationLab, frameOf, plinth, register, light, photoStand, boxG, cylG, mergeGeos, rigid, ease, D_COLOR } from '../common';
import { STATIONS, E_KOREA as E, fill } from '../data';
import { SLOTS } from '../zone';
import { plantGeo } from './lamp';

const XS = [-1.14, -0.4, 0.34, 1.08];

export function buildKorea(c: Ctx): Part {
  const t = STATIONS['spark-korea'];
  const s = SLOTS['spark-korea'];
  const M = c.M;
  const f = frameOf(c, s, plinth(c, s, t));
  const Z = 0.12;
  // 연도 띠(한 줄 길) + 칸
  f.S(boxG(2.9, 0.012, 0.05, 0, 0.006, 0.52), M.copper);
  XS.forEach((x, i) => {
    f.S(boxG(0.6, 0.02, 0.56, x, 0.01, Z), M.cream);
    f.S(cylG(0.035, 0.035, 0.02, x, 0.004, 0.52, 16), M.copper);
    c.labels.add(fill(E.yearUnit, { 해: E.years[i]! }), f.W(x, 0.05, 0.62), { yaw: s.yaw, color: D_COLOR });
  });
  // 모형 넷(받침판 위 y=0 에 앉음)
  const pl = plantGeo(0, 0, 0.95);
  const wins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) for (const y of [0.13, 0.28]) wins.push(boxG(0.07, 0.08, 0.006, -0.13 + i * 0.13, y, 0.122));
  const models: THREE.Group[] = [
    // 아크등: 기둥 끝의 두 탄소 막대 사이 불빛
    rigid([
      [mergeGeos([cylG(0.09, 0.11, 0.04), cylG(0.018, 0.024, 0.5, 0, 0.04), boxG(0.2, 0.016, 0.016, 0.08, 0.535, 0), cylG(0.07, 0.03, 0.03, 0.16, 0.5, 0)]), M.dark],
      [mergeGeos([cylG(0.007, 0.007, 0.08, 0.16, 0.42, 0, 8), cylG(0.007, 0.007, 0.07, 0.16, 0.32, 0, 8)]), M.black],
      [boxG(0.05, 0.012, 0.05, 0.16, 0.31, 0), M.brass],
      [cylG(0.055, 0.055, 0.2, 0.16, 0.31, 0, 20), M.glass]
    ]),
    rigid([
      [boxG(0.46, 0.38, 0.24, 0, 0.19, 0), M.brick],
      [mergeGeos([boxG(0.5, 0.03, 0.28, 0, 0.395, 0), boxG(0.2, 0.06, 0.2, 0, 0.44, 0)]), M.roof],
      [boxG(0.48, 0.02, 0.25, 0, 0.21, 0), M.cream]
    ]),
    rigid([
      [mergeGeos([boxG(0.42, 0.12, 0.18, 0, 0.13, 0)]), M.green],
      [mergeGeos([-0.2, -0.07, 0.07, 0.2].flatMap((x) => [boxG(0.016, 0.15, 0.016, x, 0.26, 0.08), boxG(0.016, 0.15, 0.016, x, 0.26, -0.08)])), M.cream],
      [mergeGeos([boxG(0.48, 0.025, 0.22, 0, 0.345, 0), boxG(0.3, 0.03, 0.12, 0, 0.37, 0)]), M.roof],
      [mergeGeos([-0.12, 0.12].flatMap((x) => [-0.07, 0.07].map((z) => new THREE.CylinderGeometry(0.045, 0.045, 0.014, 18).rotateX(Math.PI / 2).translate(x, 0.049, z)))), M.dark],
      [new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6).rotateZ(-0.6).translate(0.05, 0.46, 0), M.dark]
    ]),
    rigid([[pl.brick, M.brick], [pl.roof, M.roof]])
  ];
  // 불빛(모형마다 하나)
  const lm = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x3a3428, emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.6 }));
  const lights = [
    new THREE.SphereGeometry(0.02, 12, 8).translate(0.16, 0.405, 0),
    mergeGeos(wins),
    new THREE.SphereGeometry(0.022, 12, 8).translate(0.225, 0.15, 0),
    pl.win
  ];
  models.forEach((m, i) => {
    m.add(new THREE.Mesh(lights[i]!, lm[i]!));
    m.position.set(XS[i]!, 0.02, Z);
    f.g.add(m);
  });
  // 전차가 다니는 짧은 길과 전선
  f.S(mergeGeos([boxG(0.58, 0.004, 0.008, XS[2]!, 0.022, Z + 0.07), boxG(0.58, 0.004, 0.008, XS[2]!, 0.022, Z - 0.07)]), M.steel);
  // 카드(책상 뒤쪽에 세워 둔 이름표는 창에서 고른다) — 놓인 자리의 이름표
  const names = [t.labels.arc!, t.labels.office!, t.labels.tram!, t.labels.plant!];
  names.forEach((n, i) => f.label(n, XS[i]! + (i === 0 ? 0.02 : 0), 0.69, Z + 0.02));
  photoStand(c, f, { lx: -0.77, lz: -0.6, width: 0.42, y: 0.98 });
  photoStand(c, f, { lx: 0.71, lz: -0.6, width: 0.42, y: 0.98, index: 1 });
  light(c, [s.pos[0], 5.2, s.pos[1] + 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.42 });

  const S = { pick: -1, placed: [false, false, false, false], k: [0, 0, 0, 0] };
  let pc: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  let py: { set(i: number): void; list: HTMLButtonElement[] } | null = null;
  const put = (l: StationLab, year: number): void => {
    if (S.pick < 0) return l.info(E.first);
    const card = S.pick;
    S.pick = -1;
    if (card !== year) return l.fail(E.bad[card]!);
    S.placed[card] = true;
    if (S.placed.every(Boolean)) l.win(E.ok, E.why, E.whyBad);
    else l.info(E.placed[card]!);
  };
  const lab = new StationLab(c, {
    t,
    color: D_COLOR,
    view: f.view(3.25, 1.15, 0.42),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple'],
    ui(l, host) {
      const order = [2, 0, 3, 1];
      pc = l.pick(host, E.pickCard, order.map((i) => (l.easy ? `${E.cards[i]} — ${E.hints[i]}` : E.cards[i]!)), 'cardslot', (j) => {
        if (S.placed[order[j]!]) return;
        S.pick = order[j]!;
      });
      pc.list.forEach((b, j) => {
        b.dataset.k = `card${order[j]}`;
        b.dataset.card = String(order[j]);
        if (l.easy) b.style.flexBasis = '46%';
      });
      py = l.pick(host, E.pickYear, E.years.map((y) => fill(E.yearUnit, { 해: y })), 'year', (i) => put(l, i));
      py.list.forEach((b) => (b.style.flexBasis = '20%'));
    },
    paint() {
      pc?.list.forEach((b) => {
        const i = Number(b.dataset.card);
        b.classList.toggle('sel', S.pick === i);
        b.classList.toggle('done', S.placed[i]!);
      });
      py?.list.forEach((b, i) => b.classList.toggle('done', S.placed[i]!));
    },
    reset() {
      S.pick = -1;
      S.placed = [false, false, false, false];
    },
    demo(l) {
      [0, 1, 2, 3].forEach((i) => {
        l.after(0.5 + i * 2.4, () => (S.pick = i));
        l.after(1.5 + i * 2.4, () => put(l, i));
      });
      l.after(10.6, () => l.demoEnd());
    },
    idle() {
      S.pick = -1;
      S.placed = [true, true, true, true];
    },
    state: () => ({ pick: S.pick, placed: S.placed.map(Number).join('') })
  });
  lab.s.idle();
  register(c, f, lab, 1.5);
  return {
    update(dt0, time) {
      const dt = lab.step(dt0);
      models.forEach((m, i) => {
        S.k[i] = ease(S.k[i]!, S.placed[i] ? 1 : 0, dt, 6);
        const k = S.k[i]!;
        m.visible = k > 0.03;
        m.scale.setScalar(Math.max(0.001, k));
        lm[i]!.emissiveIntensity = Math.max(0, k * 2 - 1) * (i === 0 ? 7 : 3);
      });
      models[2]!.position.x = XS[2]! + Math.sin(time * 0.9) * 0.05 * S.k[2]!;
    }
  };
}
