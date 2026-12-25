// wheel-axle 통바퀴에서 살바퀴로, 굴대에 기름(주인) — 네모 받침 위 나무 길 판과 작은 짐수레(짐칸 + 굴대 + 바퀴 둘).
// 뒤쪽에는 세 바퀴(통바퀴·살바퀴·쇠 테를 두른 살바퀴)를 세워 견주어 두었다.
// 조작: 바퀴 고르기, 짐 무게(쉬움 3칸·보통 5칸), 굴대에 기름(켜짐/꺼짐), 「굴려 보내기」. 바퀴 바깥의 고리 색이 받는 짐(연한 색 여유 → 빨간색 위험).
// 갈래: 통바퀴에 무거운 짐 → 부서짐(failSolid) / 쇠 테 없는 살바퀴에 가장 무거운 짐 → 바깥이 닳음(failWear) /
//       기름 없음 → 무거워 중간에 멈춤(failOil) / 가벼운 짐 → okLight / 쇠 테 + 기름 + 가장 무거운 짐 → 성공.
// 버티는 한도는 체험용 숫자(통바퀴 0.5, 살바퀴 1.0 닳음, 쇠 테 1.0).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, boxPlinth, light, tag, rigid, el, btn, resultLine, levelRow, infoInto, slotView, Marker, setHook, photoOnStand, A_COLOR } from '../common';
import { AXLE, UI } from '../data';
import type { Slot } from '../zone';

const WR = 0.13;
const X0 = -0.85;
const X1 = 0.75;

/** 바퀴 한 개(x·y 면, 굴대는 z) — kind 0 통바퀴, 1 살바퀴, 2 쇠 테 살바퀴 */
function makeWheel(c: Ctx, kind: number, r = WR): THREE.Group {
  const M = c.M;
  const g = new THREE.Group();
  if (kind === 0) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.035, 24), M.wood);
    disc.rotation.x = Math.PI / 2;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.005, 0.04), M.woodDark);
    seam.position.y = r * 0.35;
    const seam2 = seam.clone();
    seam2.position.y = -r * 0.35;
    g.add(disc, seam, seam2);
  } else {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, r * 0.1, 8, 28), M.wood);
    g.add(rim);
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.012, r * 1.7, 0.016), M.woodLight);
      sp.rotation.z = (k * Math.PI) / 6;
      g.add(sp);
    }
    if (kind === 2) {
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(r * 0.99, r * 0.035, 6, 32), M.iron);
      g.add(tyre);
    }
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, 0.06, 12), M.woodDark);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  rigid([g]);
  return g;
}

export function buildAxle(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.8;
  boxPlinth(c, X, Z, 1.3, 0.75, H, true, M.glowA);
  const top = H + 0.03;
  // 길 판(정적)
  const road = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.02, 0.5), M.earth);
  road.position.set(X, top + 0.01, Z + 0.1);
  c.statics.add(road);
  // 뒤쪽 견줌 바퀴 셋(정적, 세움)
  const L = AXLE.labels;
  const backZ = Z - 0.5;
  const kinds = AXLE.exp.kinds;
  for (let k = 0; k < 3; k++) {
    const w = makeWheel(c, k, 0.17);
    w.position.set(X - 0.7 + k * 0.7, top + 0.19, backZ);
    w.updateMatrixWorld(true);
    for (const m of [...w.children]) {
      m.applyMatrix4(w.matrix);
      c.statics.add(m);
    }
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.08), M.woodDark);
    foot.position.set(X - 0.7 + k * 0.7, top + 0.015, backZ);
    c.statics.add(foot);
    tags.add(kinds[k]!, [X - 0.7 + k * 0.7, top + 0.45, backZ + 0.05], { yaw: s.yaw, color: A_COLOR });
  }

  // 움직이는 수레
  const cart = new THREE.Group();
  cart.position.set(X + X0, top + 0.02 + WR, Z + 0.1);
  c.kit.root.add(cart);
  const bed = new THREE.Group();
  const plank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), M.woodLight);
  plank.position.y = 0.05;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.02), M.woodDark);
  sideL.position.set(0, 0.09, 0.14);
  const sideR = sideL.clone();
  sideR.position.z = -0.14;
  const axleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 10), M.oak);
  axleBar.rotation.x = Math.PI / 2;
  bed.add(plank, sideL, sideR, axleBar);
  rigid([bed]);
  cart.add(bed);
  // 짐(돌 덩이: 무게만큼 늘어난다)
  const stones: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.1), M.stone);
    st.position.set(-0.13 + (i % 3) * 0.13, 0.1 + Math.floor(i / 3) * 0.075, i % 2 ? 0.05 : -0.05);
    cart.add(st);
    stones.push(st);
  }
  // 바퀴 셋 종류 × 둘(z ±0.19)
  const sets: THREE.Group[][] = [[], [], []];
  for (let k = 0; k < 3; k++) {
    for (const dz of [-0.19, 0.19]) {
      const w = makeWheel(c, k);
      w.position.z = dz;
      cart.add(w);
      sets[k]!.push(w);
    }
  }
  // 짐 색 고리(바퀴 바깥에 딱 붙은 얇은 고리, 색이 바뀐다) + 기름 고리
  const stressMat = new THREE.MeshBasicMaterial({ color: 0xfff2d0, transparent: true, opacity: 0.85 });
  const stress: THREE.Mesh[] = [];
  const oils: THREE.Mesh[] = [];
  for (const dz of [-0.215, 0.215]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(WR * 1.04, 0.007, 6, 36), stressMat);
    r.position.z = dz;
    cart.add(r);
    stress.push(r);
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.008, 6, 14), M.oil);
    o.position.z = dz * 1.08;
    cart.add(o);
    oils.push(o);
  }
  // 부서진 조각(통바퀴가 부서질 때만 보임)
  const broken = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const half = new THREE.Mesh(new THREE.CylinderGeometry(WR, WR, 0.035, 16, 1, false, 0, Math.PI), M.wood);
    half.rotation.set(Math.PI / 2, 0, sgn > 0 ? 0 : Math.PI);
    half.position.set(sgn * 0.03, -WR * 0.5, 0.19);
    broken.add(half);
  }
  broken.visible = false;
  cart.add(broken);
  const marker = new Marker(0.06);

  photoOnStand(c, s, -1.0, H + 0.78, -0.55, 0.5);
  // 제목은 받침 앞면에(위에 띄우면 견줌 바퀴와 수레를 가린다)
  tags.add(AXLE.title, [X, H - 0.16, Z + 0.78], { yaw: s.yaw, color: A_COLOR });
  tags.add(AXLE.part, [X, H - 0.32, Z + 0.78], { yaw: s.yaw, color: A_COLOR });
  // 굴대 이름표는 수레와 함께 움직인다
  const axleTag = tag(L.axle, 0.06, A_COLOR);
  axleTag.position.set(0, -WR, 0.37);
  cart.add(axleTag);
  light(c, [X, 5.4, Z + 2.2], [X, H, Z], { intensity: 150, angle: 0.36 });

  // ───── 상태 ─────
  const E = AXLE.exp;
  let kind = 0;
  let steps = 3;
  let w = 2; // 0..steps-1
  let oil = false;
  let p = 0;
  let mode: 'idle' | 'run' | 'end' = 'idle';
  let outcome: '' | 'held' | 'okLight' | 'success' | 'broke' | 'worn' | 'oil' = '';
  let easy = true;
  let fast = 1;
  let ang = 0;
  let demo = -1;
  let lastResult = '';
  let ui: { res: ReturnType<typeof resultLine>; state: HTMLElement; kb: HTMLButtonElement[]; wb: HTMLElement; oil: HTMLButtonElement } | null = null;
  let wseg: { el: HTMLElement; set(i: number): void } | null = null;
  let panel: ExpPanel | null = null;

  const load = (): number => (w + 1) / steps;
  const stop = (): number => (outcome === 'broke' ? 0.42 : outcome === 'oil' ? 0.6 : 1);
  const pose = (): void => {
    cart.position.x = X + X0 + (X1 - X0) * p;
    sets.forEach((set, k) => set.forEach((m) => (m.visible = k === kind && !(outcome === 'broke' && mode === 'end' && m.position.z > 0))));
    for (const m of sets[kind]!) m.rotation.z = -ang;
    broken.visible = outcome === 'broke' && mode === 'end';
    const n = Math.round(load() * 5);
    stones.forEach((st, i) => (st.visible = i < n));
    oils.forEach((o) => (o.visible = oil));
    // 짐 색: 바퀴 한도에 견준 몫
    const cap = kind === 0 ? 0.5 : 1.0;
    const k = Math.min(1.4, load() / cap);
    stressMat.color.setRGB(1, 1 - Math.min(1, k) * 0.75, 1 - Math.min(1, k) * 0.85);
    if (outcome === 'worn' && mode === 'end') stressMat.color.setRGB(0.55, 0.4, 0.3);
    cart.rotation.z = broken.visible ? 0.12 : 0;
  };

  const paint = (): void => {
    if (!ui) return;
    ui.kb.forEach((b, i) => {
      b.classList.toggle('sel', i === kind);
      b.classList.toggle('wh-blink', easy && i === 2 && kind !== 2);
    });
    ui.oil.textContent = `${E.oil} · ${oil ? UI.onOff[0] : UI.onOff[1]}`;
    ui.oil.classList.toggle('wh-on', oil);
    ui.oil.classList.toggle('wh-blink', easy && !oil);
  };

  const weights = (): string[] => Array.from({ length: steps }, (_, i) => `${i + 1}`);
  const rebuildWeights = (): void => {
    if (!ui || !panel) return;
    ui.wb.innerHTML = '';
    const host = panel.body;
    const seg = panel.choices(weights(), (i) => {
      w = i;
      reset();
    }, w);
    ui.wb.appendChild(seg.el);
    void host;
    wseg = seg;
  };

  const reset = (): void => {
    p = 0;
    ang = 0;
    mode = 'idle';
    outcome = '';
    marker.hide();
    ui?.res.set('', '');
    if (ui) ui.state.textContent = '';
    pose();
  };

  const send = (): void => {
    reset();
    const l = load();
    const max = w === steps - 1;
    if (kind === 0 && l > 0.5) outcome = 'broke';
    else if (kind === 1 && max) outcome = 'worn';
    else if (!oil) outcome = 'oil';
    else if (!max) outcome = 'okLight';
    else outcome = 'success';
    mode = 'run';
  };

  const finish = (): void => {
    mode = 'end';
    const T: Record<string, [string, 'ok' | 'bad' | 'info', string]> = {
      broke: [E.broke, 'bad', E.failSolid],
      worn: [E.worn, 'bad', E.failWear],
      oil: [E.held, 'bad', E.failOil],
      okLight: [E.held, 'info', E.okLight],
      success: [E.held, 'ok', E.success]
    };
    const [st, k, txt] = T[outcome]!;
    if (ui) ui.state.textContent = st;
    lastResult = txt;
    ui?.res.set(k, txt);
    if (outcome === 'broke' || outcome === 'worn') marker.at(cart, [0, -WR * 0.6, 0.26]);
    if (demo >= 0) {
      demo++;
      if (demo < 3) {
        setTimeout(() => {
          if (demo < 0) return;
          kind = demo;
          paint();
          send();
        }, 900 / fast);
      } else demo = -1;
    }
  };

  const exp = new Exp({
    title: AXLE.title,
    line: AXLE.line,
    desc: AXLE.desc,
    view: slotView(s, H, 2.4, 1.1),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      panel = pp;
      easy = true;
      steps = 3;
      w = 2;
      kind = 0;
      oil = false;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
        steps = e ? 3 : 5;
        w = steps - 1;
        rebuildWeights();
        reset();
        paint();
      });
      const row0 = el('div', 'wh-pick');
      const kb = E.kinds.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          kind = i;
          reset();
          paint();
        });
        row0.appendChild(b);
        return b;
      });
      pp.body.appendChild(row0);
      pp.body.appendChild(el('div', 'wh-sec', E.weightLabel));
      const wb = el('div');
      pp.body.appendChild(wb);
      const row = el('div', 'wh-row');
      pp.body.appendChild(row);
      const oilB = btn(row, E.oil, () => {
        oil = !oil;
        reset();
        paint();
      });
      btn(row, E.send, send, true);
      btn(row, UI.demo, () => {
        demo = 0;
        kind = 0;
        oil = true;
        w = steps - 1;
        wseg?.set(w);
        paint();
        send();
        ui?.res.set('info', E.demo);
      });
      const state = el('div', 'wh-count');
      pp.body.appendChild(state);
      const res = resultLine(pp.body);
      ui = { res, state, kb, wb, oil: oilB };
      rebuildWeights();
      paint();
      reset();
      setHook('__whAxle', hook);
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      pp.body.appendChild(n);
      infoInto(pp, { id: AXLE.id, title: AXLE.title, line: AXLE.line, desc: [], six: AXLE.six, also: AXLE.also, more: AXLE.more }, A_COLOR);
    },
    exit: () => {
      ui = null;
      panel = null;
      wseg = null;
      demo = -1;
      setHook('__whAxle', null);
      kind = 0;
      w = 2;
      steps = 3;
      oil = false;
      reset();
    }
  });

  const hook = {
    state: () => ({ kind, w, steps, oil, p: +p.toFixed(3), mode, outcome, result: lastResult }),
    set fast(v: number) {
      fast = v;
    },
    set: (k: number, wi: number, o: boolean) => {
      kind = k;
      w = wi;
      oil = o;
      wseg?.set(wi);
      paint();
      reset();
    },
    send
  };

  addStation(c, { id: AXLE.id, title: AXLE.title, pos: [X, Z + 1.3], exp, reach: 2.6, bubbleY: 2.2, verb: '굴려 보내기' });
  pose();
  return {
    update(dt, t) {
      const d = dt * fast;
      marker.update(t);
      if (mode === 'run') {
        const v = outcome === 'oil' ? 0.25 * (1 - p / 0.6) + 0.04 : 0.45;
        const dp = d * v;
        p = Math.min(stop(), p + dp);
        ang += (dp * (X1 - X0)) / WR;
        if (p >= stop() - 1e-4) finish();
        pose();
      }
    },
    dispose() {
      setHook('__whAxle', null);
    }
  };
}
