// story-type 「금속 활자와 『직지』」(주인) — 받침 위 왼쪽부터: 밀랍 글자 판 → 쇠 받침대 위 흙 틀(앞이 열린 단면) + 아래 불 + 옆 밀랍 받이 →
// 쇳물 국자(걸이에 매달림) → 오른쪽 나무 판(활자 두 자리). 체험(R-05): 다섯 단추를 차례로 ① 밀랍 글자 ② 흙 틀 ③ 데워 밀랍 빼기 ④ 쇳물 붓기 ⑤ 틀 깨기.
// 같은 글자를 두 번 만들면(틀을 새로 만들 때마다 획이 조금씩 어긋남 — 크게 그림) 「두 활자 겹쳐 보기」로 성공(N1-150).
// 실패: 밀랍을 빼지 않고 쇳물(쇳물이 들어가지 못하고 위에 고임 + 붉은 고리, N1-149) · 깨진 틀을 다시 쓰기(N1-150) · 차례 건너뛰기.
// 시범 보기는 두 번 만들고 겹쳐 본 뒤 성공으로 끝난다. 글은 data.ts 의 TYPE. 검증 훅 window.__srA.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, rigid, row, rng, clamp01, A_COLOR } from '../common';
import { TYPE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { frame, frontView, tagAt, box, cyl, stepButtons } from './base';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const T = TYPE.exp;
const L = TYPE.labels;
/** 받침대(흙 틀이 놓이는 곳) 가운데 */
const SX = -0.2;
const SZ = -0.1;
const PLATE = 0.14;
/** 틀 안 바닥 높이 */
const FLOOR = PLATE + 0.02;
/** 활자 몸 크기 */
const BODY: [number, number, number] = [0.16, 0.1, 0.16];
/** 나무 판 위 활자 두 자리 */
const SLOT_X = [0.62, 0.9];
const TRAY_Z = 0.12;

/** 획 셋(가로 x · 세로 z · 너비 · 깊이) — 틀마다 조금씩 어긋나게(jit) */
const STROKES: [number, number, number, number][] = [
  [-0.035, 0, 0.024, 0.12],
  [0.03, -0.035, 0.07, 0.022],
  [0.035, 0.025, 0.022, 0.07]
];

function glyphGeo(seed: number, y0: number): THREE.BufferGeometry {
  const r = rng(seed * 977 + 13);
  const list = STROKES.map(([x, z, w, d]) => {
    // 실제보다 크게 그린 차이(획 자리 ±9 mm, 굵기 ±5 mm)
    const g = new THREE.BoxGeometry(w + (r() - 0.5) * 0.01, 0.016, d + (r() - 0.5) * 0.012);
    g.translate(x + (r() - 0.5) * 0.018, y0 + 0.008, z + (r() - 0.5) * 0.018);
    return g;
  });
  return mergeGeometries(list, false)!;
}

/** 간단한 트윈(dur 초 동안 f(0→1), 끝나면 done) */
class Tweens {
  private list: { t: number; dur: number; f: (k: number) => void; done?: () => void }[] = [];
  add(dur: number, f: (k: number) => void, done?: () => void): void {
    this.list.push({ t: 0, dur, f, done });
  }
  get busy(): boolean {
    return this.list.length > 0;
  }
  clear(): void {
    this.list.length = 0;
  }
  update(dt: number): void {
    const cur = this.list[0];
    if (!cur) return;
    cur.t += dt;
    const k = clamp01(cur.t / cur.dur);
    cur.f(k * k * (3 - 2 * k));
    if (k >= 1) {
      this.list.shift();
      cur.done?.();
    }
  }
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, TYPE.title, 1.1);
  const g = f.g;
  const M = c.M;
  // ── 정적: 밀랍 판 · 쇠 받침대 · 밀랍 받이 · 국자 걸이 · 나무 판 ──
  const st = new THREE.Group();
  g.add(st);
  st.add(box(M.wood, [0.32, 0.03, 0.3], [-0.85, 0.015, 0.1]));
  for (const dx of [-0.12, 0.12]) for (const dz of [-0.12, 0.12]) st.add(box(M.iron, [0.02, PLATE, 0.02], [SX + dx, PLATE / 2, SZ + dz]));
  st.add(box(M.iron, [0.3, 0.012, 0.3], [SX, PLATE - 0.006, SZ]));
  // 밀랍 받이(받침대 오른쪽 옆, 낮은 접시) + 흘러나가는 홈
  st.add(cyl(M.clay, 0.07, 0.025, [SX + 0.27, 0.0125, SZ + 0.02], 'y', 18));
  st.add(box(M.clay, [0.12, 0.012, 0.025], [SX + 0.18, PLATE + 0.03, SZ + 0.02]));
  // 국자 걸이(쇠 막대)
  st.add(cyl(M.iron, 0.01, 0.68, [0.34, 0.34, SZ], 'y', 8));
  st.add(box(M.wood, [0.56, 0.03, 0.3], [0.76, 0.015, TRAY_Z]));
  for (const x of SLOT_X) st.add(box(M.woodDark, [0.2, 0.006, 0.2], [x, 0.033, TRAY_Z]));
  rigid([st]);

  // ── 흙 틀(앞이 열린 단면 — 안이 보이게) ──
  const mold = new THREE.Group();
  mold.position.set(SX, 0, SZ);
  const mh = 0.2;
  mold.add(box(M.clay, [0.28, 0.02, 0.28], [0, PLATE + 0.01, 0]));
  mold.add(box(M.clay, [0.28, mh, 0.03], [0, FLOOR + mh / 2, -0.125]));
  for (const sx of [-1, 1]) {
    mold.add(box(M.clay, [0.03, mh, 0.28], [sx * 0.125, FLOOR + mh / 2, 0]));
    mold.add(box(M.clay, [0.11, 0.03, 0.28], [sx * 0.085, FLOOR + mh + 0.015, 0]));
  }
  rigid([mold]);
  g.add(mold);
  // 깨진 틀 조각(⑤ 뒤에 받침대 둘레에 흩어짐)
  const shards = new THREE.Group();
  {
    const r = rng(7);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const m = box(M.clay, [0.06 + r() * 0.05, 0.03 + r() * 0.02, 0.05 + r() * 0.04], [SX + Math.cos(a) * 0.24, 0.02, SZ + Math.sin(a) * 0.2 + 0.05]);
      m.rotation.set(r() * 0.5, r() * 3, r() * 0.4);
      shards.add(m);
    }
  }
  rigid([shards]);
  shards.visible = false;
  g.add(shards);
  // 불(받침대 아래)
  const fire = new THREE.Group();
  for (const [dx, dz, h] of [
    [-0.05, 0, 0.11],
    [0.05, 0.02, 0.09],
    [0, -0.04, 0.1]
  ] as const) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 8), M.flame);
    cone.position.set(SX + dx, h / 2 + 0.005, SZ + dz);
    fire.add(cone);
  }
  rigid([fire]);
  fire.visible = false;
  g.add(fire);
  // 밀랍 받이에 고인 밀랍(녹아 나온 만큼 자람)
  const puddle = cyl(M.wax, 0.06, 0.012, [SX + 0.27, 0.03, SZ + 0.02], 'y', 18);
  puddle.scale.set(0.01, 1, 0.01);
  g.add(puddle);
  // 쇳물 국자(걸이에 매달림, ④ 에서 기울어짐) + 쇳물 줄기
  const ladle = new THREE.Group();
  ladle.position.set(0.32, 0.62, SZ);
  {
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.iron);
    bowl.position.set(-0.2, 0, 0);
    const melt = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), M.flame);
    melt.rotation.x = -Math.PI / 2;
    melt.position.set(-0.2, -0.005, 0);
    const handle = cyl(M.woodDark, 0.012, 0.2, [-0.06, 0.01, 0], 'x', 8);
    ladle.add(bowl, melt, handle);
  }
  rigid([ladle]);
  g.add(ladle);
  const stream = cyl(M.flame, 0.012, 1, [0, 0, 0], 'y', 8);
  stream.visible = false;
  g.add(stream);
  // 틀 안 뜨거운 쇳물(④ 에서 차오름)
  const hot = box(M.flame, BODY, [SX, FLOOR + BODY[1] / 2, SZ]);
  hot.geometry.translate(0, BODY[1] / 2, 0);
  hot.position.y = FLOOR;
  hot.scale.y = 0.01;
  hot.visible = false;
  g.add(hot);
  // 밀랍을 빼지 않고 부었을 때 위에 고이는 쇳물
  const spill = cyl(M.flame, 0.05, 0.015, [SX, FLOOR + 0.23, SZ], 'y', 14);
  spill.visible = false;
  g.add(spill);

  // ── 바뀌는 것: 밀랍 글자 · 활자 둘 ──
  let wax: THREE.Group | null = null;
  const types: (THREE.Group | null)[] = [null, null];
  const typeGlyph: (THREE.Mesh | null)[] = [null, null];
  const dropObj = (o: THREE.Object3D | null): void => {
    if (!o) return;
    o.traverse((n) => (n as THREE.Mesh).geometry?.dispose());
    o.removeFromParent();
  };
  const makeWax = (seed: number): THREE.Group => {
    const w = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.16), M.wax);
    b.geometry.translate(0, 0.03, 0);
    const gl = new THREE.Mesh(glyphGeo(seed, 0.06), M.wax);
    w.add(b, gl);
    rigid([w]);
    return w;
  };
  const makeType = (seed: number, i: number): THREE.Group => {
    const t = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(...BODY), M.bronze);
    b.geometry.translate(0, BODY[1] / 2, 0);
    const gl = new THREE.Mesh(glyphGeo(seed, BODY[1]), i === 0 ? M.bronze : M.brass);
    t.add(b, gl);
    typeGlyph[i] = gl;
    return t;
  };

  // ── 이름표(모형 좌표) ──
  tagAt(tags, f, s, L.wax, [-0.85, 0.3, 0.1]);
  tagAt(tags, f, s, L.mold, [-0.5, 0.46, SZ]);
  tagAt(tags, f, s, L.fire, [SX, 0.06, 0.22]);
  tagAt(tags, f, s, L.ladle, [0.18, 0.84, SZ]);
  tagAt(tags, f, s, L.type, [SLOT_X[0]!, 0.26, TRAY_Z]);
  tagAt(tags, f, s, L.type2, [SLOT_X[1]!, 0.4, TRAY_Z]);

  const marker = new Marker(0.09);
  const tw = new Tweens();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let fast = 1;
  /** 이번 틀의 단계: 0 없음 · 1 밀랍 · 2 틀 · 3 밀랍 뺌 · 4 쇳물 · 5 깨서 꺼냄 */
  let stage = 0;
  let seed = 1;
  let made = 0;
  let broken = false;
  let overlapped = false;
  let ui: { res: ResultLine; count: HTMLElement; steps: ReturnType<typeof stepButtons> } | null = null;

  const paint = (): void => {
    if (!ui) return;
    ui.count.textContent = fill(T.count, { 수: made });
    const next = stage >= 5 || stage === 0 ? 0 : stage;
    const done = [0, 1, 2, 3, 4].map((i) => stage > i && stage < 5);
    ui.steps.mark(made >= 2 ? -1 : next, done, easy && !demo);
  };
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => {
    ui?.res.set(k, t);
  };
  const resetCast = (): void => {
    dropObj(wax);
    wax = null;
    mold.visible = false;
    mold.scale.setScalar(1);
    shards.visible = false;
    fire.visible = false;
    hot.visible = false;
    hot.scale.y = 0.01;
    spill.visible = false;
    stream.visible = false;
    puddle.scale.set(0.01, 1, 0.01);
    ladle.rotation.z = 0;
    broken = false;
  };
  const reset = (): void => {
    tw.clear();
    demo = false;
    resetCast();
    for (let i = 0; i < 2; i++) {
      dropObj(types[i]!);
      types[i] = null;
      typeGlyph[i] = null;
    }
    stage = 0;
    made = 0;
    seed = 1;
    overlapped = false;
    marker.hide();
    say('info', T.how);
    paint();
  };
  const stepName = (i: number): string => T.steps[i]!.replace(/^[①-⑤]\s*/, '');
  const failOrder = (): void => {
    const next = stage >= 5 ? 0 : stage;
    say('bad', fill(T.failOrder, { 단계: stepName(next) }));
  };
  const step = (i: number): void => {
    if (tw.busy) return;
    marker.hide();
    spill.visible = false;
    if (i === 0) {
      if (stage > 0 && stage < 5) return failOrder();
      if (made >= 2) {
        // 두 개를 다 만든 뒤 다시 시작하면 두 자리를 비우고 처음부터
        for (let k = 0; k < 2; k++) {
          dropObj(types[k]!);
          types[k] = null;
        }
        made = 0;
        overlapped = false;
      }
      resetCast();
      seed = made + 1 + (demo ? 0 : Math.floor(Math.random() * 50) * 2);
      wax = makeWax(seed);
      wax.position.set(-0.85, 0.03, 0.1);
      wax.scale.setScalar(0.01);
      g.add(wax);
      tw.add(0.7, (k) => wax?.scale.setScalar(Math.max(0.01, k)), () => {
        stage = 1;
        say('info', T.stepDone[0]!);
        paint();
      });
      return;
    }
    if (i === 3) {
      if (stage === 2) {
        // 밀랍이 아직 틀 안에 — 쇳물이 들어가지 못하고 위에 고인다
        tw.add(0.5, (k) => (ladle.rotation.z = k * 0.9));
        tw.add(0.4, () => {
          spill.visible = true;
        }, () => {
          ladle.rotation.z = 0;
          marker.at(g, [SX, FLOOR + 0.25, SZ + 0.16]);
          say('bad', T.failNoMelt);
        });
        return;
      }
      if (stage === 5 || broken) {
        marker.at(g, [SX, 0.05, SZ + 0.18]);
        return say('bad', T.failReuse);
      }
    }
    if (i === 4 && (stage === 5 || broken)) {
      marker.at(g, [SX, 0.05, SZ + 0.18]);
      return say('bad', T.failReuse);
    }
    if (stage !== i) return failOrder();
    if (i === 1) {
      // 밀랍 글자를 받침대로 옮기고 흙으로 감싼다
      const w = wax!;
      const from = w.position.clone();
      const to = new THREE.Vector3(SX, FLOOR, SZ);
      tw.add(0.8, (k) => {
        w.position.lerpVectors(from, to, k);
        w.position.y += Math.sin(k * Math.PI) * 0.15;
      });
      mold.visible = true;
      mold.scale.setScalar(0.01);
      tw.add(0.6, (k) => mold.scale.setScalar(Math.max(0.01, k)), () => {
        stage = 2;
        say('info', T.stepDone[1]!);
        paint();
      });
    } else if (i === 2) {
      fire.visible = true;
      tw.add(1.4, (k) => {
        if (wax) wax.scale.set(1, Math.max(0.02, 1 - k), 1);
        puddle.scale.set(Math.max(0.01, k), 1, Math.max(0.01, k));
      }, () => {
        fire.visible = false;
        dropObj(wax);
        wax = null;
        stage = 3;
        say('info', T.stepDone[2]!);
        paint();
      });
    } else if (i === 3) {
      tw.add(0.5, (k) => (ladle.rotation.z = k * 0.9));
      hot.visible = true;
      tw.add(1.2, (k) => {
        stream.visible = true;
        // 국자 끝 → 틀 위 구멍
        const a = new THREE.Vector3(0.32 - 0.2 * Math.cos(0.9) - 0.05, 0.62 - 0.2 * Math.sin(0.9), SZ);
        const b = new THREE.Vector3(SX, FLOOR + 0.23, SZ);
        stream.position.copy(a).add(b).multiplyScalar(0.5);
        stream.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
        stream.scale.set(1, a.distanceTo(b), 1);
        hot.scale.y = Math.max(0.01, k);
      }, () => {
        stream.visible = false;
      });
      tw.add(0.5, (k) => (ladle.rotation.z = (1 - k) * 0.9), () => {
        stage = 4;
        say('info', T.stepDone[3]!);
        paint();
      });
    } else if (i === 4) {
      // 틀을 깨고 활자를 꺼내 나무 판으로
      const idx = Math.min(made, 1);
      dropObj(types[idx]!);
      const t = makeType(seed, idx);
      t.position.set(SX, FLOOR, SZ);
      g.add(t);
      types[idx] = t;
      hot.visible = false;
      tw.add(0.4, (k) => mold.scale.setScalar(Math.max(0.01, 1 + k * 0.15)), () => {
        mold.visible = false;
        shards.visible = true;
        broken = true;
      });
      const from = new THREE.Vector3(SX, FLOOR, SZ);
      const to = new THREE.Vector3(SLOT_X[idx]!, 0.036, TRAY_Z);
      tw.add(0.9, (k) => {
        t.position.lerpVectors(from, to, k);
        t.position.y += Math.sin(k * Math.PI) * 0.22;
      }, () => {
        stage = 5;
        made = Math.min(2, made + 1);
        say('info', `${T.stepDone[4]} ${fill(T.count, { 수: made })}`);
        paint();
      });
    }
  };
  const overlap = (): void => {
    if (tw.busy) return;
    marker.hide();
    if (made < 2 || !types[0] || !types[1]) return say('bad', T.needTwo);
    const t2 = types[1]!;
    const body2 = t2.children[0]!;
    const from = t2.position.clone();
    const to = new THREE.Vector3(SLOT_X[0]!, 0.036 + 0.01, TRAY_Z);
    tw.add(1.0, (k) => {
      t2.position.lerpVectors(from, to, k);
      t2.position.y += Math.sin(k * Math.PI) * 0.18;
      if (k > 0.8) body2.visible = false;
    }, () => {
      overlapped = true;
      say('ok', demo ? T.demoDone : T.ok);
      demo = false;
      paint();
    });
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    say('info', T.demo);
    paint();
    let k = 0;
    const seq = [0, 1, 2, 3, 4, 0, 1, 2, 3, 4];
    const tick = (): void => {
      if (!demo) return;
      if (tw.busy) {
        demoTimer = 0.2;
        return;
      }
      if (k < seq.length) {
        step(seq[k++]!);
        demoTimer = 0.5;
      } else {
        overlap();
        demoTimer = -1;
      }
    };
    demoTick = tick;
    demoTimer = 0.6;
  };
  let demoTimer = -1;
  let demoTick: (() => void) | null = null;

  const view = frontView(f, 2.4, 1.1, 0.33, 0.1, 0.05);
  const exp = new Exp({
    title: TYPE.title,
    line: TYPE.line,
    desc: TYPE.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      const res = resultLine(p.body);
      const steps = stepButtons(p.body, T.steps, (i) => {
        if (demo) return;
        step(i);
      });
      const count = el('p', 'sr-count');
      p.body.appendChild(count);
      row(p.body, [
        [T.overlap, () => !demo && overlap(), true],
        [UI.demo, startDemo],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('bigger'));
      p.body.appendChild(n);
      ui = { res, count, steps };
      reset();
      setHook('__srA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[TYPE.id], A_COLOR),
    exit: () => {
      reset();
      display();
      ui = null;
      setHook('__srA', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    step: (i: number) => step(i),
    overlap: () => overlap(),
    demo: () => startDemo(),
    state: () => ({ id: TYPE.id, easy, demo, stage, made, broken, overlapped, busy: tw.busy, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: TYPE.id, title: TYPE.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: TYPE.desc });
  // 처음 보이는 모습(체험 밖): 나무 판에 활자 하나 + 받침대 위 흙 틀
  function display(): void {
    const show = makeType(3, 0);
    show.position.set(SLOT_X[0]!, 0.036, TRAY_Z);
    g.add(show);
    types[0] = show;
    mold.visible = true;
  }
  display();

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tw.update(dt);
      marker.update(t);
      if (demoTimer >= 0) {
        demoTimer -= dt;
        if (demoTimer < 0) demoTick?.();
      }
      if (fire.visible) fire.scale.y = 0.85 + Math.sin(t * 17) * 0.15;
    },
    dispose() {
      setHook('__srA', null);
    }
  };
}
