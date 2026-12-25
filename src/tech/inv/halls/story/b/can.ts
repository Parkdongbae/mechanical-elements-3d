// story-can 「통조림과 따개」(작업자 b/) — 받침 위 왼쪽: 쇠붙이 통(뚜껑이 떨어져 열림) + 따개(손잡이·뾰족한 날·굽은 칼). 오른쪽: 높은 선반 위 유리병과 작은 쇠붙이 통(떨어뜨려 보기).
// 체험(N1-127): ① 뾰족한 날로 구멍 내기 ② 굽은 칼 끼우기 ③ 손잡이 앞뒤로 움직이기 — 손잡이를 흔들며 칼날이 뚜껑 테를 따라 한 바퀴 돌아 잘라요. 통이 열려 속이 보임.
// 실패: 구멍 없이 칼부터 끼우려 하면 칼이 뚜껑에 튕김(붉은 고리, N1-127). 체험 ㄲ: 같은 높이에서 유리병과 쇠붙이 통을 떨어뜨림(N1-125 — 유리병은 깨지고 통은 안 깨짐, 체험용).
// 글은 data.ts 의 CAN·BX.can. 검증 훅 window.__srB.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Marker, resultLine, levelRow, infoInto, setHook, rigid, row, tagSheet, rng, B_COLOR } from '../common';
import { BX, CAN, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { frame, panelView, tagAt, box, cyl, stepButtons, Tweens, dropObj, speed } from './base';

const T = CAN.exp;
const L = CAN.labels;
const X = BX.can;
const CX = -0.6;
const CZ = -0.05;
const CH = 0.3;
const CR = 0.22;
const LR = 0.19;

/** 뚜껑 가장자리를 따라 도는 자른 줄(0 ~ phi 라디안) */
function cutGeo(phi: number): THREE.BufferGeometry {
  const n = Math.max(3, Math.ceil(phi * 8));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (phi * i) / n;
    pts.push(new THREE.Vector3(LR * Math.sin(a), 0, LR * Math.cos(a)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.007, 5, false);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, CAN.title, 1.0);
  const g = f.g;
  const M = c.M;
  const marker = new Marker(0.07);
  const tw = new Tweens();

  // ── 정적: 선반 · 받침 판 ──
  const st = new THREE.Group();
  g.add(st);
  st.add(box(M.woodDark, [1.1, 0.012, 1.0], [-0.55, 0.004, 0.0]));
  st.add(box(M.woodLight, [0.9, 0.03, 0.36], [0.8, 0.43, -0.3]));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) st.add(box(M.wood, [0.04, 0.42, 0.04], [0.8 + sx * 0.4, 0.21, -0.3 + sz * 0.14]));
  // 따개를 내려놓는 나무 굄(손잡이가 공중에 뜨지 않게)
  st.add(box(M.wood, [0.1, 0.07, 0.06], [CX + 0.55, 0.035, CZ + 0.62]));
  rigid([st]);

  // ── 통과 뚜껑 ──
  const tin = new THREE.Group();
  tin.position.set(CX, 0, CZ);
  // 위가 뚫린 통(바깥벽 → 테 → 안벽) — 뚜껑이 열리면 안벽과 내용물이 보인다
  const wall = [
    [0, 0],
    [CR, 0],
    [CR + 0.008, 0.004],
    [CR + 0.008, 0.02],
    [CR, 0.024],
    [CR, CH - 0.024],
    [CR + 0.008, CH - 0.02],
    [CR + 0.008, CH],
    [CR - 0.012, CH],
    [CR - 0.012, CH - 0.08]
  ].map(([r, y]) => new THREE.Vector2(r!, y!));
  tin.add(new THREE.Mesh(new THREE.LatheGeometry(wall, 28), M.steel));
  tin.add(cyl(M.red, CR - 0.011, 0.02, [0, CH - 0.06, 0], 'y', 28));
  rigid([tin]);
  g.add(tin);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(CX, CH, CZ - LR);
  lidPivot.add(cyl(M.steel, CR - 0.006, 0.014, [0, 0.006, LR], 'y', 28));
  rigid([lidPivot]);
  g.add(lidPivot);
  const hole = cyl(M.dark, 0.026, 0.02, [CX, CH + 0.008, CZ + LR], 'y', 12);
  hole.visible = false;
  g.add(hole);
  const cutMat = M.dark;
  const cutLine = new THREE.Mesh(new THREE.BufferGeometry(), cutMat);
  cutLine.position.set(CX, CH + 0.012, CZ);
  cutLine.visible = false;
  g.add(cutLine);

  // ── 따개 ──
  const pivot = new THREE.Group();
  pivot.position.set(CX, CH, CZ);
  g.add(pivot);
  const op = new THREE.Group();
  pivot.add(op);
  {
    const body = new THREE.Group();
    const cone = new THREE.ConeGeometry(0.017, 0.07, 8);
    cone.rotateX(Math.PI);
    const point = new THREE.Mesh(cone, M.steel);
    point.position.set(0, 0.035, 0);
    body.add(point);
    body.add(box(M.steel, [0.022, 0.07, 0.022], [0, 0.07, 0.0]));
    body.add(box(M.steel, [0.022, 0.02, 0.27], [0, 0.1, 0.12]));
    body.add(cyl(M.woodDark, 0.03, 0.17, [0, 0.1, 0.34], 'z', 10));
    rigid([body]);
    op.add(body);
  }
  const knife = new THREE.Group();
  {
    const kg = new THREE.TorusGeometry(0.075, 0.01, 6, 16, Math.PI * 0.6);
    const km = new THREE.Mesh(kg, M.steel);
    km.rotation.z = -Math.PI * 0.8;
    km.position.set(0, 0.075, 0.045);
    knife.add(km);
  }
  knife.visible = false;
  op.add(knife);
  const opTag = tagSheet(
    [
      { text: L.point, pos: [-0.17, 0.07, 0.06], color: B_COLOR },
      { text: L.handle, pos: [0.16, 0.12, 0.36], color: B_COLOR }
    ],
    0.042
  );
  op.add(opTag);
  // 굽은 칼 이름표는 칼을 끼운 뒤에만(칼과 함께 보인다)
  knife.add(tagSheet([{ text: L.blade, pos: [0.22, 0.14, 0.03], color: B_COLOR }], 0.042));
  const REST_L = new THREE.Vector3(0.55, -CH, 0.28);
  const USE_L = new THREE.Vector3(0, 0.0, LR);

  // ── 유리병과 작은 쇠붙이 통(선반 위) ──
  const jar = new THREE.Group();
  const jarGlass = cyl(M.glass, 0.11, 0.22, [0, 0.11, 0], 'y', 20);
  const jarIn = new THREE.Group();
  jarIn.add(cyl(M.red, 0.095, 0.15, [0, 0.085, 0], 'y', 16));
  jarIn.add(cyl(M.brass, 0.1, 0.03, [0, 0.235, 0], 'y', 16));
  rigid([jarIn]);
  jar.add(jarIn, jarGlass);
  const shards = new THREE.Group();
  {
    // 흰 받침 위에서도 보이게 짙은 유리빛 조각 + 쏟아진 내용물 + 떨어진 마개
    const shardM = c.P.get('sr:b:shard', () => new THREE.MeshStandardMaterial({ color: 0x5f93b4, metalness: 0.1, roughness: 0.15 }));
    const r = rng(11);
    shards.add(cyl(M.red, 0.11, 0.006, [0, 0.003, 0.02], 'y', 20));
    for (let i = 0; i < 14; i++) {
      const w = 0.03 + r() * 0.05;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.6, w * 0.6, 0.008, 3), shardM);
      m.position.set((r() - 0.5) * 0.36, 0.01 + r() * 0.006, (r() - 0.5) * 0.3);
      m.rotation.y = r() * 6;
      shards.add(m);
    }
    shards.add(cyl(M.brass, 0.1, 0.03, [-0.2, 0.015, 0.16], 'y', 16));
    rigid([shards]);
  }
  shards.visible = false;
  const tin2 = new THREE.Group();
  tin2.add(cyl(M.steel, 0.1, 0.17, [0, 0.085, 0], 'y', 18));
  tin2.add(cyl(M.iron, 0.104, 0.014, [0, 0.01, 0], 'y', 18));
  tin2.add(cyl(M.iron, 0.104, 0.014, [0, 0.16, 0], 'y', 18));
  rigid([tin2]);
  const SHELF_Y = 0.445;
  const JAR_A = new THREE.Vector3(0.55, SHELF_Y, -0.3);
  const TIN_A = new THREE.Vector3(1.0, SHELF_Y, -0.3);
  jar.position.copy(JAR_A);
  tin2.position.copy(TIN_A);
  g.add(jar, tin2, shards);

  // ── 이름표 ──
  tagAt(tags, f, s, L.can, [CX, 0.07, CZ + 0.34]);
  tagAt(tags, f, s, X.size, [0.5, 0.05, 0.6]);
  // 선반 위 두 물건의 이름표는 떨어뜨리면 숨긴다(빈 선반 위에 떠 있지 않게)
  const shelfTags = tagSheet(
    [
      { text: L.jar, pos: [JAR_A.x, 0.78, -0.3], color: B_COLOR },
      { text: L.can, pos: [TIN_A.x, 0.78, -0.3], color: B_COLOR }
    ],
    0.052
  );
  g.add(shelfTags);

  // ── 상태 ──
  let easy = true;
  let demo = false;
  let stage = 0;
  let dropped = false;
  let ui: { res: ResultLine; steps: ReturnType<typeof stepButtons> } | null = null;
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => {
    ui?.res.set(k, t);
  };
  const paint = (): void => {
    ui?.steps.mark(stage >= 3 ? -1 : stage, [stage > 0, stage > 1, stage > 2], easy && !demo);
  };
  const setOpRest = (): void => {
    op.position.copy(REST_L);
    op.rotation.set(0, 0, 0);
    pivot.rotation.y = 0;
  };
  const step = (i: number): void => {
    if (tw.busy) return;
    marker.hide();
    if (stage >= 3) return say('info', BX.again);
    if (i === 1 && stage === 0) {
      // 구멍이 없어서 칼이 튕긴다
      knife.visible = true;
      op.position.copy(USE_L);
      op.rotation.x = -0.3;
      tw.add(0.4, (k) => (knife.position.y = 0.3 * (1 - k)));
      tw.add(0.35, (k) => (knife.position.y = 0.3 * k), () => {
        knife.visible = false;
        marker.at(g, [CX, CH + 0.03, CZ + LR]);
        op.position.copy(REST_L);
        op.rotation.set(0, 0, 0);
        say('bad', T.fail);
      });
      return;
    }
    if (i === 2 && stage === 0) {
      marker.at(g, [CX, CH + 0.03, CZ + LR]);
      return say('bad', T.fail);
    }
    if (i === 2 && stage === 1) return say('bad', X.needKnife);
    if (i !== stage) return say('bad', T.fail);
    if (i === 0) {
      const from = op.position.clone();
      tw.add(0.8, (k) => {
        op.position.lerpVectors(from, USE_L, k);
        op.position.y += Math.sin(k * Math.PI) * 0.18;
        op.rotation.x = -0.3 * k;
      });
      tw.add(0.35, (k) => (op.position.y = USE_L.y + 0.1 * (1 - k)), () => {
        hole.visible = true;
        opTag.visible = false; // 통 위에서는 이름표가 서로 겹친다
        stage = 1;
        say('info', X.stepDone[0]!);
        paint();
      });
    } else if (i === 1) {
      knife.visible = true;
      knife.position.y = 0.3;
      tw.add(0.7, (k) => (knife.position.y = 0.3 * (1 - k)), () => {
        stage = 2;
        say('info', X.stepDone[1]!);
        paint();
      });
    } else {
      opTag.visible = false;
      cutLine.visible = true;
      const TOT = Math.PI * 2 * 0.96;
      tw.add(2.6, (k) => {
        pivot.rotation.y = TOT * k;
        op.rotation.x = -0.3 + Math.sin(k * 7 * Math.PI) * 0.14;
        cutLine.geometry.dispose();
        cutLine.geometry = cutGeo(Math.max(0.05, TOT * k));
        // 칼날이 지나간 뒤 줄이 따라 돌도록 줄은 통에 붙어 있다
      });
      // 따개를 내려놓은 뒤 잘린 뚜껑을 젖힌다
      let lift: THREE.Vector3 | null = null;
      const home = REST_L.clone();
      tw.add(0.8, (k) => {
        if (!lift) {
          lift = op.position.clone();
          hole.visible = false;
        }
        op.position.lerpVectors(lift, home, k);
        op.position.y += Math.sin(k * Math.PI) * 0.2;
        op.rotation.x = -0.3 * (1 - k);
        pivot.rotation.y = TOT + (Math.PI * 2 - TOT) * k;
      }, () => {
        setOpRest();
        knife.visible = false;
        opTag.visible = true;
        cutLine.visible = false;
      });
      tw.add(0.9, (k) => {
        lidPivot.rotation.x = -1.15 * k;
      }, () => {
        stage = 3;
        say('ok', demo ? X.demoDone : T.ok);
        demo = false;
        paint();
      });
    }
  };
  const drop = (): void => {
    if (tw.busy) return;
    marker.hide();
    if (dropped) return say('info', BX.again);
    const j0 = jar.position.clone();
    const t0 = tin2.position.clone();
    shelfTags.visible = false;
    // 기운 통의 가장 낮은 곳이 받침에 닿는 높이(밑면 반지름 × sin)
    const low = (a: number): number => 0.104 * Math.sin(a);
    tw.add(0.45, (k) => {
      jar.position.z = j0.z + 0.16 * k;
      tin2.position.z = t0.z + 0.16 * k;
    });
    tw.add(0.5, (k) => {
      const e = k * k;
      jar.position.y = SHELF_Y * (1 - e);
      jar.position.z = j0.z + 0.16 + 0.3 * k;
      tin2.position.z = t0.z + 0.16 + 0.3 * k;
      tin2.rotation.z = 0.3 * k;
      tin2.position.y = SHELF_Y * (1 - e) + low(0.3 * k);
    }, () => {
      jar.visible = false;
      shards.position.set(jar.position.x, 0.0, jar.position.z);
      shards.visible = true;
      dropped = true;
    });
    // 쇠붙이 통은 두어 번 튀다 멈춘다
    tw.add(0.5, (k) => {
      const a = 0.3 + k * (Math.PI / 2 - 0.3);
      tin2.rotation.z = a;
      tin2.position.y = low(a) + Math.abs(Math.sin(k * 3 * Math.PI)) * 0.06 * (1 - k);
    }, () => {
      say('ok', T.dropOk);
    });
  };
  const resetAll = (): void => {
    tw.clear();
    demo = false;
    marker.hide();
    stage = 0;
    dropped = false;
    hole.visible = false;
    knife.visible = false;
    shelfTags.visible = true;
    cutLine.visible = false;
    lidPivot.rotation.x = 0;
    setOpRest();
    opTag.visible = true;
    jar.visible = true;
    jar.position.copy(JAR_A);
    tin2.position.copy(TIN_A);
    tin2.rotation.set(0, 0, 0);
    shards.visible = false;
    ui?.res.set('info', T.how);
    paint();
  };
  let demoTimer = -1;
  let demoK = 0;
  const startDemo = (): void => {
    resetAll();
    demo = true;
    demoK = 0;
    say('info', X.demo);
    paint();
    demoTimer = 0.6;
  };
  const demoTick = (): void => {
    if (!demo) return;
    if (tw.busy) {
      demoTimer = 0.2;
      return;
    }
    if (demoK < 3) {
      step(demoK++);
      demoTimer = 0.5;
    }
  };

  const view = panelView(f, 2.4, 1.3, 0.15, -0.02);
  const exp = new Exp({
    title: CAN.title,
    line: CAN.line,
    desc: CAN.desc,
    view,
    orbit: [0.9, 4],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      const res = resultLine(p.body);
      const steps = stepButtons(p.body, T.steps, (i) => {
        if (!demo) step(i);
      });
      row(p.body, [[T.drop, () => !demo && drop()]]);
      p.text(T.dropNote, 'mk-exp-note');
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      ui = { res, steps };
      resetAll();
      setHook('__srB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[CAN.id], B_COLOR),
    exit: () => {
      resetAll();
      ui = null;
      setHook('__srB', null);
    }
  });
  const hook = {
    get fast() {
      return speed.v;
    },
    set fast(v: number) {
      speed.v = v;
    },
    step: (i: number) => step(i),
    drop: () => drop(),
    demo: () => startDemo(),
    state: () => ({ id: CAN.id, easy, demo, stage, dropped, busy: tw.busy, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: CAN.id, title: CAN.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[CAN.id].desc });
  resetAll();

  return {
    update(dt0, t) {
      const dt = dt0 * speed.v;
      tw.update(dt);
      marker.update(t);
      if (demoTimer >= 0) {
        demoTimer -= dt;
        if (demoTimer < 0) demoTick();
      }
    },
    dispose() {
      setHook('__srB', null);
      dropObj(cutLine);
    }
  };
}
