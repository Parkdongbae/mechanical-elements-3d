// wheel-road-layers 길의 층 쌓기(작업자 b/) — 네모 받침 위에 길을 가로로 자른 모형(앞면이 단면). 양옆은 도랑 자리, 가운데는 층이 쌓인다.
// 조작: 다섯 단계 단추(도랑 파기 → 흙 쌓기 → 큰 돌 다지기 → 자갈 깔기 → 가운데 볼록하게, 다시 누르면 걷어냄), 「비 내리기」, 「짐수레 지나가기」, 시범, 처음부터.
// 움직이는 까닭: 볼록하면 빗방울이 면을 따라 양옆으로 흘러 도랑에 찬다 / 평평하면 길 위에 고인다 / 도랑이 없으면 길가에 고인다.
//   돌·자갈 층이 없으면 짐수레 바퀴가 빠져 멈춘다. 층 두께는 잘 보이게 키운 것.
// 갈래: 볼록하지 않음(failFlat) / 도랑 없음(failDitch) / 돌·자갈 없음(failStone) / 성공(success).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, boxPlinth, light, rigid, tag, el, btn, resultLine, levelRow, infoInto, setHook, photoOnStand, B_COLOR } from '../common';
import { ROAD, UI } from '../data';
import type { Slot } from '../zone';
import { frameOf, bake, wheelDisc, bar, viewOf } from './local';

const H = 0.8;
const D = 0.8;
/** 땅 윗면·도랑 바닥(받침 윗면에서 잰 높이) */
const G0 = 0.14;
const GD = 0.04;
const CW = 0.5;
const DW = 0.82;
const VW = 1.0;
const CROWN_W = 0.42;
const CROWN_H = 0.07;
/** 층(흙 둔덕 → 큰 돌 → 고운 자갈)의 반 너비·두께 */
const LAYERS = [
  { hw: 0.48, th: 0.09 },
  { hw: 0.45, th: 0.09 },
  { hw: 0.43, th: 0.06 }
];
const DROPS = 48;

export function buildRoad(c: Ctx, s: Slot, _tags: TagBag): Part {
  const M = c.M;
  const f = frameOf(c, s);
  boxPlinth(c, f.X, f.Z, 1.45, 0.75, H, true, M.glowB, s.yaw);
  const E = ROAD.exp;
  const L = ROAD.labels;
  const soil = c.P.get('wh:soil', () => new THREE.MeshStandardMaterial({ color: 0x5b412b, roughness: 0.95, metalness: 0 }));
  const box = (w: number, h: number, d: number, mat: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

  // ── 정적: 바깥 둑, 이름표와 가리킴 선 ──
  const st = new THREE.Group();
  f.root.add(st);
  for (const sg of [-1, 1]) {
    const v = box(VW - DW, G0, D, soil);
    v.position.set(sg * (DW + (VW - DW) / 2), H + G0 / 2, 0);
    st.add(v);
  }
  bake(c, f, st);
  // 이름표와 가리킴 선은 그 층을 쌓은 뒤에만 보인다(아직 없는 층을 가리키지 않게)
  const lead = (text: string, tx: number, ty: number, edge: number, px: number, py: number): THREE.Group => {
    const g = new THREE.Group();
    const m = tag(text, 0.09, B_COLOR);
    m.position.set(tx, H + ty, D / 2 - 0.02);
    g.add(m, bar(M.ironDark, [edge, H + ty - 0.02, D / 2 - 0.02], [px, H + py, D / 2 + 0.012], 0.004));
    f.root.add(g);
    return g;
  };
  const leads = [
    lead(L.ditch, -1.28, 0.12, -0.98, -0.66, 0.08),
    lead(L.bank, -1.28, 0.31, -0.93, -0.45, 0.19),
    lead(L.stone, -1.28, 0.5, -1.04, -0.42, 0.28),
    lead(L.gravel, 1.28, 0.36, 0.96, 0.4, 0.35),
    lead(L.crown, 1.28, 0.55, 0.88, 0.16, 0.43)
  ];
  const rainTag = tag(L.rain, 0.09, B_COLOR);
  rainTag.position.set(0.55, H + 0.86, 0.2);
  rainTag.visible = false;
  f.root.add(rainTag);

  // ── 움직임: 땅(가운데·도랑 자리) ──
  const moving = new THREE.Group();
  f.root.add(moving);
  const centerSt = new THREE.Group();
  f.root.add(centerSt);
  const center = box(CW * 2, G0, D, soil);
  center.position.set(0, H + G0 / 2, 0);
  centerSt.add(center);
  bake(c, f, centerSt);
  const shoulders = [-1, 1].map((sg) => {
    const m = box(DW - CW, 1, D, soil);
    m.position.x = (sg * (CW + DW)) / 2;
    moving.add(m);
    return m;
  });
  const mats = [M.earth, M.stone, M.gravel];
  const layers = LAYERS.map((l, i) => {
    const g = new THREE.Group();
    const slab = box(l.hw * 2, l.th, D - 0.004 * (i + 1), mats[i]!);
    slab.position.y = l.th / 2;
    g.add(slab);
    if (i === 1) {
      // 앞 단면에 큰 돌이 박힌 모양
      for (let k = 0; k < 7; k++) {
        const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042), M.stoneDark);
        r.position.set(-0.37 + k * 0.123, l.th * (k % 2 ? 0.55 : 0.45), D / 2 - 0.012);
        r.rotation.set(k, k * 2, 0);
        g.add(r);
      }
      rigid([g]);
    }
    if (i === 2) {
      for (let k = 0; k < 22; k++) {
        const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.012), M.white);
        r.position.set(-0.4 + k * 0.038, l.th * (0.25 + ((k * 7) % 5) * 0.12), D / 2);
        g.add(r);
      }
      rigid([g]);
    }
    moving.add(g);
    return g;
  });
  const shape = new THREE.Shape();
  shape.moveTo(-CROWN_W, 0);
  shape.quadraticCurveTo(0, CROWN_H * 2, CROWN_W, 0);
  shape.closePath();
  const crownGeo = new THREE.ExtrudeGeometry(shape, { depth: D - 0.02, bevelEnabled: false, curveSegments: 16 });
  crownGeo.translate(0, 0, -(D - 0.02) / 2);
  const crown = new THREE.Mesh(crownGeo, M.gravel);
  moving.add(crown);
  // 물
  const puddle = box(1, 1, D - 0.06, M.water);
  const sideW = [-1, 1].map((sg) => {
    const m = box(DW - CW - 0.02, 1, D - 0.01, M.water);
    m.position.x = (sg * (CW + DW)) / 2;
    moving.add(m);
    return m;
  });
  moving.add(puddle);
  const dropMat = c.P.get('wh:raindrop', () => new THREE.MeshBasicMaterial({ color: 0x3f9be8 }));
  const rain = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 6, 4), dropMat, DROPS);
  rain.frustumCulled = false;
  rain.visible = false;
  moving.add(rain);
  // 짐수레(뒤 → 앞)
  const cart = new THREE.Group();
  const spin = new THREE.Group();
  spin.position.y = 0.11;
  for (const x of [-0.22, 0.22]) {
    const w = wheelDisc(c, 0.11, true);
    w.position.x = x;
    spin.add(w);
  }
  rigid([spin]);
  const bed = box(0.36, 0.035, 0.34, M.woodLight);
  bed.position.y = 0.15;
  const load = box(0.24, 0.13, 0.22, M.stone);
  load.position.y = 0.235;
  const sh1 = box(0.022, 0.022, 0.3, M.woodDark);
  sh1.position.set(-0.12, 0.14, 0.3);
  const sh2 = sh1.clone();
  sh2.position.x = 0.12;
  cart.add(spin, bed, load, sh1, sh2);
  rigid([cart], [spin]);
  cart.visible = false;
  moving.add(cart);

  photoOnStand(c, s, -0.95, H + 0.95, -0.7, 0.55);
  light(c, f.W(0, 5.4, 2.2), [f.X, H, f.Z], { intensity: 150, angle: 0.36 });

  // ── 상태 ──
  /** 0 도랑 · 1 흙 · 2 큰 돌 · 3 자갈 · 4 볼록 */
  const built = [false, false, false, false, false];
  const grow = [0, 0, 0, 0, 0];
  let mode: 'idle' | 'rain' | 'cart' | 'end' = 'idle';
  let T = 0;
  let water = 0;
  let easy = true;
  let fast = 1;
  let demo = -1;
  let demoT = 0;
  let outcome: '' | 'success' | 'flat' | 'ditch' | 'stone' = '';
  let lastResult = '';
  let ui: { res: ReturnType<typeof resultLine>; steps: HTMLButtonElement[] } | null = null;

  const drops = Array.from({ length: DROPS }, (_, i) => ({ x: 0, y: 0, z: 0, flow: false, wait: (i / DROPS) * 0.8 }));
  const spawn = (d: (typeof drops)[number]): void => {
    d.x = (Math.random() - 0.5) * 0.86;
    d.z = (Math.random() - 0.3) * 0.56;
    d.y = 0.75 + Math.random() * 0.15;
    d.flow = false;
  };

  const baseOf = (i: number): number => {
    let y = G0;
    for (let k = 0; k < i; k++) if (built[k + 1]) y += LAYERS[k]!.th * grow[k + 1]!;
    return y;
  };
  /** 가로 자리 x 에서의 길바닥 높이(받침 윗면에서) */
  const surface = (x: number): number => {
    const a = Math.abs(x);
    if (a >= DW) return G0;
    if (a >= CW) return built[0] ? GD : G0;
    let y = G0;
    for (let k = 0; k < 3; k++) if (built[k + 1] && a <= LAYERS[k]!.hw) y = baseOf(k) + LAYERS[k]!.th * grow[k + 1]!;
    if (built[4] && a <= CROWN_W) {
      const u = (x + CROWN_W) / (2 * CROWN_W);
      y = baseOf(3) + 4 * CROWN_H * u * (1 - u) * grow[4]!;
    }
    return y;
  };

  const pose = (): void => {
    const sh = G0 + (GD - G0) * grow[0]!;
    for (const m of shoulders) {
      m.scale.y = sh;
      m.position.y = H + sh / 2;
    }
    layers.forEach((g, k) => {
      g.visible = built[k + 1]!;
      g.position.y = H + baseOf(k);
      g.scale.y = Math.max(0.02, grow[k + 1]!);
    });
    leads.forEach((g, k) => (g.visible = built[k]!));
    rainTag.visible = rain.visible;
    crown.visible = built[4]!;
    crown.position.y = H + baseOf(3);
    crown.scale.y = Math.max(0.02, grow[4]!);
    // 고인 물
    const flat = !built[4];
    puddle.visible = water > 0.01 && flat;
    const top = surface(0);
    const hw = built[3] ? 0.43 : built[2] ? 0.45 : built[1] ? 0.48 : CW;
    puddle.scale.set(hw * 1.9, 0.004 + 0.022 * water, 1);
    puddle.position.set(0, H + top + (0.004 + 0.022 * water) / 2 + 0.001, 0);
    sideW.forEach((m) => {
      m.visible = water > 0.01 && !flat;
      const th = built[0] ? 0.002 + 0.075 * water : 0.004 + 0.02 * water;
      m.scale.y = th;
      m.position.y = H + (built[0] ? GD : G0) + th / 2 + 0.001;
    });
  };

  const paint = (): void => {
    if (!ui) return;
    const next = built.findIndex((b) => !b);
    ui.steps.forEach((b, i) => {
      b.classList.toggle('sel', built[i]!);
      b.classList.toggle('wh-blink', easy && i === next);
    });
  };
  const stopTest = (): void => {
    mode = 'idle';
    T = 0;
    water = 0;
    outcome = '';
    rain.visible = false;
    cart.visible = false;
    ui?.res.set('', '');
  };
  const toggle = (i: number, on = !built[i]): void => {
    stopTest();
    built[i] = on;
    grow[i] = 0;
    pose();
    paint();
  };
  const doRain = (): void => {
    stopTest();
    mode = 'rain';
    rain.visible = true;
    drops.forEach((d, i) => {
      spawn(d);
      d.wait = (i / DROPS) * 0.9;
    });
  };
  const doCart = (): void => {
    stopTest();
    mode = 'cart';
    pose(); // 앞서 고인 물을 치운다
    cart.visible = true;
  };
  const say = (kind: 'ok' | 'bad' | 'info', text: string): void => {
    lastResult = text;
    ui?.res.set(kind, text);
  };
  const solid = (): boolean => built[2]! && built[3]!;
  const finishRain = (): void => {
    mode = 'end';
    if (!built[4]) {
      outcome = 'flat';
      say('bad', E.failFlat);
    } else if (!built[0]) {
      outcome = 'ditch';
      say('bad', E.failDitch);
    } else if (!solid()) {
      outcome = 'stone';
      say('info', E.failStone);
    } else {
      outcome = 'success';
      say('ok', E.success);
    }
  };
  const finishCart = (): void => {
    mode = 'end';
    if (!solid()) {
      outcome = 'stone';
      say('bad', E.failStone);
    } else if (!built[4]) {
      outcome = 'flat';
      say('info', E.failFlat);
    } else if (!built[0]) {
      outcome = 'ditch';
      say('info', E.failDitch);
    } else {
      outcome = 'success';
      say('ok', E.success);
    }
  };
  const reset = (): void => {
    stopTest();
    demo = -1;
    built.fill(false);
    grow.fill(0);
    lastResult = '';
    pose();
    paint();
  };
  /** 체험을 열지 않았을 때: 다 쌓은 길을 세워 둔다 */
  const showDone = (): void => {
    reset();
    built.fill(true);
    grow.fill(1);
    pose();
  };
  const startDemo = (): void => {
    reset();
    demo = 0;
    demoT = 0.3;
    say('info', E.demo);
  };

  const exp = new Exp({
    title: ROAD.title,
    line: ROAD.line,
    desc: ROAD.desc,
    view: viewOf(s, H, 4.0, 2.0, 0.45),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      const row = el('div', 'wh-pick');
      const steps = E.steps.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => toggle(i));
        row.appendChild(b);
        return b;
      });
      pp.body.appendChild(row);
      const r2 = el('div', 'wh-row');
      pp.body.appendChild(r2);
      btn(r2, E.rain, doRain, true);
      btn(r2, E.cart, doCart, true);
      const r3 = el('div', 'wh-row');
      pp.body.appendChild(r3);
      btn(r3, UI.demo, startDemo);
      btn(r3, UI.reset, reset);
      const res = resultLine(pp.body);
      ui = { res, steps };
      setHook('__whRoad', hook);
      reset();
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      pp.body.appendChild(n);
      infoInto(pp, { id: ROAD.id, title: ROAD.title, line: ROAD.line, desc: [], also: ROAD.also, more: ROAD.more }, B_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whRoad', null);
      showDone();
    }
  });

  const hook = {
    state: () => ({ built: [...built], mode, outcome, result: lastResult, water: +water.toFixed(2), done: mode === 'end' }),
    set fast(v: number) {
      fast = v;
    },
    toggle: (i: number) => toggle(i),
    rain: doRain,
    cart: doCart,
    demo: startDemo,
    reset
  };

  addStation(c, { id: ROAD.id, title: ROAD.title, pos: [f.X + f.fx * 1.2, f.Z + f.fz * 1.2], exp, reach: 2.6, bubbleY: H + 1.4, verb: '길 쌓기' });
  showDone();

  const m4 = new THREE.Matrix4();
  return {
    update(dt) {
      const d = dt * fast;
      if (demo >= 0) {
        demoT -= d;
        if (demoT <= 0) {
          if (demo < 5) {
            built[demo] = true;
            grow[demo] = 0;
            demo++;
            demoT = 0.8;
            paint();
          } else {
            demo = -1;
            doRain();
          }
        }
      }
      let changed = false;
      for (let i = 0; i < 5; i++) {
        const to = built[i] ? 1 : 0;
        if (grow[i] !== to) {
          grow[i] = built[i] ? Math.min(1, grow[i]! + d * 2.5) : 0;
          changed = true;
        }
      }
      if (mode === 'rain') {
        T += d;
        const step = Math.min(d, 0.05);
        drops.forEach((p, i) => {
          if (p.wait > 0) p.wait -= step;
          else if (p.flow) {
            p.x += Math.sign(p.x || 1) * step * 0.45;
            p.y = surface(p.x) + 0.012;
            if (Math.abs(p.x) > CW) spawn(p);
          } else {
            p.y -= step * 1.1;
            const sy = surface(p.x) + 0.012;
            if (p.y <= sy) {
              if (built[4] && Math.abs(p.x) < CROWN_W) {
                p.flow = true;
                p.y = sy;
              } else spawn(p);
            }
          }
          m4.makeTranslation(p.x, H + p.y, p.z);
          if (p.wait > 0) m4.makeScale(0, 0, 0);
          rain.setMatrixAt(i, m4);
        });
        rain.instanceMatrix.needsUpdate = true;
        water = Math.min(1, Math.max(0, (T - 1) / 3.5));
        changed = true;
        if (T >= 5) {
          rain.visible = false;
          finishRain();
        }
      }
      if (mode === 'cart') {
        T += d;
        const sinkAt = solid() ? 9 : 0.95;
        const tt = Math.min(T, sinkAt);
        const z = -0.6 + tt * 0.45;
        const sink = solid() ? 0 : Math.min(0.05, Math.max(0, T - 0.45) * 0.12);
        cart.position.set(0, H + surface(0.22) - sink, z);
        cart.rotation.x = -sink * 1.6;
        spin.rotation.x = (tt * 0.45) / 0.11;
        if (solid() ? T >= 2.7 : T >= 1.5) finishCart();
      }
      if (changed) pose();
    },
    dispose() {
      setHook('__whRoad', null);
    }
  };
}
