// machine-jenny 「제니 방적기: 뽑기·꼬기·감기」(주인) — 나무 틀 위 가락 여덟(왼쪽 끝), 앞쪽 큰 바퀴 → 끈 → 가락 밑 북(drum) → 가락이 모두 함께 돎,
// 조방사 수레(물림대)가 틀 위를 오가고, 철사 막이가 가락 위에서 내려와 실을 감게 한다. 오른쪽 끝에는 조방사 실패 걸이.
// 체험: 뽑기(수레 당김 → 섬유가 길게 늘어남) → 꼬기(바퀴 → 가락 돎 → 실 무늬가 꼬임) → 감기(철사 막이 내려옴 + 수레 되돌아감 → 실패에 감김)를 세 번.
// 실패: 꼬기 전에 감기(실이 처져 풀림) · 뽑기 없이 꼬기(굵은 실) · 차례 틀림. 시범 보기는 세 번을 스스로 돌려 성공으로 끝난다. 글은 data.ts 의 JENNY(M2-003~012).
// 가락 수(여덟)는 모형의 수다 — 처음 기계의 가락 수는 기록이 뚜렷하지 않다(HM2-03). 그래서 「단순하게 그린 모형」 꼬리표를 붙인다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, collapseKeep, rigid, A_COLOR, clamp01, smooth } from '../common';
import { JENNY, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { frame, frontView, row, box, cyl, spokedWheel, twistTexture, Timeline } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = JENNY.exp;
const L = JENNY.labels;
const N = 8;
const SX = -0.7; // 가락 x
const TIP = 0.5; // 가락 끝 y
const HOME = -0.36; // 수레 제자리
const OUT = 0.5; // 수레 당긴 자리
const RACK: [number, number] = [0.74, 0.66];
type Act = 0 | 1 | 2; // 뽑기 · 꼬기 · 감기
type Anim = { kind: 'draw' | 'twist' | 'wind' | 'failWind' | 'failTwist'; t: number; dur: number } | null;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, JENNY.title, JENNY.part, 1.28);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  // ── 틀 ──
  for (const zz of [-0.28, 0.28]) {
    body.add(box(M.woodDark, [1.7, 0.04, 0.04], [0, 0.48, zz]), box(M.woodDark, [1.7, 0.04, 0.04], [0, 0.14, zz]));
    for (const xx of [-0.82, -0.1, 0.82]) body.add(box(M.woodDark, [0.05, 0.48, 0.05], [xx, 0.24, zz]));
  }
  body.add(box(M.wood, [0.12, 0.03, 0.6], [SX, 0.24, 0]), box(M.wood, [0.08, 0.03, 0.6], [SX + 0.02, 0.44, 0]));
  // 조방사 실패 걸이(오른쪽 끝, 비스듬한 판) + 실패 여덟
  const rack = box(M.wood, [0.05, 0.3, 0.6], [RACK[0] + 0.04, RACK[1], 0]);
  rack.rotation.z = -0.35;
  body.add(rack);
  const zs = Array.from({ length: N }, (_, k) => -0.21 + (k * 0.42) / (N - 1));
  const rv: THREE.BufferGeometry[] = [];
  for (const zz of zs) {
    const b = new THREE.CylinderGeometry(0.028, 0.028, 0.08, 10);
    b.rotateZ(Math.PI / 2 - 0.35);
    b.translate(RACK[0] + 0.02, RACK[1] + 0.03, zz);
    rv.push(b);
  }
  body.add(new THREE.Mesh(mergeGeometries(rv, false)!, M.cotton));
  // ── 가락 여덟(정적 한 덩이) + 북(drum) ──
  const sg: THREE.BufferGeometry[] = [];
  for (const zz of zs) {
    const a = new THREE.CylinderGeometry(0.005, 0.005, 0.28, 6);
    a.translate(SX, 0.36, zz);
    sg.push(a);
    const w = new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8);
    w.translate(SX, 0.26, zz);
    sg.push(w);
  }
  const spindles = new THREE.Mesh(mergeGeometries(sg, false)!, M.steel);
  body.add(spindles);
  const drum = cyl(M.woodLight, 0.05, 0.62, [SX, 0.18, 0], 'z', 16);
  body.add(drum);
  // ── 큰 바퀴(앞쪽, 축 z) + 손잡이 + 끈 ──
  const wheelHold = new THREE.Group();
  wheelHold.position.set(-0.36, 0.62, -0.36);
  body.add(wheelHold);
  const wheel = spokedWheel(0.3, 0.014, 8, M.wood, 0.03);
  wheelHold.add(wheel);
  const handle = cyl(M.woodDark, 0.012, 0.1, [0.22, 0, -0.06], 'z', 6);
  wheel.add(handle);
  body.add(box(M.woodDark, [0.04, 0.5, 0.04], [-0.36, 0.37, -0.33]));
  const bandM = c.P.get('mc:band', () => new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 }));
  const band = new THREE.Mesh(bandLoop([-0.36, 0.62], 0.3, [SX, 0.18], 0.05, -0.36), bandM);
  body.add(band);
  body.add(cyl(M.woodLight, 0.05, 0.03, [SX, 0.18, -0.36], 'z', 14));
  // ── 철사 막이(가락 위) ──
  const fallerHold = new THREE.Group();
  body.add(fallerHold);
  const faller = new THREE.Group();
  fallerHold.add(faller);
  faller.add(cyl(M.steel, 0.004, 0.56, [SX + 0.05, 0, 0], 'z', 6), box(M.ironDark, [0.02, 0.02, 0.02], [SX + 0.05, 0, 0.29]));
  faller.position.y = 0.53;
  // ── 조방사 수레(물림대 둘) + 실을 늘이는 막대(손잡이) ──
  const carHold = new THREE.Group();
  body.add(carHold);
  const car = new THREE.Group();
  carHold.add(car);
  car.add(box(M.wood, [0.05, 0.03, 0.66], [0, 0.5, 0]), box(M.wood, [0.05, 0.03, 0.66], [0, 0.535, 0]));
  for (const zz of [-0.3, 0.3]) car.add(cyl(M.ironDark, 0.018, 0.02, [0, 0.47, zz], 'z', 10));
  const barHold = new THREE.Group();
  car.add(barHold);
  barHold.add(box(M.woodDark, [0.03, 0.2, 0.03], [0.02, 0.62, 0.32]), box(M.woodDark, [0.1, 0.03, 0.03], [0.05, 0.72, 0.32]));
  car.position.x = HOME;
  // ── 실(가락 끝 → 물림대), 조방사(물림대 → 실패 걸이), 감긴 실 ──
  const tex = twistTexture();
  tex.repeat.set(6, 1);
  const strandM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, transparent: true });
  const st: THREE.BufferGeometry[] = [];
  const rg: THREE.BufferGeometry[] = [];
  const cg: THREE.BufferGeometry[] = [];
  for (const zz of zs) {
    const a = new THREE.CylinderGeometry(0.004, 0.004, 1, 5, 1, true);
    a.rotateZ(Math.PI / 2);
    a.translate(0.5, 0, zz);
    st.push(a);
    rg.push(a.clone());
    const cp = new THREE.CylinderGeometry(0.02, 0.012, 0.09, 10);
    cp.translate(0, 0.045, zz);
    cg.push(cp);
  }
  const strands = new THREE.Mesh(mergeGeometries(st, false)!, strandM);
  strands.position.set(SX, TIP, 0);
  g.add(strands);
  const roving = new THREE.Mesh(mergeGeometries(rg, false)!, M.cotton);
  g.add(roving);
  const cops = new THREE.Mesh(mergeGeometries(cg, false)!, M.yarn);
  cops.position.set(SX, 0.27, 0);
  g.add(cops);
  collapseKeep(body, [spindles, drum, wheelHold, band, fallerHold, carHold]);
  rigid([car, barHold, faller], [barHold]); // 수레·막대·철사 막이는 묶음째 움직이니 안의 부품을 한 메시로

  const ex = new Explode(
    [
      { obj: wheelHold, dir: [0, 0.3, -1], dist: 0.3, label: L.wheel },
      { obj: band, dir: [0, 0, -1], dist: 0.18, label: L.band, labelOffset: [0, -0.05, -0.02] },
      { obj: spindles, dir: [-1, 0.5, 0], dist: 0.28, label: L.spindle },
      { obj: carHold, dir: [0, 1, 0], dist: 0.32, label: L.carriage, labelOffset: [0, 0.06, -0.3] },
      // 막대의 이름표 자리는 수레 좌표(제자리 HOME)라 HOME 만큼 옮겨 모형 좌표로 맞춘다
      { obj: barHold, dir: [0, 0, 1], dist: 0.2, label: L.bar, labelOffset: [HOME, 0.14, 0] },
      { obj: fallerHold, dir: [0, 1, -0.4], dist: 0.24, label: L.faller }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.06 }
  );
  g.add(ex.labels);

  const marker = new Marker(0.07);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let drawn = false;
  let twisted = false;
  let count = 0;
  let anim: Anim = null;
  let carX = HOME;
  let thick = 1.8; // 실 굵기(배)
  let twistK = 0; // 꼬인 정도 0~1(무늬 색)
  let copK = 0;
  let sag = 0; // 실 처짐(실패)
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; tip: HTMLElement; count: HTMLElement; btns: HTMLButtonElement[] } | null = null;

  const next = (): Act => (!drawn ? 0 : !twisted ? 1 : 2);
  const paint = (): void => {
    if (!ui) return;
    const n = next();
    ui.btns.forEach((b, i) => b.classList.toggle('mc-blink', easy && !demo && !anim && count < 3 && i === n));
    ui.tip.textContent = easy && count < 3 ? T.tips[n]! : '';
    ui.count.textContent = fill(T.count, { 번: count });
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    drawn = twisted = false;
    count = 0;
    anim = null;
    carX = HOME;
    thick = 1.8;
    twistK = 0;
    copK = 0;
    sag = 0;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const act = (a: Act): void => {
    if (anim || !ui) return;
    if (count >= 3) {
      count = 0;
      copK = 0;
    }
    marker.hide();
    sag = 0;
    if (a === 0) {
      if (drawn) return fail(T.failOrder);
      anim = { kind: 'draw', t: 0, dur: 1.3 };
      if (!demo) ui.res.set('', '');
    } else if (a === 1) {
      if (!drawn) {
        anim = { kind: 'failTwist', t: 0, dur: 1.3 };
        if (!demo) ui.res.set('', '');
      } else if (twisted) return fail(T.failOrder);
      else {
        anim = { kind: 'twist', t: 0, dur: 1.3 };
        if (!demo) ui.res.set('', '');
      }
    } else {
      if (!drawn) return fail(T.failOrder);
      if (!twisted) {
        anim = { kind: 'failWind', t: 0, dur: 1.4 };
        if (!demo) ui.res.set('', '');
      } else {
        anim = { kind: 'wind', t: 0, dur: 1.5 };
        if (!demo) ui.res.set('', '');
      }
    }
    paint();
  };
  const fail = (msg: string): void => {
    ui?.res.set('bad', msg);
    paint();
  };
  const finish = (a: NonNullable<Anim>): void => {
    if (!ui) return;
    if (a.kind === 'draw') {
      drawn = true;
    } else if (a.kind === 'twist') {
      twisted = true;
    } else if (a.kind === 'wind') {
      drawn = twisted = false;
      count++;
      thick = 1.8;
      twistK = 0;
      if (count >= 3) ui.res.set('ok', demo ? T.demoDone : T.ok);
      else if (!demo) ui.res.set('info', T.oneDone);
      if (count >= 3) demo = false;
    } else if (a.kind === 'failTwist') {
      marker.at(g, [SX + 0.25, TIP + 0.02, 0.24], 0);
      ui.res.set('bad', T.failTwist);
      twistK = 0;
    } else if (a.kind === 'failWind') {
      marker.at(g, [SX + 0.3, TIP - 0.05, 0.24], 0);
      ui.res.set('bad', T.failWind);
      drawn = twisted = false;
      thick = 1.8;
    }
    paint();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    for (let k = 0; k < 3; k++) {
      tl.add(0.4, () => act(0));
      tl.add(1.6, () => act(1));
      tl.add(1.6, () => act(2));
      tl.add(1.8, () => undefined);
    }
  };

  const view = frontView(f, 2.3, 1.15, 0.38, 0.1);
  const exp = new Exp({
    title: JENNY.title,
    line: JENNY.line,
    desc: JENNY.desc,
    view,
    orbit: [1.0, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        resetRun();
      });
      p.text(T.how);
      const steps = el('div', 'mc-steps');
      const btns = T.steps.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (demo) {
            tl.cancel();
            demo = false;
          }
          act(i as Act);
        });
        steps.appendChild(b);
        return b;
      });
      p.body.appendChild(steps);
      const cnt = el('p', 'mc-count');
      p.body.appendChild(cnt);
      const tip = el('div', 'mc-tip');
      p.body.appendChild(tip);
      const res = resultLine(p.body);
      ui = { res, tip, count: cnt, btns };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      explodeSlider(p, ex, UI.explode);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('faster'));
      p.body.appendChild(n);
      resetRun();
      setHook('__mcA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[JENNY.id], A_COLOR),
    exit: () => {
      resetRun();
      ex.set(0, true);
      ui = null;
      setHook('__mcA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    act: (i: number) => act(i as Act),
    state: () => ({ id: JENNY.id, easy, demo, drawn, twisted, count, anim: anim?.kind ?? '', kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: JENNY.id, title: JENNY.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: JENNY.desc });

  let fallY = 0.53;
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      ex.update(dt0);
      let spin = 0.25;
      let fallTo = 0.53;
      if (anim) {
        anim.t += dt;
        const k = clamp01(anim.t / anim.dur);
        const e = smooth(0, 1, k);
        if (anim.kind === 'draw') {
          carX = HOME + (OUT - HOME) * e;
          thick = 1.8 - 0.8 * e;
        } else if (anim.kind === 'twist') {
          spin = 9;
          twistK = e;
        } else if (anim.kind === 'failTwist') {
          spin = 9;
          thick = 1.8 + 0.8 * e;
          twistK = e * 0.6;
        } else if (anim.kind === 'wind') {
          fallTo = 0.36;
          spin = 6;
          carX = OUT + (HOME - OUT) * e;
          copK = (count + e) / 3;
        } else if (anim.kind === 'failWind') {
          fallTo = 0.36;
          carX = OUT + (HOME - OUT) * e;
          sag = e;
        }
        if (k >= 1) {
          const a = anim;
          anim = null;
          finish(a);
        }
      }
      fallY += (fallTo - fallY) * Math.min(1, dt * 8);
      faller.position.y = fallY;
      wheel.rotation.z -= dt * spin * 0.35;
      drum.rotation.y -= dt * spin * 2;
      tex.offset.x -= dt * (spin > 1 ? spin * 0.5 : 0);
      car.position.x = carX;
      // 실: 가락 끝 → 물림대
      const len = carX - SX;
      strands.scale.set(len, thick, 1);
      strands.rotation.z = -sag * 0.35;
      strandM.opacity = 1 - sag * 0.55;
      strandM.color.setRGB(1, 1 - twistK * 0.06, 1 - twistK * 0.16);
      // 조방사: 물림대 → 실패 걸이
      const dx = RACK[0] - carX;
      const dy = RACK[1] - TIP;
      roving.position.set(carX, TIP + 0.02, 0);
      roving.rotation.z = Math.atan2(dy, dx);
      roving.scale.set(Math.hypot(dx, dy), 1.6, 1);
      cops.scale.y = 0.15 + copK * 1.0;
    },
    dispose() {
      setHook('__mcA', null);
    }
  };
}

/** 두 바퀴를 잇는 끈 두 가닥(x-y 평면, z 고정) */
function bandLoop(a: [number, number], ra: number, b: [number, number], rb: number, z: number): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const Ln = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const beta = Math.asin((ra - rb) / Ln);
  for (const s of [1, -1]) {
    const th = ang + s * (Math.PI / 2 + beta);
    const p1 = [a[0] + ra * Math.cos(th), a[1] + ra * Math.sin(th)] as const;
    const p2 = [b[0] + rb * Math.cos(th), b[1] + rb * Math.sin(th)] as const;
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const geo = new THREE.CylinderGeometry(0.004, 0.004, len, 4);
    geo.rotateZ(Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) - Math.PI / 2);
    geo.translate((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, z);
    out.push(geo);
  }
  return mergeGeometries(out, false)!;
}
