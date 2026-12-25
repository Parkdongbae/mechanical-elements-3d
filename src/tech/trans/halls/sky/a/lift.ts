// sky-balloon-lift 「열기구 띄우기」 — 둥근 받침 위에 줄 네 가닥으로 묶인 작은 열기구(단순하게 그린 모형): 투명한 풍선 · 안의 공기 공(온도에 따라 파랑 → 주황) ·
// 불(버너) · 바구니 · 위로 뜨는 힘(초록)과 짐의 무게(보라) 화살표. 위로 뜨는 힘이 짐의 무게보다 크면 줄이 팽팽해질 때까지 떠오르고, 작으면 받침에 내려앉는다.
// 계산(R-06 체험용): 풍선 부피 1,000 m³, 공기 밀도 ρ(T) = 1.225 × 288.15 / (T + 273.15) kg/m³, 위로 뜨는 힘 = 부피 × (ρ바깥 − ρ안) kg.
//   바깥 15 ℃·안 100 ℃ → 약 280 kg, 바깥 30 ℃·안 100 ℃ → 약 220 kg(data.ts LIFT.exp.calc 와 같은 값).
//   짐은 가벼움 200 kg · 무거움 300 kg(초안의 250/350 kg 은 「보통」 과제 — 바깥 30 ℃ — 에서 손잡이 끝 120 ℃로도 뜨지 못해 바꿈).
// 체험: 「안의 공기 온도」 손잡이로 목표 온도를 정하고 「불 켜기」 → 안의 공기가 그 온도까지 데워진다. 다 데워지면 판정한다.
//   실패 까닭: 안과 밖이 같음 / 짐이 무거움 / 바깥이 더워 차이가 줄어 못 뜸(15 ℃였다면 떴을 때).
//   쉬움은 막대 옆 「뜬다 / 가라앉는다」 안내, 보통은 안내 없이 「바깥 30 ℃ · 200 kg」 과제. 「떼어 보기」는 풍선 천·안의 공기·바구니를 떼어 놓는다.
//   「시범 보기」는 15 ℃ · 200 kg 에서 90 ℃로 데워 떠오르고 성공 글로 끝난다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { type Ctx, type Part, type TagBag, Exp, Arrow, tag, el, resultLine, levelRow, infoInto, light, plinthFor, slotView, clamp01, A_COLOR, HOT, COLD, LIFT as LIFT_C, WEIGHT } from '../common';
import { LIFT, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';

const L = LIFT;
const E = L.exp;
const VOL = 1000;
const OUTS = [15, 30];
const LOADS = [200, 300];
const T_MAX = 120;
/** 공기 밀도(kg/m³) — 해면 기준 1.225 kg/m³(15 ℃)에서 절대 온도에 반비례 */
export const rho = (t: number): number => (1.225 * 288.15) / (t + 273.15);
/** 위로 뜨는 힘(kg) */
export const liftKg = (tIn: number, tOut: number): number => VOL * (rho(tOut) - rho(tIn));

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const M = c.M;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const root = new THREE.Group();
  root.position.set(x, top, z);
  root.rotation.y = s.yaw;
  c.kit.root.add(root);
  // 묶는 고리 넷(받침 위, 정적)
  const fixed = new THREE.Group();
  const ANCH: [number, number][] = [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32]
  ];
  for (const [ax, az] of ANCH) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 4, 10), M.steelDark);
    ring.position.set(ax, 0.03, az);
    fixed.add(ring);
  }
  root.add(fixed);
  mergeStatic(fixed);
  // 떠오르는 묶음(풍선 · 안의 공기 · 불 · 바구니 · 화살표)
  const fly = new THREE.Group();
  root.add(fly);
  const ER = 0.42;
  const EY = 0.95; // 풍선 가운데(묶음 원점 = 바구니 바닥)
  const envMat = new THREE.MeshStandardMaterial({ color: 0xf2e6cc, roughness: 0.6, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const env = new THREE.Mesh(new THREE.SphereGeometry(ER, 28, 16), envMat);
  env.scale.set(1, 1.1, 1);
  env.position.y = EY;
  const seams = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.005, 12, 8), new THREE.MeshBasicMaterial({ color: 0xc8503a, wireframe: true, transparent: true, opacity: 0.35 }));
  seams.scale.copy(env.scale);
  seams.position.copy(env.position);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(ER * 0.5, ER * 0.3, 0.22, 20, 1, true), envMat);
  skirt.position.y = EY - ER * 1.05;
  const envGrp = new THREE.Group();
  envGrp.add(env, seams, skirt);
  fly.add(envGrp);
  const airMat = new THREE.MeshStandardMaterial({ color: COLD, emissive: COLD, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, depthWrite: false });
  const air = new THREE.Mesh(new THREE.SphereGeometry(ER * 0.88, 22, 14), airMat);
  air.scale.set(1, 1.08, 1);
  air.position.y = EY;
  fly.add(air);
  const basket = new THREE.Group();
  const bk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), M.wood);
  bk.position.y = 0.075;
  basket.add(bk);
  for (const [dx, dz] of [
    [-0.08, -0.08],
    [0.08, -0.08],
    [-0.08, 0.08],
    [0.08, 0.08]
  ] as const) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.34, 3), M.steelDark);
    r.position.set(dx, 0.32, dz);
    basket.add(r);
  }
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.05, 10), M.steelDark);
  burner.position.y = 0.5;
  basket.add(burner);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 10), M.fire);
  flame.position.y = 0.6;
  flame.visible = false;
  basket.add(flame);
  fly.add(basket);
  // 함께 움직이는 것은 재질별로 합친다(그리기 호출 줄이기 — 바구니 줄·버너 다섯 → 하나, 풍선 천·치마 둘 → 하나)
  mergeStatic(basket, [flame]);
  mergeStatic(envGrp, [seams]);
  // 줄 넷(받침 고리 → 바구니 모서리), 길이는 매 틀마다 다시
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd8c8a0, roughness: 0.8 });
  const ropes = ANCH.map(() => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), ropeMat);
    root.add(m);
    return m;
  });
  // 화살표
  const up = new Arrow(LIFT_C, 0.018, 0.08);
  up.group.position.set(0.0, EY + ER * 1.1, 0);
  const down = new Arrow(WEIGHT, 0.018, 0.08);
  down.group.position.set(0.0, 0.0, 0);
  down.set(0.3, new THREE.Vector3(0, -1, 0));
  fly.add(up.group, down.group);
  // 이름표
  const W2 = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * fz + lz * fx, y, z - lx * fx + lz * fz];
  // 제목은 떠오른 풍선(가운데 위 약 1.5 m)과 떼어 놓은 안의 공기(오른쪽)에 겹치지 않게 오른쪽 위에
  tags.add(L.title, W2(0.8, top + 2.2, 0.0), { yaw: s.yaw, color: A_COLOR });
  // 풍선·바구니 이름표는 떠오르는 묶음과 함께 움직인다
  for (const [text, p] of [
    [L.labels.envelope, [-0.62, 1.15, 0.1]],
    [L.labels.basket, [-0.4, 0.12, 0.3]]
  ] as const) {
    const m = tag(text, 0.07, A_COLOR);
    m.position.set(p[0], p[1], p[2]);
    fly.add(m);
  }
  light(c, [x + fx * 2.2, 5.2, z + fz * 2.2], [x, top + 0.8, z], { intensity: 170, angle: 0.42 });

  // ───── 상태 ─────
  let easy = true;
  let tOutI = 0;
  let loadI = 0;
  let target = 15;
  let tIn = 15;
  let fire = false;
  let rise = 0; // 0 ~ 1(줄이 팽팽해질 때까지)
  let apart = 0;
  let apartTo = 0;
  let judged = false;
  let demoT = -1;
  let tempSl: { set(v: number): void } | null = null;
  let outCh: { set(i: number): void } | null = null;
  let loadCh: { set(i: number): void } | null = null;
  let fireBtn: HTMLButtonElement | null = null;
  let upM: { set(k: number, t?: string): void } | null = null;
  let dnM: { set(k: number, t?: string): void } | null = null;
  let guide: HTMLElement | null = null;
  let nowEl: HTMLElement | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  const tOut = (): number => OUTS[tOutI]!;
  const load = (): number => LOADS[loadI]!;
  const paintFire = (): void => {
    if (fireBtn) {
      fireBtn.textContent = fire ? E.fireOff : E.fire;
      fireBtn.classList.toggle('sk-on', fire);
    }
  };
  const judge = (): void => {
    judged = true;
    const lk = liftKg(tIn, tOut());
    if (lk > load()) {
      if (!easy && !(tOutI === 1 && loadI === 0)) res?.set('info', E.normalLeft);
      else res?.set('ok', easy ? E.success : E.successNormal);
      return;
    }
    if (target <= tOut() + 0.5) res?.set('bad', E.failCold);
    else if (tOutI === 1 && liftKg(tIn, 15) > load()) res?.set('bad', E.failHot);
    else res?.set('bad', E.failHeavy);
  };
  const changed = (): void => {
    judged = false;
    res?.set('', '');
  };
  const reset = (): void => {
    tOutI = easy ? 0 : 1;
    loadI = 0;
    target = tOut();
    tIn = tOut();
    fire = false;
    rise = 0;
    demoT = -1;
    judged = false;
    tempSl?.set(target);
    outCh?.set(tOutI);
    loadCh?.set(loadI);
    paintFire();
    res?.set('', '');
    if (tip) tip.textContent = '';
  };
  const exp = new Exp({
    title: L.title,
    line: L.line,
    desc: L.desc,
    view: ((v) => ({ pos: v.pos, target: [v.target[0], top + 0.95, v.target[2]] as [number, number, number] }))(slotView(s, top, 3.5, 1.55)),
    orbit: [1.4, 6],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
        if (guide) guide.style.display = easy ? '' : 'none';
        if (tip) tip.textContent = easy ? '' : E.task;
      });
      p.text(E.how);
      p.body.appendChild(el('div', 'sk-sec', E.tOut));
      outCh = p.choices(E.outs, (i) => {
        tOutI = i;
        if (!fire) tIn = Math.max(tIn, tOut());
        if (target < tOut()) {
          target = tOut();
          tempSl?.set(target);
        }
        changed();
      });
      p.body.appendChild(el('div', 'sk-sec', E.load));
      loadCh = p.choices(E.loads, (i) => {
        loadI = i;
        changed();
      });
      tempSl = p.slider({
        label: E.tIn,
        min: 15,
        max: T_MAX,
        step: 1,
        value: 15,
        format: (v) => fill(E.tUnit, { 도: v }),
        onInput: (v) => {
          demoT = -1;
          target = Math.max(v, tOut());
          changed();
        }
      });
      fireBtn = p.button(E.fire, () => {
        demoT = -1;
        fire = !fire;
        paintFire();
        changed();
      }, true);
      upM = p.meter(E.upBar);
      dnM = p.meter(E.downBar);
      guide = el('div', 'sk-count');
      p.body.appendChild(guide);
      nowEl = el('p', 'sk-live');
      p.body.appendChild(nowEl);
      p.body.appendChild(el('p', 'mk-exp-note', E.volume));
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      const row = el('div', 'sk-row');
      const ap = el('button', 'mk-btn', UI.explode);
      ap.type = 'button';
      ap.addEventListener('click', () => {
        apartTo = apartTo > 0.5 ? 0 : 1;
        ap.classList.toggle('sk-on', apartTo > 0.5);
        if (tip) tip.textContent = apartTo > 0.5 ? E.apartTip : '';
      });
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        const was = easy;
        reset();
        easy = was;
        // 쉬움은 15 ℃·가벼운 짐, 보통은 과제(30 ℃·가벼운 짐)를 그대로 보여 준다
        tOutI = easy ? 0 : 1;
        loadI = 0;
        outCh?.set(tOutI);
        loadCh?.set(0);
        tIn = tOut();
        target = tIn;
        tempSl?.set(tIn);
        demoT = 0;
        if (tip) tip.textContent = E.demo;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', reset);
      row.append(ap, demo, again);
      p.body.appendChild(row);
      p.text([E.smoke, E.calc]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('calc'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      p.body.appendChild(el('p', 'mk-exp-note', E.expNote));
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[L.id], A_COLOR),
    update: (dt) => {
      if (demoT >= 0) {
        demoT += dt;
        const goal = easy ? 90 : 105;
        if (demoT > 0.6 && !fire && target < goal) {
          target = goal;
          tempSl?.set(goal);
          fire = true;
          paintFire();
          changed();
        }
        if (demoT > 14) demoT = -1;
      }
      // 판정·계기
      const lk = liftKg(tIn, tOut());
      const k = 400;
      upM?.set(clamp01(Math.max(0, lk) / k), fill(E.kg, { 수: Math.round(Math.max(0, lk)) }));
      dnM?.set(clamp01(load() / k), fill(E.kg, { 수: load() }));
      if (guide) guide.textContent = easy ? (lk > load() ? `▲ ${E.guideUp}` : `▼ ${E.guideDown}`) : '';
      if (nowEl) nowEl.textContent = fill(E.now, { 도: Math.round(tIn), 수: Math.max(0, rho(tOut()) - rho(tIn)).toFixed(2) });
      if (fire && Math.abs(tIn - target) > 0.4 && tip && demoT < 0 && !judged) tip.textContent = E.heating;
      if (!judged && fire && Math.abs(tIn - target) <= 0.4) judge();
    },
    exit: () => {
      demoT = -1;
      apartTo = 0;
    }
  });
  c.kit.station({ id: L.id, title: L.title, pos: [x + fx * 1.25, z + fz * 1.25], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.9, verb: UI.look, experience: exp, desc: L.desc });
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__skyLift = {
      state: () => ({ easy, tOut: tOut(), load: load(), target, tIn: Math.round(tIn * 10) / 10, fire, rise: Math.round(rise * 100) / 100, lift: Math.round(liftKg(tIn, tOut())), res: res?.kind() ?? '', text: res?.el.textContent ?? '' })
    };
  }
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  return {
    update(dt) {
      // 데우기·식히기
      if (fire) tIn = tIn < target ? Math.min(target, tIn + dt * 30) : Math.max(target, tIn - dt * 8);
      else tIn = Math.max(tOut(), tIn - dt * 6);
      // 색: 바깥 온도 → 파랑, 120 ℃ → 주황
      const h = clamp01((tIn - tOut()) / (T_MAX - 15));
      airMat.color.setHex(COLD).lerp(new THREE.Color(HOT), h);
      airMat.emissive.copy(airMat.color);
      flame.visible = fire;
      if (fire) flame.scale.set(1, 0.8 + Math.sin(performance.now() * 0.02) * 0.2, 1);
      // 뜨기
      const lk = liftKg(tIn, tOut());
      const want = lk > load() ? 1 : 0;
      rise += (want - rise) * Math.min(1, dt * (want ? 0.9 : 1.6));
      const R = rise * 0.55;
      fly.position.y = R;
      up.set(Math.max(0, lk) / 400 * 0.7);
      down.set((load() / 400) * 0.7);
      // 떼어 보기
      apart += (apartTo - apart) * Math.min(1, dt * 4);
      air.position.x = apart * 0.95;
      basket.position.x = -apart * 0.7;
      envGrp.position.y = apart * 0.1;
      // 줄(받침 고리 → 바구니 모서리)
      ANCH.forEach(([ax, az], i) => {
        tmpA.set(ax, 0.03, az);
        tmpB.set(basket.position.x + Math.sign(ax) * 0.09, R + 0.02, Math.sign(az) * 0.09);
        const m = ropes[i]!;
        const len = tmpA.distanceTo(tmpB);
        m.position.copy(tmpA).add(tmpB).multiplyScalar(0.5);
        m.scale.set(1, Math.max(0.001, len), 1);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmpB.clone().sub(tmpA).normalize());
      });
    },
    dispose() {
      exp.exit();
    }
  };
}
