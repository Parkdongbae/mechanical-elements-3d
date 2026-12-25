// machine-spin-why 「물레는 한 번에 한 가닥」(주인) — 받침 위 왼쪽 물레(바퀴 → 끈 → 가락 하나), 오른쪽 작게 그린 제니 방적기(가락 여섯 — 체험용 수).
// 체험: 도구를 고르고 「잣기」 → 같은 시간 동안 감긴 실 가닥 수를 견준다. 「물레로 두 가닥 한꺼번에 잣기」는 실패(둘째 가닥이 처져 떨어짐 + 붉은 고리).
// 두 도구를 다 돌리면 「어느 도구가 더 많이?」를 묻는다. 시범 보기는 둘을 나란히 돌려 성공으로 끝난다. 글은 data.ts 의 SPIN(M2-001·002·003).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, collapseKeep, A_COLOR, clamp01 } from '../common';
import { SPIN, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, frontView, row, box, cyl, spokedWheel, Timeline } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = SPIN.exp;
/** 작게 그린 제니의 가락 수(체험용) */
const JN = 6;
/** 잣는 시간(초) */
const DUR = 3;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, SPIN.title, SPIN.part, 1.15);
  const g = f.g;
  const M = c.M;
  // ── 물레(왼쪽) ──
  const W = new THREE.Group();
  W.position.set(-0.6, 0, 0.05);
  g.add(W);
  W.add(box(M.wood, [0.72, 0.04, 0.3], [0, 0.02, 0]));
  W.add(box(M.woodDark, [0.04, 0.4, 0.04], [-0.16, 0.22, -0.06]), box(M.woodDark, [0.04, 0.4, 0.04], [-0.16, 0.22, 0.06]));
  W.add(box(M.woodDark, [0.04, 0.3, 0.04], [0.2, 0.17, 0]));
  const wheel = spokedWheel(0.2, 0.012, 6, M.wood, 0.025);
  wheel.position.set(-0.16, 0.38, 0);
  W.add(wheel);
  // 손잡이
  const crank = box(M.woodDark, [0.02, 0.1, 0.02], [-0.16, 0.38, 0.11]);
  W.add(crank);
  // 가락(가로) + 감긴 실(자라는 통) + 끈
  W.add(cyl(M.steel, 0.006, 0.2, [0.28, 0.32, 0], 'x', 6));
  const cop1 = cyl(M.yarn, 0.03, 0.08, [0.3, 0.32, 0], 'x', 12);
  W.add(cop1);
  const band = new THREE.Mesh(
    mergeGeometries([bandGeo([-0.16, 0.38], 0.2, [0.22, 0.32], 0.015)], false)!,
    c.P.get('mc:band', () => new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 }))
  );
  W.add(band);
  // 솜 다발 + 실 한 가닥(가락 끝 → 솜)
  const fluff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 1), M.cotton);
  fluff.position.set(0.5, 0.33, 0.02);
  W.add(fluff);
  const thread1 = cyl(M.yarn, 0.003, 1, [0, 0, 0], 'x', 5);
  thread1.geometry.translate(0.5, 0, 0);
  thread1.position.set(0.38, 0.32, 0.01);
  thread1.scale.x = 0.12;
  W.add(thread1);
  // 둘째 가닥(실패 체험) — 둘째 솜과 처지는 실
  const fluff2 = fluff.clone();
  fluff2.position.set(0.5, 0.33, -0.08);
  const thread2 = thread1.clone();
  thread2.position.z = -0.07;
  W.add(fluff2, thread2);
  fluff2.visible = thread2.visible = false;
  collapseKeep(W, [wheel, crank, cop1, thread1, fluff2, thread2]);

  // ── 작게 그린 제니(오른쪽) ──
  const J = new THREE.Group();
  J.position.set(0.48, 0, 0);
  g.add(J);
  for (const zz of [-0.13, 0.13]) {
    J.add(box(M.woodDark, [0.74, 0.03, 0.03], [0, 0.26, zz]), box(M.woodDark, [0.74, 0.03, 0.03], [0, 0.04, zz]));
    for (const xx of [-0.35, 0.35]) J.add(box(M.woodDark, [0.03, 0.26, 0.03], [xx, 0.15, zz]));
  }
  J.add(box(M.wood, [0.06, 0.02, 0.3], [-0.24, 0.12, 0]));
  const jw = spokedWheel(0.13, 0.008, 6, M.wood, 0.02);
  jw.position.set(0.42, 0.3, 0.16);
  J.add(jw);
  const zs = Array.from({ length: JN }, (_, k) => -0.11 + (k * 0.22) / (JN - 1));
  const sp: THREE.BufferGeometry[] = [];
  const cg: THREE.BufferGeometry[] = [];
  const tg: THREE.BufferGeometry[] = [];
  for (const zz of zs) {
    const a = new THREE.CylinderGeometry(0.004, 0.004, 0.2, 5);
    a.translate(-0.24, 0.22, zz);
    sp.push(a);
    const b = new THREE.CylinderGeometry(0.016, 0.016, 0.07, 10);
    b.translate(0, 0.035, zz);
    cg.push(b);
    const t = new THREE.CylinderGeometry(0.0025, 0.0025, 1, 4);
    t.rotateZ(Math.PI / 2);
    t.translate(0.5, 0, zz);
    tg.push(t);
  }
  J.add(new THREE.Mesh(mergeGeometries(sp, false)!, M.steel));
  const jcops = new THREE.Mesh(mergeGeometries(cg, false)!, M.yarn);
  jcops.position.set(-0.24, 0.14, 0);
  J.add(jcops);
  const jthreads = new THREE.Mesh(mergeGeometries(tg, false)!, M.yarn);
  jthreads.position.set(-0.24, 0.31, 0);
  jthreads.scale.x = 0.5;
  J.add(jthreads);
  const carriage = box(M.wood, [0.04, 0.04, 0.3], [0.26, 0.31, 0]);
  J.add(carriage);
  collapseKeep(J, [jw, jcops, jthreads, carriage]);

  const marker = new Marker(0.06);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let tool = 0; // 0 물레 · 1 제니
  const spun: [boolean, boolean] = [false, false];
  let answered = false;
  /** 도는 중: 도구별 남은 시간(초), 두 가닥 실패 중 */
  const run: [number, number] = [0, 0];
  let twoFail = 0;
  let k1 = 0; // 물레 실 감긴 양 0~1
  let k2 = 0; // 제니
  let fast = 1;
  let ui: { res: ReturnType<typeof resultLine>; count: HTMLElement; ask: HTMLElement; tools: { set(i: number): void } } | null = null;

  const paintCount = (): void => {
    if (!ui) return;
    const lines: string[] = [];
    const names = T.tools;
    for (const i of [0, 1]) {
      if (!spun[i]) continue;
      lines.push(easy ? fill(T.count, { 도구: names[i]!, 가닥: i === 0 ? 1 : JN }) : fill(T.hidden, { 도구: names[i]! }));
    }
    ui.count.textContent = lines.join(' · ');
    const both = spun[0] && spun[1];
    ui.ask.style.display = both && !answered ? '' : 'none';
  };
  const reset = (): void => {
    tl.cancel();
    demo = false;
    spun[0] = spun[1] = false;
    answered = false;
    run[0] = run[1] = 0;
    twoFail = 0;
    k1 = k2 = 0;
    fluff2.visible = thread2.visible = false;
    thread2.rotation.z = 0;
    marker.hide();
    ui?.res.set('', '');
    paintCount();
  };
  const spin = (i: number): void => {
    if (run[0] > 0 || run[1] > 0 || twoFail > 0) return;
    if (i === 0) k1 = 0;
    else k2 = 0;
    run[i as 0 | 1] = DUR;
    marker.hide();
    ui?.res.set('info', `${T.tools[i]} · ${T.timer} ${DUR}초`);
  };
  const failTwo = (): void => {
    if (run[0] > 0 || run[1] > 0 || twoFail > 0) return;
    tool = 0;
    ui?.tools.set(0);
    fluff2.visible = thread2.visible = true;
    thread2.rotation.z = 0;
    twoFail = 1.6;
    k1 = 0;
    ui?.res.set('info', T.two);
  };
  const answer = (i: number): void => {
    if (!ui) return;
    if (i === 1) {
      answered = true;
      ui.res.set('ok', T.ok);
    } else ui.res.set('bad', T.wrong);
    paintCount();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    ui?.res.set('info', T.demo);
    run[0] = run[1] = DUR;
  };

  const view = frontView(f, 1.9, 0.95, 0.3);
  const exp = new Exp({
    title: SPIN.title,
    line: SPIN.line,
    desc: SPIN.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(T.how);
      const tools = p.choices(T.tools, (i) => (tool = i), tool);
      row(p.body, [
        [T.spin, () => spin(tool), true],
        [T.two, failTwo]
      ]);
      const count = el('p', 'mc-count');
      p.body.appendChild(count);
      const ask = el('div');
      ask.appendChild(el('p', 'mk-exp-note', T.ask));
      row(ask, T.tools.map((t, i) => [t, () => answer(i)] as [string, () => void]));
      p.body.appendChild(ask);
      const res = resultLine(p.body);
      ui = { res, count, ask, tools };
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('exp'));
      p.body.appendChild(n);
      reset();
      setHook('__mcA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[SPIN.id], A_COLOR),
    exit: () => {
      reset();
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
    state: () => ({ id: SPIN.id, easy, demo, tool, spun: [...spun], answered, run: [...run], kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '', count: ui?.count.textContent ?? '' })
  };
  c.kit.station({ id: SPIN.id, title: SPIN.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: SPIN.desc });

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      // 바퀴는 늘 천천히(전시), 잣는 동안 빠르게
      const w1 = run[0] > 0 || twoFail > 0 ? 7 : 0.4;
      const w2 = run[1] > 0 ? 5 : 0.3;
      wheel.rotation.z -= dt * w1;
      crank.position.set(-0.16 + Math.cos(wheel.rotation.z) * 0.14, 0.38 + Math.sin(wheel.rotation.z) * 0.14, 0.11);
      jw.rotation.z -= dt * w2;
      if (run[0] > 0) {
        run[0] = Math.max(0, run[0] - dt);
        k1 = clamp01(1 - run[0] / DUR);
        if (run[0] === 0) {
          spun[0] = true;
          if (!demo) ui?.res.set('info', easy ? fill(T.count, { 도구: T.tools[0]!, 가닥: 1 }) : fill(T.hidden, { 도구: T.tools[0]! }));
          paintCount();
        }
      }
      if (run[1] > 0) {
        run[1] = Math.max(0, run[1] - dt);
        k2 = clamp01(1 - run[1] / DUR);
        if (run[1] === 0) {
          spun[1] = true;
          if (!demo) ui?.res.set('info', easy ? fill(T.count, { 도구: T.tools[1]!, 가닥: JN }) : fill(T.hidden, { 도구: T.tools[1]! }));
          paintCount();
        }
      }
      if (demo && spun[0] && spun[1] && run[0] === 0 && run[1] === 0) {
        demo = false;
        answered = true;
        ui?.res.set('ok', T.demoDone);
        paintCount();
      }
      if (twoFail > 0) {
        twoFail = Math.max(0, twoFail - dt);
        const k = 1 - twoFail / 1.6;
        k1 = Math.min(0.35, k);
        // 둘째 가닥은 꼬이지 못하고 처져 떨어진다
        thread2.rotation.z = -k * 1.1;
        fluff2.position.y = 0.33 - k * 0.24;
        if (twoFail === 0) {
          marker.at(W, [0.3, 0.32, 0.0], Math.PI / 2);
          ui?.res.set('bad', T.failTwo);
        }
      }
      cop1.scale.set(1, 0.4 + k1 * 1.1, 0.4 + k1 * 1.1);
      thread1.scale.x = 0.12;
      jcops.scale.y = 0.3 + k2 * 1.2;
      carriage.position.x = 0.26 + Math.sin(k2 * Math.PI) * 0.06;
      jthreads.scale.x = carriage.position.x + 0.24;
    },
    dispose() {
      setHook('__mcA', null);
    }
  };
}

/** 두 바퀴(가운데 a, b · 반지름 ra, rb, x-y 평면)를 잇는 끈 두 가닥 */
function bandGeo(a: [number, number], ra: number, b: [number, number], rb: number): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const beta = Math.asin((ra - rb) / L);
  for (const s of [1, -1]) {
    const th = ang + s * (Math.PI / 2 + beta);
    const p1 = [a[0] + ra * Math.cos(th), a[1] + ra * Math.sin(th)];
    const p2 = [b[0] + rb * Math.cos(th), b[1] + rb * Math.sin(th)];
    const len = Math.hypot(p2[0]! - p1[0]!, p2[1]! - p1[1]!);
    const geo = new THREE.CylinderGeometry(0.003, 0.003, len, 4);
    geo.rotateZ(Math.atan2(p2[1]! - p1[1]!, p2[0]! - p1[0]!) - Math.PI / 2);
    geo.translate((p1[0]! + p2[0]!) / 2, (p1[1]! + p2[1]!) / 2, 0);
    out.push(geo);
  }
  return mergeGeometries(out, false)!;
}
