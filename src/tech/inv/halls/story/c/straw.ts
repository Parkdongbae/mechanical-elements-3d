// story-straw 「주름 빨대」(작업자 c/) — 왼쪽 작업판: 곧은 종이 빨대(여분 둘 + 만들 한 개)·나사·치실 실패. 오른쪽: 물 든 컵.
// 체험(N1-137·139): ① 곧은 빨대에 나사 넣기 → ② 치실로 종이를 나사 홈에 감기 → ③ 나사 빼기 → ④ 컵 위로 꺾어 보기.
// 주름은 작은 마디 여섯 개(InstancedMesh 한 번 그리기)가 이어진 것이라, 꺾으면 바깥쪽 마디는 벌어지고 안쪽 마디는 접히며 구멍이 열려 있어요.
// 실패 갈래: ① 주름 없는 곧은 빨대를 꺾기(④ 를 먼저 누름) → 꺾인 곳이 찌그러져 구멍이 좁아짐(failStraight)
//           ② 주름 빨대의 주름 아닌 곳을 눌러 꺾기 → failPlace(그대로 다시 고를 수 있음). 성공: 주름 부분을 눌러 꺾기(글쇠만 쓰는 사람은 단추로). 시범 보기는 성공으로 끝난다.
// 크기는 모두 키워 그린 모형이다(실제 빨대보다 굵다). 글은 data.ts 의 STRAW. 검증 훅 window.__srStraw.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Marker, Timeline, el, btn, resultLine, levelRow, infoInto, setHook, rigid, pickOn, ease, lerp, C_COLOR } from '../common';
import { STRAW, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { stand, box, cyl, stepRow, Glint, mergeGeos } from './kit';

const T = STRAW.exp;
const L = STRAW.labels;
/** 빨대 크기(모형): 아래 곧은 쪽 · 주름 마디 여섯 · 위 곧은 쪽 */
const LOW = 0.5;
const PL = 0.14;
const NP = 6;
const UP = 0.26;
const LEN = LOW + PL + UP;
const RV = 0.034;
const RR = 0.048;
/** 작업판 윗면 높이 · 빨대가 판 위에서 누운 높이 */
const BY = 0.02;
const AXY = BY + RR;
/** 컵 자리·크기 */
const CUPX = 0.75;
const CUPH = 0.36;
const BEND = 1.3;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const st = stand(c, s, tags, M.glowC, C_COLOR);
  const g = st.g;
  const strawM = c.P.get('sr:straw', () => new THREE.MeshStandardMaterial({ color: 0xfbf7ee, metalness: 0, roughness: 0.55, emissive: 0x3a362e, transparent: true, opacity: 0.74, side: THREE.DoubleSide, depthWrite: false }));
  const flossM = c.P.get('sr:floss', () => new THREE.MeshStandardMaterial({ color: 0xc8463a, metalness: 0, roughness: 0.6 }));
  const kinkM = c.P.get('sr:kink', () => new THREE.MeshStandardMaterial({ color: 0x8a3a2c, metalness: 0, roughness: 0.7 }));

  // ── 정적: 작업판(나무 판) · 치실 감개 · 여분 곧은 빨대 셋 · 컵과 물 ──
  const fixed = new THREE.Group();
  g.add(fixed);
  fixed.add(box(M.wood, [1.4, BY, 1.2], [-0.6, BY / 2, 0.0]));
  const cupM = c.P.get('sr:cup', () => new THREE.MeshStandardMaterial({ color: 0x8fc4e8, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
  const juiceM = c.P.get('sr:juice', () => new THREE.MeshStandardMaterial({ color: 0xf2a23a, metalness: 0, roughness: 0.3, transparent: true, opacity: 0.8 }));
  fixed.add(cyl(M.white, 0.04, 0.012, [-0.2, BY + 0.006, 0.42], 'y', 14));
  fixed.add(cyl(M.white, 0.04, 0.012, [-0.2, BY + 0.054, 0.42], 'y', 14));
  fixed.add(cyl(flossM, 0.03, 0.04, [-0.2, BY + 0.03, 0.42], 'y', 14));
  // 여분 곧은 빨대 셋(비치는 재질이라 따로 합쳐 한 번에 그림)
  const spares = (
    [
      [-0.5, 0],
      [-0.4, 0],
      [-0.45, 0.06]
    ] as const
  ).map(([dz, dy]) => new THREE.CylinderGeometry(RV, RV, LEN, 12).rotateZ(Math.PI / 2).translate(-0.7, BY + RV + dy, dz));
  fixed.add(new THREE.Mesh(mergeGeos(spares), strawM));
  // 컵(옅은 유리) + 물 + 테
  const cup = mergeGeos([
    new THREE.CylinderGeometry(0.2, 0.17, CUPH, 28, 1, true).translate(CUPX, CUPH / 2 + 0.02, 0),
    new THREE.CylinderGeometry(0.17, 0.17, 0.02, 28).translate(CUPX, 0.01, 0)
  ]);
  fixed.add(new THREE.Mesh(cup, cupM));
  const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.17, 0.26, 28), juiceM);
  drink.position.set(CUPX, 0.15, 0);
  fixed.add(drink);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 6, 36), M.white);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(CUPX, CUPH + 0.02, 0);
  fixed.add(rim);
  rigid([fixed]);

  // ── 나사(쇠) — 마디 무늬로 홈을 나타냄. 축은 처음엔 +x(작업판에 누움) ──
  const prof: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(0.032, 0), new THREE.Vector2(0.032, 0.018), new THREE.Vector2(0.012, 0.018)];
  const pitch = 0.025;
  for (let i = 0; i < 7; i++) {
    const y0 = 0.018 + i * pitch;
    prof.push(new THREE.Vector2(0.012, y0), new THREE.Vector2(0.022, y0 + pitch * 0.5), new THREE.Vector2(0.012, y0 + pitch));
  }
  prof.push(new THREE.Vector2(0, 0.018 + 7 * pitch));
  const screw = new THREE.Mesh(new THREE.LatheGeometry(prof, 12), M.steel);
  screw.geometry.translate(0, -(0.018 + 7 * pitch) / 2, 0);
  screw.rotation.z = -Math.PI / 2;
  g.add(screw);
  const SC_REST: [number, number, number] = [-0.6, BY + 0.022, 0.42];
  const SC_IN: [number, number, number] = [-0.6, AXY, 0.12];

  // ── 빨대(움직이는 묶음): 아래 곧은 쪽 · 가운데(곧은 것 / 주름 마디) · 위 곧은 쪽 · 꺾임 조각 ──
  const straw = new THREE.Group();
  g.add(straw);
  const open = (r: number, len: number): THREE.CylinderGeometry => new THREE.CylinderGeometry(r, r, len, 14, 1, true);
  const lower = new THREE.Mesh(open(RV, LOW), strawM);
  lower.position.y = LOW / 2;
  lower.userData.zone = 'plain';
  const plainMid = new THREE.Mesh(open(RV, PL), strawM);
  plainMid.position.y = LOW + PL / 2;
  // 위 곧은 쪽·꺾임 조각은 길이 1 짜리를 늘여 쓴다(setSeg)
  const upper = new THREE.Mesh(open(RV, 1), strawM);
  upper.userData.zone = 'plain';
  const ph = PL / NP;
  const pleatGeo = new THREE.LatheGeometry(
    [new THREE.Vector2(RV, 0), new THREE.Vector2(RR, ph / 2), new THREE.Vector2(RV, ph)],
    16
  );
  const bellows = new THREE.InstancedMesh(pleatGeo, strawM, NP);
  bellows.userData.zone = 'pleat';
  bellows.visible = false;
  const kA = new THREE.Mesh(open(RV, 1), strawM);
  const kB = new THREE.Mesh(open(RV, 1), strawM);
  const disk = new THREE.Mesh(new THREE.SphereGeometry(RV * 1.1, 10, 8), kinkM);
  disk.scale.set(1.5, 0.3, 1);
  kA.visible = kB.visible = disk.visible = false;
  // 위 곧은 쪽은 위치를 매 프레임 정하므로 따로 두고, 나머지는 한 묶음
  straw.add(lower, plainMid, upper, bellows, kA, kB, disk);
  // 치실(나선) — 주름이 생길 자리에 감김
  const pts: THREE.Vector3[] = [];
  const TURNS = 8;
  for (let i = 0; i <= TURNS * 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * (RR + 0.006), LOW + (PL * i) / (TURNS * 12), Math.sin(a) * (RR + 0.006)));
  }
  const TUB = 160;
  const floss = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), TUB, 0.004, 5), flossM);
  floss.geometry.setDrawRange(0, 0);
  floss.visible = false;
  straw.add(floss);

  // ── 이름표 ──
  st.tag(L.straight, [-0.7, 0.2, -0.46]);
  st.tag(L.screw, [-0.6, 0.07, 0.68]);
  st.tag(L.floss, [-0.2, 0.07, 0.68]);
  st.tag(L.cup, [CUPX + 0.34, 0.2, 0.16]);
  st.tag(STRAW.title, [CUPX - 0.05, 1.14, 0.0]);

  const marker = new Marker(0.06);
  const glint = new Glint(0.07);
  const tl = new Timeline();
  const demoTl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let fast = 1;
  /** 끝낸 단계(0~3) */
  let step = 0;
  let busy = false;
  /** 꺾기를 마쳤는지(성공·실패 모두) */
  let finished = false;
  let result: '' | 'ok' | 'straight' | 'place' = '';
  /** 컵 안에 놓고 꺾을 자리를 고르는 중 */
  let pick = false;
  let pleatOn = false;
  let screwT = 0;
  let screwV = 0;
  let flossT = 0;
  let flossV = 0;
  let moveT = 0;
  let moveV = 0;
  let bendT = 0;
  let bendV = 0;
  let dirty = true;
  let ui: { res: ResultLine; steps: ReturnType<typeof stepRow>; bend: HTMLButtonElement } | null = null;
  let offPick: (() => void) | null = null;
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => ui?.res.set(k, t);

  const setSeg = (m: THREE.Mesh, px: number, py: number, phi: number, len: number): void => {
    m.visible = len > 0.001;
    m.scale.set(1, Math.max(0.001, len), 1);
    m.position.set(px + (Math.sin(phi) * len) / 2, py + (Math.cos(phi) * len) / 2, 0);
    m.rotation.set(0, 0, -phi);
  };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3(1, 1, 1);
  const zAxis = new THREE.Vector3(0, 0, 1);
  /** 주름 마디를 꺾임 각도 th 로 놓기(마디마다 같은 각도씩, 바깥은 벌어지고 안쪽은 겹쳐 접힘) */
  const layoutPleats = (th: number): void => {
    let px = 0;
    let py = LOW;
    const d = th / NP;
    for (let i = 0; i < NP; i++) {
      const phi = (i + 0.5) * d;
      q.setFromAxisAngle(zAxis, -phi);
      m4.compose(new THREE.Vector3(px, py, 0), q, sc);
      bellows.setMatrixAt(i, m4);
      px += Math.sin(phi) * ph;
      py += Math.cos(phi) * ph;
    }
    bellows.instanceMatrix.needsUpdate = true;
    // 위 곧은 쪽은 마디 끝에서 이어짐
    setSeg(upper, px, py, th, UP);
    upper.visible = !kinkUpper;
  };
  let kinkUpper = false;
  const showPlain = (on: boolean): void => {
    lower.visible = on;
    plainMid.visible = on && !pleatOn;
    bellows.visible = on && pleatOn;
    upper.visible = on;
  };
  const hideKink = (): void => {
    kA.visible = kB.visible = disk.visible = false;
    kinkUpper = false;
  };
  /** (px,py) 에서 위로 len 길이 곧은 대롱을 yk 높이에서 ang 만큼 꺾어 찌그러뜨림 */
  const kinkAt = (px: number, py: number, len: number, yk: number, ang: number, phi0 = 0): void => {
    setSeg(kA, px, py, phi0, yk);
    const kx = px + Math.sin(phi0) * yk;
    const ky = py + Math.cos(phi0) * yk;
    setSeg(kB, kx, ky, phi0 + ang, len - yk);
    disk.visible = true;
    disk.position.set(kx, ky, 0);
    disk.rotation.set(0, 0, -(phi0 + ang / 2));
  };

  const hardReset = (): void => {
    tl.cancel();
    demoTl.cancel();
    busy = false;
    finished = false;
    result = '';
    pick = false;
    pleatOn = false;
    step = 0;
    screwT = screwV = 0;
    flossT = flossV = 0;
    moveT = moveV = 0;
    bendT = bendV = 0;
    floss.visible = false;
    floss.geometry.setDrawRange(0, 0);
    marker.hide();
    glint.hide();
    hideKink();
    showPlain(true);
    layoutPleats(0);
    dirty = true;
  };
  const reset = (): void => {
    demo = false;
    hardReset();
    say('info', T.how);
    paint();
  };

  const paint = (): void => {
    if (!ui) return;
    const free = !busy && !pick;
    const on = [free && (step === 0 || finished), free && !finished && step === 1, free && !finished && step === 2, free && !finished && (step === 0 || step === 3)];
    const next = finished ? 0 : step < 3 ? step : 3;
    ui.steps.mark(demo ? [false, false, false, false] : on, next, [step > 0, step > 1, step > 2, finished && result === 'ok'], easy && !demo && !pick);
    ui.bend.style.display = pick && !demo ? '' : 'none';
    ui.bend.classList.toggle('sr-blink', easy);
    if (pick && easy && !finished) glint.at(straw, [0, LOW + PL / 2, 0]);
    else glint.hide();
  };

  const doStep = (i: number): void => {
    if (busy) return;
    if (i === 0) {
      if (finished) hardReset();
      if (step !== 0 || pick) return;
      busy = true;
      screwT = 1;
      marker.hide();
      tl.add(1.0, () => {
        step = 1;
        busy = false;
        say('info', T.stepDone[0]!);
        paint();
      });
    } else if (i === 1) {
      if (step !== 1 || finished) return;
      busy = true;
      flossT = 1;
      floss.visible = true;
      tl.add(0.7, () => {
        pleatOn = true;
        showPlain(true);
      });
      tl.add(0.9, () => {
        step = 2;
        busy = false;
        say('info', T.stepDone[1]!);
        paint();
      });
    } else if (i === 2) {
      if (step !== 2 || finished) return;
      busy = true;
      screwT = 0;
      tl.add(1.1, () => {
        floss.visible = false;
        flossT = flossV = 0;
        floss.geometry.setDrawRange(0, 0);
        step = 3;
        busy = false;
        say('info', T.stepDone[2]!);
        paint();
      });
    } else if (i === 3) {
      if (finished || (step !== 0 && step !== 3)) return;
      busy = true;
      moveT = 1;
      marker.hide();
      if (step === 0) {
        // 주름 없는 곧은 빨대를 컵 가장자리 위로 꺾기 — 꺾인 곳이 찌그러짐
        tl.add(1.0, () => {
          showPlain(false);
          kinkAt(0, 0, LEN, CUPH, 0.95);
          marker.at(straw, [0, CUPH, 0]);
          finished = true;
          result = 'straight';
          busy = false;
          say('bad', T.failStraight);
          paint();
        });
      } else {
        tl.add(1.0, () => {
          busy = false;
          pick = true;
          say('info', T.askPlace);
          paint();
        });
      }
    }
  };

  /** 컵 안의 주름 빨대에서 꺾을 자리를 누름(zone: 주름 마디 / 곧은 쪽) */
  const bendAt = (zone: 'pleat' | 'plain', yLocal = LOW + PL + UP * 0.5): void => {
    if (!pick || finished) return;
    pick = false;
    marker.hide();
    glint.hide();
    // 앞서 곧은 쪽에서 꺾었으면 먼저 곧게 편다
    if (kinkUpper) {
      hideKink();
      layoutPleats(0);
    }
    if (zone === 'pleat') {
      paint();
      bendT = BEND;
      busy = true;
      tl.add(1.2, () => {
        busy = false;
        finished = true;
        result = 'ok';
        say('ok', T.ok);
        demo = false;
        paint();
      });
    } else {
      const top = LOW + PL;
      const yk = Math.min(LEN - 0.03, Math.max(top + 0.04, yLocal));
      // 마디는 곧게 두고 위 곧은 쪽만 눌러 꺾음
      kinkUpper = true;
      layoutPleats(0);
      kinkAt(0, top, UP, yk - top, 0.9);
      marker.at(straw, [0, yk, 0]);
      pick = true; // 처음부터 다시 만들지 않고 그대로 주름 부분을 고를 수 있게
      result = 'place';
      say('bad', T.failPlace);
      paint();
    }
  };

  const startDemo = (): void => {
    reset();
    demo = true;
    say('info', T.how);
    paint();
    demoTl.add(0.5, () => doStep(0));
    demoTl.add(1.4, () => doStep(1));
    demoTl.add(2.0, () => doStep(2));
    demoTl.add(1.6, () => doStep(3));
    demoTl.add(1.5, () => bendAt('pleat'));
  };

  const view = st.view(2.4, 1.3, 0.25, 0.0);
  const exp = new Exp({
    title: STRAW.title,
    line: STRAW.line,
    desc: STRAW.desc,
    view,
    orbit: [0.8, 4.5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      const res = resultLine(p.body);
      const steps = stepRow(p.body, T.steps, doStep);
      const bend = btn(steps.list[0]!.parentElement!, T.bend, () => bendAt('pleat'));
      const r = el('div', 'sr-row');
      btn(r, UI.demo, startDemo);
      btn(r, UI.reset, reset);
      p.body.appendChild(r);
      ui = { res, steps, bend };
      offPick = pickOn(c, [bellows, upper], (hit) => {
        if (!pick) return;
        if (hit.object === bellows) bendAt('pleat');
        else bendAt('plain', straw.worldToLocal(hit.point.clone()).y);
      });
      reset();
      setHook('__srStraw', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[STRAW.id], C_COLOR),
    exit: () => {
      offPick?.();
      offPick = null;
      reset();
      ui = null;
      setHook('__srStraw', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    step: (i: number) => doStep(i),
    bend: (z: 'pleat' | 'plain', y?: number) => bendAt(z, y),
    demo: () => startDemo(),
    state: () => ({ id: STRAW.id, easy, demo, step, busy, pick, finished, result, pleatOn, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: STRAW.id, title: STRAW.title, pos: [s.pos[0] + st.fx * 1.3, s.pos[1] + st.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: st.top + 1.4, experience: exp, desc: STRAW.desc });
  hardReset();

  const BENCH: [number, number, number] = [-1.17, AXY, 0.12];
  const CUP: [number, number, number] = [CUPX - 0.02, 0.03, 0];
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      demoTl.update(dt);
      marker.update(t);
      glint.update(t);
      // 나사: 작업판 → 빨대 속 → 작업판
      screwV = ease(screwV, screwT, dt, 3.5);
      const sv = Math.min(1, Math.max(0, screwV));
      screw.position.set(lerp(SC_REST[0], SC_IN[0], sv), lerp(SC_REST[1], SC_IN[1], sv) + Math.sin(Math.PI * sv) * 0.06, lerp(SC_REST[2], SC_IN[2], sv));
      // 치실: 감김
      if (flossV !== flossT) {
        flossV = Math.abs(flossT - flossV) < 0.002 ? flossT : ease(flossV, flossT, dt, 2.2);
        floss.geometry.setDrawRange(0, Math.floor(Math.min(1, flossV) * TUB) * 30);
      }
      // 빨대: 작업판 → 컵
      moveV = ease(moveV, moveT, dt, 3.2);
      const k = Math.min(1, Math.max(0, moveV));
      straw.position.set(lerp(BENCH[0], CUP[0], k), lerp(BENCH[1], CUP[1], k) + Math.sin(Math.PI * k) * 0.25, lerp(BENCH[2], CUP[2], k));
      straw.rotation.z = lerp(-Math.PI / 2, 0, k);
      // 꺾임
      if (Math.abs(bendV - bendT) > 0.0005 || dirty) {
        bendV = Math.abs(bendT - bendV) < 0.002 ? bendT : ease(bendV, bendT, dt, 3);
        if (!kinkUpper) layoutPleats(bendV);
        dirty = false;
      }
    },
    dispose() {
      offPick?.();
      setHook('__srStraw', null);
    }
  };
}
