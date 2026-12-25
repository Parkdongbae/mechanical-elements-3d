// car-benz 「벤츠의 세 바퀴 차와 먼 길」 — 네모 받침 위 세 바퀴 차 모형(뒤에 실린 기관·위에 눕힌 플라이휠·물 식힘통·벨트와 사슬·손잡이 조향).
// 값 표 T2-022 ~ T2-037. 체험(탭 둘): 「부품 짝 맞추기」(점화 플러그·물 식힘통·차동 장치·철사 바퀴살·앞바퀴), 「먼 길 달리기」(물통의 물을 정하고 달린다 — 물이 모자라면 끓는다).
//   쉬움: 짝 맞추기에서 고른 부품이 깜박이고, 달리기는 목표가 짧다(포르츠하임까지). 보통: 깜박임 없음, 목표는 돌아오는 길까지.
//   실패 보기: 차동 장치↔불꽃 맞바꾸기(까닭 글), 그 밖 틀린 짝(까닭 글), 물이 모자라 기관이 끓음(까닭 글).
//   「시범 보기」: 물을 알맞게 채워 달린다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, infoInto, light, plinthFor, tagSheet, B_COLOR } from '../common';
import { BENZ, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Piece, pc, BOX, CYL, BALL, cylX, cylZ, rodP, spokeWheel, bakeMesh, bakeGeo, bakeMat, Marker, ensureBCss, bar, inHost, tabs, levels, btn, pairGame } from './kit';

const B = BENZ;
const STEEL = 0x8c9299;
const DARK = 0x33363b;
const WOODC = 0x8a5a32;
const BRASS = 0xd4a84a;
const BLACK = 0x1c1c1e;
const RED = 0xc4553a;
const COPPER = 0xc87a45;

/** 마커 자리(지역 좌표) — 짝 맞추기 번호 순서: 점화 플러그, 물 식힘통, 차동 장치, 철사 바퀴살, 앞바퀴 */
const SPOT: [number, number, number][] = [
  [-0.58, 0.6, 0],
  [-0.72, 0.62, 0],
  [-0.12, 0.26, 0],
  [-0.55, 0.3, 0.4],
  [0.72, 0.2, 0]
];
const SPOT_R = [0.1, 0.16, 0.13, 0.3, 0.24];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top + 0.004, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const mat = bakeMat(c);

  // ── 움직이지 않는 몸 ──
  const st: Piece[] = [];
  // 뼈대: 긴 막대 둘 + 가로대
  for (const zz of [-0.16, 0.16]) st.push(rodP([-0.62, 0.4, zz], [0.62, 0.4, zz], 0.022, DARK));
  for (const xx of [-0.55, 0.22, 0.62]) st.push(rodP([xx, 0.4, -0.16], [xx, 0.4, 0.16], 0.018, DARK));
  // 뒤 굴대(바퀴는 따로 돈다)
  st.push(rodP([-0.55, 0.3, -0.34], [-0.55, 0.3, 0.34], 0.016, STEEL));
  for (const zz of [-0.28, 0.28]) st.push(rodP([-0.55, 0.3, zz * 0.6], [-0.55, 0.4, zz * 0.6], 0.014, DARK));
  // 좌석과 등받이
  st.push(pc(BOX(0.42, 0.06, 0.5), WOODC, 0.14, 0.5, 0));
  st.push(pc(BOX(0.05, 0.26, 0.5), WOODC, -0.1, 0.65, 0));
  for (const zz of [-0.2, 0.2]) st.push(rodP([0.14, 0.4, zz], [0.14, 0.5, zz], 0.014, DARK));
  // 기관: 눕힌 실린더 + 머리 + 크랭크 상자 + 점화 플러그
  st.push(cylX(0.058, 0.32, 0x4a4d52, -0.5, 0.52, 0, 16));
  st.push(pc(BALL(0.064, 12), 0x3a3d42, -0.67, 0.52, 0));
  st.push(pc(BOX(0.22, 0.14, 0.22), 0x4a4d52, -0.34, 0.5, 0));
  st.push(rodP([-0.6, 0.57, 0], [-0.6, 0.65, 0], 0.012, BRASS, 6));
  st.push(pc(BALL(0.02, 8), BRASS, -0.6, 0.66, 0));
  st.push(rodP([-0.6, 0.66, 0], [-0.7, 0.72, 0.1], 0.005, BLACK, 4));
  // 물 식힘통으로 가는 관 둘
  st.push(rodP([-0.72, 0.52, 0], [-0.67, 0.52, 0], 0.012, COPPER));
  st.push(rodP([-0.72, 0.5, 0], [-0.72, 0.62, 0], 0.012, COPPER));
  // 벨트: 기관 쪽 바퀴 → 가운데 굴대 바퀴(앞쪽 가장자리 둘)
  const P1: [number, number] = [-0.28, 0.46];
  const P2: [number, number] = [-0.12, 0.26];
  const dx = P2[0] - P1[0];
  const dy = P2[1] - P1[1];
  const dl = Math.hypot(dx, dy);
  const nx = dy / dl;
  const ny = -dx / dl;
  const rp = 0.06;
  const zb = 0.14;
  st.push(cylZ(rp, 0.04, STEEL, P1[0], P1[1], zb, 20), cylZ(rp, 0.04, STEEL, P2[0], P2[1], zb, 20));
  for (const k of [-1, 1]) st.push(rodP([P1[0] + nx * rp * k, P1[1] + ny * rp * k, zb], [P2[0] + nx * rp * k, P2[1] + ny * rp * k, zb], 0.009, BLACK, 4));
  // 가운데 굴대와 차동 장치(황동 공), 굴대 끝 톱니바퀴와 사슬
  st.push(rodP([P2[0], P2[1], -0.24], [P2[0], P2[1], 0.24], 0.016, STEEL));
  st.push(pc(BALL(0.075, 14), BRASS, P2[0], P2[1], 0));
  for (const zz of [-0.22, 0.22]) {
    st.push(cylZ(0.05, 0.03, STEEL, P2[0], P2[1], zz, 16));
    st.push(rodP([P2[0], P2[1] + 0.05, zz], [-0.55, 0.39, zz], 0.007, BLACK, 4));
    st.push(rodP([P2[0], P2[1] - 0.05, zz], [-0.55, 0.21, zz], 0.007, BLACK, 4));
  }
  // 앞 굴대 받침
  st.push(rodP([0.62, 0.4, 0], [0.7, 0.34, 0], 0.02, DARK));
  const body = bakeMesh(c, st);
  g.add(body);

  // ── 물 식힘통: 유리 통 + 안의 물(높이가 줄어든다) ──
  const tank = new THREE.Mesh(CYL(0.082, 0.3, 20), c.M.glass);
  tank.position.set(-0.72, 0.64, 0);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x4f9bd8, roughness: 0.2, transparent: true, opacity: 0.85 });
  const water = new THREE.Mesh(CYL(0.07, 0.26, 20), waterMat);
  water.geometry.translate(0, 0.13, 0);
  water.position.set(-0.72, 0.51, 0);
  const cap = new THREE.Mesh(CYL(0.09, 0.02, 20), new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.7, roughness: 0.4 }));
  cap.position.set(-0.72, 0.8, 0);
  g.add(tank, water, cap);
  // 기관이 뜨거울 때 붉게 비치는 빛
  const heatMat = new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: 0, depthWrite: false });
  const heat = new THREE.Mesh(BALL(1, 14), heatMat);
  heat.scale.set(0.34, 0.16, 0.16);
  heat.position.set(-0.5, 0.52, 0);
  g.add(heat);

  // ── 도는 것들 ──
  // 눕힌 플라이휠(위에서 보면 크게 도는 쇠바퀴)
  const flyPieces: Piece[] = [pc(CYL(0.2, 0.025, 30), 0x505459), pc(CYL(0.205, 0.012, 30), STEEL, 0, 0.012, 0), pc(CYL(0.035, 0.07, 12), BRASS, 0, 0.02, 0)];
  for (let k = 0; k < 4; k++) flyPieces.push(pc(BOX(0.36, 0.02, 0.025), STEEL, 0, 0.016, 0, 0, (k * Math.PI) / 4, 0));
  flyPieces.push(pc(BOX(0.07, 0.03, 0.03), RED, 0.15, 0.026, 0));
  const fly = new THREE.Mesh(bakeGeo(flyPieces), mat);
  fly.position.set(-0.4, 0.62, 0);
  g.add(fly);
  // 뒷바퀴 둘(굴대 z). 안쪽 톱니바퀴도 함께 돈다
  const rear: Piece[] = [];
  for (const zz of [-0.4, 0.4]) {
    for (const p of spokeWheel(0.3, 0.05, STEEL, BLACK, BRASS, 14)) {
      p.at.premultiply(new THREE.Matrix4().makeTranslation(0, 0, zz));
      rear.push(p);
    }
  }
  for (const zz of [-0.22, 0.22]) rear.push(cylZ(0.09, 0.03, STEEL, 0, 0, zz, 16));
  const rearMesh = new THREE.Mesh(bakeGeo(rear), mat);
  rearMesh.position.set(-0.55, 0.3, 0);
  g.add(rearMesh);
  // 앞바퀴 하나 + 앞 받침대와 손잡이(함께 살짝 꺾인다)
  const steer = new THREE.Group();
  steer.position.set(0.72, 0, 0);
  g.add(steer);
  const fw = new THREE.Mesh(bakeGeo(spokeWheel(0.2, 0.045, STEEL, BLACK, BRASS, 12)), mat);
  fw.position.set(0, 0.2, 0);
  steer.add(fw);
  const fk: Piece[] = [];
  for (const zz of [-0.06, 0.06]) fk.push(rodP([0, 0.2, zz], [-0.06, 0.46, zz], 0.014, DARK));
  fk.push(rodP([-0.06, 0.46, -0.06], [-0.06, 0.46, 0.06], 0.014, DARK));
  fk.push(rodP([-0.06, 0.46, 0], [-0.2, 0.8, 0], 0.016, DARK));
  fk.push(rodP([-0.2, 0.8, -0.1], [-0.2, 0.8, 0.1], 0.02, WOODC));
  fk.push(pc(BALL(0.03, 8), WOODC, -0.2, 0.8, 0.1), pc(BALL(0.03, 8), WOODC, -0.2, 0.8, -0.1));
  steer.add(new THREE.Mesh(bakeGeo(fk), mat));
  // 김
  const NS = 36;
  const spos = new Float32Array(NS * 3);
  const sage = new Float32Array(NS);
  for (let i = 0; i < NS; i++) sage[i] = i / NS;
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const steam = new THREE.Points(sgeo, new THREE.PointsMaterial({ color: 0xf4f4f4, size: 0.05, transparent: true, opacity: 0.55, depthWrite: false }));
  steam.frustumCulled = false;
  g.add(steam);

  // ── 이름표·표시 ──
  const marker = new Marker(g);
  const lab = B.labels;
  const labPos: [string, [number, number, number], [number, number, number]][] = [
    [lab.cool, [-1.0, 1.16, 0.05], [-0.74, 0.8, 0]],
    [lab.plug, [-0.72, 0.96, 0.05], [-0.6, 0.66, 0]],
    [lab.engine, [-0.18, 1.12, 0.05], [-0.4, 0.55, 0]],
    [lab.seat, [0.28, 0.98, 0.05], [0.18, 0.54, 0.1]],
    [lab.front, [0.98, 0.5, 0.3], [0.78, 0.28, 0.06]],
    [lab.rear, [-1.05, 0.48, 0.6], [-0.7, 0.44, 0.42]],
    [lab.diff, [0.0, 0.1, 0.62], [-0.12, 0.2, 0.08]]
  ];
  const labels = tagSheet(
    labPos.map(([t, p]) => ({ text: t, pos: p, color: B_COLOR })),
    0.04
  );
  const lead = bakeMesh(
    c,
    labPos.map(([, p, q]) => rodP(p, q, 0.004, 0xffd27a, 4)),
    0,
    0.6
  );
  labels.visible = false;
  lead.visible = false;
  g.add(labels, lead);
  const fwd = (v: number): [number, number, number] => [x + fx * v, top + 1.45, z + fz * v];
  tags.add(B.title, fwd(0.02), { yaw: s.yaw, color: B_COLOR });
  tags.add(B.part, [x + fx * 0.02, top + 1.34, z + fz * 0.02], { yaw: s.yaw, color: B_COLOR });
  light(c, [x + fx * 2.2, 5.4, z + fz * 2.2], [x, top + 0.4, z], { intensity: 170, angle: 0.4 });

  // ── 상태 ──
  let inExp = false;
  let easy = true;
  let tab = 0;
  let namesOn = true;
  let waterPct = 60;
  let runOn = false;
  let demo = false;
  let prog = 0;
  let temp = 0.4;
  let wNow = 60;
  let matched = 0;
  let ang = 0;
  let angF = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let tempBar: ReturnType<typeof bar> | null = null;
  let progBar: ReturnType<typeof bar> | null = null;
  let steamT = 0;

  const showNames = (on: boolean): void => {
    namesOn = on;
    labels.visible = on && inExp;
    lead.visible = on && inExp;
  };
  const dur = (): number => (easy ? 7 : 14);
  const need = (): number => (easy ? 45 : 85);
  const paintRun = (): void => {
    if (!inExp || tab !== 1) return;
    tempBar?.set(temp, '', { cls: temp > 0.8 ? 'hot' : temp > 0.6 ? 'warn' : '' });
    const going = easy || prog < 0.5;
    progBar?.set(prog, runOn || prog > 0 ? (going ? B.x.there : B.x.back) : '', { goal: easy ? undefined : 0.5 });
  };
  const stopRun = (): void => {
    runOn = false;
    demo = false;
  };
  const resetRun = (): void => {
    stopRun();
    prog = 0;
    temp = 0.4;
    wNow = waterPct;
    res?.set('', '');
    paintRun();
  };

  // ── 체험 창 ──
  const exp = new Exp({
    title: B.title,
    line: B.line,
    desc: B.desc,
    view: { pos: [x + fx * 3.0, top + 1.3, z + fz * 3.0], target: [x, top + 0.4, z] },
    orbit: [1.2, 4.4],
    build: (_x: ExperienceCtx, p) => {
      ensureBCss();
      inExp = true;
      showNames(namesOn);
      const lb = btn(p.body, namesOn ? B.x.labelsOff : B.x.labelsOn, () => {
        showNames(!namesOn);
        lb.textContent = namesOn ? B.x.labelsOff : B.x.labelsOn;
      });
      tabs(p, B.x.tabs, (i, host) => {
        tab = i;
        marker.hide();
        stopRun();
        levels(p, host, UI.levels, i === 0 ? [B.match.easy, B.match.normal] : [B.water.easy, B.water.normal], easy, (e) => {
          easy = e;
          if (tab === 0) {
            matchReset();
          } else resetRun();
        });
        if (i === 0) renderMatch(host);
        else renderRun(p, host);
      });
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('exp'));
      p.body.appendChild(n);
    },
    after: (_x, p) => infoInto(p, STATIONS[B.id], B_COLOR),
    exit: () => {
      inExp = false;
      stopRun();
      marker.hide();
      labels.visible = false;
      lead.visible = false;
      waterMat.opacity = 0.85;
    }
  });

  // ── 짝 맞추기 ──
  let matchGame: ReturnType<typeof pairGame> | null = null;
  const matchReset = (): void => {
    matched = 0;
    matchGame?.reset();
    res?.set('', '');
  };
  const renderMatch = (host: HTMLElement): void => {
    host.appendChild(el('p', 'mk-exp-note', B.match.how));
    res = resultLine(host);
    matchGame = pairGame(host, {
      parts: B.match.parts,
      jobs: B.match.jobs,
      answer: [0, 1, 2, 3, 4],
      order: [2, 0, 4, 1, 3],
      why: (pa, jo) => ((pa === 0 && jo === 2) || (pa === 2 && jo === 0) ? B.match.failDiffSpark : B.match.failOther),
      onSelect: (pa) => {
        if (pa !== null && easy) marker.show(...SPOT[pa]!, SPOT_R[pa]!);
        else marker.hide();
      },
      onResult: (k, t) => res?.set(k, t),
      allDone: () => {
        matched = 5;
        marker.hide();
        res?.set('ok', B.match.success);
      }
    });
    matched = 0;
  };

  // ── 먼 길 달리기 ──
  const startRun = (isDemo: boolean): void => {
    prog = 0;
    temp = 0.4;
    wNow = isDemo ? 100 : waterPct;
    demo = isDemo;
    runOn = true;
    res?.set(isDemo ? 'info' : '', isDemo ? B.water.demo : '');
  };
  const renderRun = (p: ExpPanel, host: HTMLElement): void => {
    host.appendChild(el('p', 'mk-exp-note', B.water.how));
    host.appendChild(el('p', 'cr-count', easy ? B.x.goalShort : B.x.goalLong));
    inHost(p, host, () => {
      p.slider({
        label: B.water.amount,
        min: 0,
        max: 100,
        step: 5,
        value: waterPct,
        format: (v) => `${v} %`,
        onInput: (v) => {
          waterPct = v;
          if (!runOn) {
            wNow = v;
            prog = 0;
            temp = 0.4;
            res?.set('', '');
            paintRun();
          }
        }
      });
    });
    tempBar = bar(host, B.water.temp);
    progBar = bar(host, B.x.distance);
    res = resultLine(host);
    const row = el('div', 'cr-row');
    btn(row, B.water.run, () => startRun(false), true);
    btn(row, UI.demo, () => startRun(true));
    btn(row, UI.reset, () => resetRun());
    host.appendChild(row);
    wNow = waterPct;
    paintRun();
  };

  if (import.meta.env.DEV) {
    const w = window as unknown as { __carB?: Record<string, unknown> };
    (w.__carB ??= {}).benz = { state: () => ({ tab, easy, waterPct, wNow, prog, temp, runOn, matched, kind: res?.kind() }) };
  }
  c.kit.station({ id: B.id, title: B.title, pos: [x + fx * 1.3, z + fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.8, bubbleY: top + 1.7, verb: UI.look, experience: exp, desc: B.desc });

  return {
    update(dt, t) {
      marker.update(dt);
      const run = runOn && inExp;
      const wSpin = run ? 5 : 0.35;
      ang += wSpin * dt;
      angF += (run ? 8 : 1.2) * dt;
      rearMesh.rotation.z = -ang;
      fw.rotation.z = -ang * 1.45;
      fly.rotation.y = angF;
      steer.rotation.y = run ? Math.sin(t * 1.6) * 0.16 : 0;
      if (run) {
        prog += dt / dur();
        const use = need() * (dt / dur());
        wNow = Math.max(0, wNow - use);
        if (wNow <= 0) temp = Math.min(1.02, temp + dt * 0.22);
        else temp = 0.4 + 0.1 * (1 - wNow / 100) + (easy ? 0 : 0.05) * (prog > 0.3 ? 1 : 0);
        if (temp >= 1) {
          stopRun();
          res?.set('bad', B.water.fail);
        } else if (prog >= 1) {
          prog = 1;
          const wasDemo = demo;
          stopRun();
          res?.set('ok', easy && !wasDemo ? `${B.water.success}. ${B.x.arrive}` : `${B.water.success}. ${B.map.line}`);
        }
        paintRun();
      } else if (inExp && tab === 1) paintRun();
      // 물 높이·붉은 빛·김
      const wl = Math.max(0.02, (inExp && tab === 1 ? wNow : 60) / 100);
      water.scale.y = wl;
      heatMat.opacity = temp > 0.62 && inExp ? Math.min(0.55, (temp - 0.62) * 1.5) : 0;
      steamT += dt;
      const hot = run && wNow > 0;
      const attr = sgeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < NS; i++) {
        sage[i] = (sage[i]! + dt * (hot ? 0.55 : 0.18)) % 1;
        const a = sage[i]!;
        const sw = Math.sin(i * 12.9898 + steamT * 1.3) * 0.06 * a;
        attr.setXYZ(i, -0.72 + sw, 0.82 + a * 0.45, Math.cos(i * 7.7 + steamT) * 0.05 * a);
      }
      attr.needsUpdate = true;
      (steam.material as THREE.PointsMaterial).opacity = hot ? 0.6 : run ? 0.15 : 0.12;
    },
    dispose() {
      exp.exit();
      marker.dispose();
    }
  };
}

