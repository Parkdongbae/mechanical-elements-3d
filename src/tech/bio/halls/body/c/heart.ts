// body-heart — 주사기·풍선·역류 방지 밸브로 만든 닫힌 물길. 그릇 → 첫째 밸브 → 갈래(위에 주사기) → 둘째 밸브 → 풍선 → 돌아오는 관 → 그릇.
// 당기면 주사기 쪽으로 열리는 밸브로만, 밀면 주사기에서 나가는 쪽으로 열리는 밸브로만 물이 지난다. 밸브 방향 네 가지마다 실제 흐름대로 움직이고 글도 그에 맞춘다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, photoStand, smooth, OK_GREEN, WATER } from '../common';
import { EXP, NOTBODY, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Pt, Dots, Lab, addRow, along, boxG, cylG, latheG, mesh, paint, paintAll, sphG, stage } from '../kit';

const D = EXP.heart;
const T = STATIONS['body-heart'];
/** 관 높이, 밸브 둘·갈래·풍선의 x, 그릇 */
const Y = 0.6;
const VX = [-0.52, 0.28];
const JX = -0.12;
const BX = 0.72;
const TX = -0.98;
const Z = -0.08;
const NF = 22;
const DUR = 1.3;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const st = stage(c, s, tags, T.title);
  const { g, W, tg } = st;
  const M = c.M;

  // ── 물길 ──
  const IN: Pt[] = [[TX, 0.12, Z], [TX, Y, Z], [JX, Y, Z]];
  const UP: Pt[] = [[JX, Y, Z], [JX, 0.92, Z]];
  const TO: Pt[] = [[JX, Y, Z], [BX, Y, Z]];
  const BACK: Pt[] = [[BX, Y, Z], [1.12, Y, Z], [1.12, 0.09, Z], [1.12, 0.09, 0.42], [TX, 0.09, 0.42], [TX, 0.4, 0.42], [TX, 0.4, 0.06], [TX, 0.3, 0.06]];
  /** 0 그릇→주사기 · 1 주사기→풍선→그릇 · 2 풍선→주사기 · 3 주사기→그릇 */
  const way = [along([...IN, ...UP.slice(1)]), along([...[...UP].reverse(), ...TO.slice(1), ...BACK.slice(1)]), along([...[...TO].reverse(), ...UP.slice(1)]), along([...[...UP].reverse(), ...[...IN].reverse().slice(1)])];
  const pipe = (pts: Pt[]): THREE.BufferGeometry[] => {
    const v = pts.map((p) => new THREE.Vector3(...p));
    return v.slice(1).flatMap((b, i) => {
      const a = v[i]!;
      const len = a.distanceTo(b);
      const q = new THREE.CylinderGeometry(0.028, 0.028, len, 14, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      const m = a.clone().add(b).multiplyScalar(0.5);
      return [q.translate(m.x, m.y, m.z), new THREE.SphereGeometry(0.028, 12, 8).translate(b.x, b.y, b.z)];
    });
  };
  const white = (q: THREE.BufferGeometry[]): THREE.BufferGeometry => paint(0xffffff, ...q);
  const tubeMat = c.P.get('bd:pipe', () => new THREE.MeshStandardMaterial({ color: 0x9fd2f0, transparent: true, opacity: 0.38, roughness: 0.15, depthWrite: false }));
  const tubes = new THREE.Mesh(paintAll([white(pipe(IN)), white(pipe(UP.slice(0, 1).concat([[JX, 0.72, Z]]))), white(pipe(TO)), white(pipe(BACK))]), tubeMat);
  tubes.renderOrder = 3;
  g.add(tubes);
  // 그릇(유리)과 물
  const glass = new THREE.Mesh(paintAll([white([latheG([[0, 0.02], [0.17, 0.02], [0.18, 0.36], [0.17, 0.36], [0.162, 0.03]], TX, 0, Z + 0.04, 36), cylG(0.075, 0.42, 'y', JX, 0.94, Z, 30)])]), M.glass);
  glass.renderOrder = 4;
  g.add(glass);
  const water = mesh(g, M.water, paint(WATER, new THREE.CylinderGeometry(0.16, 0.155, 1, 32).translate(0, 0.5, 0)));
  water.position.set(TX, 0.035, Z + 0.04);
  // 주사기 물·밀대
  const syr = mesh(g, M.water, paint(WATER, new THREE.CylinderGeometry(0.068, 0.068, 1, 28).translate(0, 0.5, 0)));
  syr.position.set(JX, 0.735, Z);
  const rod = mesh(g, M.vc, paint(0x35404c, cylG(0.07, 0.03, 'y', 0, 0.015, 0, 28)), paint(0xe9eef2, cylG(0.018, 0.42, 'y', 0, 0.24, 0, 14), cylG(0.075, 0.022, 'y', 0, 0.45, 0, 28)));
  rod.position.set(JX, 0.75, Z);
  st.put(
    paint(0xe9eef2, boxG(0.24, 0.02, 0.05, JX, 1.145, Z - 0.09), latheG([[0.075, 0.735], [0.03, 0.72], [0.03, 0.7]], JX, 0, Z, 26)),
    // 받침대
    paint(0x8a97a3, boxG(0.03, 1.12, 0.03, JX, 0.56, Z - 0.13), boxG(0.03, Y - 0.05, 0.03, BX, (Y - 0.05) / 2, Z - 0.14), boxG(1.9, 0.02, 0.1, 0.05, 0.012, Z - 0.13), boxG(0.03, Y - 0.05, 0.03, VX[0]!, (Y - 0.05) / 2, Z - 0.14), boxG(0.03, Y - 0.05, 0.03, VX[1]!, (Y - 0.05) / 2, Z - 0.14))
  );
  // 풍선
  const balloon = new THREE.Mesh(sphG(0.15, 0, 0, 0, 28), c.P.get('bd:balloon', () => new THREE.MeshStandardMaterial({ color: 0xe8604e, roughness: 0.35, transparent: true, opacity: 0.82 })));
  balloon.position.set(BX, Y, Z);
  balloon.renderOrder = 2;
  g.add(balloon);

  // ── 밸브: 투명한 통 + 위에 화살표 판 + 안쪽 덮개(열리면 눕는다) ──
  const vWall = paintAll([white([new THREE.CylinderGeometry(0.075, 0.075, 0.2, 28, 1, true).rotateZ(Math.PI / 2)])]);
  const valves = VX.map((x) => {
    const q = new THREE.Group();
    q.position.set(x, Y, Z);
    const w = new THREE.Mesh(vWall, M.glass);
    w.renderOrder = 4;
    q.add(w);
    mesh(q, M.vc, paint(0xf2c230, boxG(0.26, 0.015, 0.09, 0, 0.09, 0)), paint(0x22303c, boxG(0.13, 0.01, 0.024, -0.03, 0.102, 0), new THREE.ConeGeometry(0.036, 0.07, 3).rotateZ(-Math.PI / 2).scale(1, 0.25, 1).translate(0.07, 0.102, 0), new THREE.ConeGeometry(0.036, 0.07, 14).rotateZ(-Math.PI / 2).translate(0.07, 0.15, 0), cylG(0.012, 0.13, 'x', -0.03, 0.15, 0, 10)), paint(0x5a6b7c, new THREE.TorusGeometry(0.074, 0.01, 8, 28).rotateY(Math.PI / 2).translate(-0.1, 0, 0), new THREE.TorusGeometry(0.074, 0.01, 8, 28).rotateY(Math.PI / 2).translate(0.1, 0, 0)));
    const flap = mesh(q, M.vc, paint(0xd8563a, cylG(0.066, 0.01, 'x', 0, -0.066, 0, 24)));
    flap.position.set(-0.02, 0.066, 0);
    g.add(q);
    return { q, flap, a: 0, r: 0 };
  });
  const lamps = new Dots(g, sphG(0.026), c.P.get('bd:lampDots', () => new THREE.MeshBasicMaterial({ toneMapped: false })), 2);
  const flowDots = new Dots(g, sphG(0.017, 0, 0, 0, 10), c.P.get('bd:flow', () => new THREE.MeshBasicMaterial({ color: 0x1f6fc0, toneMapped: false })), NF * 2);

  tg(T.labels.tank!, TX, 0.065, Z + 0.32);
  tg(T.labels.v0!, VX[0]!, Y - 0.17, Z + 0.12);
  tg(T.labels.v1!, VX[1]!, Y - 0.17, Z + 0.12);
  tg(T.labels.syr!, JX + 0.24, 1.0, Z + 0.06);
  tg(T.labels.bal!, BX, Y - 0.23, Z + 0.12);
  tg(T.labels.back!, 0.05, 0.05, 0.56);
  photoStand(c, s, st.top, 'body-heart-jarvik', { lx: 0.62, lz: -0.62, y: 1.12, width: 0.36 });

  // ── 상태 ──
  let ok = [true, true]; // 밸브가 앞으로 열리는가
  let full = false;
  let vol = 0;
  let good = 0;
  let t0 = -1;
  let paths: number[] = [];
  let open = [false, false];
  let puff = 0;
  let line: HTMLElement | null = null;
  const sync = (): void => {
    if (line) line.textContent = fill(D.state, { 가: D.dir[ok[0] ? 0 : 1]!, 나: D.dir[ok[1] ? 0 : 1]!, 수: Math.min(3, good) });
  };
  const flow = (list: number[]): void => {
    paths = list;
    t0 = 0;
    // 0·3 은 첫째 밸브, 1·2 는 둘째 밸브를 지난다
    open = [list.some((q) => q === 0 || q === 3), list.some((q) => q === 1 || q === 2)];
    if (list.includes(1)) puff = 1;
  };
  const pull = (): void => {
    if (full) return void lab.res?.set('info', D.already);
    const [a, b] = ok;
    if (!a && b) {
      good = 0;
      flow([]);
      sync();
      return void lab.res?.set('bad', D.pullNone);
    }
    full = true;
    if (a && b) {
      flow([0]);
      return void lab.res?.set('info', D.pullOk);
    }
    good = 0;
    flow(a ? [0, 2] : [2]);
    sync();
    lab.res?.set('bad', a ? D.pullBoth : D.pullBack);
  };
  const push = (): void => {
    if (!full) return void lab.res?.set('info', D.empty);
    const [a, b] = ok;
    if (a && !b) {
      good = 0;
      flow([]);
      sync();
      return void lab.res?.set('bad', D.pushNone);
    }
    full = false;
    if (a && b) {
      good++;
      flow([1]);
      sync();
      if (good < 3) return void lab.res?.set('info', D.pushOk);
      lab.demoing = false;
      return void lab.res?.set('ok', D.ok);
    }
    good = 0;
    flow(b ? [1, 3] : [3]);
    sync();
    lab.res?.set('bad', b ? D.pushBoth : D.pushBack);
  };
  const flip = (i: number): void => {
    ok[i] = !ok[i];
    good = 0;
    t0 = -1;
    paths = [];
    open = [false, false];
    sync();
    lab.res?.set('info', D.flipped);
  };
  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['practice', 'simple', NOTBODY],
    view: { pos: W(0.1, 1.35, 2.85), target: W(0.02, 0.52, 0) },
    bubbleY: st.top + 1.65,
    controls: (p) => {
      addRow(p, btn(D.pull, 'pull', () => (lab.user(), pull()), 'mk-btn mk-btn-primary'), btn(D.push, 'push', () => (lab.user(), push()), 'mk-btn mk-btn-primary'));
      addRow(p, ...D.flip.map((f, i) => btn(f, `flip${i}`, () => (lab.user(), flip(i)))));
      line = p.body.appendChild(el('p', 'bd-state'));
    },
    reset: () => {
      const right = !lab.on || lab.easy;
      ok = [right, right];
      full = false;
      good = 0;
      t0 = -1;
      paths = [];
      open = [false, false];
      sync();
    },
    demo: () => {
      let a = 1;
      if (!lab.easy) {
        lab.after(a, pull);
        lab.after(a + 2.8, push);
        lab.after(a + 5.6, () => flip(0));
        lab.after(a + 6.8, () => flip(1));
        a += 8.2;
      }
      for (let i = 0; i < 3; i++) {
        lab.after(a + i * 4.2, pull);
        lab.after(a + 2.1 + i * 4.2, push);
      }
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => (line = null)
  });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 구경할 때: 제대로 된 당기기·밀기를 되풀이
        const k = (t % 5) / 2.5;
        const f = k < 1;
        if (f !== full) {
          full = f;
          flow([f ? 0 : 1]);
        }
      }
      if (t0 >= 0) {
        t0 += d;
        if (t0 > DUR * 1.5) {
          t0 = -1;
          paths = [];
          open = [false, false];
        }
      }
      vol = ease(vol, full ? 1 : 0, d, 3.6);
      syr.scale.y = 0.01 + vol * 0.3;
      rod.position.y = 0.745 + vol * 0.3;
      water.scale.y = 0.25 - vol * 0.03;
      puff = Math.max(0, puff - d * 0.55);
      balloon.scale.setScalar(0.72 + 0.4 * smooth(0, 0.25, 1 - puff) * smooth(0, 0.7, puff));
      valves.forEach((v, i) => {
        v.r = ease(v.r, ok[i] ? 0 : Math.PI, d, 7);
        v.q.rotation.y = v.r;
        v.a = ease(v.a, open[i] && t0 >= 0 ? 1.15 : 0, d, 10);
        // 덮개는 화살표 쪽으로만 젖혀진다
        v.flap.rotation.z = v.a;
        const show = lab.on && !lab.easy ? 0 : 1;
        lamps.set(i, VX[i]!, Y + 0.23, Z, show);
        lamps.color(i, open[i] && t0 >= 0 ? OK_GREEN : 0x7a8894);
      });
      lamps.flush();
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < NF; i++) {
          const w = paths[j];
          const k = (t0 / DUR) * 1.25 - (i / NF) * 0.5;
          if (w === undefined || t0 < 0 || k <= 0 || k >= 1) {
            flowDots.set(j * NF + i, 0, 0, 0, 0);
            continue;
          }
          const p = way[w]!(clamp01(k));
          flowDots.set(j * NF + i, p[0], p[1], p[2], 1);
        }
      flowDots.flush();
    },
    dispose: () => lab.dispose()
  };
}
