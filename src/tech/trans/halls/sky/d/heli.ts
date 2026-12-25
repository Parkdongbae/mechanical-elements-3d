// sky-helicopter 「헬리콥터, 꼬리에 회전 날개가 있는 까닭」 — 둥근 받침 위 헬리콥터 모형(몸통·꼬리 보·꼬리 회전 날개·주 회전 날개·기관).
// 주 회전 날개가 돌면 그 반작용으로 몸통은 반대쪽으로 돌려고 하고(T2-181), 꼬리 회전 날개가 옆으로 밀어 이것을 막는다(T2-182). 도는 날개는 날개처럼 양력을 만든다(일반 원리).
// 체험(체험용 숫자): 「주 회전 날개 각」(0~100)이 클수록 양력(= 각 ÷ 60 이 1 을 넘으면 떠오름)과 몸통을 돌리려는 힘이 함께 커지고,
//   꼬리 회전 날개는 켜면 「꼬리 세기」만큼 이를 막는다(알맞은 꼬리 세기 = 날개 각의 0.7배).
//   실패 갈래: 꼬리를 끔(몸통이 돎) / 꼬리가 너무 셈(반대로 돎) / 꼬리가 모자람(느리게 돎) / 날개 각이 작아 못 뜸(안내 글).
//   성공: 떠오른 채로 몸통이 거의 안 돌고 2.5초 버팀. 보통은 날개 각이 스스로 바뀌어(체험용) 꼬리 세기를 계속 맞춰야 한다. 시범은 끈 모습 → 켠 모습을 차례로 보여 준다.
// 몸통은 위에서 본 방향을 나침반(창 안)으로도 보여 준다. 헬리콥터 몸통 묶음은 한 번 합쳐 두고(재질별 한 메시) 통째로 돌고 오르내린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStatic } from '../../../../../musk/kit/merge';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Arrow, el, resultLine, levelRow, infoInto, light, slotView, tag, D_COLOR, THRUST } from '../common';
import { HELI, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { base, register, devState, ensureDCss, btnRow } from './kit';

const E = HELI.exp;
const HMAX = 0.7;
const OK_HOLD = 2.5;

function blades(n: number, r: number, w: number, th: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const g = new THREE.BoxGeometry(r, th, w);
    g.translate(r / 2 + 0.04, 0, 0);
    g.rotateY((k / n) * Math.PI * 2);
    list.push(g);
  }
  const m = mergeGeometries(list, false)!;
  list.forEach((g) => g.dispose());
  return m;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = base(c, s);
  const { top, root } = b;

  // ───── 몸통 묶음(통째로 돌고 오르내림) ─────
  const bodyG = new THREE.Group();
  root.add(bodyG);
  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16), M.red);
  hull.scale.set(1.15, 0.78, 0.72);
  hull.position.set(0.22, 0.46, 0);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 12, -0.9, 1.8, 0.35, 1.3), M.glass);
  glass.scale.set(1.15, 0.86, 0.78);
  glass.position.set(0.3, 0.5, 0);
  glass.rotation.y = Math.PI / 2 - 0.15;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), M.glass);
  nose.scale.set(1.2, 0.9, 1);
  nose.position.set(0.5, 0.45, 0);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.13, 0.9, 12), M.red);
  boom.rotation.z = Math.PI / 2 + 0.05;
  boom.position.set(-0.5, 0.55, 0);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.028), M.red);
  fin.position.set(-0.93, 0.7, 0);
  fin.rotation.z = -0.35;
  const stab = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.3), M.red);
  stab.position.set(-0.72, 0.6, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 10), M.steelDark);
  mast.position.set(0, 0.8, 0);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.26), M.steelDark);
  engine.position.set(0.0, 0.72, 0);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), M.steelDark);
  exhaust.rotation.z = Math.PI / 2;
  exhaust.position.set(-0.25, 0.74, 0.08);
  bodyG.add(hull, glass, nose, boom, fin, stab, mast, engine, exhaust);
  // 스키드(발)
  for (const sz of [-0.2, 0.2]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8), M.steelDark);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0.15, 0.04, sz);
    bodyG.add(bar);
    for (const sx of [-0.05, 0.4]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 6), M.steelDark);
      leg.position.set(sx, 0.18, sz);
      bodyG.add(leg);
    }
  }
  // 주 회전 날개(돎)
  const mainG = new THREE.Group();
  mainG.position.set(0, 0.92, 0);
  mainG.add(new THREE.Mesh(mergeGeometries([blades(4, 0.85, 0.075, 0.014), new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12)])!, M.steelDark));
  // 꼬리 회전 날개(옆으로 밀기 — 축은 z)
  const tailG = new THREE.Group();
  tailG.position.set(-0.99, 0.68, 0.045);
  const tailBlades = blades(2, 0.2, 0.04, 0.01);
  tailBlades.rotateX(Math.PI / 2); // 돌림 축이 y → z
  tailG.add(new THREE.Mesh(tailBlades, M.chrome));
  bodyG.add(mainG, tailG);
  mergeStatic(bodyG, [mainG, tailG]);
  // 꼬리 회전 날개 힘 화살표(몸통 기준 +z 방향으로 꼬리를 민다)
  const tailArrow = new Arrow(THRUST, 0.014, 0.08);
  tailArrow.group.position.set(-0.99, 0.5, 0.0);
  bodyG.add(tailArrow.group);

  // 이름표(정적 한 판)
  const L = HELI.labels;
  tags.add(L.main, b.W(0, 1.95, 0.2), { yaw: s.yaw, color: D_COLOR });
  // 몸통·꼬리 회전 날개 이름표는 몸통이 돌고 떠오를 때 그 부품 곁을 따라간다(글자 판은 늘 앞을 봄)
  const bodyTag = tag(L.body, 0.075, D_COLOR);
  const tailTag = tag(L.tail, 0.075, D_COLOR);
  root.add(bodyTag, tailTag);
  const placeTags = (psi: number, h: number): void => {
    const cs = Math.cos(psi);
    const sn = Math.sin(psi);
    // 몸틀 점(x, z) → root 점: y 축으로 psi 돌림
    const at = (m: THREE.Mesh, lx: number, ly: number, lz: number): void => {
      m.position.set(lx * cs + lz * sn, ly + h, -lx * sn + lz * cs + 0.45);
    };
    at(bodyTag, 0.3, 0.46, 0);
    at(tailTag, -1.0, 0.98, 0);
  };
  placeTags(0, 0);
  tags.add(HELI.title, b.W(0, 2.1, 0), { yaw: s.yaw, color: D_COLOR });
  const c0 = b.W(0, 0, 0);
  light(c, [c0[0] + b.fx * 2.2, 5.2, c0[2] + b.fz * 2.2], [c0[0], top + 0.9, c0[2]], { intensity: 180, angle: 0.4 });

  // ───── 상태 ─────
  let easy = true;
  let power = 0; // 주 회전 날개 각 0 ~ 100
  let tailOn = false;
  let tailPw = 40;
  let psi = 0;
  let omega = 0; // rad/s(위에서 볼 때 반시계가 +)
  let h = 0;
  let rotA = 0;
  let tailA = 0;
  let okT = 0;
  let kindT = 0;
  let kind = 0;
  let demoT = -1;
  let driftT = 0;
  let driftK = 0;
  let mainSl: { set(v: number): void; input: HTMLInputElement } | null = null;
  let tailSl: { set(v: number): void } | null = null;
  let tailCh: { set(i: number): void } | null = null;
  let res: ReturnType<typeof resultLine> | null = null;
  let guide: HTMLElement | null = null;
  let band: HTMLElement | null = null;
  let live: HTMLElement | null = null;
  let tip: HTMLElement | null = null;
  let needle: HTMLElement | null = null;
  const need = (): number => power * 0.7;
  const lift = (): number => power / 60;
  const reset = (): void => {
    power = 0;
    tailOn = false;
    tailPw = 40;
    demoT = -1;
    okT = 0;
    kindT = 0;
    kind = 0;
    driftT = 0;
    // 처음부터: 몸통은 바닥에 내려앉고 돌던 것도 멈춘다
    h = 0;
    omega = 0;
    mainSl?.set(0);
    tailSl?.set(40);
    tailCh?.set(1);
    res?.set('', '');
    if (tip) tip.textContent = '';
  };
  const exp = new Exp({
    title: HELI.title,
    line: HELI.line,
    desc: HELI.desc,
    view: ((v) => ({ pos: v.pos, target: b.W(0, 0.75, 0) }))(slotView(s, top, 3.3, 1.5)),
    orbit: [1.4, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(E.how);
      mainSl = p.slider({
        label: E.main,
        min: 0,
        max: 100,
        step: 1,
        value: 0,
        format: (v) => String(v),
        onInput: (v) => {
          demoT = -1;
          power = v;
        }
      });
      tailCh = p.choices(E.tail, (i) => {
        demoT = -1;
        tailOn = i === 0;
      }, 1);
      tailSl = p.slider({
        label: E.tailPower,
        min: 0,
        max: 100,
        step: 1,
        value: 40,
        format: (v) => String(v),
        onInput: (v) => {
          demoT = -1;
          tailPw = v;
        }
      });
      band = el('p', 'mk-exp-note');
      p.body.appendChild(band);
      guide = el('div', 'sk-count');
      p.body.appendChild(guide);
      const comp = el('div', 'sk-compass');
      needle = el('i');
      comp.append(needle);
      p.body.appendChild(comp);
      p.body.appendChild(el('div', 'sk-sec2', HELI.labels.compass));
      live = el('p', 'sk-live');
      p.body.appendChild(live);
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      btnRow(p, [
        [
          UI.demo,
          () => {
            reset();
            demoT = 0;
            if (tip) tip.textContent = E.demo;
          }
        ],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      p.body.appendChild(el('p', 'mk-exp-note', E.normalNote));
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[HELI.id], D_COLOR),
    update: (dt) => {
      // 시범: 꼬리를 끈 채 날개 각을 올림 → 몸통이 돎 → 꼬리를 켜서 세기를 맞춤 → 멈춤
      if (demoT >= 0) {
        demoT += dt;
        if (demoT < 3) {
          power = Math.min(70, demoT * 28);
          tailOn = false;
          tailCh?.set(1);
          mainSl?.set(Math.round(power));
        } else if (demoT > 6.5) {
          tailOn = true;
          tailCh?.set(0);
          const d = need() - tailPw;
          tailPw += Math.sign(d) * Math.min(Math.abs(d), 14 * dt);
          tailSl?.set(Math.round(tailPw));
        }
        if (demoT > 24) demoT = -1;
      }
      // 보통: 날개 각이 스스로 조금씩 바뀐다(체험용)
      if (!easy && demoT < 0) {
        driftT += dt;
        if (driftT > 4) {
          driftT = 0;
          driftK++;
          const target = [60, 52, 68, 56, 64][driftK % 5]!;
          power = target;
          mainSl?.set(power);
          if (tip) tip.textContent = E.drift;
        }
      }
    },
    exit: () => {
      demoT = -1;
    }
  });
  register(c, s, b, { title: HELI.title, desc: HELI.desc, exp, bubble: 2.2 });
  devState('__skyHeli', () => ({ easy, power, tailOn, tailPw, omega: Math.round(omega * 100) / 100, h: Math.round(h * 100) / 100, kind, res: res?.kind() ?? '', text: res?.el.textContent ?? '' }));

  const tmp = new THREE.Vector3(0, 0, 1);
  return {
    update(dt) {
      // 물리(체험용): 몸통을 돌리려는 힘은 날개 각에, 막는 힘은 켠 꼬리 세기에 비례
      const net = ((tailOn ? tailPw : 0) - need()) / 100;
      omega += (net * 3.2 - omega * 1.6) * dt;
      if (Math.abs(omega) < 0.002 && Math.abs(net) < 0.005) omega = 0;
      psi += omega * dt;
      const lf = lift();
      if (lf > 1.0 + 0.02) h = Math.min(HMAX, h + (lf - 1) * 0.5 * dt);
      else if (lf < 1.0 - 0.02) h = Math.max(0, h - (1 - lf) * 0.8 * dt - 0.04 * dt);
      bodyG.rotation.y = psi;
      bodyG.position.y = h;
      placeTags(psi, h);
      rotA += (power / 100) * 22 * dt;
      mainG.rotation.y = rotA;
      tailA += (tailOn ? 12 + tailPw * 0.3 : 3) * dt;
      tailG.rotation.z = tailA;
      tailArrow.set(tailOn ? (tailPw / 100) * 0.45 : 0, tmp);
      if (needle) needle.style.transform = `rotate(${(90 - (psi * 180) / Math.PI).toFixed(1)}deg)`;
      // 안내 줄
      if (guide) guide.textContent = easy ? (lf > 1.02 ? `▲ ${E.liftUp}` : lf < 0.98 ? `▼ ${E.liftDown}` : `● ${E.liftHold}`) : '';
      if (band) band.textContent = easy ? fill(E.band, { 낮: Math.max(0, Math.round(need() - 8)), 높: Math.min(100, Math.round(need() + 8)) }) : '';
      if (live) live.textContent = fill(E.now, { 도: Math.round(Math.abs((omega * 180) / Math.PI)), 쪽: omega > 0.01 ? E.dirL : omega < -0.01 ? E.dirR : E.dirNone });
      // 판정
      const spinning = Math.abs(omega) > 0.25;
      const k = !spinning ? 0 : !tailOn ? 1 : omega > 0 ? 2 : 3;
      if (power < 10 && !tailOn) {
        // 날개를 막 돌리기 전에는 판정하지 않는다
        kind = 0;
      } else kind = k;
      if (kind !== kindT) {
        kindT = kind;
        okT = 0;
        if (kind === 0 && res?.kind() === 'bad') res.set('', '');
      }
      if (kind === 0) {
        if (h > 0.2 && !spinning) {
          okT += dt;
          if (okT > OK_HOLD) res?.set('ok', E.success);
        } else {
          okT = 0;
          if (res?.kind() === 'ok') res.set('', '');
        }
        if (tip && demoT < 0 && h < 0.05 && power > 5 && lf <= 1) tip.textContent = E.tooLow;
        else if (tip && h > 0.05 && tip.textContent === E.tooLow) tip.textContent = '';
      } else {
        okT += dt;
        if (okT > 1.2) res?.set('bad', kind === 1 ? E.failOff : kind === 2 ? E.failStrong : E.failWeak);
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
