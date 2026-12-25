// story-rain 「측우기와 거중기」(주인) — 받침 위 왼쪽: 돌 받침대(측우대) 위 원통 그릇(앞 4분의 1을 잘라 안이 보이게, 실제 크기 깊이 약 31cm·지름 약 15cm) + 고인 물 + 자(푼 눈금판),
// 오른쪽 뒤: 거중기 작은 모형(나무 틀 + 도르래 + 매단 돌, 「작게 그림」 이름표), 오른쪽 앞: 보고서 판.
// 체험(R-05): 비 내리기(체험용 비, 3초) → 비가 그침 → 자 세우기(똑바로/비스듬히) → 물이 닿은 푼 눈금 읽기 → 보고하기.
// 실패: 비가 내리는 동안 재기(N1-156) · 비스듬히 세운 자(더 크게 읽힘) · 틀린 눈금. 시범 보기는 성공으로 끝난다. 글은 data.ts 의 RAIN. 검증 훅 window.__srA.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, type ResultLine, Exp, Board, Marker, el, btn, resultLine, levelRow, infoInto, setHook, rigid, rod, A_COLOR } from '../common';
import { RAIN, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT } from '../../../../../musk/kit/text';
import { frame, frontView, tagAt, box, cyl } from './base';

const T = RAIN.exp;
const L = RAIN.labels;
/** 그릇 자리·크기(실제 크기) */
const VX = -0.42;
const VZ = 0;
const BASE_H = 0.22;
const DEPTH = 0.31;
const RAD = 0.075;
/** 1푼 ≈ 2 mm(체험은 2 mm 로 셈) */
const PUN = 0.002;
const RAIN_T = 3;
/** 자를 비스듬히 세울 때 기울기 */
const SLANT = 0.62;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, RAIN.title, 1.15);
  const g = f.g;
  const M = c.M;
  // ── 정적: 돌 받침대 · 그릇(앞을 잘라 냄) · 거중기 작은 모형 · 보고서 받침 ──
  const st = new THREE.Group();
  g.add(st);
  st.add(box(M.stone, [0.3, BASE_H, 0.3], [VX, BASE_H / 2, VZ]));
  st.add(box(M.stone, [0.34, 0.03, 0.34], [VX, BASE_H - 0.015, VZ]));
  const bronze2 = c.P.get('sr:bronze2', () => new THREE.MeshStandardMaterial({ color: 0x8c6a3a, metalness: 0.85, roughness: 0.38, side: THREE.DoubleSide }));
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(RAD + 0.008, RAD + 0.008, DEPTH, 28, 1, true, Math.PI * 0.25, Math.PI * 1.5), bronze2); // 앞(+z) 4분의 1을 비움
  shell.position.set(VX, BASE_H + DEPTH / 2, VZ);
  st.add(shell);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(RAD + 0.008, RAD + 0.008, 0.01, 28), M.bronze);
  bottom.position.set(VX, BASE_H + 0.005, VZ);
  st.add(bottom);
  for (const y of [0.04, DEPTH / 2, DEPTH - 0.02]) {
    const rg = new THREE.TorusGeometry(RAD + 0.01, 0.005, 6, 28, Math.PI * 1.5);
    rg.rotateZ(Math.PI * 0.75);
    rg.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(rg, M.bronze);
    ring.position.set(VX, BASE_H + y, VZ);
    st.add(ring);
  }
  // 거중기(작게 그림): 나무 틀 + 위 도르래 넷 + 아래 도르래 + 매단 돌
  const CX = 0.45;
  const CZ = -0.22;
  const CH = 0.62;
  for (const dx of [-0.16, 0.16]) {
    st.add(rod([CX + dx, 0, CZ - 0.1], [CX + dx * 0.4, CH, CZ], 0.012, M.wood, 6));
    st.add(rod([CX + dx, 0, CZ + 0.1], [CX + dx * 0.4, CH, CZ], 0.012, M.wood, 6));
  }
  st.add(cyl(M.woodDark, 0.012, 0.2, [CX, CH, CZ], 'x', 6));
  for (const dx of [-0.045, -0.015, 0.015, 0.045]) st.add(cyl(M.woodLight, 0.022, 0.012, [CX + dx, CH - 0.03, CZ], 'x', 14));
  for (const dx of [-0.03, 0.03]) st.add(cyl(M.woodLight, 0.022, 0.012, [CX + dx, CH - 0.3, CZ], 'x', 14));
  for (const dx of [-0.045, -0.015, 0.015, 0.045]) st.add(rod([CX + dx, CH - 0.05, CZ], [CX + dx * 0.7, CH - 0.28, CZ], 0.0025, M.cloth, 4));
  st.add(box(M.stone, [0.12, 0.08, 0.1], [CX, CH - 0.4, CZ]));
  st.add(rod([CX, CH - 0.32, CZ], [CX, CH - 0.36, CZ], 0.003, M.cloth, 4));
  // 보고서 받침
  st.add(box(M.woodDark, [0.3, 0.02, 0.2], [0.42, 0.01, 0.2]));
  rigid([st]);

  // ── 물(높이 바뀜) ──
  const water = new THREE.Mesh(new THREE.CylinderGeometry(RAD, RAD, 1, 28), M.water);
  water.geometry.translate(0, 0.5, 0);
  water.position.set(VX, BASE_H + 0.01, VZ);
  water.scale.y = 0.0001;
  g.add(water);
  // ── 자(나무 막대 + 푼 눈금판) — 그릇 앞 안쪽에 세움. 아래 끝이 바닥, 기울면 아래 끝 기준으로 돌아감 ──
  const ruler = new THREE.Group();
  ruler.position.set(VX + 0.02, BASE_H + 0.01, VZ + 0.03);
  const stick = box(M.woodLight, [0.022, 0.4, 0.006], [0, 0.2, 0]);
  ruler.add(stick);
  const scale = new Board(64, 1024, 0.02, 0.4, (gg, w, h) => {
    gg.fillStyle = '#f3ead6';
    gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#2a2318';
    // 0.4 m = 200 푼 → 1 푼 = h/200
    for (let i = 0; i <= 200; i++) {
      const y = h - (i / 200) * h;
      const len = i % 10 === 0 ? w * 0.85 : i % 5 === 0 ? w * 0.6 : w * 0.35;
      gg.fillRect(0, y - 1, len, i % 10 === 0 ? 3 : 1.5);
      if (i % 10 === 0 && i > 0 && i < 200) {
        gg.font = `800 20px ${FONT}`;
        gg.save();
        gg.translate(w - 6, y - 4);
        gg.rotate(-Math.PI / 2);
        gg.fillText(String(i), 0, 0);
        gg.restore();
      }
    }
  });
  scale.mesh.position.set(0, 0.2, 0.0035);
  ruler.add(scale.mesh);
  ruler.visible = false;
  g.add(ruler);
  // 비(체험용): 작은 물방울 InstancedMesh(한 그리기 호출)
  const N = 70;
  const drops = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.05, 4), M.water, N);
  drops.visible = false;
  const dropY = new Float32Array(N);
  const dropXZ = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    dropY[i] = Math.random();
    dropXZ[i * 2] = VX + (Math.random() - 0.5) * 0.5;
    dropXZ[i * 2 + 1] = VZ + (Math.random() - 0.5) * 0.4;
  }
  g.add(drops);
  // 보고서 판
  let reportPun = -1;
  const report = new Board(512, 320, 0.28, 0.175, (gg, w, h) => {
    gg.fillStyle = '#f3ead6';
    gg.fillRect(0, 0, w, h);
    gg.strokeStyle = '#7a4a2c';
    gg.lineWidth = 8;
    gg.strokeRect(8, 8, w - 16, h - 16);
    gg.fillStyle = '#2a2318';
    gg.textAlign = 'center';
    gg.textBaseline = 'middle';
    gg.font = `900 46px ${FONT}`;
    gg.fillText(L.report, w / 2, 80);
    if (reportPun >= 0) {
      gg.font = `800 38px ${FONT}`;
      const line = fill(T.reportLine, { 푼: reportPun }).replace(/^[^·]*·\s*/, '');
      gg.fillText(line, w / 2, 190);
    }
  });
  report.mesh.position.set(0.42, 0.11, 0.2);
  report.mesh.rotation.x = -0.6;
  g.add(report.mesh);

  // ── 이름표 ──
  tagAt(tags, f, s, L.vessel, [VX, BASE_H + DEPTH + 0.1, VZ]);
  tagAt(tags, f, s, L.water, [VX - 0.2, BASE_H + 0.05, VZ + 0.1]);
  tagAt(tags, f, s, L.ruler, [VX + 0.22, BASE_H + 0.2, VZ + 0.12]);
  tagAt(tags, f, s, L.crane, [CX, CH + 0.12, CZ]);
  tagAt(tags, f, s, L.report, [0.42, 0.32, 0.2]);

  const marker = new Marker(0.06);
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let fast = 1;
  /** 0 처음 · 1 비 내림 · 2 그침 · 3 자 세움 · 4 읽음 · 5 보고함 */
  let phase = 0;
  let rainT = 0;
  let target = 12;
  let slant = false;
  let readVal = -1;
  let ui: { res: ResultLine; act: HTMLElement; choices: HTMLElement } | null = null;
  const say = (k: 'ok' | 'bad' | 'info', t: string): void => ui?.res.set(k, t);
  const depthPun = (): number => Math.round((water.scale.y - 0.0001) / PUN);

  const setRuler = (on: boolean, sl: boolean): void => {
    ruler.visible = on;
    ruler.rotation.set(0, 0, sl ? -SLANT : 0);
  };
  const reset = (): void => {
    demo = false;
    phase = 0;
    rainT = 0;
    slant = false;
    readVal = -1;
    target = 8 + Math.floor(Math.random() * 13);
    water.scale.y = 0.0001;
    drops.visible = false;
    setRuler(false, false);
    reportPun = -1;
    report.redraw();
    marker.hide();
    say('info', T.how);
    paint();
  };
  const startRain = (): void => {
    if (phase === 1) return;
    marker.hide();
    if (phase >= 2) {
      // 다시 내리면 새로 잰다
      water.scale.y = 0.0001;
      setRuler(false, false);
      reportPun = -1;
      report.redraw();
      readVal = -1;
    }
    target = demo ? 14 : 8 + Math.floor(Math.random() * 13);
    phase = 1;
    rainT = 0;
    drops.visible = true;
    say('info', T.raining);
    paint();
  };
  const stand = (sl: boolean): void => {
    marker.hide();
    if (phase === 0) return say('bad', T.needRain);
    if (phase === 1) {
      marker.at(g, [VX, BASE_H + DEPTH + 0.04, VZ + 0.08]);
      return say('bad', T.failEarly);
    }
    slant = sl;
    setRuler(true, sl);
    phase = 3;
    readVal = -1;
    say('info', sl ? T.readAsk : T.stood);
    paint();
  };
  /** 자 눈금으로 읽히는 값(비스듬하면 깊이 / cos 만큼 크게) */
  const shown = (): number => Math.round(depthPun() / (slant ? Math.cos(SLANT) : 1));
  const read = (v: number): void => {
    marker.hide();
    if (phase === 1) {
      marker.at(g, [VX, BASE_H + DEPTH + 0.04, VZ + 0.08]);
      return say('bad', T.failEarly);
    }
    if (phase < 3) return say('bad', phase === 0 ? T.needRain : T.needStand);
    if (slant) {
      marker.at(g, [VX + 0.05, BASE_H + 0.05, VZ + 0.1]);
      return say('bad', T.failSlant);
    }
    if (v !== depthPun()) {
      marker.at(g, [VX + 0.02, BASE_H + 0.01 + depthPun() * PUN, VZ + 0.1]);
      return say('bad', T.failRead);
    }
    readVal = v;
    phase = 4;
    say('info', fill(T.reportLine, { 푼: v }));
    paint();
  };
  const doReport = (): void => {
    marker.hide();
    if (phase === 1) return say('bad', T.failEarly);
    if (phase < 3) return say('bad', phase === 0 ? T.needRain : T.needStand);
    if (phase < 4) return say('bad', T.needRead);
    reportPun = readVal;
    report.redraw();
    phase = 5;
    say('ok', demo ? T.demoDone : fill(T.ok, { 푼: readVal, mm: readVal * 2 }));
    demo = false;
    paint();
  };
  let readBtns: HTMLButtonElement[] = [];
  const paint = (): void => {
    if (!ui) return;
    // 읽기 고르기(보통: 셋 가운데 하나 / 쉬움: 맞는 값 하나)
    ui.choices.textContent = '';
    readBtns = [];
    if (phase >= 3) {
      const d = slant ? shown() : depthPun();
      const opts = easy ? [d] : [d - 3, d, d + 3].map((v) => Math.max(1, v));
      const rot = d % 3;
      const sh = easy ? opts : [...opts.slice(rot), ...opts.slice(0, rot)];
      const r = el('div', 'sr-row');
      for (const v of sh) readBtns.push(btn(r, fill(T.read, { 푼: v }), () => read(v)));
      ui.choices.appendChild(el('p', 'sr-sec', T.readAsk));
      ui.choices.appendChild(r);
      if (easy && phase === 3) readBtns[0]?.classList.add('sr-blink');
    }
    for (const [i, b] of Array.from(ui.act.querySelectorAll('button')).entries()) {
      const want = phase === 0 || phase === 5 ? 0 : phase === 2 ? 1 : phase === 4 ? 3 : -1;
      b.classList.toggle('sr-blink', easy && !demo && i === want);
    }
  };

  // 시범: 비 → 그침 → 똑바로 세우기 → 읽기 → 보고
  let demoT = -1;
  let demoStep = 0;
  const startDemo = (): void => {
    reset();
    demo = true;
    say('info', T.demo);
    demoStep = 0;
    demoT = 0.6;
  };
  const demoTick = (): void => {
    if (!demo) return;
    if (demoStep === 0) {
      startRain();
      demo = true;
      demoStep = 1;
      demoT = RAIN_T + 0.8;
    } else if (demoStep === 1) {
      stand(false);
      demoStep = 2;
      demoT = 1.2;
    } else if (demoStep === 2) {
      read(depthPun());
      demoStep = 3;
      demoT = 1.0;
    } else {
      doReport();
      demoT = -1;
    }
  };

  const view = frontView(f, 1.9, 0.85, 0.42, 0, -0.1);
  const exp = new Exp({
    title: RAIN.title,
    line: RAIN.line,
    desc: RAIN.desc,
    view,
    orbit: [0.7, 4],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        slantBtn.style.display = e ? 'none' : '';
        paint();
      });
      const res = resultLine(p.body);
      const act = el('div', 'sr-col');
      btn(act, T.rain, () => !demo && startRain(), true);
      btn(act, `${T.stand} · ${T.straight}`, () => !demo && stand(false));
      const slantBtn = btn(act, `${T.stand} · ${T.slant}`, () => !demo && stand(true));
      slantBtn.style.display = 'none';
      const choices = el('div');
      const rep = el('div', 'sr-col');
      btn(rep, T.report, () => !demo && doReport(), true);
      p.body.append(act, choices, rep);
      // 보고 단추도 반짝임 대상에 넣기 위해 act 에 옮겨 둔다(차례: 비·똑바로·비스듬히·보고)
      act.appendChild(rep.firstChild!);
      const r = el('div', 'sr-row');
      btn(r, UI.demo, startDemo);
      btn(r, UI.reset, reset);
      p.body.appendChild(r);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', UI.expRain);
      p.body.appendChild(n);
      ui = { res, act, choices };
      reset();
      setHook('__srA', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[RAIN.id], A_COLOR),
    exit: () => {
      reset();
      ui = null;
      setHook('__srA', null);
      water.scale.y = 0.04;
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    rain: () => startRain(),
    stand: (sl = false) => stand(sl),
    read: (v?: number) => read(v ?? depthPun()),
    report: () => doReport(),
    demo: () => startDemo(),
    depth: () => depthPun(),
    state: () => ({ id: RAIN.id, easy, demo, phase, slant, depth: depthPun(), target, readVal, reportPun, marker: marker.mesh.visible, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '' })
  };
  c.kit.station({ id: RAIN.id, title: RAIN.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: RAIN.desc });
  // 체험 밖 모습: 물이 조금 고여 있음
  water.scale.y = 0.04;

  const mtx = new THREE.Matrix4();
  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      marker.update(t);
      if (phase === 1) {
        rainT += dt;
        const k = Math.min(1, rainT / RAIN_T);
        water.scale.y = 0.0001 + target * PUN * k;
        if (k >= 1) {
          phase = 2;
          drops.visible = false;
          say('info', T.stopped);
          paint();
        }
      }
      if (drops.visible) {
        for (let i = 0; i < N; i++) {
          dropY[i] = (dropY[i]! + dt * 2.4) % 1;
          mtx.makeTranslation(dropXZ[i * 2]!, 1.05 - dropY[i]! * 0.9, dropXZ[i * 2 + 1]!);
          drops.setMatrixAt(i, mtx);
        }
        drops.instanceMatrix.needsUpdate = true;
      }
      if (demoT >= 0) {
        demoT -= dt;
        if (demoT < 0) demoTick();
      }
    },
    dispose() {
      setHook('__srA', null);
    }
  };
}
