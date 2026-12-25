// story-bulb 「전구」(작업자 b/) — 받침 위 왼쪽: 쟁반 위 면실(밑에 불) + 공기 빼는 펌프. 가운데: 받침(소켓)·전선 기둥·유리구(들어 올릴 수 있음). 오른쪽: 전기 스위치와 전지.
// 체험(N1-133·134): ① 면실을 태워 탄소 만들기 ② 탄소를 유리구에 걸기(유리구가 올라갔다 내려와요) ③ 공기 빼기(펌프가 세 번 눌리고 흐릿한 공기가 빠짐)
// ④ 스위치 올려 전기 흘리기 — 「전기 세기」 손잡이를 올릴수록 필라멘트가 달아올라 밝아져요(체험용 눈금).
// 실패: 공기를 빼기 전에 ④ 를 누르면 스위치가 잠겨 있음(N1-134 failAir, 붉은 고리), 스위치를 올리지 않고 세기만 올리면 빛이 나지 않음(failOff).
// 값 표 N1-134 는 「공기를 넣으면 필라멘트가 타 버림」과 켜진 시간 견줌을 그리지 않는다 — 그리지 않았다. 글은 data.ts 의 BULB·BX.bulb. 검증 훅 window.__srB.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Marker, resultLine, levelRow, infoInto, setHook, rigid, row, tagSheet, B_COLOR, clamp01, ease } from '../common';
import { BX, BULB, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { frame, panelView, tagAt, box, cyl, stepButtons, Tweens, dropObj, speed } from './base';

const T = BULB.exp;
const L = BULB.labels;
const X = BX.bulb;
const SOCK = 0.12;
const POST_X = 0.09;
const HOOK_Y = 0.38;
const PUMP = new THREE.Vector3(-0.55, 0, -0.3);
const SWITCH_X = 0.7;

/** 필라멘트 꼴(뒤집힌 U) — 밑 가운데가 원점 */
function uCurve(): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [new THREE.Vector3(-POST_X, 0, 0), new THREE.Vector3(-POST_X, 0.06, 0)];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    pts.push(new THREE.Vector3(Math.cos(a) * POST_X, 0.06 + Math.sin(a) * 0.1, 0));
  }
  pts.push(new THREE.Vector3(POST_X, 0.0, 0));
  return new THREE.CatmullRomCurve3(pts);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, BULB.title, 1.3);
  const g = f.g;
  const M = c.M;
  const P = c.P;
  const marker = new Marker(0.07);
  const tw = new Tweens();
  const thMat = P.get('sr:b:thread', () => new THREE.MeshStandardMaterial({ color: 0xf1ede6, roughness: 0.8, emissive: 0xff7a22, emissiveIntensity: 0 }));
  const hazeMat = P.get('sr:b:haze', () => new THREE.MeshBasicMaterial({ color: 0xdfe8ef, transparent: true, opacity: 0.12, depthWrite: false }));
  const haloMat = P.get('sr:b:halo', () => new THREE.MeshBasicMaterial({ color: 0xff9d2e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));

  // ── 정적: 받침 판 · 쟁반 · 소켓 · 전선 기둥 · 스위치 몸 · 전지 · 전선 ──
  const st = new THREE.Group();
  g.add(st);
  st.add(box(M.woodDark, [2.3, 0.012, 1.0], [-0.05, 0.004, -0.05]));
  st.add(box(M.woodLight, [0.5, 0.02, 0.36], [-0.95, 0.02, 0.15]));
  st.add(cyl(M.brass, 0.1, SOCK, [0, SOCK / 2, 0], 'y', 20));
  st.add(cyl(M.steel, 0.13, 0.02, [0, 0.015, 0], 'y', 20));
  for (const sg of [-1, 1]) {
    st.add(cyl(M.copper, 0.009, HOOK_Y - SOCK, [sg * POST_X, (HOOK_Y + SOCK) / 2, 0], 'y', 6));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), M.copper);
    ball.position.set(sg * POST_X, HOOK_Y, 0);
    st.add(ball);
  }
  st.add(box(M.wood, [0.3, 0.06, 0.2], [SWITCH_X, 0.03, 0.0]));
  st.add(box(M.green, [0.22, 0.12, 0.14], [1.05, 0.06, 0.0]));
  st.add(cyl(M.brass, 0.018, 0.03, [0.97, 0.135, 0], 'y', 8));
  st.add(cyl(M.brass, 0.018, 0.03, [1.13, 0.135, 0], 'y', 8));
  st.add(box(M.copper, [0.5, 0.012, 0.012], [0.35, 0.03, 0.0]));
  // 회로가 끊긴 데 없이 이어지게: 스위치 → 전지 왼쪽 단자, 전지 오른쪽 단자 → 뒤로 돌아 소켓
  for (const [sz, at] of [
    [[0.09, 0.012, 0.012], [0.89, 0.03, 0]],
    [[0.012, 0.13, 0.012], [0.93, 0.089, 0]],
    [[0.05, 0.012, 0.012], [0.95, 0.148, 0]],
    [[0.07, 0.012, 0.012], [1.16, 0.148, 0]],
    [[0.012, 0.13, 0.012], [1.19, 0.089, 0]],
    [[0.012, 0.012, 0.26], [1.19, 0.03, -0.13]],
    [[1.196, 0.012, 0.012], [0.598, 0.03, -0.26]],
    [[0.012, 0.012, 0.18], [0, 0.03, -0.17]]
  ] as [[number, number, number], [number, number, number]][])
    st.add(box(M.copper, sz, at));
  // 펌프 몸
  st.add(cyl(M.steel, 0.07, 0.3, [PUMP.x, 0.15, PUMP.z], 'y', 14));
  st.add(box(M.woodDark, [0.24, 0.02, 0.18], [PUMP.x, 0.01, PUMP.z]));
  rigid([st]);

  // ── 필라멘트(면실 → 탄소) ──
  const thread = new THREE.Mesh(new THREE.TubeGeometry(uCurve(), 40, 0.01, 6, false), thMat);
  g.add(thread);
  const TRAY_P = new THREE.Vector3(-0.95, 0.04, 0.15);
  // 쟁반 위에는 눕혀 둔다
  const flame = new THREE.Group();
  for (const [dx, h] of [
    [-0.03, 0.12],
    [0.03, 0.09],
    [0, 0.15]
  ] as const) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.03, h, 8), M.flame);
    cone.position.set(dx, h / 2, 0);
    flame.add(cone);
  }
  rigid([flame]);
  flame.position.set(TRAY_P.x, 0.04, TRAY_P.z - 0.0);
  flame.visible = false;
  g.add(flame);

  // ── 유리구(들어 올릴 수 있음) ──
  const shell = new THREE.Group();
  shell.position.set(0, SOCK, 0);
  {
    const prof = [
      [0.09, 0.0],
      [0.09, 0.1],
      [0.13, 0.2],
      [0.21, 0.32],
      [0.26, 0.45],
      [0.24, 0.58],
      [0.16, 0.68],
      [0.05, 0.74],
      [0.0, 0.75]
    ].map(([r, y]) => new THREE.Vector2(r, y));
    shell.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 28), M.glass));
    const nub = cyl(M.steel, 0.022, 0.07, [0, 0.77, 0], 'y', 8);
    shell.add(nub);
    const haze = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), hazeMat);
    haze.position.set(0, 0.46, 0);
    haze.name = 'haze';
    shell.add(haze);
  }
  g.add(shell);
  const haze = shell.getObjectByName('haze') as THREE.Mesh;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), haloMat);
  halo.position.set(0, SOCK + 0.47, 0);
  halo.visible = false;
  g.add(halo);

  // ── 스위치 손잡이 ──
  const lever = new THREE.Group();
  lever.position.set(SWITCH_X, 0.07, 0);
  lever.add(cyl(M.steel, 0.012, 0.2, [0, 0.1, 0], 'y', 8));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M.red);
  knob.position.set(0, 0.2, 0);
  lever.add(knob);
  lever.rotation.z = 0.8;
  rigid([lever]);
  g.add(lever);

  // ── 펌프 손잡이(위아래) · 공기 관 · 빠져나가는 공기 ──
  const piston = new THREE.Group();
  piston.position.set(PUMP.x, 0.3, PUMP.z);
  piston.add(cyl(M.steel, 0.014, 0.26, [0, 0.13, 0], 'y', 8));
  piston.add(box(M.woodDark, [0.2, 0.03, 0.05], [0, 0.27, 0]));
  rigid([piston]);
  g.add(piston);
  const tubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, SOCK + 0.8, 0),
    new THREE.Vector3(-0.1, SOCK + 0.95, -0.06),
    new THREE.Vector3(-0.35, SOCK + 0.85, -0.22),
    new THREE.Vector3(PUMP.x, 0.55, PUMP.z),
    new THREE.Vector3(PUMP.x, 0.32, PUMP.z)
  ]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 40, 0.012, 6, false), M.rubber);
  tube.visible = false;
  g.add(tube);
  const NP = 12;
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 4), M.white, NP);
  puffs.frustumCulled = false;
  puffs.visible = false;
  g.add(puffs);
  const dummy = new THREE.Object3D();
  let pumping = 0;

  // ── 이름표 ──
  tagAt(tags, f, s, L.glass, [0.34, 0.68, 0.0]);
  tagAt(tags, f, s, L.wire, [0.36, 0.1, 0.07]);
  tagAt(tags, f, s, L.battery, [1.06, 0.05, 0.16]);
  // 면실·탄소 필라멘트 이름표는 그 물건을 따라다닌다(태우기 전 = 면실, 태운 뒤 = 탄소 필라멘트)
  const threadTag = tagSheet([{ text: L.thread, pos: [0, 0, 0], color: B_COLOR }], 0.052);
  const filTag = tagSheet([{ text: L.filament, pos: [0, 0, 0], color: B_COLOR }], 0.052);
  g.add(threadTag, filTag);
  const placeThreadTag = (): void => {
    threadTag.visible = stage === 0;
    filTag.visible = stage > 0;
    // 쟁반에 누웠을 때는 위에, 유리구 안에서는 왼쪽에
    const k = clamp01(1 + thread.rotation.x / (Math.PI / 2));
    for (const m of [threadTag, filTag]) m.position.set(thread.position.x - 0.36 * k, thread.position.y + 0.2 - 0.12 * k, thread.position.z + 0.06);
  };
  tagAt(tags, f, s, L.switch, [SWITCH_X, 0.27, 0.05]);
  tagAt(tags, f, s, L.port, [0.24, 0.93, 0.0]);
  tagAt(tags, f, s, X.size, [-0.1, 0.04, 0.5]);

  // ── 상태 ──
  let easy = true;
  let demo = false;
  let stage = 0;
  const POWER0 = 6;
  let power = POWER0;
  let glow = 0;
  let ui: { res: ResultLine; steps: ReturnType<typeof stepButtons>; meter: { set(k: number, text?: string): void }; sl: { set(v: number): void } } | null = null;
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => {
    ui?.res.set(k, t);
  };
  const paint = (): void => {
    ui?.steps.mark(stage >= 4 ? -1 : stage, [stage > 0, stage > 1, stage > 2, stage > 3], easy && !demo);
  };
  const ready = (): boolean => stage >= 4;
  const targetGlow = (): number => (ready() ? clamp01(power / 10) : 0);
  const posFil = (k: number, from: THREE.Vector3, to: THREE.Vector3): void => {
    thread.position.lerpVectors(from, to, k);
    thread.position.y += Math.sin(k * Math.PI) * 0.35;
  };
  const step = (i: number): void => {
    if (tw.busy) return;
    marker.hide();
    if (stage >= 4) return say('info', BX.again);
    if (i === 3 && stage < 3) {
      // 공기를 빼지 않았거나 필라멘트가 없다 — 스위치가 잠겨 있다
      marker.at(g, [0.0, SOCK + 0.88, 0.05]);
      tw.add(0.12, (k) => (lever.rotation.z = 0.8 - 0.15 * k));
      tw.add(0.12, (k) => (lever.rotation.z = 0.65 + 0.15 * k));
      return say('bad', T.failAir);
    }
    if (i !== stage) return say('bad', fill(BX.order, { 단계: T.steps[stage]!.replace(/^[①-④]\s*/, '') }));
    if (i === 0) {
      flame.visible = true;
      tw.add(1.8, (k) => {
        thMat.color.setHex(0xf1ede6).lerp(new THREE.Color(0x1a1512), k);
        thread.scale.set(1, 1, 1);
        flame.scale.y = 0.85 + 0.15 * Math.sin(k * 40);
      }, () => {
        flame.visible = false;
        stage = 1;
        say('info', X.stepDone[0]!);
        paint();
      });
    } else if (i === 1) {
      const from = thread.position.clone();
      const to = new THREE.Vector3(0, HOOK_Y + 0.0, 0);
      tw.add(0.7, (k) => (shell.position.y = SOCK + 0.5 * k));
      tw.add(1.0, (k) => {
        posFil(k, from, to);
        thread.rotation.x = -Math.PI / 2 * (1 - k);
      });
      tw.add(0.7, (k) => (shell.position.y = SOCK + 0.5 * (1 - k)), () => {
        shell.position.y = SOCK;
        stage = 2;
        say('info', X.stepDone[1]!);
        paint();
      });
    } else if (i === 2) {
      tube.visible = true;
      puffs.visible = true;
      tw.add(2.6, (k) => {
        pumping = k;
        piston.position.y = 0.3 + Math.abs(Math.sin(k * 3 * Math.PI)) * 0.1;
        hazeMat.opacity = 0.12 * (1 - k);
      }, () => {
        pumping = 0;
        puffs.visible = false;
        haze.visible = false;
        piston.position.y = 0.3;
        stage = 3;
        say('info', X.stepDone[2]!);
        paint();
      });
    } else {
      tw.add(0.4, (k) => (lever.rotation.z = 0.8 - 1.6 * k), () => {
        stage = 4;
        say(power > 0 ? 'ok' : 'info', power > 0 ? (demo ? X.demoDone : T.ok) : X.zero);
        demo = false;
        paint();
      });
    }
  };
  const setPower = (v: number): void => {
    power = v;
    if (demo || tw.busy) return;
    marker.hide();
    if (stage >= 3 && stage < 4 && v > 0) return say('bad', T.failOff);
    if (ready()) say(v > 0 ? 'ok' : 'info', v > 0 ? T.ok : X.zero);
  };
  const resetAll = (): void => {
    tw.clear();
    demo = false;
    marker.hide();
    stage = 0;
    glow = 0;
    pumping = 0;
    thMat.color.setHex(0xf1ede6);
    thMat.emissiveIntensity = 0;
    thread.position.copy(TRAY_P);
    thread.rotation.set(-Math.PI / 2, 0, 0);
    flame.visible = false;
    shell.position.y = SOCK;
    haze.visible = true;
    hazeMat.opacity = 0.12;
    halo.visible = false;
    haloMat.opacity = 0;
    lever.rotation.z = 0.8;
    tube.visible = false;
    puffs.visible = false;
    piston.position.y = 0.3;
    // 세기도 처음 값으로(0 인 채 시범을 보면 불이 켜지지 않는다)
    power = POWER0;
    ui?.sl.set(POWER0);
    ui?.meter.set(0, X.off);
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
    if (demoK < 4) {
      step(demoK++);
      demoTimer = 0.5;
    }
  };

  const view = panelView(f, 2.3, 0.95, 0.45, -0.05);
  const exp = new Exp({
    title: BULB.title,
    line: BULB.line,
    desc: BULB.desc,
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
      const sl = p.slider({ label: T.power, min: 0, max: 10, value: power, step: 1, format: (v) => String(v), ends: X.powerEnds, onInput: (v) => setPower(v) });
      const meter = p.meter(X.glow);
      p.text(X.power, 'mk-exp-note');
      p.text(X.simple, 'mk-exp-note');
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetAll]
      ]);
      ui = { res, steps, meter, sl };
      resetAll();
      setHook('__srB', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[BULB.id], B_COLOR),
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
    power: (v: number) => {
      ui?.sl.set(v);
      setPower(v);
    },
    demo: () => startDemo(),
    state: () => ({ id: BULB.id, easy, demo, stage, power, glow: +glow.toFixed(2), busy: tw.busy, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: BULB.id, title: BULB.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[BULB.id].desc });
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
      placeThreadTag();
      // 빛(필라멘트가 달아오름)
      const tg = targetGlow();
      glow = ease(glow, tg, dt, 5);
      if (stage >= 4 || glow > 0.01) {
        thMat.emissiveIntensity = glow * 1.6;
        haloMat.opacity = glow * 0.55;
        halo.visible = glow > 0.02;
        halo.scale.setScalar(0.85 + glow * 0.3);
        ui?.meter.set(glow, glow < 0.02 ? X.off : `${Math.round(glow * 10)} / 10`);
      }
      if (pumping > 0) {
        puffs.visible = true;
        for (let i = 0; i < NP; i++) {
          const u = (i / NP + t * 0.7) % 1;
          const p = tubeCurve.getPoint(u);
          dummy.position.copy(p);
          dummy.updateMatrix();
          puffs.setMatrixAt(i, dummy.matrix);
        }
        puffs.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      setHook('__srB', null);
      dropObj(thread);
      dropObj(tube);
    }
  };
}
