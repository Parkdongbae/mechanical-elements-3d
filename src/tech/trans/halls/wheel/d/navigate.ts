// wheel-navigate 나침반과 별로 길을 찾아요(작업자 d/) — 둥근 받침. 뒤: 하늘 반원과 각도 재는 판(왼쪽 끝 = 북, 오른쪽 끝 = 남), 앞 왼쪽: 물에 띄운 바늘, 앞: 배가 있는 바다 원판.
// 네 단계: ① 바늘 띄우기 → 바늘이 흔들리다 북쪽을 가리키면 뱃머리를 맞춘다 ② 북극성 각도 재기(남쪽 반이면 별이 수평선 아래) ③ 낮에 해 높이 재고 날짜별 표에서 위도 찾기
//   ④ 간 방향과 거리를 이어 그려 항구로(바다 원판: 왼쪽 북 · 뒤 동 · 오른쪽 남 · 앞 서).
// 움직이는 까닭: 바늘은 늘 북쪽으로 돌아오고, 별 높이는 위도를 따라, 해 높이는 날짜를 따라 달라진다.
// 갈래: successStar · successSun / failSouth · failTable · failLong. 위도·해의 높이·날짜 표의 숫자는 체험용.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, roundPlinth, light, rigid, el, btn, resultLine, levelRow, infoInto, setHook, photoOnStand, Marker, D_COLOR } from '../common';
import { NAV, UI, fill } from '../data';
import type { Slot } from '../zone';
import { frameOf, bake, bar, viewOf, rad } from '../b/local';

const H = 0.75;
const SKY_Z = -0.55;
const SKY_Y = H + 0.06;
const SKY_R = 0.6;
const SEA_X = 0.22;
const SEA_Z = 0.28;
const SEA_R = 0.48;
const BOWL_X = -0.66;
const BOWL_Z = 0.38;
const LATS = [35, 40, 30];
const DATES = ['3월 21일', '6월 21일', '12월 21일'];
/** 날짜에 따라 한낮의 해가 높아지고 낮아지는 만큼(체험용) */
const DECL = [0, 23, -23];
const COLS = [30, 35, 40];
/** 항해 한 번에 가는 길이, 항구 자리(북 2 · 동 2) */
const LEG = 0.12;
const DIRS = [
  { name: '북', dx: -1, dz: 0 },
  { name: '동', dx: 0, dz: -1 },
  { name: '남', dx: 1, dz: 0 },
  { name: '서', dx: 0, dz: 1 }
];
const PORT = { x: -2 * LEG, z: -2 * LEG };
const MAX_LEGS = 6;

export function buildNavigate(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const f = frameOf(c, s);
  roundPlinth(c, f.X, f.Z, 1.1, H, true, M.glowD);
  const E = NAV.exp;
  const L = NAV.labels;
  const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  };
  const cyl = (r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 28): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    m.position.set(x, y, z);
    return m;
  };
  const sunMat = c.P.get('wh:sun', () => new THREE.MeshBasicMaterial({ color: 0xffb020 }));
  const starMat = c.P.get('wh:star', () => new THREE.MeshBasicMaterial({ color: 0x3556c8 }));

  // ── 정적 ──
  const st = new THREE.Group();
  f.root.add(st);
  // 하늘 반원 · 수평선 · 각도 재는 판
  const arc = new THREE.Mesh(new THREE.TorusGeometry(SKY_R, 0.01, 6, 48, Math.PI), M.blue);
  arc.position.set(0, SKY_Y, SKY_Z);
  const horizon = box(SKY_R * 2 + 0.16, 0.014, 0.03, M.ironDark, 0, SKY_Y, SKY_Z);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.26, 36, 0, Math.PI), M.paper);
  dial.position.set(0, SKY_Y + 0.008, SKY_Z - 0.012);
  st.add(arc, horizon, dial, box(0.6, 0.06, 0.07, M.woodDark, 0, H + 0.03, SKY_Z));
  for (let a = 0; a <= 180; a += 15) {
    const r0 = a % 45 === 0 ? 0.19 : 0.215;
    st.add(bar(M.ironDark, [Math.cos(rad(a)) * r0, SKY_Y + Math.sin(rad(a)) * r0, SKY_Z], [Math.cos(rad(a)) * 0.255, SKY_Y + Math.sin(rad(a)) * 0.255, SKY_Z], 0.004));
  }
  // 바늘 그릇
  st.add(cyl(0.2, 0.07, M.woodDark, BOWL_X, H + 0.035, BOWL_Z), cyl(0.175, 0.006, M.water, BOWL_X, H + 0.074, BOWL_Z));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 6, 36), M.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(BOWL_X, H + 0.075, BOWL_Z);
  st.add(rim);
  // 바다 원판과 항구
  st.add(cyl(SEA_R, 0.016, M.blue, SEA_X, H + 0.008, SEA_Z, 40));
  st.add(box(0.06, 0.02, 0.06, M.woodDark, SEA_X + PORT.x, H + 0.026, SEA_Z + PORT.z), box(0.008, 0.11, 0.008, M.woodDark, SEA_X + PORT.x - 0.02, H + 0.085, SEA_Z + PORT.z), box(0.06, 0.035, 0.006, M.red, SEA_X + PORT.x + 0.012, H + 0.12, SEA_Z + PORT.z));
  for (const d of DIRS) f.tag(tags, d.name, SEA_X + d.dx * (SEA_R - 0.03), H + 0.05, SEA_Z + d.dz * (SEA_R - 0.03), D_COLOR, 0.9);
  f.tag(tags, L.compass.split('(')[0]!, BOWL_X, H + 0.34, BOWL_Z, D_COLOR);
  f.tag(tags, L.polaris, -0.72, H + 0.72, SKY_Z, D_COLOR);
  f.tag(tags, L.sun, 0.68, H + 0.72, SKY_Z, D_COLOR);
  f.tag(tags, L.horizon, 0.86, H + 0.1, SKY_Z + 0.04, D_COLOR);
  f.tag(tags, L.quadrant, -0.05, H + 0.82, SKY_Z, D_COLOR);
  f.tag(tags, L.log.split('(')[0]!, 0.62, H + 0.03, 0.8, D_COLOR, 1.15);
  bake(c, f, st);

  // ── 움직임 ──
  const needle = new THREE.Group();
  const red = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.15, 6), M.red);
  red.rotation.z = -Math.PI / 2;
  red.position.x = 0.075;
  const dark = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.15, 6), M.white);
  dark.rotation.z = Math.PI / 2;
  dark.position.x = -0.075;
  needle.add(red, dark, cyl(0.035, 0.012, M.woodLight, 0, -0.008, 0, 12));
  rigid([needle]);
  needle.position.set(BOWL_X, H + 0.095, BOWL_Z);
  f.root.add(needle);
  // 배(뱃머리 +x)
  const ship = new THREE.Group();
  const hull = box(0.2, 0.05, 0.085, M.wood, 0, 0.04, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), M.wood);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(0.14, 0.04, 0);
  const mast = box(0.012, 0.2, 0.012, M.woodDark, 0, 0.16, 0);
  const sail = box(0.008, 0.12, 0.12, M.paper, 0.012, 0.18, 0);
  ship.add(hull, bow, mast, sail, box(0.03, 0.03, 0.03, M.red, 0.085, 0.08, 0));
  rigid([ship]);
  f.root.add(ship);
  const aimRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 6, 40), M.glowD);
  aimRing.rotation.x = Math.PI / 2;
  aimRing.position.set(SEA_X, H + 0.022, SEA_Z);
  f.root.add(aimRing);
  const armG = new THREE.Group();
  armG.position.set(0, SKY_Y, SKY_Z + 0.02);
  const arm = box(SKY_R - 0.07, 0.022, 0.012, M.brass, (SKY_R - 0.07) / 2, 0, 0);
  const sight = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 18), M.brass);
  sight.position.x = SKY_R - 0.04;
  armG.add(arm, sight);
  rigid([armG]);
  f.root.add(armG);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), starMat);
  star.scale.set(1, 1.5, 0.6);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), sunMat);
  f.root.add(star, sun);
  const dots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.01, 0.02), M.white, MAX_LEGS * 4);
  dots.frustumCulled = false;
  f.root.add(dots);

  photoOnStand(c, s, 1.02, H + 1.02, -0.7, 0.45);
  light(c, f.W(0, 5.4, 2.2), [f.X, H, f.Z], { intensity: 150, angle: 0.34 });

  // ── 상태 ──
  const marker = new Marker(0.06);
  let step = 0;
  let round = 0;
  let lat = LATS[0]!;
  let floated = false;
  let needleT = 9;
  let heading = 120;
  let shown = 120;
  let armDeg = 10;
  let south = false;
  let date = 0;
  let legs: number[] = [];
  let routeEnd = false;
  const done = [false, false, false, false];
  let easy = true;
  let fast = 1;
  let demo = -1;
  let demoT = 0;
  let outcome: '' | 'north' | 'star' | 'sun' | 'south' | 'table' | 'port' | 'miss' = '';
  let lastResult = '';
  let ui: { res: ReturnType<typeof resultLine>; tabs: HTMLButtonElement[]; area: HTMLElement; read?: HTMLElement; slider?: HTMLInputElement; log?: HTMLElement } | null = null;

  const sunAlt = (): number => 90 - lat + DECL[date]!;
  const say = (kind: 'ok' | 'bad' | 'info', text: string): void => {
    lastResult = text;
    ui?.res.set(kind, text);
  };
  const boat = (): { x: number; z: number } => {
    let x = 0;
    let z = 0;
    for (const d of legs) {
      x += DIRS[d]!.dx * LEG;
      z += DIRS[d]!.dz * LEG;
    }
    return { x, z };
  };
  const m4 = new THREE.Matrix4();
  const pose = (): void => {
    const b = step === 3 ? boat() : { x: 0, z: 0 };
    ship.position.set(SEA_X + b.x, H + 0.016, SEA_Z + b.z);
    aimRing.visible = done[0]! && step === 0;
    const onSun = step === 2;
    armG.visible = step === 1 || step === 2;
    armG.rotation.z = onSun ? rad(armDeg) : Math.PI - rad(armDeg);
    const sl = south ? -18 : lat;
    star.visible = !south;
    star.position.set(-Math.cos(rad(sl)) * SKY_R, SKY_Y + Math.sin(rad(sl)) * SKY_R, SKY_Z);
    const sa = sunAlt();
    sun.visible = step === 2;
    sun.position.set(Math.cos(rad(sa)) * SKY_R, SKY_Y + Math.sin(rad(sa)) * SKY_R, SKY_Z);
    let n = 0;
    if (step === 3) {
      let x = 0;
      let z = 0;
      for (const d of legs) {
        for (let k = 0; k < 4; k++) {
          m4.makeTranslation(SEA_X + x + DIRS[d]!.dx * LEG * (k / 4), H + 0.022, SEA_Z + z + DIRS[d]!.dz * LEG * (k / 4));
          dots.setMatrixAt(n++, m4);
        }
        x += DIRS[d]!.dx * LEG;
        z += DIRS[d]!.dz * LEG;
      }
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true;
  };
  const paintTabs = (): void => {
    ui?.tabs.forEach((b, i) => {
      b.classList.toggle('sel', i === step);
      b.classList.toggle('done', done[i]! && i !== step);
    });
  };

  const checkNorth = (): void => {
    const off = Math.abs(((heading % 360) + 360) % 360);
    if (floated && (off < 8 || off > 352)) {
      done[0] = true;
      outcome = 'north';
      say('ok', NAV.desc[0]!.split('. ')[0]! + '.');
    } else if (step === 0) {
      done[0] = false;
      lastResult = '';
      ui?.res.set('', '');
    }
    paintTabs();
  };
  const float = (): void => {
    floated = true;
    needleT = 0;
    checkNorth();
    pose();
  };
  const turn = (d: number): void => {
    heading += d * 15;
    checkNorth();
    pose();
  };
  const paintRead = (): void => {
    if (!ui?.read) return;
    ui.read.textContent = step === 1 && easy && !south ? `${armDeg}° · ${fill(E.lat, { 도: armDeg })}` : `${armDeg}°`;
  };
  const setArm = (v: number): void => {
    armDeg = Math.max(0, Math.min(90, v));
    if (ui?.slider) ui.slider.value = String(armDeg);
    paintRead();
    if (step === 1) {
      if (south) {
        outcome = 'south';
        say('bad', E.failSouth);
      } else if (Math.abs(armDeg - lat) <= 1) {
        done[1] = true;
        outcome = 'star';
        say('ok', `${E.successStar} ${fill(E.lat, { 도: lat })}`);
      } else {
        ui?.res.set('', '');
        lastResult = '';
      }
      paintTabs();
    }
    pose();
  };
  const toSouth = (): void => {
    south = !south;
    if (south) {
      outcome = 'south';
      say('bad', E.failSouth);
    } else {
      ui?.res.set('', '');
      lastResult = '';
    }
    paintRead();
    pose();
  };
  const cell = (row: number, col: number): void => {
    if (row === date && COLS[col] === lat && Math.abs(armDeg - sunAlt()) <= 2) {
      done[2] = true;
      outcome = 'sun';
      say('ok', `${E.successSun} ${fill(E.lat, { 도: lat })}`);
    } else {
      outcome = 'table';
      say('bad', E.failTable);
    }
    paintTabs();
  };
  const move = (d: number): void => {
    if (step !== 3 || routeEnd) return;
    const b = boat();
    if (Math.hypot(b.x + DIRS[d]!.dx * LEG, b.z + DIRS[d]!.dz * LEG) > SEA_R - 0.08) {
      say('info', E.edge);
      return;
    }
    ui?.res.set('', '');
    legs.push(d);
    heading = [0, -90, 180, 90][d]!;
    shown = heading;
    const p = boat();
    if (ui?.log) ui.log.textContent = legs.map((k) => DIRS[k]!.name).join(' → ');
    if (Math.hypot(p.x - PORT.x, p.z - PORT.z) < 0.01) {
      routeEnd = true;
      done[3] = true;
      outcome = 'port';
      marker.hide();
      say('ok', E.port);
    } else if (legs.length >= MAX_LEGS) {
      routeEnd = true;
      outcome = 'miss';
      say('bad', `${E.miss} ${E.failLong}`);
      marker.at(f.root, [SEA_X + PORT.x, H + 0.035, SEA_Z + PORT.z], 0, true);
    }
    paintTabs();
    pose();
  };
  const clearRoute = (): void => {
    legs = [];
    routeEnd = false;
    marker.hide();
    if (ui?.log) ui.log.textContent = '';
  };

  const buildArea = (): void => {
    if (!ui) return;
    const a = ui.area;
    a.innerHTML = '';
    ui.read = undefined;
    ui.slider = undefined;
    ui.log = undefined;
    const row = (): HTMLElement => {
      const r = el('div', 'wh-row');
      a.appendChild(r);
      return r;
    };
    const angle = (): void => {
      const read = el('div', 'wh-count');
      const sl = el('input');
      sl.type = 'range';
      sl.min = '0';
      sl.max = '90';
      sl.value = String(armDeg);
      sl.style.width = '100%';
      sl.setAttribute('aria-label', L.quadrant);
      sl.addEventListener('input', () => setArm(Number(sl.value)));
      a.appendChild(el('div', 'wh-sec', L.quadrant));
      a.append(sl, read);
      const r = row();
      btn(r, '−1°', () => setArm(armDeg - 1));
      btn(r, '+1°', () => setArm(armDeg + 1));
      ui!.read = read;
      ui!.slider = sl;
      paintRead();
    };
    if (step === 0) {
      btn(row(), E.steps[0]!, float, true);
      const r = row();
      btn(r, '↶', () => turn(1));
      btn(r, '↷', () => turn(-1));
    } else if (step === 1) {
      angle();
      btn(row(), E.south, toSouth);
    } else if (step === 2) {
      const dr = el('div', 'wh-pick');
      DATES.forEach((t, i) => {
        const b = el('button', i === date ? 'sel' : '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          date = i;
          ui?.res.set('', '');
          buildArea();
          pose();
        });
        dr.appendChild(b);
      });
      a.appendChild(dr);
      angle();
      a.appendChild(el('div', 'wh-sec', E.table));
      const grid = el('div');
      grid.style.cssText = 'display:grid;grid-template-columns:auto 1fr 1fr 1fr;gap:4px;align-items:center;font-size:12.5px;font-weight:800';
      grid.appendChild(el('span'));
      for (const col of COLS) grid.appendChild(el('span', '', `북위 ${col}°`));
      DATES.forEach((t, r) => {
        const head = el('span', '', t);
        if (easy && r === date) head.style.color = '#e0a040';
        grid.appendChild(head);
        COLS.forEach((col, k) => {
          const b = el('button', 'mk-btn', `${90 - col + DECL[r]!}°`);
          b.type = 'button';
          b.style.margin = '0';
          b.addEventListener('click', () => cell(r, k));
          grid.appendChild(b);
        });
      });
      a.appendChild(grid);
    } else {
      a.appendChild(el('p', 'mk-exp-note', E.task));
      const r = el('div', 'wh-pick');
      DIRS.forEach((d, i) => {
        const b = el('button', '', d.name);
        b.type = 'button';
        b.addEventListener('click', () => move(i));
        r.appendChild(b);
      });
      a.appendChild(r);
      a.appendChild(el('div', 'wh-sec', L.log));
      const log = el('div', 'wh-count', legs.map((k) => DIRS[k]!.name).join(' → '));
      a.appendChild(log);
      ui.log = log;
      const back = btn(row(), '⟲', () => {
        clearRoute();
        ui?.res.set('', '');
        pose();
      });
      back.setAttribute('aria-label', UI.reset);
    }
  };
  const goStep = (i: number): void => {
    step = i;
    if (i === 2) south = false;
    if (i === 3) clearRoute();
    if (i === 1 || i === 2) armDeg = 10;
    ui?.res.set('', '');
    lastResult = '';
    marker.hide();
    buildArea();
    paintTabs();
    pose();
  };
  const reset = (): void => {
    demo = -1;
    floated = false;
    needleT = 9;
    heading = shown = 120;
    south = false;
    date = 0;
    done.fill(false);
    outcome = '';
    clearRoute();
    goStep(0);
  };
  const startDemo = (): void => {
    reset();
    demo = 0;
    demoT = 0.3;
    say('info', E.demo);
  };
  const demoStep = (): void => {
    demoT = 1.2;
    if (demo === 0) float();
    else if (demo === 1) {
      heading = 0;
      checkNorth();
    } else if (demo === 2) goStep(1);
    else if (demo === 3) setArm(lat);
    else if (demo === 4) {
      goStep(2);
      date = 1;
      buildArea();
      pose();
    } else if (demo === 5) setArm(sunAlt());
    else if (demo === 6) cell(date, COLS.indexOf(lat));
    else demo = -2;
    demo++;
    if (demo < 0) demo = -1;
  };

  const exp = new Exp({
    title: NAV.title,
    line: NAV.line,
    desc: NAV.desc,
    view: viewOf(s, H, 3.3, 1.7, 0.45, 0.35),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
        buildArea();
      });
      const tr = el('div', 'wh-pick');
      const tabs = E.steps.map((t, i) => {
        const b = el('button', '', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          demo = -1;
          goStep(i);
        });
        tr.appendChild(b);
        return b;
      });
      pp.body.appendChild(tr);
      const area = el('div');
      pp.body.appendChild(area);
      const res = resultLine(pp.body);
      const r = el('div', 'wh-row');
      pp.body.appendChild(r);
      btn(r, UI.demo, startDemo);
      btn(r, UI.reset, () => {
        lat = LATS[++round % LATS.length]!;
        reset();
      });
      ui = { res, tabs, area };
      setHook('__whNav', hook);
      reset();
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      pp.body.appendChild(n);
      infoInto(pp, { id: NAV.id, title: NAV.title, line: NAV.line, desc: [], six: NAV.six, also: NAV.also, more: NAV.more }, D_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whNav', null);
      round = 0;
      lat = LATS[0]!;
      reset();
    }
  });

  const hook = {
    state: () => ({ step, done: [...done], lat, arm: armDeg, sunAlt: sunAlt(), south, heading, legs: [...legs], outcome, result: lastResult }),
    set fast(v: number) {
      fast = v;
    },
    step: goStep,
    float,
    turn,
    arm: setArm,
    south: toSouth,
    cell,
    move,
    demo: startDemo,
    reset
  };

  addStation(c, { id: NAV.id, title: NAV.title, pos: [f.X + f.fx * 1.45, f.Z + f.fz * 1.45], exp, reach: 2.6, bubbleY: H + 1.45, verb: '길 찾기' });
  pose();

  return {
    update(dt, t) {
      const d = dt * fast;
      marker.update(t);
      if (demo >= 0) {
        demoT -= d;
        if (demoT <= 0) demoStep();
      }
      needleT += d;
      // 띄운 바늘: 흔들리다가 북쪽(−x)에 멈춘다. 띄우기 전에는 그릇 밖 방향
      needle.rotation.y = floated ? Math.PI + 2.2 * Math.exp(-needleT * 1.4) * Math.cos(needleT * 7) : 0.9;
      shown += (heading - shown) * Math.min(1, d * 8);
      // 뱃머리 0° = 북(−x), 양수 = 서쪽으로(위에서 볼 때 반시계)
      ship.rotation.y = Math.PI + rad(shown);
    },
    dispose() {
      setHook('__whNav', null);
    }
  };
}
