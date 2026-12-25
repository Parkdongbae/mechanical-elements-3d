// car-safety 「안전띠와 충돌」 — 받침 위 짧은 길을 달려 벽 앞 푹신한 판에서 멈추는 작은 수레, 수레 위 좌석에 얼굴 없는 단순한 인형. 사람 이름·연도 없이 원리(관성)만.
// 차가 멈추면 몸은 앞으로 가려 한다: 안 맨 채 · 허리끈만 · 3점식(어깨 + 허리 양쪽 세 점)을 견준다. 다치는 장면 없이 인형이 쏠리는 모습과 「앞으로 쏠려요」 표시, 쏠린 거리 막대(체험용 숫자).
// 인형은 푹신한 판에 닿지 않는다(수레 앞 낮은 판 위로 몸을 숙일 뿐).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Exp, el, levelRow, infoInto, ease, clamp01, placeRod, tag, C_COLOR } from '../common';
import { SAFETY, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type ExperienceCtx, resultScroll, makeBase, seal, box, cyl, labels, registerStation, lod, paint } from './base';

const KS = 1.4;
const X0 = -0.75;
const X_END = 0.5;
const HIP_X = -0.1;
const HIP_Y = 0.2;
const TORSO = 0.15;
const VK = [0.55, 0.8, 1.0];
const SPEED = [1.1, 1.6, 2.1];
/** 안 맨 채·허리끈만·3점식의 (엉덩이 미끄러짐, 윗몸 기울기°) 기본값 */
const PLAN: [number, number][] = [
  [0.1, 55],
  [0.0, 45],
  [0.0, 8]
];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = makeBase(c, s, M.glowC);
  const { g, fixed, top } = b;

  // ── 길과 벽 ──
  fixed.add(box(2.4, 0.012, 0.66, M.asphalt, 0, 0.006, 0));
  fixed.add(box(2.3, 0.002, 0.012, M.white, -0.05, 0.013, 0.27));
  fixed.add(box(2.3, 0.002, 0.012, M.white, -0.05, 0.013, -0.27));
  fixed.add(box(0.12, 0.62, 0.9, M.block, 1.12, 0.31, 0));
  fixed.add(box(0.1, 0.24, 0.62, M.yellow, 1.0, 0.13, 0));
  fixed.add(box(0.02, 0.04, 0.62, M.redDark, 0.945, 0.13, 0));
  // 뒤쪽에 선 눈금판 받침(쏠린 거리 눈금)
  for (let k = 0; k <= 8; k++) fixed.add(box(0.01, 0.012, k % 4 === 0 ? 0.07 : 0.045, M.steelDark, -0.1 + k * 0.05, 0.015, 0.36));

  // ── 수레(움직임) ──
  const cart = new THREE.Group();
  cart.position.set(X0, 0, 0);
  cart.scale.setScalar(KS);
  g.add(cart);
  const cf = new THREE.Group();
  cart.add(cf);
  cf.add(box(0.76, 0.04, 0.42, M.steel, 0, 0.07, 0));
  for (const x of [-0.26, 0.26]) for (const z of [-0.22, 0.22]) cf.add(cyl(0.048, 0.04, M.tire, x, 0.048, z, 'z', 14));
  cf.add(box(0.2, 0.08, 0.26, M.blue, -0.12, 0.13, 0)); // 좌석
  cf.add(box(0.035, 0.28, 0.26, M.blue, -0.235, 0.29, 0)); // 등받이
  cf.add(box(0.035, 0.14, 0.42, M.red, 0.2, 0.16, 0)); // 앞 낮은 판
  cf.add(box(0.035, 0.1, 0.1, M.steel, 0.2, 0.25, 0.16), box(0.035, 0.1, 0.1, M.steel, 0.2, 0.25, -0.16));
  // 고정점 셋(어깨 · 허리 양쪽)
  const A = new THREE.Vector3(-0.235, 0.43, 0.12);
  const B = new THREE.Vector3(-0.19, 0.18, -0.15);
  const C = new THREE.Vector3(-0.19, 0.18, 0.15);
  for (const p of [A, B, C]) cf.add(((): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), M.glowC);
    m.position.copy(p);
    return m;
  })());
  seal({ ...b, fixed: cf, detail: new THREE.Group() });

  // ── 인형(얼굴 없음) ──
  const doll = paint(0xd9d4c7, { metal: 0.05, rough: 0.7 });
  const hipG = new THREE.Group();
  hipG.position.set(HIP_X, HIP_Y, 0);
  cart.add(hipG);
  const legs = new THREE.Group();
  for (const z of [-0.04, 0.04]) {
    legs.add(box(0.12, 0.05, 0.05, doll, 0.06, 0, z));
    legs.add(box(0.05, 0.1, 0.05, doll, 0.125, -0.06, z));
    legs.add(box(0.07, 0.025, 0.055, doll, 0.14, -0.1, z));
  }
  legs.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), doll));
  hipG.add(legs);
  seal({ ...b, fixed: legs, detail: new THREE.Group() });
  const torso = new THREE.Group();
  hipG.add(torso);
  const body = new THREE.Group();
  body.add(cyl(0.055, TORSO, doll, 0, TORSO / 2, 0, 'y', 14));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), doll);
  head.position.set(0, TORSO + 0.05, 0);
  body.add(head);
  body.add(cyl(0.015, 0.06, doll, 0, TORSO + 0.0, 0, 'y', 8));
  for (const z of [-0.075, 0.075]) body.add(box(0.12, 0.035, 0.035, doll, 0.05, TORSO - 0.04, z)); // 팔(앞으로 놓음)
  torso.add(body);
  seal({ ...b, fixed: body, detail: new THREE.Group() });

  // ── 안전띠(막대 넷) ──
  const beltMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.6, metalness: 0.1 });
  const mkBelt = (): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6), beltMat);
    cart.add(m);
    return m;
  };
  const bSh1 = mkBelt();
  const bSh2 = mkBelt();
  const bLp1 = mkBelt();
  const bLp2 = mkBelt();

  // ── 표시: 앞으로 쏠려요 · 쏠린 거리 막대 · 방향 화살표 ──
  const lean = tag(SAFETY.leanText, 0.05, 0xff8a2a);
  lean.position.set(0.52, 0.7, 0.28);
  lean.visible = false;
  g.add(lean);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 0.03), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  bar.position.set(-0.1, 0.025, 0.4);
  bar.visible = false;
  g.add(bar);
  const arrow = new THREE.Group();
  {
    const am = new THREE.MeshBasicMaterial({ color: 0xff8a2a });
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), am);
    sh.rotation.z = Math.PI / 2;
    sh.position.x = 0.07;
    const hd = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 10), am);
    hd.rotation.z = -Math.PI / 2;
    hd.position.x = 0.17;
    arrow.add(sh, hd);
  }
  arrow.visible = false;
  cart.add(arrow);

  // ── 이름표(수레와 함께 움직이는 것 / 벽) ──
  const cartLabels = labels(
    b,
    [
      { text: SAFETY.labels.seat, pos: [-0.12, 0.02, 0.27] },
      { text: SAFETY.labels.dummy, pos: [0.14, 0.56, 0.1] },
      { text: SAFETY.labels.points, pos: [-0.3, 0.64, 0.14] }
    ],
    0.034,
    cart
  );
  cartLabels.position.y = 0.0;
  // 이름표 선: 인형 이름표 → 가슴, 고정점 이름표 → 세 고정점(어깨·허리 양쪽), 좌석 이름표 → 좌석
  {
    const pts = [
      [0.1, 0.54, 0.1, -0.08, 0.32, 0.05],
      [-0.3, 0.62, 0.14, A.x, A.y, A.z],
      [-0.3, 0.62, 0.14, B.x, B.y, B.z],
      [-0.3, 0.62, 0.14, C.x, C.y, C.z],
      [-0.12, 0.04, 0.26, -0.12, 0.1, 0.13]
    ].flat();
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lead = new THREE.LineSegments(lg, c.P.get('car:c:lead', () => new THREE.LineBasicMaterial({ color: 0xffd27a })));
    lead.name = 'car:labels';
    cart.add(lead);
  }
  labels(b, [{ text: SAFETY.labels.wall, pos: [1.12, 0.75, 0.0] }], 0.036);
  tags.add(SAFETY.title, b.W(0, top + 1.6, 0), { yaw: s.yaw, color: C_COLOR });
  if (SAFETY.part) tags.add(SAFETY.part, b.W(0, top + 1.38, 0), { yaw: s.yaw, color: C_COLOR });
  seal(b);

  // ── 상태 ──
  let easy = true;
  let belt = 0;
  let spd = 1;
  let phase: 'idle' | 'run' | 'stop' = 'idle';
  let t0 = 0;
  let slide = 0;
  let leanDeg = 0;
  let vNow = 0;
  let res: ReturnType<typeof resultScroll> | null = null;
  let mLean: { set(k: number, text?: string): void } | null = null;
  let beltSeg: { set(i: number): void } | null = null;
  let spdSeg: { set(i: number): void } | null = null;
  let demoQ: number[] = [];
  let demoWait = 0;
  let inExp = false;
  let done = false;

  const headPos = (): THREE.Vector3 => {
    const th = (leanDeg * Math.PI) / 180;
    return new THREE.Vector3(HIP_X + slide + Math.sin(th) * (TORSO + 0.05), HIP_Y + Math.cos(th) * (TORSO + 0.05), 0);
  };
  const chestPos = (): THREE.Vector3 => {
    const th = (leanDeg * Math.PI) / 180;
    const l = 0.095;
    return new THREE.Vector3(HIP_X + slide + Math.sin(th) * l + Math.cos(th) * 0.058, HIP_Y + Math.cos(th) * l - Math.sin(th) * 0.058, 0);
  };
  /** 인형·띠·표시를 지금 쏠림 값에 맞게 놓는다 */
  const pose = (): void => {
    hipG.position.x = HIP_X + slide;
    torso.rotation.z = -(leanDeg * Math.PI) / 180;
    const ch = chestPos();
    const lp = new THREE.Vector3(HIP_X + slide + 0.058, HIP_Y + 0.035, 0);
    placeRod(bSh1, A, ch, 1);
    placeRod(bSh2, ch, B, 1);
    placeRod(bLp1, C, lp, 1);
    placeRod(bLp2, lp, B, 1);
    bSh1.visible = bSh2.visible = belt === 2;
    bLp1.visible = bLp2.visible = belt >= 1;
    const h = headPos();
    arrow.position.set(h.x + 0.04, h.y + 0.09, 0);
  };
  const reset = (): void => {
    phase = 'idle';
    done = false;
    cart.position.x = X0;
    slide = 0;
    leanDeg = 0;
    vNow = 0;
    lean.visible = false;
    bar.visible = false;
    arrow.visible = false;
    mLean?.set(0, '');
    res?.set('', '');
    pose();
  };
  const start = (): void => {
    if (phase !== 'idle') reset();
    phase = 'run';
    done = false;
    t0 = 0;
    vNow = SPEED[spd]!;
    res?.set('', '');
  };
  const finish = (): void => {
    if (belt === 0) res?.set('bad', SAFETY.exp.failNone);
    else if (belt === 1) res?.set('bad', SAFETY.exp.failLap);
    else res?.set('ok', SAFETY.exp.success);
  };

  const exp = new Exp({
    title: SAFETY.title,
    line: SAFETY.line,
    desc: SAFETY.desc,
    // 수레가 출발하는 왼쪽(고정점 이름표)까지 들어오게 조금 왼쪽을 본다
    view: { pos: b.W(-0.32, top + 1.1, 2.75), target: b.W(-0.32, top + 0.35, 0) },
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      inExp = true;
      levelRow(p, SAFETY.exp.easy, SAFETY.exp.normal, (e) => {
        easy = e;
        if (phase !== 'idle') arrow.visible = e;
      });
      p.text(SAFETY.exp.how);
      beltSeg = p.choices(SAFETY.exp.belts, (i) => {
        belt = i;
        demoQ = [];
        reset();
      }, belt);
      spdSeg = p.choices(SAFETY.exp.speeds, (i) => {
        spd = i;
        reset();
      }, spd);
      mLean = p.meter(SAFETY.exp.leanBar);
      const row = el('div', 'cr-row');
      const go = el('button', 'mk-btn mk-btn-primary', SAFETY.exp.crash);
      go.type = 'button';
      go.addEventListener('click', () => {
        demoQ = [];
        start();
      });
      row.append(go);
      p.body.appendChild(row);
      res = resultScroll(p.body);
      const r2 = el('div', 'cr-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        spd = 1;
        spdSeg?.set(1);
        demoQ = [0, 1, 2];
        demoWait = 0;
        reset();
        res?.set('info', SAFETY.exp.demo);
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        demoQ = [];
        reset();
      });
      r2.append(dm, again);
      p.body.appendChild(r2);
      p.text(SAFETY.note, 'mk-exp-note');
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      pose();
    },
    after: (_x, p) => infoInto(p, STATIONS[SAFETY.id], C_COLOR),
    update: (dt) => {
      if (demoQ.length && phase === 'idle') {
        demoWait += dt;
        if (demoWait > 0.7) {
          belt = demoQ.shift()!;
          beltSeg?.set(belt);
          demoWait = 0;
          start();
        }
      }
    },
    exit: () => {
      inExp = false;
      demoQ = [];
      belt = 0;
      spd = 1;
      reset();
    }
  });
  void clamp01;
  registerStation(c, b, exp, top + 1.45, SAFETY.title, SAFETY.desc);
  pose();

  return {
    update(dt) {
      lod(c, b);
      if (phase === 'run') {
        cart.position.x += vNow * dt;
        if (cart.position.x >= X_END) {
          cart.position.x = X_END;
          phase = 'stop';
          t0 = 0;
        }
        pose();
      } else if (phase === 'stop') {
        t0 += dt;
        const k = clamp01(t0 / 0.45);
        const e = 1 - (1 - k) * (1 - k);
        const [sl, ld] = PLAN[belt]!;
        slide = sl * VK[spd]! * e;
        leanDeg = ld * VK[spd]! * e;
        lean.visible = belt < 2;
        lean.position.set(cart.position.x + 0.0, 0.82, 0.3);
        arrow.visible = easy;
        const fwd = headPos().x - (HIP_X + 0);
        bar.visible = true;
        bar.scale.x = Math.max(0.001, fwd * KS);
        bar.position.set(cart.position.x + HIP_X * KS + (fwd * KS) / 2, 0.025, 0.4);
        mLean?.set(clamp01(fwd / 0.3), '');
        pose();
        if (t0 > 0.55 && !done) {
          done = true;
          finish();
        }
        if (t0 > 2.2) phase = 'stop';
        if (t0 > 1.4 && demoQ.length) {
          phase = 'idle';
          reset();
          void demoQ;
        }
      }
      void ease;
      void inExp;
    },
    dispose() {
      exp.exit();
    }
  };
}
