// car-gear 「변속과 기어비」 — 둥근 받침 위 변속 시험판: 뒤에 기관 쪽 플라이휠과 클러치판(밟으면 떨어진다), 앞에 돌리는 기어와 따라 도는 기어(이 수를 바꾸면 크기가 바뀐다), 따라 도는 기어 앞에 바퀴.
// 값 표 T2-045 ~ T2-051 · R-03(체험용 숫자). 체험(탭 둘): 「기어비 보기」(이 수 슬라이더 둘, 힘·빠르기·동력 막대, 「힘도 빠르기도 크게 해 보기」) ·
//   「단 골라 달리기」(출발 → 오르막 → 빠른 길, 낮은 단/높은 단, 클러치 페달, 기관 회전 계기의 초록 띠).
//   쉬움: 길마다 알맞은 단이 안내 글과 단추 테두리로 보인다. 보통: 계기 띠만 보고 정한다.
//   실패 보기: 높은 단으로 출발(기관이 힘 못 냄) · 높은 단으로 오르막 · 낮은 단으로 빠른 길(기관이 너무 빨리 돎) · 클러치 없이 단 바꾸기 · 힘도 빠르기도 크게.
//   「시범 보기」: 낮은 단으로 출발·오르막, 클러치를 밟고 높은 단으로 바꿔 빠른 길.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, infoInto, light, plinthFor, tag, B_COLOR, ease } from '../common';
import { GEAR, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { type Piece, pc, BOX, cylZ, rodP, gearPieces, bakeMesh, bakeGeo, bakeMat, Marker, ensureBCss, bar, inHost, tabs, levels, btn } from './kit';

const G = GEAR;
const M0 = 0.024; // 이 하나의 크기(기어 반지름 = 이 수 × M0 / 2)
const XN = 0.15; // 따라 도는 기어 자리 x(고정)
const Y0 = 0.62;
const DRV = 0xe0873a;
const DRN = 0x4f8fd8;
const BAND: [number, number] = [0.35, 0.85];
const LEG_V: [number, number][] = [
  [0.12, 0.26],
  [0.26, 0.26],
  [0.36, 0.72]
];
const LOW: [number, number] = [10, 30];
const HIGH: [number, number] = [20, 20];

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
  const rOf = (n: number): number => (n * M0) / 2;

  // ── 움직이지 않는 판과 받침대 ──
  const st: Piece[] = [
    pc(BOX(1.7, 1.0, 0.04), 0x2b2e33, -0.05, 0.55, -0.4),
    pc(BOX(1.7, 0.04, 0.5), 0x3a3d42, -0.05, 0.03, -0.17),
    pc(BOX(0.04, 1.0, 0.04), 0x4a4d52, -0.88, 0.55, -0.38),
    pc(BOX(0.04, 1.0, 0.04), 0x4a4d52, 0.78, 0.55, -0.38),
    // 따라 도는 기어의 굴대(앞 바퀴까지)와 기둥
    rodP([XN, Y0, -0.38], [XN, Y0, 0.24], 0.016, 0x9aa0a8),
    rodP([XN, 0.04, -0.2], [XN, Y0 - 0.02, -0.2], 0.012, 0x4a4d52)
  ];
  g.add(bakeMesh(c, st));

  // ── 돌아가는 것들 ──
  const flyP: Piece[] = [cylZ(0.27, 0.05, 0x505459, 0, 0, 0, 32), cylZ(0.275, 0.02, 0x9aa0a8, 0, 0, 0.02, 32), cylZ(0.05, 0.1, 0xd4a84a, 0, 0, 0, 12), pc(BOX(0.1, 0.04, 0.056), 0xd24a3a, 0.2, 0, 0.0)];
  for (let k = 0; k < 4; k++) flyP.push(pc(BOX(0.5, 0.025, 0.056), 0x7d848c, 0, 0, 0.003, 0, 0, (k * Math.PI) / 4));
  const fly = new THREE.Mesh(bakeGeo(flyP), mat);
  g.add(fly);
  const plate = new THREE.Mesh(bakeGeo([cylZ(0.225, 0.03, 0xd9b13a, 0, 0, 0, 30), cylZ(0.235, 0.012, 0x6b4e1c, 0, 0, 0.012, 30), pc(BOX(0.12, 0.03, 0.036), 0xd24a3a, 0.15, 0, 0), rodP([0, 0, 0.0], [0, 0, 0.2], 0.018, 0x9aa0a8)]), mat);
  g.add(plate);
  const driver = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  const driven = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  g.add(driver, driven);
  const wheel = new THREE.Mesh(
    bakeGeo([
      pc(new THREE.TorusGeometry(0.24, 0.045, 10, 30), 0x1c1c1e),
      cylZ(0.05, 0.09, 0xd4a84a, 0, 0, 0, 10),
      ...[0, 1, 2, 3, 4].map((k) => rodP([0, 0, 0], [Math.cos((k / 5) * Math.PI * 2) * 0.22, Math.sin((k / 5) * Math.PI * 2) * 0.22, 0], 0.016, 0x7d848c, 6)),
      ...[0, 1, 2, 3, 4].map((k) => pc(BOX(0.05, 0.05, 0.05), 0xd24a3a, Math.cos((k / 5) * Math.PI * 2 + 0.6) * 0.15, Math.sin((k / 5) * Math.PI * 2 + 0.6) * 0.15, 0.03))
    ]),
    mat
  );
  wheel.position.set(XN, Y0, 0.17);
  g.add(wheel);
  const marker = new Marker(g, 0xff5a3a);

  // 기어 모양 바꾸기(이 수 → 크기)
  let nd = LOW[0];
  let nn = LOW[1];
  const setTeeth = (a: number, b: number): void => {
    nd = a;
    nn = b;
    driver.geometry.dispose();
    driven.geometry.dispose();
    driver.geometry = bakeGeo(gearPieces(nd, rOf(nd), 0.06, DRV, 0xd4a84a));
    driven.geometry = bakeGeo(gearPieces(nn, rOf(nn), 0.06, DRN, 0xd4a84a));
    xd = XN - (rOf(nd) + rOf(nn));
    driver.position.set(xd, Y0, 0.06);
    driven.position.set(XN, Y0, 0.06);
    fly.position.set(xd, Y0, -0.27);
    plate.position.x = xd;
    plate.position.y = Y0;
    labLayout();
  };
  let xd = 0;

  // ── 이름표(체험 중에만) ──
  const mkLab = (t: string): THREE.Mesh => {
    const m = tag(t, 0.05, B_COLOR);
    m.visible = false;
    g.add(m);
    return m;
  };
  const lbDriver = mkLab(G.labels.drive);
  const lbDriven = mkLab(G.labels.driven);
  const lbFly = mkLab(G.labels.flywheel);
  const lbClutch = mkLab(G.labels.clutch);
  // 이름표 선: 이름표(왼쪽 위에 층층이)에서 그 부품의 테두리까지(기어 크기가 바뀌면 다시 긋는다)
  const leadPos = new Float32Array(4 * 2 * 3);
  const leadGeo = new THREE.BufferGeometry();
  leadGeo.setAttribute('position', new THREE.BufferAttribute(leadPos, 3));
  const leads = new THREE.LineSegments(leadGeo, new THREE.LineBasicMaterial({ color: 0xffd27a }));
  leads.visible = false;
  leads.frustumCulled = false;
  g.add(leads);
  const setLead = (k: number, a: [number, number, number], b: [number, number, number]): void => {
    leadPos.set([...a, ...b], k * 6);
  };
  const labLayout = (): void => {
    const lx = xd - 0.5;
    const rd = rOf(nd);
    lbFly.position.set(lx, Y0 + 0.5, 0.1);
    lbClutch.position.set(lx - 0.04, Y0 + 0.38, 0.1);
    lbDriver.position.set(lx - 0.08, Y0 + 0.26, 0.1);
    lbDriven.position.set(XN + 0.25, 0.2, 0.36);
    // 플라이휠: 뒤쪽 큰 판의 왼쪽 위 테 · 클러치판: 그 앞 판의 왼쪽 테 · 돌리는 기어: 맨 앞 기어의 왼쪽 이
    setLead(0, [lx + 0.12, Y0 + 0.48, 0.1], [xd - 0.19, Y0 + 0.19, -0.25]);
    setLead(1, [lx + 0.1, Y0 + 0.36, 0.1], [xd - 0.215, Y0 + 0.06, -0.12]);
    setLead(2, [lx + 0.08, Y0 + 0.24, 0.1], [xd - rd * 0.75, Y0 + rd * 0.6, 0.1]);
    setLead(3, [XN + 0.2, 0.23, 0.36], [XN + 0.1, Y0 - rOf(nn) * 0.9, 0.09]);
    (leadGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  };
  setTeeth(LOW[0], LOW[1]);
  tags.add(G.title, [x + fx * 0.02, top + 1.78, z + fz * 0.02], { yaw: s.yaw, color: B_COLOR });
  tags.add(G.part, [x + fx * 0.02, top + 1.67, z + fz * 0.02], { yaw: s.yaw, color: B_COLOR });
  light(c, [x + fx * 2.0, 5.4, z + fz * 2.0], [x, top + 0.5, z], { intensity: 170, angle: 0.4 });

  // ── 상태 ──
  let inExp = false;
  let easy = true;
  let tab = 0;
  let gear: 'low' | 'high' = 'low';
  let clutch = false; // 밟음(기관과 떨어짐)
  let plateZ = -0.2;
  let leg = 0;
  let legsDone = 0;
  let run: { t: number; leg: number; gear: 'low' | 'high'; failed: string } | null = null;
  let rpm = 0.05; // 기관 회전(0~1.2)
  let engAng = 0;
  let drvAng = 0;
  let drvW = 0;
  let res: ReturnType<typeof resultLine> | null = null;
  let rpmBar: ReturnType<typeof bar> | null = null;
  let stateLine: HTMLElement | null = null;
  let steps: HTMLElement[] = [];
  let hintEl: HTMLElement | null = null;
  let gearBtns: HTMLButtonElement[] = [];
  let clutchBtn: HTMLButtonElement | null = null;
  let force: ReturnType<typeof bar> | null = null;
  let speed: ReturnType<typeof bar> | null = null;
  let power: ReturnType<typeof bar> | null = null;
  let ratioNote: HTMLElement | null = null;
  let tryT = 0;
  let queue: string[] = [];
  let qWait = 0;
  let demo = false;

  const ratio = (): number => nn / nd;
  const ratioPaint = (): void => {
    const r = ratio();
    force?.set(r / (1 + r), fill(G.x.times, { 값: r.toFixed(2) }));
    speed?.set(1 / (1 + r), fill(G.x.times, { 값: (1 / r).toFixed(2) }));
    power?.set(0.5, G.x.same);
    if (ratioNote) ratioNote.textContent = `${fill(G.ratio.value, { 값: r.toFixed(2) })}${r >= 2.5 ? ' · ' + G.ratio.big : r <= 0.4 ? ' · ' + G.ratio.small : ''}`;
  };
  const shiftPaint = (): void => {
    gearBtns.forEach((b, i) => {
      b.classList.toggle('cb-on', (i === 0) === (gear === 'low'));
      const need = leg === 2 ? 1 : 0;
      b.classList.toggle('cb-hintbtn', easy && legsDone < 3 && i === need && (gear === 'low') !== (i === 0));
    });
    clutchBtn?.classList.toggle('cb-on', clutch);
    if (stateLine) stateLine.textContent = `${G.x.gearNow}: ${gear === 'low' ? G.shift.low : G.shift.high} · ${G.x.clutchState[clutch ? 0 : 1]}`;
    steps.forEach((sp, i) => {
      sp.classList.toggle('done', i < legsDone);
      sp.classList.toggle('on', i === leg && legsDone < 3);
    });
    if (hintEl) hintEl.textContent = easy && legsDone < 3 ? G.x.hints[leg]! : '';
  };
  const resetShift = (): void => {
    run = null;
    leg = 0;
    legsDone = 0;
    gear = 'low';
    clutch = false;
    queue = [];
    demo = false;
    marker.hide();
    setTeeth(...LOW);
    res?.set('', '');
    shiftPaint();
  };
  const doClutch = (on: boolean): void => {
    if (run) return;
    clutch = on;
    shiftPaint();
  };
  const setGear = (gg: 'low' | 'high'): boolean => {
    if (run || gg === gear) return true;
    if (!clutch) {
      res?.set('bad', G.shift.failClutch);
      marker.show(xd + 0.2, Y0, 0.1, 0.12);
      setTimeout(() => marker.hide(), 900);
      return false;
    }
    gear = gg;
    setTeeth(...(gg === 'low' ? LOW : HIGH));
    res?.set('info', `${G.x.gearNow}: ${gg === 'low' ? G.shift.low : G.shift.high}`);
    shiftPaint();
    return true;
  };
  const startRun = (): void => {
    if (run || legsDone >= 3) return;
    clutch = false;
    run = { t: 0, leg, gear, failed: '' };
    res?.set('', '');
    marker.hide();
    shiftPaint();
  };
  const finishLeg = (): void => {
    legsDone = leg + 1;
    if (legsDone >= 3) res?.set('ok', G.shift.success);
    else {
      res?.set('info', G.x.legOk[leg]!);
      leg++;
    }
    run = null;
    shiftPaint();
  };

  // ── 체험 창 ──
  const exp = new Exp({
    title: G.title,
    line: G.line,
    desc: [...G.desc, G.clutchText],
    view: { pos: [x + fx * 2.9, top + 1.25, z + fz * 2.9], target: [x, top + 0.6, z] },
    orbit: [1.2, 4.6],
    build: (_x: ExperienceCtx, p) => {
      ensureBCss();
      inExp = true;
      [lbDriver, lbDriven, lbFly, lbClutch, leads].forEach((m) => (m.visible = true));
      tabs(p, G.x.tabs, (i, host) => {
        tab = i;
        resetShift();
        if (i === 0) renderRatio(p, host);
        else renderShift(p, host);
      });
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('exp'));
      p.body.appendChild(n);
    },
    after: (_x, p) => infoInto(p, STATIONS[G.id], B_COLOR),
    exit: () => {
      inExp = false;
      [lbDriver, lbDriven, lbFly, lbClutch, leads].forEach((m) => (m.visible = false));
      run = null;
      clutch = false;
      demo = false;
      queue = [];
      marker.hide();
      setTeeth(...LOW);
    }
  });

  const renderRatio = (p: ExpPanel, host: HTMLElement): void => {
    host.appendChild(el('p', 'mk-exp-note', G.ratio.how));
    setTeeth(...G.ratio.start);
    inHost(p, host, () => {
      const a = p.slider({
        label: G.ratio.drive,
        min: 8,
        max: 24,
        value: nd,
        format: (v) => `${v}`,
        onInput: (v) => {
          setTeeth(v, nn);
          ratioPaint();
          res?.set('', '');
        }
      });
      const b = p.slider({
        label: G.ratio.driven,
        min: 8,
        max: 30,
        value: nn,
        format: (v) => `${v}`,
        onInput: (v) => {
          setTeeth(nd, v);
          ratioPaint();
          res?.set('', '');
        }
      });
      void a;
      void b;
    });
    ratioNote = el('p', 'cr-count');
    host.appendChild(ratioNote);
    force = bar(host, G.ratio.force);
    speed = bar(host, G.ratio.speed);
    power = bar(host, G.ratio.power);
    res = resultLine(host);
    const row = el('div', 'cr-row');
    btn(row, G.x.tryBoth, () => {
      force?.set(1, '');
      speed?.set(1, '');
      tryT = 1.2;
      res?.set('bad', G.shift.failFree);
    });
    btn(row, UI.reset, () => {
      setTeeth(...G.ratio.start);
      res?.set('', '');
      ratioPaint();
      renderRatioSync();
    });
    host.appendChild(row);
    ratioPaint();
    const renderRatioSync = (): void => {
      host.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((r, i) => {
        r.value = String(i === 0 ? nd : nn);
        r.dispatchEvent(new Event('input'));
      });
    };
  };

  const renderShift = (p: ExpPanel, host: HTMLElement): void => {
    levels(p, host, UI.levels, [G.shift.easy, G.shift.normal], easy, (e) => {
      easy = e;
      resetShift();
    });
    host.appendChild(el('p', 'mk-exp-note', G.shift.how));
    const st = el('div', 'cb-steps');
    steps = G.shift.legs.map((t) => {
      const sp = el('span', '', t);
      st.appendChild(sp);
      return sp;
    });
    host.appendChild(st);
    rpmBar = bar(host, G.x.rpm);
    host.appendChild(el('p', 'mk-exp-note', G.x.bandNote));
    stateLine = el('p', 'cr-count');
    host.appendChild(stateLine);
    hintEl = el('div', 'cb-hint');
    host.appendChild(hintEl);
    const row = el('div', 'cr-row');
    gearBtns = [btn(row, G.shift.low, () => setGear('low')), btn(row, G.shift.high, () => setGear('high'))];
    clutchBtn = btn(row, G.shift.clutch, () => doClutch(!clutch));
    host.appendChild(row);
    res = resultLine(host);
    const r2 = el('div', 'cr-row');
    btn(r2, G.x.run, startRun, true);
    btn(r2, UI.demo, () => {
      resetShift();
      demo = true;
      queue = ['run', 'run', 'clutch', 'high', 'run'];
      qWait = 0.4;
      res?.set('info', G.shift.demo);
    });
    btn(r2, UI.reset, resetShift);
    host.appendChild(r2);
    shiftPaint();
  };

  if (import.meta.env.DEV) {
    const w = window as unknown as { __carB?: Record<string, unknown> };
    (w.__carB ??= {}).gear = { state: () => ({ tab, easy, gear, clutch, leg, legsDone, rpm: +rpm.toFixed(2), nd, nn, running: !!run, kind: res?.kind() }) };
  }
  c.kit.station({ id: G.id, title: G.title, pos: [x + fx * 1.25, z + fz * 1.25], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.7, bubbleY: top + 1.7, verb: UI.look, experience: exp, desc: STATIONS[G.id].desc });

  return {
    update(dt) {
      marker.update(dt);
      // 시범 순서
      if (demo && !run) {
        qWait -= dt;
        if (qWait <= 0) {
          const a = queue.shift();
          if (!a) demo = false;
          else {
            qWait = 0.9;
            if (a === 'run') startRun();
            else if (a === 'clutch') doClutch(true);
            else if (a === 'high') setGear('high');
          }
        }
      }
      // 달리는 중
      let targetRpm = inExp ? (tab === 1 ? 0.12 : 0.3) : 0.12;
      if (run) {
        run.t += dt;
        const [v0, v1] = LEG_V[run.leg]!;
        const sp = v0 + ((v1 - v0) * Math.min(run.t, 3)) / 3;
        const r = run.gear === 'low' ? 3 : 1;
        targetRpm = run.failed === 'low' ? 0.04 : run.failed === 'fast' ? 1.12 : sp * r;
        if (!run.failed && run.t >= 0.9) {
          if (sp * r < BAND[0]) {
            run.failed = 'low';
            res?.set('bad', run.leg === 0 ? G.shift.failHighStart : G.x.failHighHill);
            marker.show(xd, Y0, -0.27, 0.3);
          } else if (sp * r > BAND[1]) {
            run.failed = 'fast';
            res?.set('bad', G.shift.failLowFast);
            marker.show(xd, Y0, -0.27, 0.3);
          }
        }
        if (run.failed && run.t > 2.4) {
          run = null;
          marker.hide();
          shiftPaint();
        } else if (!run.failed && run.t >= 3) finishLeg();
      }
      rpm = ease(rpm, targetRpm, dt, run ? 3 : 2);
      if (inExp && tab === 1) rpmBar?.set(Math.min(1, rpm / 1.2), '', { band: [BAND[0] / 1.2, BAND[1] / 1.2], cls: rpm > BAND[1] + 0.02 ? 'hot' : rpm < BAND[0] - 0.02 && !!run ? 'warn' : '' });
      if (tryT > 0) {
        tryT -= dt;
        if (tryT <= 0) ratioPaint();
      }
      // 클러치판 움직임
      plateZ = ease(plateZ, clutch ? -0.07 : -0.2, dt, 9);
      plate.position.z = plateZ;
      const engW = rpm * 13;
      engAng += engW * dt;
      fly.rotation.z = engAng;
      if (!clutch) {
        drvW = engW;
        drvAng = engAng;
      } else {
        drvW *= Math.exp(-2.2 * dt);
        drvAng += drvW * dt;
      }
      // 클러치가 떨어진 동안 플라이휠은 판과 함께 돌지 않는다(판은 기어와 같이 돈다)
      plate.rotation.z = drvAng;
      driver.rotation.z = drvAng;
      driven.rotation.z = Math.PI + Math.PI / nn - (drvAng * nd) / nn;
      wheel.rotation.z = driven.rotation.z;
    },
    dispose() {
      exp.exit();
      marker.dispose();
    }
  };
}
