// machine-waterframe 「롤러로 늘이는 수력 방적기」(주인) — 무쇠 틀 위 솜 통 → 롤러 쌍 넷(뒤쪽일수록 빨리 돎) → 날개(플라이어)와 실패, 오른쪽 끝 벨트 풀리
// (천장 긴 축에서 가죽 벨트가 내려와 걸린다 — room.ts 의 WF_PULLEY 와 같은 자리).
// 체험: 첫 롤러 쌍·마지막 롤러 쌍 빠르기를 정하고, 날개를 켜고 「솜 보내기」 → 솜 다발이 롤러를 지나며 빠르기 비만큼 가늘어진다(질량이 같으니 굵기 ∝ 1/빠르기).
// 실패: 같은 빠르기(늘어나지 않음) · 마지막이 더 느림(롤러 사이에 쌓임) · 너무 적게(굵은 실) · 너무 많이(끊어짐) · 날개 꺼짐(꼬임 없이 풀림).
// 목표 4~8배는 체험용 숫자(시제품은 6배 넘게 — M2-016). 글은 data.ts 의 WFRAME(M2-013~020, M2-025).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, collapseKeep, rigid, A_COLOR, clamp01, smooth } from '../common';
import { WFRAME, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { frame, frontView, row, box, cyl, fiberTexture, twistTexture, Timeline } from './base';
import { WF_PULLEY } from '../room';

const T = WFRAME.exp;
const L = WFRAME.labels;
const RX = [-0.55, -0.4, -0.25, -0.1]; // 롤러 쌍 x
const RY = 0.55;
const FX = 0.22; // 날개 축 x
const GOAL: [number, number] = [4, 8];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, WFRAME.title, WFRAME.part, 1.28);
  const g = f.g;
  const M = c.M;
  // 벨트 풀리 자리(모형 좌표): 북쪽 줄(yaw 0)이라 바깥 좌표 − 받침 가운데
  const PUL: [number, number, number] = [WF_PULLEY[0] - s.pos[0], WF_PULLEY[1] - f.top, WF_PULLEY[2] - s.pos[1]];
  const body = new THREE.Group();
  g.add(body);
  // ── 무쇠 틀 ──
  for (const zz of [-0.2, 0.2]) {
    body.add(box(M.iron, [1.9, 0.05, 0.04], [0, 0.4, zz]), box(M.iron, [1.9, 0.04, 0.04], [0, 0.08, zz]));
    for (const xx of [-0.92, -0.3, 0.4, 0.92]) body.add(box(M.iron, [0.05, 0.42, 0.05], [xx, 0.21, zz]));
  }
  // 롤러 받침대
  // 뒤쪽은 판, 앞쪽은 롤러 아래 낮은 받침과 양 끝 기둥만(앞판이 롤러와 늘어나는 솜을 가리지 않게)
  body.add(box(M.paint, [0.58, 0.18, 0.03], [-0.33, RY - 0.02, -0.13]));
  body.add(box(M.paint, [0.58, 0.05, 0.03], [-0.33, RY - 0.085, 0.13]));
  for (const xx of [-0.6, -0.06]) body.add(box(M.paint, [0.03, 0.12, 0.03], [xx, RY - 0.03, 0.13]));
  // 솜 통
  const canHold = new THREE.Group();
  body.add(canHold);
  canHold.add(cyl(M.red, 0.1, 0.32, [-0.86, 0.16 + 0.42, 0], 'y', 18));
  body.add(box(M.iron, [0.26, 0.02, 0.26], [-0.86, 0.42, 0]));
  // 롤러 쌍 넷(움직이는 것): 위·아래 한 쌍씩 한 묶음
  const rollHold = new THREE.Group();
  body.add(rollHold);
  const pairs: THREE.Group[] = [];
  for (const x of RX) {
    const pg = new THREE.Group();
    pg.position.set(x, RY, 0);
    const top = cyl(M.steel, 0.022, 0.24, [0, 0.024, 0], 'z', 14);
    const bot = cyl(M.paint, 0.022, 0.24, [0, -0.024, 0], 'z', 14);
    const mark = box(M.ironDark, [0.006, 0.046, 0.245], [0.016, 0, 0]);
    pg.add(top, bot, mark);
    rollHold.add(pg);
    pairs.push(pg);
  }
  // 날개(플라이어) + 실패 + 가락
  const flyHold = new THREE.Group();
  flyHold.position.set(FX, 0, 0);
  body.add(flyHold);
  body.add(box(M.iron, [0.16, 0.03, 0.16], [FX, 0.42, 0]));
  const flyer = new THREE.Group();
  flyHold.add(flyer);
  flyer.add(cyl(M.steel, 0.006, 0.36, [0, 0.62, 0], 'y', 6));
  flyer.add(box(M.brass, [0.012, 0.22, 0.012], [0.05, 0.6, 0]), box(M.brass, [0.012, 0.22, 0.012], [-0.05, 0.6, 0]), box(M.brass, [0.112, 0.012, 0.012], [0, 0.71, 0]));
  const bobHold = new THREE.Group();
  flyHold.add(bobHold);
  bobHold.add(cyl(M.woodLight, 0.012, 0.18, [0, 0.58, 0], 'y', 10), cyl(M.woodLight, 0.03, 0.01, [0, 0.49, 0], 'y', 12), cyl(M.woodLight, 0.03, 0.01, [0, 0.67, 0], 'y', 12));
  const cop = cyl(M.yarn, 0.024, 0.16, [0, 0.58, 0], 'y', 14);
  bobHold.add(cop);
  // 벨트 풀리 + 축(오른쪽)
  const pulHold = new THREE.Group();
  body.add(pulHold);
  const pulley = new THREE.Group();
  pulley.position.set(...PUL);
  pulHold.add(pulley);
  pulley.add(cyl(M.iron, 0.16, 0.08, [0, 0, 0], 'x', 22), box(M.ironDark, [0.085, 0.3, 0.02], [0, 0, 0]));
  body.add(cyl(M.steel, 0.012, PUL[0] - FX - 0.05, [(PUL[0] + FX + 0.05) / 2, PUL[1], PUL[2]], 'x', 8));
  body.add(box(M.iron, [0.05, PUL[1] - 0.4, 0.05], [PUL[0] - 0.08, (PUL[1] + 0.4) / 2, PUL[2]]));
  // ── 솜 다발 → 롤러 → 실: 구간 다섯(앞 · 1~2 · 2~3 · 3~4 · 날개까지) ──
  const ftex = fiberTexture();
  ftex.repeat.set(3, 1);
  const fiberM = new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.9 });
  const ttex = twistTexture();
  ttex.repeat.set(5, 1);
  const yarnM = new THREE.MeshStandardMaterial({ map: ttex, roughness: 0.85, transparent: true });
  const unit = new THREE.CylinderGeometry(0.018, 0.018, 1, 8, 1, true);
  unit.rotateZ(Math.PI / 2);
  unit.translate(0.5, 0, 0);
  const segX: [number, number][] = [
    [-0.82, RX[0]!],
    [RX[0]!, RX[1]!],
    [RX[1]!, RX[2]!],
    [RX[2]!, RX[3]!]
  ];
  const segs = segX.map(([a, b]) => {
    const m = new THREE.Mesh(unit, fiberM);
    m.position.set(a, RY, 0);
    m.scale.x = b - a;
    g.add(m);
    return m;
  });
  // 솜 통에서 올라오는 다발
  const rise = cyl(M.cotton, 0.02, 0.18, [-0.84, 0.82, 0], 'y', 8);
  rise.rotation.z = 0.5;
  g.add(rise);
  const yarn = new THREE.Mesh(unit, yarnM);
  g.add(yarn);
  const broken = new THREE.Mesh(unit, yarnM);
  g.add(broken);
  broken.visible = false;
  collapseKeep(body, [canHold, rollHold, flyHold, pulHold]);
  // 롤러 쌍·날개·실패·풀리는 묶음째 돌기만 하므로 안의 부품을 한 메시로(실 감김 cop 은 크기가 바뀌어 따로)
  rigid([...pairs, flyer, bobHold, pulley], [cop]);

  const ex = new Explode(
    [
      { obj: canHold, dir: [-1, 0, 0], dist: 0.18, label: L.sliver },
      { obj: rollHold, dir: [0, 1, 0], dist: 0.24, label: L.rollers },
      { obj: flyHold, dir: [0, 0, 1], dist: 0.3, label: L.flyer },
      { obj: bobHold, dir: [0, 1, 0], dist: 0.22, label: L.bobbin },
      { obj: pulHold, dir: [1, 0, 0.4], dist: 0.18, label: L.pulley }
    ],
    { bright: c.bright, color: A_COLOR, labelH: 0.06 }
  );
  g.add(ex.labels);

  const marker = new Marker(0.07);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let v1 = 2;
  let v4 = 2;
  let flyOn = true;
  let feeding = 0; // 남은 시간
  let result: '' | 'ok' | 'same' | 'slow' | 'low' | 'high' | 'flyer' = '';
  let copK = 0;
  let ok = false;
  let fast = 1;
  let spinR = 0;
  let spinF = 0;
  let ui: {
    res: ReturnType<typeof resultLine>;
    tip: HTMLElement;
    meter: { set(k: number, text?: string): void };
    s1: { set(v: number): void };
    s4: { set(v: number): void };
    fly: HTMLButtonElement;
  } | null = null;
  const ratio = (): number => v4 / v1;
  const judge = (): typeof result => {
    const r = ratio();
    if (Math.abs(r - 1) < 1e-6) return 'same';
    if (r < 1) return 'slow';
    if (r < GOAL[0]) return 'low';
    if (r > GOAL[1]) return 'high';
    if (!flyOn) return 'flyer';
    return 'ok';
  };
  /** 구간 굵기(배) — 롤러 쌍 i 를 지난 뒤 1/v_i(쌍 사이 빠르기는 등비로 잇는다) */
  const thick = (): number[] => {
    const r = Math.max(0.05, ratio());
    const v = [0, 1, 2, 3].map((i) => Math.pow(r, i / 3));
    return [1, 1 / v[0]!, 1 / v[1]!, 1 / v[2]!, 1 / v[3]!];
  };
  const paint = (): void => {
    if (!ui) return;
    const r = ratio();
    ui.meter.set(clamp01(r / 12), fill(T.meterVal, { 배: +r.toFixed(1) }));
    ui.tip.textContent = easy ? fill(T.whyEasy, { 배: +r.toFixed(1) }) : '';
    ui.fly.textContent = flyOn ? T.flyerOn : T.flyerOff;
    ui.fly.classList.toggle('mk-btn-primary', flyOn);
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    feeding = 0;
    result = '';
    copK = 0;
    ok = false;
    marker.hide();
    ui?.res.set('', '');
    paint();
  };
  const feed = (): void => {
    if (feeding > 0) return;
    result = judge();
    feeding = 3;
    marker.hide();
    copK = result === 'ok' ? copK : 0;
    ui?.res.set('info', T.feed);
  };
  const finish = (): void => {
    if (!ui) return;
    const msg: Record<string, string> = { same: T.failSame, slow: T.failSlow, low: T.failLow, high: T.failHigh, flyer: T.failFlyer };
    if (result === 'ok') {
      ok = true;
      ui.res.set('ok', demo ? T.demoDone : T.ok);
      demo = false;
    } else {
      ui.res.set('bad', msg[result]!);
      if (result === 'flyer') marker.at(g, [FX, 0.62, 0.12], 0);
      else if (result === 'high') marker.at(g, [(RX[3]! + FX) / 2, RY - 0.02, 0.1], 0);
      else marker.at(g, [(RX[0]! + RX[3]!) / 2, RY, 0.15], 0);
    }
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    v1 = 2;
    v4 = 12;
    flyOn = true;
    ui?.s1.set(v1);
    ui?.s4.set(v4);
    paint();
    ui?.res.set('info', T.demo);
    tl.add(1.2, feed);
  };

  const view = frontView(f, 1.9, 1.05, 0.5, -0.1);
  const exp = new Exp({
    title: WFRAME.title,
    line: WFRAME.line,
    desc: WFRAME.desc,
    view,
    orbit: [0.9, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        resetRun();
      });
      p.text(T.how);
      const s1 = p.slider({ label: T.first, min: 1, max: 5, step: 0.5, value: v1, format: (v) => `${v}`, onInput: (v) => {
        v1 = v;
        result = '';
        paint();
      } });
      const s4 = p.slider({ label: T.last, min: 1, max: 40, step: 1, value: v4, format: (v) => `${v}`, onInput: (v) => {
        v4 = v;
        result = '';
        paint();
      } });
      const meter = p.meter(T.meter);
      p.text(T.goal, 'mk-exp-note');
      const tip = el('div', 'mc-tip');
      p.body.appendChild(tip);
      const [fly] = row(p.body, [
        [T.flyerOn, () => {
          flyOn = !flyOn;
          paint();
        }],
        [T.feed, () => {
          if (demo) {
            tl.cancel();
            demo = false;
          }
          feed();
        }, true]
      ]);
      const res = resultLine(p.body);
      ui = { res, tip, meter, s1, s4, fly: fly! };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      explodeSlider(p, ex, UI.explode);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      p.body.appendChild(n);
      resetRun();
      setHook('__mcA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[WFRAME.id], A_COLOR),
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
    set: (a: string) => {
      const [x, y] = a.split(',').map(Number);
      v1 = x!;
      v4 = y!;
      ui?.s1.set(v1);
      ui?.s4.set(v4);
      paint();
    },
    flyer: (on: number) => {
      flyOn = !!on;
      paint();
    },
    feed,
    state: () => ({ id: WFRAME.id, easy, demo, v1, v4, ratio: +ratio().toFixed(2), flyOn, feeding: +feeding.toFixed(2), result, ok, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: WFRAME.id, title: WFRAME.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: WFRAME.desc });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      ex.update(dt0);
      pulley.rotation.x -= dt0 * 3;
      const on = feeding > 0;
      const k = on ? smooth(0, 0.6, 3 - feeding) : 0;
      const th = thick();
      // 결과에 따라 구간 굵기를 바꾼다(체험 중일 때)
      const r = result;
      for (let i = 0; i < 4; i++) {
        let w = th[i]!;
        if (r === 'slow' && i > 0) w = 1 + k * 0.9 * i; // 롤러 사이에 쌓인다
        if (r === 'same') w = 1;
        const sc = Math.sqrt(Math.max(0.05, w));
        segs[i]!.scale.set(segs[i]!.scale.x, sc, sc);
      }
      // 실: 마지막 롤러 → 날개 위
      const a = new THREE.Vector2(RX[3]!, RY);
      const b = new THREE.Vector2(FX, 0.72);
      const d = b.clone().sub(a);
      const ys = Math.sqrt(Math.max(0.03, r === 'same' ? 1 : r === 'slow' ? 1.6 : th[4]!));
      yarn.position.set(a.x, a.y, 0);
      yarn.rotation.z = Math.atan2(d.y, d.x) - (r === 'flyer' && on ? 0.25 * k : 0) - (r === 'flyer' && !on && feeding === 0 && result ? 0.25 : 0);
      yarn.scale.set(r === 'high' && (on || feeding === 0) && result ? d.length() * 0.45 : d.length(), ys, ys);
      broken.visible = r === 'high' && !!result;
      if (broken.visible) {
        broken.position.set(FX - 0.02, 0.72, 0);
        broken.rotation.z = -Math.PI / 2 - 0.3;
        broken.scale.set(0.12, ys, ys);
      }
      yarnM.opacity = r === 'flyer' && result ? 0.6 : 1;
      // 돌기: 롤러는 각자 빠르기로, 날개는 켜졌을 때
      const rr = Math.max(0.05, ratio());
      spinR = on ? 1 : spinR * Math.max(0, 1 - dt * 3);
      pairs.forEach((pg, i) => {
        const v = v1 * Math.pow(rr, i / 3);
        pg.rotation.z -= dt * spinR * v * 1.2;
      });
      spinF = on && flyOn && r !== 'high' ? 1 : spinF * Math.max(0, 1 - dt * 2);
      flyer.rotation.y += dt * spinF * 14;
      ftex.offset.x -= dt * spinR * v1 * 0.4;
      ttex.offset.x -= dt * spinR * (flyOn ? 2.5 : 0.6);
      if (on) {
        feeding = Math.max(0, feeding - dt);
        if (r === 'ok') copK = Math.min(1, copK + dt * 0.3);
        if (feeding === 0) finish();
      }
      cop.scale.set(0.4 + copK * 0.8, 0.3 + copK * 0.7, 0.4 + copK * 0.8);
      void ok;
    },
    dispose() {
      setHook('__mcA', null);
    }
  };
}
