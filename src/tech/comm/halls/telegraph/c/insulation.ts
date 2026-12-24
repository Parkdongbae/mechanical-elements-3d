// telegraph-cable-insulation 물속에서 새지 않는 선 — 해저 케이블 단면 분해 보기(구리선 → 구타페르카 → 삼베 → 쇠줄)와
// 「물속에서 시험하기」(고무 ↔ 구타페르카, 시간이 갈수록 새는 전기). 기둥 발명품의 「왜 · 누가 · 어떻게 만들었나」를 맡는다.
// 모형의 굵기는 실제가 아니다(data.ts C.insulation.sizeNote). 새는 정도·시간은 원리를 보이는 그림(C.insulation.exp.model).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Ctx, C_COLOR, CURRENT, deskPlinth, addStatic, addStation, Exp, light, ease, clamp01, lerp } from '../common';
import { C } from '../data';
import { sixCard } from '../../../../shared/sixCard';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { noteEl, note3d } from '../../../../shared/note';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import type { ExperienceCtx } from '../../../../../musk/types';
import { CT } from './text';
import { tubeGeo, mergeColored, seaMats, sstep, dotTexture, type SeaMats } from './util';

const I = C.insulation;
const X0 = 14.6;
const Z0 = -6.5;
const TOP = 0.85; // 책상 윗면
const S = 0.64; // 모형 크기(실제 굵기가 아니에요)
const AX = 0.34; // 케이블 축 높이(책상 위)

/** 가운데 심(꼰 구리 가닥): 길이 L, 가닥 7 */
function coreGeo(L: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const r = 0.0165;
  const c = new THREE.CylinderGeometry(r, r, L, 8, 1);
  c.rotateZ(Math.PI / 2);
  parts.push(c.toNonIndexed());
  const turns = 5;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    const n = 60;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const a = a0 + t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3((t - 0.5) * L, Math.cos(a) * r * 2, Math.sin(a) * r * 2));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, r, 6, false).toNonIndexed());
  }
  return mergeGeometries(parts, false)!;
}

/** 쇠줄 갑옷: 둘레에 가는 쇠줄 18 가닥 + 안쪽 받침 통 */
function ironGeo(L: number, ri: number, ro: number): { wires: THREE.BufferGeometry; base: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const n = 18;
  const R = (ri + ro) / 2 + 0.004;
  const wr = (ro - ri) / 2 - 0.002;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    const m = 8;
    for (let k = 0; k <= m; k++) {
      const t = k / m;
      const a = a0 + t * 0.4 * Math.PI * 2;
      pts.push(new THREE.Vector3((t - 0.5) * L, Math.cos(a) * R, Math.sin(a) * R));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, wr, 6, false).toNonIndexed());
  }
  return { wires: mergeGeometries(parts, false)!, base: tubeGeo(ri - 0.002, ri + 0.012, L, 24) };
}

interface Rig {
  kind: 'rubber' | 'gutta';
  z: number;
  group: THREE.Group;
  cur: THREE.Points;
  leak: THREE.Points;
  needle: THREE.Mesh;
  needleV: number;
  curU: Float32Array;
  curR: Float32Array;
  lkTh: Float32Array;
  lkPh: Float32Array;
  lkV: Float32Array;
  lkR: Float32Array;
  wall: THREE.Mesh;
}

export function buildInsulation(c: Ctx): { stations: number; update(dt: number, t: number): void } {
  const k = c.kit;
  const M = c.M;
  const SM: SeaMats = seaMats(c);

  // ── 책상(나무 진열대) + 받침대 + 조명 ──
  deskPlinth(c, X0, Z0, 1.5, 0.62, TOP, 0, true);
  for (const sx of [-1, 1]) addStatic(c, new THREE.BoxGeometry(0.1, 0.3, 0.24), M.woodDark, X0 + sx * 1.3, TOP + 0.15, Z0);
  light(c, [X0 - 0.5, 4.4, Z0 + 2.4], [X0, 1.1, Z0], { intensity: 180, angle: 0.5, lens: 'warm', color: 0xfff0d8 });

  const root = new THREE.Group();
  root.name = 'telegraph:cableInsulation';
  root.position.set(X0, TOP, Z0);
  k.root.add(root);

  // ═════════ 모형 1: 케이블 단면 ═════════
  const cab = new THREE.Group();
  cab.position.y = AX;
  cab.scale.setScalar(S / 0.64 * 0.9);
  root.add(cab);
  const core = new THREE.Mesh(coreGeo(3.0), SM.coreVC);
  core.name = 'cable:core';
  const gutta = new THREE.Mesh(
    mergeColored([
      { geo: tubeGeo(0.052, 0.068, 0.8), color: 0x7a4f2e },
      { geo: tubeGeo(0.068, 0.084, 0.8), color: 0x5a3a22 },
      { geo: tubeGeo(0.084, 0.1, 0.8), color: 0x6c4527 }
    ]),
    SM.guttaVC
  );
  gutta.name = 'cable:gutta';
  const hempParts: THREE.BufferGeometry[] = [tubeGeo(0.1, 0.132, 0.6, 24)];
  for (let i = 0; i < 6; i++) {
    const t = new THREE.TorusGeometry(0.134, 0.007, 5, 24);
    t.rotateY(Math.PI / 2);
    t.translate(-0.25 + i * 0.1, 0, 0);
    hempParts.push(t);
  }
  const hemp = new THREE.Mesh(mergeGeometries(hempParts.map((g) => (g.index ? g.toNonIndexed() : g)), false)!, SM.hempTar);
  hemp.name = 'cable:hemp';
  const ig = ironGeo(0.4, 0.132, 0.172);
  const iron = new THREE.Group();
  iron.name = 'cable:iron';
  iron.add(new THREE.Mesh(ig.wires, SM.ironWire), new THREE.Mesh(ig.base, SM.hempTar));
  for (const g of [core.geometry, gutta.geometry, hemp.geometry, ig.wires, ig.base]) g.scale(1, 1.55, 1.55); // 굵기는 실제가 아니에요(크게 키움)
  cab.add(core, gutta, hemp, iron);
  root.updateMatrixWorld(true); // 분해 보기 이름표 자리를 바르게 잡도록 부모 행렬을 먼저 맞춘다
  const ex = new Explode(
    [
      { obj: core, label: I.labels.core, labelOffset: [0.42, -0.1, 0.34] },
      { obj: gutta, dir: [-1, 0, 0], dist: 0.95, label: I.labels.gutta, labelOffset: [0, 0.34, 0] },
      { obj: hemp, label: I.labels.hemp, labelOffset: [0, 0.38, 0] },
      { obj: iron, dir: [1, 0, 0], dist: 0.95, label: I.labels.iron, labelOffset: [0, 0.34, 0] }
    ],
    { bright: c.bright, color: C_COLOR, labelH: 0.085 }
  );
  cab.add(ex.labels);
  const sizeTag = note3d(I.sizeNote, c.bright, 0.08);
  sizeTag.position.set(-0.85, 0.2, 0.52);
  sizeTag.rotation.x = -0.5;
  root.add(sizeTag);

  // ═════════ 모형 2: 물속 시험 ═════════
  const tank = new THREE.Group();
  tank.visible = false;
  tank.position.y = 0;
  root.add(tank);
  const glassBox = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.52, 0.98), SM.glass);
  glassBox.position.y = 0.27;
  const waterBox = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.4, 0.94), SM.water);
  waterBox.position.y = 0.23;
  tank.add(waterBox, glassBox);
  const simpleTag = note3d('simple', c.bright, 0.075);
  simpleTag.position.set(0.6, 0.1, 0.78);
  simpleTag.rotation.x = -0.6;
  tank.add(simpleTag);
  const NC = 34;
  const NL = 70;
  const lenC = 2.9;
  const makeRig = (kind: 'rubber' | 'gutta', z: number): Rig => {
    const g = new THREE.Group();
    g.position.z = z;
    const wall = new THREE.Mesh(tubeGeo(0.07, 0.14, lenC, 20), kind === 'rubber' ? SM.rubberWall : SM.guttaWall);
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, lenC, 10), SM.coreVC);
    cr.rotation.z = Math.PI / 2;
    wall.position.y = cr.position.y = 0.23;
    g.add(cr, wall);
    // 보내는 전지(황동 상자)와 받는 전류계(둥근 판 + 바늘)
    const bat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), M.brass);
    bat.position.set(-1.62, 0.1, 0);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 28), M.white);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(1.62, 0.3, 0.02);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.2, 8), M.woodDark);
    post.position.set(1.62, 0.1, 0);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.014), M.ink);
    needle.geometry.translate(0, 0.07, 0);
    needle.position.set(1.62, 0.3, 0.06);
    g.add(bat, dial, post, needle);
    // 점들
    const curGeo = new THREE.BufferGeometry();
    curGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NC * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const leakGeo = new THREE.BufferGeometry();
    leakGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NL * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const bright = c.bright;
    const curM = new THREE.PointsMaterial({ color: CURRENT, size: 0.085, map: dotTexture(), alphaTest: 0.05, transparent: true, depthWrite: false, blending: bright ? THREE.NormalBlending : THREE.AdditiveBlending });
    const leakM = new THREE.PointsMaterial({ color: bright ? 0x0d7fb4 : 0x7fe6ff, size: 0.06, map: dotTexture(), alphaTest: 0.05, transparent: true, depthWrite: false, blending: bright ? THREE.NormalBlending : THREE.AdditiveBlending });
    const cur = new THREE.Points(curGeo, curM);
    const leak = new THREE.Points(leakGeo, leakM);
    cur.frustumCulled = leak.frustumCulled = false;
    cur.renderOrder = leak.renderOrder = 4;
    g.add(cur, leak);
    tank.add(g);
    const rnd = (n: number, s: number): Float32Array => {
      const a = new Float32Array(n);
      let q = s;
      for (let i = 0; i < n; i++) {
        q = (q * 1664525 + 1013904223) >>> 0;
        a[i] = q / 4294967296;
      }
      return a;
    };
    const sd = kind === 'rubber' ? 11 : 29;
    return { kind, z, group: g, cur, leak, needle, needleV: 0, curU: rnd(NC, sd), curR: rnd(NC, sd + 1), lkTh: rnd(NL, sd + 2), lkPh: rnd(NL, sd + 3), lkV: rnd(NL, sd + 4), lkR: rnd(NL, sd + 5), wall };
  };
  const rigs = [makeRig('rubber', -0.25), makeRig('gutta', 0.25)];

  // ═════════ 상태 ═════════
  let mode = 0; // 0 단면 보기, 1 물속 시험
  let level = 0; // 0 쉬움(둘 다), 1 보통(하나)
  let pick: 'rubber' | 'gutta' = 'rubber';
  let timeV = 0; // 0~1 물에 담가 둔 시간
  let flow = 0; // 전류가 흐르는 정도(0~1)
  let flowT = 0; // 보내는 중 남은 시간
  let sentOnce = false;
  let msgEl: HTMLElement | null = null;
  let meterE: { set(k: number, t?: string): void } | null = null;
  let leakMeter: { set(k: number, t?: string): void } | null = null;
  let demoT = -1;
  let t0 = 0;

  const leakOf = (r: Rig): number => (r.kind === 'gutta' ? 0.03 : 0.9 * sstep(0.1, 0.95, timeV));
  const shown = (r: Rig): boolean => (level === 0 ? true : r.kind === pick);
  const layout = (): void => {
    for (const r of rigs) {
      r.group.visible = shown(r);
      r.group.position.z = level === 0 ? r.z : 0;
    }
  };
  layout();

  const showMsg = (txt: string, ok?: boolean): void => {
    if (!msgEl) return;
    msgEl.textContent = txt;
    msgEl.dataset.ok = ok === undefined ? '' : ok ? '1' : '0';
    if (txt) msgEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    msgEl.style.color = ok === undefined ? '' : ok ? '#7fe3a8' : '#ff9a8c';
  };
  const setMode = (m: number): void => {
    mode = m;
    cab.visible = m === 0;
    sizeTag.visible = m === 0;
    tank.visible = m === 1;
    if (m === 0) ex.set(ex.value, false);
  };

  const send = (): void => {
    flowT = 4.2;
    sentOnce = true;
    showMsg(CT.sending);
  };
  const finish = (): void => {
    const rs = rigs.filter(shown);
    const gut = rs.find((r) => r.kind === 'gutta');
    const rub = rs.find((r) => r.kind === 'rubber');
    const rubBad = rub && leakOf(rub) > 0.5;
    if (rubBad && !gut) showMsg(I.exp.fail, false);
    else if (rubBad && gut) showMsg(`${I.exp.fail} ${I.exp.success}.`, true);
    else if (gut && timeV > 0.6) showMsg(`${I.exp.success}.`, true);
    else showMsg(I.exp.fresh);
  };

  const exp = new Exp({
    title: I.title,
    line: I.line,
    desc: [...I.desc],
    note: I.exp.model,
    view: { pos: [X0 + 0.2, 2.15, Z0 + 3.1], target: [X0, TOP + 0.35, Z0] },
    orbit: [1.6, 6],
    build(x: ExperienceCtx, p: ExpPanel) {
      t0 = 0;
      demoT = -1;
      let exSl: { set(k: number): void } = { set: () => undefined };
      const modeSeg = p.choices(CT.insMode, (i) => switchMode(i), 0);
      const switchMode = (i: number): void => {
        setMode(i);
        secA.hidden = i !== 0;
        secB.hidden = i !== 1;
        modeSeg.set(i);
      };
      const wrap = (fn: () => void): HTMLElement => {
        const before = p.body.children.length;
        fn();
        const els = Array.from(p.body.children).slice(before);
        const d = document.createElement('div');
        d.className = 'tg-sec';
        d.append(...els);
        p.body.appendChild(d);
        return d;
      };
      const secA = wrap(() => {
        exSl = explodeSlider(p, ex);
      });
      const secB = wrap(() => {
        p.choices(CT.level, (i) => {
          level = i;
          layout();
          wrapSeg.el.style.display = level === 0 ? 'none' : '';
          resetRun();
        }, level);
        const wrapSeg = p.choices([I.exp.rubber, I.exp.gutta], (i) => {
          pick = i === 0 ? 'rubber' : 'gutta';
          layout();
          resetRun();
        }, pick === 'rubber' ? 0 : 1);
        // hidden 속성은 고르기 칸의 display 에 덮여 안 먹는다 → style 로 숨김(쉬움에서는 두 재료가 나란히 나와 고를 것이 없다)
        wrapSeg.el.style.display = level === 0 ? 'none' : '';
        p.slider({
          label: I.exp.time,
          min: 0,
          max: 100,
          step: 1,
          value: Math.round(timeV * 100),
          ends: I.exp.timeEnds as [string, string],
          format: (v) => `${v}%`,
          onInput: (v) => {
            timeV = v / 100;
            // 시간을 바꾸면 앞서 낸 결과 글은 지운다(보내는 중이면 그대로)
            if (flowT <= 0 && demoT < 0) {
              sentOnce = false;
              showMsg(CT.wait);
            }
          }
        });
        p.button(I.exp.send, () => send(), true);
        p.button(CT.demo, () => {
          level = 0;
          layout();
          timeV = 0;
          demoT = 0;
        });
        meterE = p.meter(I.exp.meter);
        leakMeter = p.meter(CT.leaked);
        const d = document.createElement('div');
        d.className = 'mk-exp-text';
        msgEl = document.createElement('p');
        d.appendChild(msgEl);
        p.body.appendChild(d);
        showMsg(CT.wait);
        p.body.appendChild(noteEl('simple'));
      });
      const resetRun = (): void => {
        flow = 0;
        flowT = 0;
        sentOnce = false;
        showMsg(CT.wait);
      };
      secB.hidden = true;
      setMode(0);
      const six = sixCard(
        p.body,
        { ...I.six, next: I.more.replace('더 보기: ', '') },
        {
          mode: 'tabs',
          color: C_COLOR,
          start: 'why',
          onShow: (kk) => {
            if (kk === 'build') {
              switchMode(0);
              exSl.set(1);
            } else if (ex.value > 0.5) exSl.set(0);
          }
        }
      );
      void six;
      void x;
    },
    update(dt, t) {
      void t;
      tickAll(dt);
    },
    exit() {
      mode = 0;
      level = 0;
      pick = 'rubber';
      timeV = 0;
      flow = 0;
      flowT = 0;
      sentOnce = false;
      demoT = -1;
      msgEl = null;
      meterE = null;
      leakMeter = null;
      ex.set(0, true);
      cab.visible = true;
      sizeTag.visible = true;
      tank.visible = false;
      layout();
      for (const r of rigs) r.needleV = 0;
      applyNeedles();
    }
  });
  addStation(c, { id: I.id, title: I.title, pos: [X0, Z0 + 1.6], exp, reach: 3.6, bubbleY: 2.0 });

  const applyNeedles = (): void => {
    for (const r of rigs) r.needle.rotation.z = lerp(0.95, -0.95, clamp01(r.needleV));
  };

  const cp = new THREE.Vector3();
  const tickAll = (dt: number): void => {
    if (mode === 1) {
      // 시범: 두 재료를 같은 시간 담가 비교한다(시간 막대가 저절로 오른쪽으로)
      if (demoT >= 0) {
        demoT += dt;
        if (demoT < 6) {
          timeV = Math.min(1, demoT / 5);
          flowT = 0;
          flow = ease(flow, 0, dt, 4);
        } else if (demoT < 6.2) {
          send();
          demoT = 6.2;
        } else if (flowT <= 0) {
          demoT = -1;
        }
      }
      if (flowT > 0) {
        flowT -= dt;
        flow = ease(flow, 1, dt, 6);
        if (flowT <= 0) finish();
      } else if (!sentOnce) flow = ease(flow, 0, dt, 5);
      t0 += dt;
      for (const r of rigs) {
        if (!r.group.visible) continue;
        const lk = leakOf(r);
        // 흐르는 전류 점
        const cpos = r.cur.geometry.attributes.position as THREE.BufferAttribute;
        const ph = t0 * 0.35;
        for (let i = 0; i < NC; i++) {
          const u = (r.curU[i]! + ph) % 1;
          const remain = 1 - lk * u;
          const ok = flow > 0.05 && r.curR[i]! < remain;
          cpos.setXYZ(i, ok ? lerp(-1.6, 1.6, u) : 0, ok ? 0.23 : -9, 0);
        }
        cpos.needsUpdate = true;
        // 새는 점: 구리선에서 바깥 물로
        const lpos = r.leak.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < NL; i++) {
          const act = flow > 0.05 && r.lkTh[i]! < lk * flow;
          if (!act) {
            lpos.setXYZ(i, 0, -9, 0);
            continue;
          }
          const ph2 = (r.lkPh[i]! + t0 * 0.55) % 1;
          const rad = 0.05 + ph2 * 0.15;
          const th = r.lkR[i]! * Math.PI * 2;
          cp.set(lerp(-1.05, 1.05, r.lkV[i]!), 0.23 + Math.cos(th) * rad, Math.sin(th) * rad);
          lpos.setXYZ(i, cp.x, cp.y, cp.z);
        }
        lpos.needsUpdate = true;
        // 전류계
        const reach = (1 - lk) * (flow > 0.05 ? 1 : 0);
        r.needleV = ease(r.needleV, reach, dt, 5);
      }
      applyNeedles();
      const r0 = rigs.find((r) => r.group.visible && r.kind === (level === 0 ? 'gutta' : pick)) ?? rigs[1]!;
      const reachV = (1 - leakOf(r0)) * (flow > 0.05 ? 1 : 0);
      meterE?.set(reachV, flow > 0.05 ? `${Math.round(reachV * 100)}%` : '—');
      leakMeter?.set(flow > 0.05 ? leakOf(r0) : 0, flow > 0.05 ? `${Math.round(leakOf(r0) * 100)}%` : '—');
    }
    ex.update(dt);
  };

  return {
    stations: 1,
    update(dt) {
      // 걸을 때는 단면 모형이 천천히 흔들리지 않게 가만히 둔다
      void dt;
    }
  };
}
