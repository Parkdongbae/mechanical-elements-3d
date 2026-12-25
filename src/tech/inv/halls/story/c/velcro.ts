// story-velcro 「찍찍이」(작업자 c/) — 왼쪽: 천 조각 위에 붙은 우엉 열매(가시 끝이 갈고리처럼 굽음). 오른쪽: 갈고리 천(아래)과 위에서 내려오는 짝 천.
// 갈고리·고리는 모두 InstancedMesh(한 번씩 그림)이고 크게 키워 그렸다. 체험(N1-113·116): 짝 천을 가까이 대기 → 눌러 붙이기(갈고리가 고리에 걸려 주황색) → 떼기.
// 실패 갈래: ① 가까이만 대고 떼기(failNear) ② 짝 천을 「갈고리 천」으로 바꿔 눌러 붙이기(고리가 없음, failNoLoop). 천 재료는 면·나일론(나일론이 훨씬 잘 맞음, N1-114).
// 걸리는 갈고리 수는 눈으로만 비교하고 숫자는 쓰지 않는다. 시범 보기는 성공으로 끝난다. 글은 data.ts 의 VELCRO. 검증 훅 window.__srVelcro.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Marker, Timeline, el, btn, resultLine, levelRow, infoInto, setHook, rigid, tagSheet, ease, C_COLOR } from '../common';
import { VELCRO, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { stand, box, Glint } from './kit';

const T = VELCRO.exp;
const L = VELCRO.labels;
/** 천·갈고리 배치(크게 키운 모형) */
const CX = 0.55;
const NX = 12;
const NZ = 7;
const PITCH = 0.072;
const HOOK_H = 0.085;
const LOOP_D = 0.05;
const BASE_Y = 0.03;
const REST = 0.5;
const NEAR = BASE_Y + HOOK_H + LOOP_D + 0.03;
const PRESS = BASE_Y + 0.055;
const PRESS_HOOK = BASE_Y + 0.13;
const COL_CAUGHT = new THREE.Color(0xe07b39);
const COL_COTTON = new THREE.Color(0xf2e2b4);
const COL_NYLON = new THREE.Color(0xcfe6ff);

const hash = (i: number): number => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};

/** 갈고리 하나: 줄기에서 올라가 끝이 구부러짐(원점 = 뿌리, 위 +y) */
function hookGeo(h: number, curl: number, r: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h * 0.5, 0)];
  const cy = h - curl;
  for (let a = Math.PI; a >= -0.5; a -= 0.45) pts.push(new THREE.Vector3(curl + Math.cos(a) * curl, cy + Math.sin(a) * curl, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, r, 5);
}
/** 고리 하나: 천 아래로 늘어진 ∪ 꼴 */
function loopGeo(d: number, w: number, r: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let a = 0; a <= Math.PI + 0.01; a += Math.PI / 8) pts.push(new THREE.Vector3(-Math.cos(a) * w, -Math.sin(a) * d, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 5);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stand(c, s, tags, M.glowC, C_COLOR);
  const g = st.g;
  const hookM = c.P.get('sr:hookw', () => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.6 }));
  const burrM = c.P.get('sr:burr', () => new THREE.MeshStandardMaterial({ color: 0x7a5232, metalness: 0, roughness: 0.85 }));
  // 천 바탕(갈고리·고리가 잘 보이게 짙게). 위 짝 천은 비쳐서 걸린 모습이 보인다
  const cloth = (name: string, color: number, see: boolean): THREE.MeshStandardMaterial =>
    c.P.get(name, () => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.8, transparent: see, opacity: see ? 0.45 : 1, depthWrite: !see }));
  const cottonM = cloth('sr:cotton', 0x6b4a33, false);
  const nylonM = cloth('sr:nylon', 0x2c3a52, false);
  const cottonTopM = cloth('sr:cottonTop', 0x6b4a33, true);
  const nylonTopM = cloth('sr:nylonTop', 0x2c3a52, true);

  // ── 정적: 천 조각 · 우엉 열매 몸통 ──
  const fixed = new THREE.Group();
  g.add(fixed);
  fixed.add(box(M.clothBlue, [0.55, 0.04, 0.42], [-0.85, 0.02, 0]));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), burrM);
  core.position.set(-0.85, 0.19, 0);
  fixed.add(core);
  rigid([fixed]);
  // 우엉 열매 가시(갈고리 끝) — 63개 InstancedMesh
  const NB = 63;
  const burr = new THREE.InstancedMesh(
    (() => {
      const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0.004, 0.072, 0)];
      for (let a = Math.PI; a >= -0.6; a -= 0.5) pts.push(new THREE.Vector3(0.018 + Math.cos(a) * 0.018, 0.075 + Math.sin(a) * 0.018, 0));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0042, 5);
    })(),
    burrM,
    NB
  );
  const up = new THREE.Vector3(0, 1, 0);
  const m4 = new THREE.Matrix4();
  const qa = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < NB; i++) {
    const y = 1 - (i + 0.5) * (2 / NB);
    const rr = Math.sqrt(1 - y * y);
    const th = i * 2.399963;
    const d = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr);
    qa.setFromUnitVectors(up, d);
    const spin = new THREE.Quaternion().setFromAxisAngle(d, hash(i) * 6.28);
    qa.premultiply(spin);
    m4.compose(new THREE.Vector3(-0.85 + d.x * 0.092, 0.19 + d.y * 0.092, d.z * 0.092), qa, one);
    burr.setMatrixAt(i, m4);
  }
  g.add(burr);

  // ── 아래 갈고리 천 ──
  const bot = new THREE.Group();
  bot.position.set(CX, BASE_Y, 0);
  g.add(bot);
  const botSlab = new THREE.Mesh(new THREE.BoxGeometry(NX * PITCH + 0.06, 0.03, NZ * PITCH + 0.06), cottonM);
  botSlab.position.y = -0.015;
  bot.add(botSlab);
  const NH = NX * NZ;
  const hooks = new THREE.InstancedMesh(hookGeo(HOOK_H, 0.018, 0.0072), hookM, NH);
  const hooksUp = new THREE.InstancedMesh(hookGeo(HOOK_H, 0.018, 0.0072), hookM, NH);
  // ── 위 짝 천: 고리 천 / 갈고리 천 ──
  const top = new THREE.Group();
  top.position.set(CX, REST, 0);
  g.add(top);
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(NX * PITCH + 0.06, 0.03, NZ * PITCH + 0.06), cottonTopM);
  topSlab.position.y = 0.015;
  top.add(topSlab);
  const loops = new THREE.InstancedMesh(loopGeo(LOOP_D, 0.024, 0.006), hookM, NH);
  top.add(loops, hooksUp);
  const mx = new THREE.Matrix4();
  const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      const x = (i - (NX - 1) / 2) * PITCH;
      const z = (j - (NZ - 1) / 2) * PITCH;
      // 갈고리는 저마다 돌아선 방향이 다름
      qa.setFromAxisAngle(up, hash(k + 7) * 6.28);
      mx.compose(new THREE.Vector3(x, 0, z), qa, one);
      hooks.setMatrixAt(k, mx);
      // 위 짝 천이 갈고리 천일 때: 거꾸로 달린 갈고리
      qa.setFromAxisAngle(up, hash(k + 31) * 6.28);
      qa.premultiply(flip);
      mx.compose(new THREE.Vector3(x, 0, z), qa, one);
      hooksUp.setMatrixAt(k, mx);
      // 고리는 갈고리 끝이 지나는 방향(x)으로 넓게 펼쳐짐
      qa.setFromAxisAngle(up, (hash(k + 3) - 0.5) * 0.8);
      mx.compose(new THREE.Vector3(x + 0.012, 0, z), qa, one);
      loops.setMatrixAt(k, mx);
    }
  }
  bot.add(hooks);
  hooksUp.visible = false;

  // ── 이름표(움직이는 것은 짝 천에 붙여 함께 움직임) ──
  st.tag(L.burr, [-0.85, 0.46, 0.0]);
  st.tag(L.hookCloth, [CX + 0.1, 0.08, 0.6]);
  st.tag(L.hook, [CX - 0.62, 0.08, 0.42]);
  const tagsLoop = tagSheet(
    [
      { text: L.loopCloth, pos: [0.1, 0.16, -0.2], color: C_COLOR },
      { text: L.loop, pos: [-0.58, 0.02, 0.1], color: C_COLOR }
    ],
    0.09
  );
  const tagsHook = tagSheet(
    [
      { text: L.hookCloth, pos: [0.1, 0.16, -0.2], color: C_COLOR },
      { text: L.hook, pos: [-0.6, 0.02, 0.1], color: C_COLOR }
    ],
    0.09
  );
  tagsHook.visible = false;
  top.add(tagsLoop, tagsHook);

  const marker = new Marker(0.12);
  const glint = new Glint(0.1, false);
  const tl = new Timeline();
  const demoTl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let fast = 1;
  let nylon = false;
  /** 짝 천: 고리 천(true) / 갈고리 천(false) */
  let loopTop = true;
  /** 0 떨어짐 · 1 가까이 · 2 눌러 붙임 */
  let phase: 0 | 1 | 2 = 0;
  let busy = false;
  let topT = REST;
  let topV = REST;
  let caught = 0;
  let ui: { res: ResultLine; btns: HTMLButtonElement[]; mat: { set(i: number): void }; pair: { set(i: number): void } } | null = null;
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => ui?.res.set(k, t);
  const caughtSet = new Uint8Array(NH);

  const paintCols = (): void => {
    const base = nylon ? COL_NYLON : COL_COTTON;
    botSlab.material = nylon ? nylonM : cottonM;
    topSlab.material = nylon ? nylonTopM : cottonTopM;
    for (let k = 0; k < NH; k++) {
      const col = caughtSet[k] ? COL_CAUGHT : base;
      hooks.setColorAt(k, col);
      hooksUp.setColorAt(k, base);
      loops.setColorAt(k, caughtSet[k] ? COL_CAUGHT : nylon ? COL_NYLON : COL_COTTON);
    }
    if (hooks.instanceColor) hooks.instanceColor.needsUpdate = true;
    if (hooksUp.instanceColor) hooksUp.instanceColor.needsUpdate = true;
    if (loops.instanceColor) loops.instanceColor.needsUpdate = true;
  };
  const setTopKind = (loop: boolean): void => {
    loopTop = loop;
    loops.visible = loop;
    hooksUp.visible = !loop;
    tagsLoop.visible = loop;
    tagsHook.visible = !loop;
  };
  const release = (): void => {
    caughtSet.fill(0);
    caught = 0;
    paintCols();
  };
  const hardReset = (): void => {
    tl.cancel();
    demoTl.cancel();
    busy = false;
    phase = 0;
    topT = topV = REST;
    top.position.y = REST;
    marker.hide();
    glint.hide();
    release();
  };
  const reset = (): void => {
    demo = false;
    hardReset();
    say('info', T.how);
    paint();
  };

  const paint = (): void => {
    if (!ui) return;
    const next = phase === 0 ? 0 : phase === 1 ? 1 : 2;
    ui.btns.forEach((b, i) => {
      b.disabled = busy || demo;
      b.classList.toggle('sr-blink', easy && !demo && !busy && i === next);
    });
    if (easy && phase >= 1 && !demo) glint.at(g, [CX + 0.2, BASE_Y + 0.07, 0.28]);
    else glint.hide();
  };

  const near = (): void => {
    if (busy) return;
    marker.hide();
    topT = loopTop ? NEAR : PRESS_HOOK + 0.12;
    phase = 1;
    busy = true;
    release();
    tl.add(0.9, () => {
      busy = false;
      say('info', T.nearDone);
      paint();
    });
    paint();
  };
  const press = (): void => {
    if (busy) return;
    marker.hide();
    release();
    topT = loopTop ? PRESS : PRESS_HOOK;
    busy = true;
    paint();
    tl.add(1.0, () => {
      phase = 2;
      busy = false;
      if (loopTop) {
        const p = nylon ? 0.92 : 0.35;
        for (let k = 0; k < NH; k++) if (hash(k + 11) < p) caughtSet[k] = 1;
        caught = caughtSet.reduce((a, b) => a + b, 0);
        paintCols();
        say('ok', nylon ? `${T.ok} ${T.nylon}` : T.ok);
      } else {
        marker.at(g, [CX, BASE_Y + 0.12, 0]);
        say('bad', T.failNoLoop);
      }
      paint();
    });
  };
  const pull = (): void => {
    if (busy) return;
    marker.hide();
    const hadCaught = caught > 0;
    busy = true;
    if (hadCaught) {
      // 걸린 갈고리가 버티다 풀림
      topT = PRESS + 0.05;
      tl.add(0.6, () => {
        release();
        topT = REST;
      });
    } else {
      topT = REST;
    }
    tl.add(hadCaught ? 1.4 : 0.9, () => {
      busy = false;
      demo = false;
      phase = 0;
      if (!hadCaught && loopTop) {
        marker.at(g, [CX, BASE_Y + HOOK_H + 0.02, 0.0]);
        say('bad', T.failNear);
        tl.add(1.6, () => marker.hide());
      } else if (hadCaught) say('ok', T.pulled);
      paint();
    });
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = true;
    nylon = true;
    setTopKind(true);
    ui?.mat.set(1);
    ui?.pair.set(0);
    paintCols();
    paint();
    demoTl.add(0.5, near);
    demoTl.add(1.4, press);
    demoTl.add(1.8, pull);
  };

  const view = st.view(2.3, 0.85, 0.18, 0.05);
  const exp = new Exp({
    title: VELCRO.title,
    line: VELCRO.line,
    desc: VELCRO.desc,
    view,
    orbit: [0.8, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      const mat = p.choices(T.materials, (i) => {
        nylon = i === 1;
        hardReset();
        say('info', T.how);
        paintCols();
        paint();
      });
      const pair = p.choices([L.loopCloth, L.hookCloth], (i) => {
        hardReset();
        setTopKind(i === 0);
        say('info', T.how);
        paint();
      });
      const col = el('div', 'sr-col');
      const btns = [near, press, pull].map((f, i) => btn(col, T.acts[i]!, f));
      const res = resultLine(p.body);
      p.body.appendChild(col);
      const r = el('div', 'sr-row');
      btn(r, UI.demo, startDemo);
      btn(r, UI.reset, reset);
      p.body.appendChild(r);
      ui = { res, btns, mat, pair };
      nylon = false;
      setTopKind(true);
      reset();
      setHook('__srVelcro', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[VELCRO.id], C_COLOR),
    exit: () => {
      nylon = false;
      setTopKind(true);
      reset();
      ui = null;
      setHook('__srVelcro', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    near: () => near(),
    press: () => press(),
    pull: () => pull(),
    nylon: (on = true) => {
      nylon = !!on;
      ui?.mat.set(nylon ? 1 : 0);
      hardReset();
      paintCols();
      paint();
    },
    pair: (loop = true) => {
      ui?.pair.set(loop ? 0 : 1);
      hardReset();
      setTopKind(!!loop);
      paint();
    },
    demo: () => startDemo(),
    state: () => ({ id: VELCRO.id, easy, demo, nylon, loopTop, phase, busy, caught, total: NH, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: VELCRO.id, title: VELCRO.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.4, experience: exp, desc: VELCRO.desc });
  paintCols();

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      demoTl.update(dt);
      marker.update(t);
      glint.update(t);
      if (Math.abs(topV - topT) > 0.0004) {
        topV = ease(topV, topT, dt, 4);
        top.position.y = topV;
      }
    },
    dispose() {
      setHook('__srVelcro', null);
    }
  };
}
