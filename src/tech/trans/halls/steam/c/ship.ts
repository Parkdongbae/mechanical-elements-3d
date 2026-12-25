// steam-ship 「증기선의 외륜과 스크루」 — 네모 받침 위 물통(유리) 속의 증기선 모형(단순하게 그린 모형).
// 체험: 배를 「외륜」/「스크루」로 바꾸고 「물결 세기」를 돌려 항구까지 보낸다.
//   물결이 높으면 배가 기울어 외륜 한쪽이 물 밖으로 나와 헛돌고(붉은 고리), 스크루는 물속에 잠겨 있어 계속 민다.
//   실패(외륜 + 높은 물결로 항구에 못 감)는 까닭 글, 성공은 방식에 맞는 글. 쉬움은 바퀴·스크루가 물을 미는 정도 막대, 보통은 막대 없이.
// 움직이는 것(배·물·부표·붉은 고리)은 kit.root 아래에 따로 두고, 받침·물통은 c.statics 에 둔다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { type Ctx, type Part, TagBag, Exp, ensureCss, el, resultLine, levelRow, infoInto, light, boxPlinth, clamp01, ease, C_COLOR, GAS } from '../common';
import { SHIP, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';

const X = SHIP.exp;
type Meter = ReturnType<ExpPanel['meter']>;

// 물통(받침 윗면 기준)
const TW = 1.2; // 안쪽 반 너비(x)
const TD = 1.1; // 안쪽 반 깊이(z)
const WALL_H = 0.68;
const BASE = 0.46; // 물높이
const SC = 1.3; // 배 모형 크기
const ROLL_MAX = 0.6; // 가장 높은 물결에서 기우는 각(rad)
const WAVE_K = (Math.PI * 2) / 2.4;
const WAVE_W = 2.1;
const R_WHEEL = 0.22;
const AXLE_Y = 0.1;
const WHEEL_X = 0.31;
const SCREW_Y = -0.2;
const Z_START = 0.1;
const Z_TRAVEL = 0.2;
const TRIP_MAX = 11;
const RATE = 0.15;
/** 물결 세기(잔잔해요 · 출렁여요 · 높아요) */
const WAVES = [0.15, 0.6, 1];

interface ShipModel {
  root: THREE.Group;
  wheels: THREE.Group[];
  screw: THREE.Group;
  rings: THREE.Mesh[];
}

function buildShip(c: Ctx): ShipModel {
  const M = c.M;
  const root = new THREE.Group();
  root.scale.setScalar(SC);
  const body = new THREE.Group();
  root.add(body);
  // 선체: 위에서 본 모양(뱃머리는 −z)을 세워 올린 판
  const sh = new THREE.Shape();
  sh.moveTo(-0.25, -0.55);
  sh.lineTo(0.25, -0.55);
  sh.lineTo(0.25, 0.25);
  sh.quadraticCurveTo(0.2, 0.5, 0, 0.64);
  sh.quadraticCurveTo(-0.2, 0.5, -0.25, 0.25);
  sh.closePath();
  const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false });
  hg.rotateX(-Math.PI / 2);
  hg.translate(0, -0.12, 0);
  body.add(new THREE.Mesh(hg, M.castIron));
  const house = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.4), M.white);
  house.position.set(0, 0.18, 0.14);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.44), M.red);
  roof.position.set(0, 0.27, 0.14);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.3, 14), M.red);
  chim.position.set(0, 0.25, -0.15);
  const chimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), M.ironDark);
  chimTop.position.set(0, 0.42, -0.15);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.46, 8), M.wood);
  mast.position.set(0, 0.32, -0.38);
  const yard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.012), M.wood);
  yard.position.set(0, 0.5, -0.38);
  // 굴뚝 연기 대신 보일러 덮개
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 14), M.copper);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.14, -0.05);
  body.add(house, roof, chim, chimTop, mast, yard, boiler);

  // 외륜(배 양옆의 바퀴): 축은 가로(x), 바퀴 판은 yz 면
  const wheels: THREE.Group[] = [];
  const rings: THREE.Mesh[] = [];
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff5a3c });
  for (const sgn of [-1, 1]) {
    const w = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.02), M.wood);
      blade.position.set(0, Math.cos(a) * 0.165, Math.sin(a) * 0.165);
      blade.rotation.x = a;
      w.add(blade);
    }
    for (const dx of [-0.05, 0.05]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R_WHEEL - 0.01, 0.01, 5, 24), M.woodDark);
      rim.rotation.y = Math.PI / 2;
      rim.position.x = dx;
      w.add(rim);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), M.brass);
    hub.rotation.z = Math.PI / 2;
    w.add(hub);
    mergeStatic(w);
    w.position.set(sgn * WHEEL_X, AXLE_Y, 0.08);
    // 바퀴 덮개 띠(받침대)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.05), M.ironDark);
    arm.position.set(sgn * 0.285, AXLE_Y, 0.08);
    body.add(arm);
    body.add(w);
    wheels.push(w);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R_WHEEL + 0.05, 0.012, 5, 28), ringMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(sgn * (WHEEL_X + 0.08), AXLE_Y, 0.08);
    ring.visible = false;
    rings.push(ring);
    body.add(ring);
  }
  // 스크루(배 뒤쪽 물속 나사): 축은 앞뒤(z)
  const screw = new THREE.Group();
  const spin = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group();
    p.rotation.z = (i / 3) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.1, 0.014), M.brass);
    b.position.set(0, 0.07, 0);
    b.rotation.y = 0.55;
    p.add(b);
    spin.add(p);
  }
  const hubS = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 10), M.brassDark);
  hubS.rotation.x = Math.PI / 2;
  spin.add(hubS);
  mergeStatic(spin);
  spin.name = 'spin';
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), M.ironDark);
  strut.position.set(0, -0.1, -0.0);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.12), M.ironDark);
  shaft.position.set(0, 0, -0.06);
  screw.add(strut, shaft, spin);
  screw.position.set(0, SCREW_Y + 0.0, 0.62);
  strut.position.set(0, 0.1, -0.02);
  body.add(screw);
  mergeStatic(body, [...wheels, ...rings, screw]);
  return { root, wheels, screw, rings };
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [x, z] = s.pos;
  const H = 0.8;
  boxPlinth(c, x, z, 1.32, 1.25, H, true, M.glowC);
  const top = H;
  // 물통(유리 + 바닥 + 모서리 기둥)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(TW * 2 + 0.1, 0.04, TD * 2 + 0.1), M.stone);
  floor.position.set(x, top + 0.02, z);
  c.statics.add(floor);
  const th = 0.02;
  for (const [w, d, ox, oz] of [
    [TW * 2 + 0.04, th, 0, TD + 0.01],
    [TW * 2 + 0.04, th, 0, -TD - 0.01],
    [th, TD * 2, TW + 0.01, 0],
    [th, TD * 2, -TW - 0.01, 0]
  ] as const) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), M.glass);
    g.position.set(x + ox, top + 0.04 + WALL_H / 2, z + oz);
    c.statics.add(g);
  }
  for (const [ox, oz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ] as const) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, WALL_H + 0.06, 0.05), M.brassDark);
    post.position.set(x + ox * (TW + 0.01), top + 0.04 + (WALL_H + 0.06) / 2, z + oz * (TD + 0.01));
    c.statics.add(post);
  }
  // 항구(맞은편 부두)
  const pier = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.12), M.stone);
  pier.position.set(x, top + BASE + 0.0, z - TD + 0.07);
  const pierTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 0.14), M.woodLight);
  pierTop.position.set(x, top + BASE + 0.085, z - TD + 0.07);
  const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), M.woodDark);
  post1.position.set(x - 0.4, top + BASE + 0.12, z - TD + 0.17);
  const post2 = post1.clone();
  post2.position.x = x + 0.4;
  c.statics.add(pier, pierTop, post1, post2);

  // 물(움직임)
  const wgeo = new THREE.PlaneGeometry(TW * 2 - 0.02, TD * 2 - 0.02, 40, 14);
  wgeo.rotateX(-Math.PI / 2);
  const wpos = wgeo.attributes.position as THREE.BufferAttribute;
  const water = new THREE.Mesh(wgeo, M.water);
  water.position.set(x, top, z);
  c.kit.root.add(water);

  // 배
  const ship = buildShip(c);
  c.kit.root.add(ship.root);
  ship.root.position.set(x, top + BASE, z + Z_START);

  // 부표(배가 나아가는 느낌: 뒤로 흘러가는 표지)
  const buoyGeo = new THREE.SphereGeometry(0.035, 10, 8);
  const buoys = new THREE.InstancedMesh(buoyGeo, M.red, 8);
  buoys.frustumCulled = false;
  c.kit.root.add(buoys);
  const dummy = new THREE.Object3D();

  // 이름표: 방식마다 다르게(외륜 배 / 스크루 배)
  const lab = new TagBag(0.05);
  lab.add(SHIP.labels.paddle, [x - 0.55, top + 0.9, z + 0.45], { yaw: s.yaw, color: C_COLOR });
  const labP = new THREE.Group();
  lab.flush(labP, 'ship:labP');
  const lab2 = new TagBag(0.05);
  lab2.add(SHIP.labels.screw, [x + 0.75, top + 0.64, z + 0.85], { yaw: s.yaw, color: C_COLOR });
  const labS = new THREE.Group();
  lab2.flush(labS, 'ship:labS');
  c.kit.root.add(labP, labS);
  tags.add(SHIP.title, [x, top + 1.12, z], { yaw: s.yaw, color: C_COLOR });
  light(c, [x, 5.6, z + 2.0], [x, top + 0.4, z], { intensity: 180, angle: 0.4, lens: 'warm', color: GAS });

  // 상태
  const st = { mode: 0, wave: WAVES[1]!, running: false, tripT: 0, prog: 0, outT: 0, done: false, a: 0.03, wphase: 0, demo: 0, demoT: 0 };
  let easy = true;
  let inExp = false;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let mHarbor: Meter | null = null;
  let mL: Meter | null = null;
  let mR: Meter | null = null;
  let mS: Meter | null = null;
  let meterBox: HTMLElement | null = null;
  let modeSel: { set(i: number): void } | null = null;
  let waveSl: { set(i: number): void } | null = null;
  let goBtn: HTMLButtonElement | null = null;
  const cur = { fL: 1, fR: 1, fS: 1, thrust: 1 };

  const setMode = (i: number): void => {
    st.mode = i;
    ship.wheels.forEach((w) => (w.visible = i === 0));
    ship.screw.visible = i === 1;
    labP.visible = i === 0;
    labS.visible = i === 1;
    paintMeters();
  };
  const paintMeters = (): void => {
    const pad = st.mode === 0;
    const set = (m: Meter | null, show: boolean): void => {
      if (m) m.el.style.display = show ? '' : 'none';
    };
    set(mL, pad);
    set(mR, pad);
    set(mS, !pad);
  };
  const resetTrip = (): void => {
    st.running = false;
    st.prog = 0;
    st.tripT = 0;
    st.outT = 0;
    st.done = false;
    res?.set('', '');
    if (goBtn) goBtn.disabled = false;
  };
  const start = (): void => {
    if (st.running) return;
    resetTrip();
    st.running = true;
    if (tip) tip.textContent = '';
  };
  const finish = (arrived: boolean): void => {
    st.running = false;
    st.done = true;
    if (arrived) {
      if (st.mode === 1) res?.set('ok', X.successScrew);
      else if (st.outT > 0.8) res?.set('ok', X.slowPaddle);
      else res?.set('ok', X.successPaddle);
      if (tip) tip.textContent = easy ? X.whyPush : '';
    } else {
      res?.set('bad', X.failPaddle);
      if (tip) tip.textContent = '';
    }
  };

  const exp = new Exp({
    title: X.title,
    line: SHIP.line,
    desc: SHIP.desc,
    view: { pos: [x + 1.7, top + 1.5, z + 3.1], target: [x, top + 0.45, z + 0.1] },
    orbit: [1.6, 5.5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      levelRow(p, X.easy, X.normal, (e) => {
        easy = e;
        if (meterBox) meterBox.style.display = e ? '' : 'none';
        resetTrip();
      });
      p.text(X.how);
      modeSel = p.choices(X.modes, (i) => {
        st.demo = 0;
        resetTrip();
        setMode(i);
      });
      p.body.appendChild(el('div', 'st-sec', X.wave));
      waveSl = p.choices(
        X.waveNames,
        (i) => {
          st.demo = 0;
          st.wave = WAVES[i]!;
          resetTrip();
        },
        WAVES.indexOf(st.wave)
      );
      goBtn = p.button(X.go, () => {
        st.demo = 0;
        start();
      }, true);
      mHarbor = p.meter(X.harbor);
      meterBox = el('div');
      p.body.appendChild(meterBox);
      mL = p.meter(X.pushL);
      mR = p.meter(X.pushR);
      mS = p.meter(X.pushS);
      for (const m of [mL, mR, mS]) meterBox.appendChild(m.el);
      meterBox.style.display = easy ? '' : 'none';
      paintMeters();
      tip = el('div', 'st-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      const row = el('div', 'st-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        resetTrip();
        modeSel?.set(0);
        waveSl?.set(2);
        setMode(0);
        st.wave = WAVES[2]!;
        st.demo = 1;
        st.demoT = 0;
        start();
        if (tip) tip.textContent = X.demoLine;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        st.demo = 0;
        resetTrip();
        modeSel?.set(0);
        setMode(0);
        waveSl?.set(1);
        st.wave = WAVES[1]!;
        if (tip) tip.textContent = '';
      });
      row.append(demo, again);
      p.body.appendChild(row);
      p.body.appendChild(noteEl('exp'));
      p.body.appendChild(noteEl('simple'));
      inExp = true;
      st.mode = 0;
      setMode(0);
      resetTrip();
    },
    after: (_x, p) => infoInto(p, STATIONS[SHIP.id], C_COLOR),
    exit: () => {
      inExp = false;
      st.demo = 0;
      st.running = false;
      st.wave = WAVES[1]!;
      st.prog = 0;
      res = null;
      tip = null;
      mHarbor = mL = mR = mS = null;
      meterBox = null;
      modeSel = null;
      waveSl = null;
      goBtn = null;
    }
  });
  const station = STATIONS[SHIP.id];
  c.kit.station({ id: SHIP.id, title: SHIP.title, pos: [x, z + 2.05], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.2, experience: exp, desc: station.desc });
  setMode(0);
  st.wave = WAVES[1]!;

  // 물결 높이(월드 y)
  const surf = (wx: number, a: number, ph: number): number => top + BASE + a * Math.sin(WAVE_K * (wx - x) - ph);

  return {
    update(dt, _t) {
      // 멀리서(위에서 관 전체를 볼 때)는 잔 부품을 그리지 않는다
      const far = c.kit.camera.position.distanceTo(water.position) > 18;
      buoys.visible = !far;
      labP.visible = st.mode === 0 && !far;
      labS.visible = st.mode === 1 && !far;
      st.wphase += dt * WAVE_W;
      const aT = 0.012 + 0.108 * Math.pow(inExp ? st.wave : 0.3, 1.1);
      st.a = ease(st.a, aT, dt, 3);
      const a = st.a;
      const ph = st.wphase;
      // 물
      for (let i = 0; i < wpos.count; i++) {
        const px = wpos.getX(i);
        const pz = wpos.getZ(i);
        wpos.setY(i, BASE + a * Math.sin(WAVE_K * px - ph) + a * 0.12 * Math.sin(5 * pz + ph * 0.7));
      }
      wpos.needsUpdate = true;
      wgeo.computeVertexNormals();
      // 배: 물결 한가운데에서 기울고 오르내린다
      const ra = ROLL_MAX * Math.pow(clamp01((a - 0.012) / 0.108), 0.8);
      const theta = ra * Math.sin(ph + 0.8);
      const heave = -0.6 * a * Math.sin(ph);
      ship.root.rotation.z = theta;
      ship.root.position.y = top + BASE + heave;
      // 바퀴·스크루가 물을 미는 정도
      const sy = top + BASE + heave;
      const ct = Math.cos(theta);
      const stt = Math.sin(theta);
      const wheelF = (sgn: number): number => {
        const cx = sgn * WHEEL_X * SC;
        const ay = AXLE_Y * SC;
        const wx = x + cx * ct - ay * stt;
        const wy = sy + cx * stt + ay * ct;
        const d = surf(wx, a, ph) - (wy - R_WHEEL * SC * ct);
        return clamp01((d - 0.01) / 0.05);
      };
      cur.fL = wheelF(-1);
      cur.fR = wheelF(1);
      {
        const wx = x - SCREW_Y * SC * stt;
        const wy = sy + SCREW_Y * SC * ct;
        cur.fS = clamp01((surf(wx, a, ph) - (wy + 0.1 * SC)) / 0.04);
      }
      cur.thrust = st.mode === 0 ? Math.pow(0.5 * ((cur.fL + cur.fR) / 2) + 0.5 * Math.min(cur.fL, cur.fR), 1.6) : cur.fS;
      // 나아가기
      if (st.running) {
        st.tripT += dt;
        st.prog += dt * RATE * cur.thrust;
        if (st.mode === 0 && Math.min(cur.fL, cur.fR) < 0.6) st.outT += dt;
        if (st.prog >= 1) {
          st.prog = 1;
          finish(true);
        } else if (st.tripT > TRIP_MAX) finish(false);
      }
      // 시범: 외륜 → (끝나면) 스크루
      if (st.demo > 0 && !st.running) {
        st.demoT += dt;
        if (st.demoT > 2.4) {
          st.demoT = 0;
          if (st.demo === 1) {
            st.demo = 2;
            modeSel?.set(1);
            setMode(1);
            st.running = false;
            const keepTip = tip?.textContent ?? '';
            resetTrip();
            if (tip) tip.textContent = keepTip;
            st.running = true;
          } else st.demo = 0;
        }
      }
      ship.root.position.z = z + Z_START - Z_TRAVEL * st.prog;
      // 돌기: 물 밖에 나오면 헛돌아 더 빨리
      const run = st.running ? 1 : 0.25;
      const w0 = ship.wheels[0]!;
      const w1 = ship.wheels[1]!;
      w0.rotation.x -= dt * 5 * run * (cur.fL < 0.3 ? 2.6 : 1);
      w1.rotation.x -= dt * 5 * run * (cur.fR < 0.3 ? 2.6 : 1);
      const spin = ship.screw.getObjectByName('spin');
      if (spin) spin.rotation.z += dt * 14 * run;
      ship.rings[0]!.visible = st.mode === 0 && cur.fL < 0.3 && (st.running || inExp);
      ship.rings[1]!.visible = st.mode === 0 && cur.fR < 0.3 && (st.running || inExp);
      // 부표
      const speed = st.running ? cur.thrust : 0.15;
      for (let i = 0; i < 8; i++) {
        const col = i % 2 === 0 ? -1 : 1;
        const k = Math.floor(i / 2);
        const zz = (((k * 0.55 + buoyZ.v) % 1.6) / 1.6) * (TD * 2 - 0.3) - (TD - 0.15);
        const bx = col * (TW - 0.2 - (k % 2) * 0.1);
        dummy.position.set(x + bx, top + BASE + a * Math.sin(WAVE_K * bx - ph) + 0.01, z + zz);
        dummy.updateMatrix();
        buoys.setMatrixAt(i, dummy.matrix);
      }
      buoyZ.v += dt * 0.5 * speed;
      buoys.instanceMatrix.needsUpdate = true;
      // 창
      if (inExp) {
        mHarbor?.set(st.prog, '');
        if (easy) {
          mL?.set(cur.fL, cur.fL < 0.3 ? X.out : '');
          mR?.set(cur.fR, cur.fR < 0.3 ? X.out : '');
          mS?.set(cur.fS, '');
        }
        if (goBtn) goBtn.disabled = st.running;
      }
      dbg.fL = cur.fL;
      dbg.fR = cur.fR;
      dbg.fS = cur.fS;
      dbg.prog = st.prog;
    },
    dispose() {
      exp.exit();
    }
  };
}

const buoyZ = { v: 0 };
const dbg = { fL: 1, fR: 1, fS: 1, prog: 0 };
if (import.meta.env?.DEV && typeof window !== 'undefined') (window as unknown as { __shipDbg?: typeof dbg }).__shipDbg = dbg;
