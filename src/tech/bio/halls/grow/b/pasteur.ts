// grow-pasteur — 과제 둘. ① 약하게 데우기: 온도 바늘(숫자 없음)을 고르고 데운 뒤 며칠을 보낸다. ② 목 모양 견주기: 끓인 국물을 담은 곧은 목 병과 굽은 목 병.
// 두 병 모두 위가 열려 공기와 이어진다. 먼지와 미생물은 곧은 목으로는 바로 떨어지고, 굽은 목에서는 휘어 내려간 곳에 걸린다. 기울이면 걸린 것이 국물에 닿는다.
// ② 는 값 표에 줄이 없어 사람·해를 적지 않고 원리만 보인다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, dimIf, ease, el, photoStand, plinthFor, B_COLOR } from '../common';
import { BIG, EXP, RULE, STATIONS } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, type Seg, Flame, Lab, SMALL, Swarm, addPaint, addRow, bar, boxG, cylG, inCan, localGroup, paint, pickSeg, tubeG, worldOf } from '../kit';

const D = EXP.pasteur;
const L = STATIONS['grow-pasteur'].labels;
const VX = -0.78; // 발효 통
const BX = [0.2, 0.88]; // 곧은 목 · 굽은 목 병
const BR = 0.17; // 병 반지름
const BY = 0.23; // 병 가운데 높이

/** 굽은 목 길(병 가운데 기준): 위로 → 옆으로 휘어 아래로 → 다시 조금 위로 */
const BENT: Pt[] = [
  [0, 0.14, 0],
  [0, 0.34, 0],
  [0.05, 0.43, 0],
  [0.12, 0.38, 0],
  [0.155, 0.24, 0],
  [0.2, 0.17, 0],
  [0.255, 0.21, 0],
  [0.27, 0.27, 0]
];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowB);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── ① 유리 통과 화덕 ──
  addPaint(s, top, paint(0x8f5a3c, cylG(0.27, 0.05, 'y', VX, 0.025, 0.1, 28)), paint(0x4a4f55, ...[0, 1, 2].map((i) => boxG(0.025, 0.22, 0.025, VX + Math.sin(i * 2.094) * 0.21, 0.16, 0.1 + Math.cos(i * 2.094) * 0.21)), cylG(0.24, 0.02, 'y', VX, 0.28, 0.1, 28)));
  const vat = new THREE.Group();
  vat.position.set(VX, 0.29, 0.1);
  g.add(vat);
  const vatGlass = new THREE.Mesh(cylG(0.2, 0.46, 'y', 0, 0.23, 0, 32), M.glass);
  vatGlass.renderOrder = 4;
  const wineMat = new THREE.MeshStandardMaterial({ color: dimIf(0x8e1f40, c.bright, 0.3), transparent: true, opacity: 0.8, roughness: 0.85, envMapIntensity: 0.3, depthWrite: false });
  const wine = new THREE.Mesh(cylG(0.188, 0.36, 'y', 0, 0.185, 0, 32), wineMat);
  wine.renderOrder = 2;
  const cork = new THREE.Mesh(paint(0xc49a62, cylG(0.21, 0.03, 'y', 0, 0.475, 0, 28), cylG(0.05, 0.07, 'y', 0, 0.52, 0, 18)), M.vc);
  vat.add(vatGlass, wine, cork);
  // 비치는 국물보다 나중에 그려야 알갱이가 또렷하다(투명 차례로 보낸다)
  const bugM = c.P.get('gw:bugT', () => Object.assign(M.microbe.clone(), { transparent: true }));
  const bugs = new Swarm(70, 0.0125, bugM,inCan(0.17, 0.04, 0.34), 0.012, 1.6);
  bugs.mesh.renderOrder = 3;
  vat.add(bugs.mesh);
  const flame = new Flame(5, 0.08, 0.2);
  flame.mesh.position.set(VX, 0.06, 0.1);
  g.add(flame.mesh);
  // 온도 바늘 판(숫자 없음): 세 칸
  const dial = new THREE.Group();
  dial.position.set(VX + 0.42, 0.36, 0.2);
  g.add(dial);
  const arcs: THREE.BufferGeometry[] = [];
  [0x4aa0d8, 0x57c97b, 0xe8502c].forEach((col, i) => {
    const a = new THREE.RingGeometry(0.075, 0.115, 16, 1, Math.PI - ((i + 1) * Math.PI) / 3 + 0.03, Math.PI / 3 - 0.06);
    a.translate(0, 0, 0.012);
    arcs.push(paint(col, a));
  });
  addPaint(s, top, ...arcs.map((a) => a.translate(VX + 0.42, 0.36, 0.2)), paint(0xf3ecdc, cylG(0.13, 0.02, 'z', VX + 0.42, 0.36, 0.2, 32)), paint(0x4a4f55, boxG(0.02, 0.26, 0.02, VX + 0.42, 0.13, 0.19)));
  const needle = new THREE.Mesh(paint(0x222222, boxG(0.012, 0.1, 0.008, 0, 0.045, 0.02)), M.vc);
  dial.add(needle);

  // ── ② 두 병 ──
  addPaint(s, top, ...BX.map((x) => paint(0x9a6a3c, cylG(0.15, 0.06, 'y', x, 0.03, 0.15, 28, 0.17))));
  const clear = dimIf(0xb87400, c.bright, 0.35);
  const cloudy = dimIf(0x6e5a38, c.bright, 0.35);
  const flask = (bent: boolean): { grp: THREE.Group; liq: THREE.Group; mat: THREE.MeshStandardMaterial } => {
    const grp = new THREE.Group();
    grp.position.set(BX[bent ? 1 : 0]!, BY, 0.15);
    const body = new THREE.SphereGeometry(BR, 28, 20, 0, Math.PI * 2, 0.3, Math.PI - 0.3);
    const neck = bent ? tubeG(BENT, 0.034, 60) : new THREE.CylinderGeometry(0.05, 0.05, 0.32, 22, 1, true).translate(0, 0.3, 0);
    // 몸통은 속 국물이 보이게 옅게, 목은 꼴이 읽히게 조금 짙게
    const gm = c.P.get('gw:flask', () => new THREE.MeshStandardMaterial({ color: dimIf(0x8fbccb, c.bright, 0.3), roughness: 0.15, metalness: 0, transparent: true, opacity: c.bright ? 0.2 : 0.14, depthWrite: false }));
    const nm = c.P.get('gw:neck', () => new THREE.MeshStandardMaterial({ color: dimIf(0x4f8ea6, c.bright, 0.5), roughness: 0.2, metalness: 0, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
    for (const [q, qm] of [[body, gm], [neck, nm]] as const) {
      const m = new THREE.Mesh(q, qm);
      m.renderOrder = 4;
      grp.add(m);
    }
    // 국물은 병을 기울여도 윗면이 반반하다(병과 반대로 돌린다)
    const liq = new THREE.Group();
    grp.add(liq);
    const mat = new THREE.MeshStandardMaterial({ color: clear.clone(), transparent: true, opacity: 0.7, roughness: 0.85, envMapIntensity: 0.3, depthWrite: false });
    const soup = new THREE.Mesh(new THREE.SphereGeometry(BR * 0.95, 26, 14, 0, Math.PI * 2, Math.PI * 0.47, Math.PI * 0.53), mat);
    const lid = new THREE.Mesh(new THREE.CircleGeometry(BR * 0.945, 26).rotateX(-Math.PI / 2).translate(0, Math.cos(Math.PI * 0.47) * BR * 0.95, 0), mat);
    soup.renderOrder = lid.renderOrder = 2;
    liq.add(soup, lid);
    g.add(grp);
    return { grp, liq, mat };
  };
  const fl = [flask(false), flask(true)];
  const inSoup = inCan(BR * 0.72, -BR * 0.55, -0.005);
  const soupBugs = fl.map((f) => {
    const w = new Swarm(40, 0.011, bugM, inSoup, 0.01, 1.6);
    w.mesh.renderOrder = 3;
    f.liq.add(w.mesh);
    return w;
  });
  // 공기 속 먼지·미생물: 목으로 내려온다(k 0~1 = 떨어진 몫)
  const ND = 9;
  const dustMat = c.P.get('gw:dust', () => new THREE.MeshStandardMaterial({ color: 0x6d6258, emissive: 0x6d6258, emissiveIntensity: 0.35, roughness: 0.9 }));
  const dust = fl.map((f) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0125, 8, 6), dustMat, ND);
    m.frustumCulled = false;
    f.grp.add(m);
    return m;
  });
  const bentIn = new THREE.CatmullRomCurve3([...BENT].reverse().map((p) => new THREE.Vector3(...p)));
  const O = new THREE.Object3D();
  /** 곧은 목: 위 → 국물. 굽은 목: 열린 끝 → 가장 낮은 굽이에서 멈춘다(걸림). wash = 기울여 국물로 간 몫 */
  const placeDust = (k0: number, k1: number, wash: number): void => {
    for (let i = 0; i < ND; i++) {
      const lag = i * 0.06;
      const u = clamp01((k0 - lag) / (1 - ND * 0.06 + 0.001));
      const jx = Math.sin(i * 2.4) * 0.03;
      const jz = Math.cos(i * 2.4) * 0.03;
      O.position.set(jx, 0.75 - u * 0.76, jz);
      O.scale.setScalar(k0 <= 0 || u >= 1 ? 1e-4 : 1);
      O.updateMatrix();
      dust[0]!.setMatrixAt(i, O.matrix);
      const v = clamp01((k1 - lag) / (1 - ND * 0.06 + 0.001));
      const sit = 0.27 + (i % 5) * 0.035; // 굽이 바닥 언저리
      const end = new THREE.Vector3(...BENT[7]!);
      if (wash > 0) {
        const p = bentIn.getPoint(sit + (1 - sit) * clamp01(wash * 1.4 - lag));
        O.position.set(p.x, p.y - (wash > 0.7 ? (wash - 0.7) * 0.5 : 0), p.z);
        O.scale.setScalar(wash >= 1 ? 1e-4 : 1);
      } else if (v < 0.6) {
        O.position.set(end.x + jx * 0.6 * (1 - v / 0.6), end.y + 0.5 * (1 - v / 0.6), jz * 0.6 * (1 - v / 0.6));
        O.scale.setScalar(k1 <= 0 ? 1e-4 : 1);
      } else {
        const p = bentIn.getPoint(((v - 0.6) / 0.4) * sit);
        O.position.set(p.x, p.y - 0.018, p.z + Math.sin(i * 3) * 0.012);
        O.scale.setScalar(1);
      }
      O.updateMatrix();
      dust[1]!.setMatrixAt(i, O.matrix);
    }
    for (const d of dust) d.instanceMatrix.needsUpdate = true;
  };

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: B_COLOR });
  tg(L.vat!, VX - 0.12, 0.06, 0.55);
  tg(L.needle!, VX + 0.42, 0.56, 0.2);
  tg(L.straight!, BX[0]!, 0.06, 0.45);
  tg(L.bent!, BX[1]!, 0.06, 0.45);
  photoStand(c, s, top, { lx: 0.56, lz: -0.6, y: 1.12, width: 0.5, index: 1 });
  photoStand(c, s, top, { lx: -0.5, lz: -0.62, y: 1.16, width: 0.46, index: 0 });

  // ── 상태 ──
  let task = 0;
  let heat = 0;
  let neck = 0;
  let run: { kind: 'heat' | 'wait' | 'tilt'; t: number } | null = null;
  let count = 0.34; // 통 속 미생물(0~1)
  const soup = [0, 0]; // 두 병의 흐림
  const fall = [0, 0]; // 떨어진 몫
  let wash = 0;
  let tilt = 0;
  let seen = [false, false, false];
  let nd = 0;
  let segT: Seg | null = null;
  let segH: Seg | null = null;
  let segN: Seg | null = null;
  let boxes: HTMLElement[] = [];
  let bars: Bar[] = [];
  let tip: HTMLElement | null = null;
  let list: HTMLElement | null = null;
  let how: HTMLElement | null = null;

  const fresh = (): void => {
    run = null;
    count = 0.34;
    soup[0] = soup[1] = fall[0] = fall[1] = wash = tilt = 0;
    seen = [false, false, false];
  };
  const sync = (): void => {
    segT?.set(task);
    segH?.set(heat);
    segN?.set(neck);
    boxes.forEach((b, i) => (b.style.display = i === task ? '' : 'none'));
    if (tip) tip.textContent = lab.easy ? D.tips[task]! : '';
    if (how) how.textContent = D.how[task]!;
    if (list) list.textContent = `${D.seen}: ${D.seens.filter((_, i) => seen[i]).join(' · ') || '—'}`;
  };
  const clearRes = (): void => {
    lab.user();
    lab.res?.set('', '');
  };
  const goHeat = (): void => {
    run = { kind: 'heat', t: 0 };
    count = 0.34;
    lab.res?.set('info', heat ? D.heating : D.waiting);
  };
  const goWait = (): void => {
    run = { kind: 'wait', t: 0 };
    fall[neck] = 0;
    soup[neck] = 0;
    if (neck) wash = tilt = 0;
    lab.res?.set('info', D.falling);
  };
  const goTilt = (): void => {
    if (!seen[1] || fall[1]! < 1) {
      lab.res?.set('bad', D.tiltFirst);
      return;
    }
    run = { kind: 'tilt', t: 0 };
    soup[1] = 0;
    wash = 0;
  };
  const doneAll = (): boolean => seen[0]! && seen[1]! && (lab.easy || seen[2]!);
  const finish = (): void => {
    const k = run!.kind;
    run = null;
    if (k === 'heat') {
      lab.demoing = false;
      lab.res?.set(heat === 1 ? 'ok' : 'bad', [D.badCold, D.success1, D.badHot][heat]!);
      return;
    }
    const i = k === 'tilt' ? 2 : neck;
    seen[i] = true;
    sync();
    const line = [D.straight, D.bentOk, D.tilted][i]!;
    const all = doneAll();
    lab.res?.set(all ? 'ok' : 'info', all ? `${line} ${D.success2}` : line);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['grow-pasteur'],
    exp: { how: '', easy: D.easy, normal: D.normal, demo: D.demo[0]! },
    notes: ['exp', RULE, BIG, 'simple'],
    view: { pos: W(0.1, 1.35, 2.7), target: W(0.05, 0.5, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      segT = pickSeg(p, '', D.tabs, 'task', (i) => {
        clearRes();
        lab.clear();
        task = i;
        fresh();
        sync();
      });
      how = p.body.appendChild(el('p', 'mk-exp-note'));
      tip = p.body.appendChild(el('p', 'gw-tip'));
      // 과제마다 조작 칸을 따로 담는다
      const group = (make: () => void): HTMLElement => {
        const n0 = p.body.childElementCount;
        make();
        const box = el('div', 'gw-host');
        box.append(...[...p.body.children].slice(n0));
        p.body.appendChild(box);
        return box;
      };
      boxes = [
        group(() => {
          segH = pickSeg(p, D.heat, D.heats, 'heat', (i) => {
            clearRes();
            lab.clear();
            run = null;
            count = 0.34;
            heat = i;
          });
          bars[0] = bar(p.body, D.count, '#e0bb3a');
          addRow(p, btn(D.go, 'go', () => (clearRes(), goHeat()), 'mk-btn mk-btn-primary'));
        }),
        group(() => {
          segN = pickSeg(p, D.neck, D.necks, 'neck', (i) => {
            clearRes();
            run = null;
            neck = i;
          });
          bars[1] = bar(p.body, `${D.necks[0]} · ${D.broth}`, '#e0bb3a');
          bars[2] = bar(p.body, `${D.necks[1]} · ${D.broth}`, '#e0bb3a');
          addRow(p, btn(D.wait, 'wait', () => (clearRes(), goWait()), 'mk-btn mk-btn-primary'), btn(D.tilt, 'tilt', () => (clearRes(), goTilt())));
          list = p.body.appendChild(el('p', 'gw-state'));
          lab.idea(p, D.ideas, D.ideaOk, D.ideaBad);
        })
      ];
    },
    level: () => {
      fresh();
      heat = neck = 0;
      sync();
    },
    reset: () => {
      fresh();
      heat = neck = 0;
      sync();
    },
    demo: () => {
      lab.res?.set('info', D.demo[task]!);
      if (task === 0) {
        lab.after(1.2, () => ((heat = 1), sync()));
        lab.after(2.6, goHeat);
      } else {
        lab.after(1.0, goWait);
        lab.after(6.6, () => ((neck = 1), sync(), goWait()));
        if (!lab.easy) lab.after(13, goTilt);
      }
    },
    exit: () => {
      task = 0;
      segT = segH = segN = null;
      boxes = [];
      bars = [];
      tip = list = how = null;
    }
  });
  tags.add(STATIONS['grow-pasteur'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: B_COLOR });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      let fk = 0;
      if (run) {
        run.t += d;
        const q = run.t;
        if (run.kind === 'heat') {
          // 0~2 초 데움, 2~5 초 며칠이 지남
          if (q < 2) {
            fk = [0, 0.55, 1][heat]!;
            count = 0.34 * (1 - clamp01(q / 2) * [0, 0.88, 1][heat]!);
          } else {
            if (heat && q - d < 2) lab.res?.set('info', D.waiting);
            if (heat === 0) count = Math.min(1, 0.34 + ((q - 2) / 3) * 0.66);
            else if (heat === 1) count = 0.04 + ((q - 2) / 3) * 0.03;
          }
          if (q >= 5) finish();
        } else if (run.kind === 'wait') {
          fall[neck] = clamp01(q / 2.6);
          if (neck === 0 && q > 2.2) soup[0] = clamp01((q - 2.2) / 2.2);
          if (q >= 4.8) finish();
        } else {
          tilt = q < 1.6 ? clamp01(q / 0.8) : clamp01(1 - (q - 1.6) / 0.8);
          wash = clamp01(q / 1.6);
          if (q > 1.6) soup[1] = clamp01((q - 1.6) / 2.2);
          if (q >= 4.2) {
            tilt = 0;
            finish();
          }
        }
      }
      flame.update(t, fk);
      bugs.update(t, count * 70);
      nd = ease(nd, heat, d, 6);
      needle.rotation.z = Math.PI / 3 - (nd * Math.PI) / 3;
      placeDust(fall[0]!, fall[1]!, wash);
      // 열린 끝이 올라가고 병 쪽이 내려가게 기울인다 → 걸린 것이 국물 쪽으로
      const tz = ease(fl[1]!.grp.rotation.z, tilt * 1.15, d, 12);
      fl[1]!.grp.rotation.z = tz;
      fl[1]!.liq.rotation.z = -tz;
      fl[1]!.grp.position.y = BY + tz * 0.07;
      fl.forEach((f, i) => {
        f.mat.color.copy(clear).lerp(cloudy, soup[i]!);
        f.mat.opacity = 0.8 + soup[i]! * 0.14;
        soupBugs[i]!.update(t, soup[i]! * 40);
      });
      bars[0]?.set(count);
      bars[1]?.set(0.02 + soup[0]! * 0.9);
      bars[2]?.set(0.02 + soup[1]! * 0.9);
    },
    dispose: () => lab.dispose()
  };
}
