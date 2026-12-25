// renew-thermal 「태양열」 — 패널형 태양열 조리기(EV2-018): 은박 판 세 장이 햇볕을 가운데 병으로 모으고, 병 속 달걀이 익는다.
// 판의 방향(회전판)과 병 색을 바꾼다. 「햇볕 모으기」를 누르면 온도 막대가 그 짜임이 낼 수 있는 데까지 천천히 오른다.
// 실패: 밝은 병 / 판이 어긋남 / 둘 다. 「햇빛을 바로 전기로」 생각을 고르면 태양 전지와 다름을 말한다(EV2-012).
// 빛의 길: 해 → 판 → (판이 해를 보면) 병 / (어긋나면) 병 옆으로. 거울처럼 되비추는 방향을 그때그때 셈한다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, photoStand, plinthFor, A_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Seg, Lab, SMALL, addRow, addStat, bar, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, v3, worldOf } from '../kit';

const D = EXP.thermal;
const L = STATIONS['renew-thermal'].labels;
/** 조리기 가운데(회전판) */
const CX = -0.3;
const CZ = 0.08;
/** 온도 막대 x */
const TBX = 0.46;
/** 해 자리(도): 쉬움·보통. 0 = 앞(+z), + 는 오른쪽 */
const SUN = [30, -45];
const SR = 1.0;
const SH = 1.25;
const EGG = 0.8;
const TOL = 12;
const RAYS = 5;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 바닥판, 온도 막대 틀, 안전 장갑 ──
  addStat(c, s, top, [cylG(0.52, 0.03, 'y', CX, 0.015, CZ, 40)], M.wood);
  addStat(c, s, top, [boxG(0.03, 0.86, 0.03, TBX - 0.08, 0.45, 0.02), boxG(0.03, 0.86, 0.03, TBX + 0.08, 0.45, 0.02), boxG(0.19, 0.03, 0.05, TBX, 0.885, 0.02), boxG(0.24, 0.03, 0.14, TBX, 0.015, 0.02), boxG(0.2, 0.012, 0.04, TBX, 0.05 + 0.8 * EGG, 0.03)], M.steelDark);
  const glove = new THREE.Shape();
  glove.absarc(0, 0, 0.07, 0, Math.PI * 2, false);
  const gg: THREE.BufferGeometry[] = [];
  for (const dx of [0, 0.2]) {
    gg.push(boxG(0.11, 0.022, 0.13, 0.92 + dx, 0.012, 0.52), boxG(0.09, 0.024, 0.06, 0.92 + dx, 0.013, 0.61));
    for (let i = 0; i < 4; i++) gg.push(rodG([0.878 + dx + i * 0.028, 0.013, 0.46], [0.874 + dx + i * 0.031, 0.013, 0.37 + Math.abs(i - 1.5) * 0.012], 0.0125, 8));
    gg.push(rodG([0.86 + dx, 0.013, 0.52], [0.82 + dx, 0.013, 0.46], 0.0135, 8));
  }
  addStat(c, s, top, gg, c.P.get('rn:glove', () => new THREE.MeshStandardMaterial({ color: 0xe8a23a, roughness: 0.9 })));

  // ── 회전판 위 조리기 ──
  const rig = new THREE.Group();
  rig.position.set(CX, 0.03, CZ);
  const foilM = c.P.get('rn:foil', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xdfe6ec : 0xaab4bd, metalness: 0.75, roughness: 0.24, side: THREE.DoubleSide }));
  // 앞(+z)을 보는 판 셋: 뒤 판 하나 + 비스듬한 옆 판 둘. 병을 감싼다
  const back = boxG(0.42, 0.5, 0.012, 0, 0.25, 0);
  back.rotateX(-0.12);
  back.translate(0, 0.01, -0.3);
  const wings = [-1, 1].map((q) => {
    const w = boxG(0.4, 0.46, 0.012, 0.2 * q, 0.23, 0);
    w.rotateX(-0.08);
    w.rotateY(-q * 0.85);
    w.translate(0.21 * q, 0.01, -0.3);
    return w;
  });
  const base = boxG(0.42, 0.012, 0.5, 0, 0.006, -0.06);
  rig.add(new THREE.Mesh(mergeGeos([back, ...wings, base]), foilM));
  rig.add(new THREE.Mesh(boxG(0.03, 0.012, 0.1, 0, 0.008, 0.4), M.light));
  const bottle = new THREE.Mesh(
    mergeGeos([cylG(0.1, 0.24, 'y', 0, 0.14, 0, 26), cylG(0.045, 0.07, 'y', 0, 0.295, 0, 20, 0.1), cylG(0.045, 0.05, 'y', 0, 0.35, 0, 18)]),
    new THREE.MeshStandardMaterial({ color: 0xd8eef5, transparent: true, opacity: 0.42, roughness: 0.15, depthWrite: false })
  );
  bottle.position.set(CX, 0.04, CZ - 0.02);
  bottle.renderOrder = 4;
  const eggG = new THREE.SphereGeometry(0.052, 20, 16);
  eggG.scale(1, 1.28, 1);
  const egg = new THREE.Mesh(eggG, new THREE.MeshStandardMaterial({ color: 0xf6ead6, roughness: 0.6 }));
  egg.position.set(CX, 0.13, CZ - 0.02);
  // 해(등)와 기둥은 해 자리를 따라 옮긴다
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), c.P.get('rn:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  const fillBar = new THREE.Mesh(boxG(0.11, 1, 0.02, 0, 0.5, 0), M.heat);
  fillBar.position.set(TBX, 0.05, 0.02);
  // 빛줄기: 들어오는 것·되비춘 것(같은 재질, 하나의 InstancedMesh)
  const beamM = c.P.get('rn:beam', () => new THREE.MeshBasicMaterial({ color: 0xffcf3f, transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }));
  const beams = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), beamM, RAYS * 2);
  beams.frustumCulled = false;
  beams.renderOrder = 5;
  g.add(rig, bottle, egg, sun, fillBar, beams);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.foil!, CX - 0.36, 0.7, CZ - 0.3);
  tg(L.temp!, TBX - 0.02, 0.97, 0.04);
  tg(D.egg, TBX + 0.24, 0.05 + 0.8 * EGG, 0.04);
  tg(L.glove!, 1.0, 0.045, 0.74);
  tg(`${L.bottle!} · ${L.egg!}`, CX, 0.05, 0.75);
  photoStand(c, s, top, { lx: 1.02, lz: -0.5, y: 0.42, width: 0.46, index: 0 });

  // ── 상태 ──
  let dir = 0;
  let dark = 0;
  let going = false;
  let temp = 0;
  let shown = 0;
  let sl: { set(v: number): void } | null = null;
  let seg: Seg | null = null;
  let tb: Bar | null = null;

  const sunDeg = (): number => SUN[lab.easy ? 0 : 1]!;
  const aimed = (): boolean => Math.abs(dir - sunDeg()) <= TOL;
  const cap = (): number => (aimed() ? (dark ? 1 : 0.58) : dark ? 0.42 : 0.22);
  const change = (): void => {
    going = false;
    lab.res?.set('', '');
  };
  const finish = (): void => {
    lab.demoing = false;
    if (aimed() && dark) lab.res?.set('ok', D.success);
    else if (aimed()) lab.res?.set('bad', D.badColor);
    else if (dark) lab.res?.set('bad', D.badDir);
    else lab.res?.set('bad', D.badBoth);
  };
  const start = (): void => {
    temp = 0;
    going = true;
    lab.res?.set('info', D.collecting);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-thermal'],
    exp: D,
    notes: ['exp', 'simple'],
    view: { pos: W(0.1, 1.5, 2.7), target: W(0.05, 0.55, 0) },
    bubbleY: top + 1.6,
    controls: (p) => {
      const q = p.slider({
        label: D.dir,
        min: -75,
        max: 75,
        step: 5,
        value: 0,
        ends: D.dirEnds,
        format: (v) => fill(D.deg, { 수: v }),
        onInput: (v) => {
          lab.user();
          dir = v;
          change();
        }
      });
      q.input.dataset.k = 'dir';
      sl = q;
      seg = pickSeg(p, D.color, D.colors, 'col', (i) => (lab.user(), (dark = i), change()));
      addRow(p, btn(D.go, 'go', () => (lab.user(), start()), 'mk-btn mk-btn-primary'));
      tb = bar(p.body, D.temp, 'rgba(232,80,44,.8)');
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      temp = 0;
      change();
    },
    reset: () => {
      dir = dark = temp = 0;
      going = false;
      sl?.set(0);
      seg?.set(0);
    },
    demo: () => {
      const to = sunDeg();
      for (let i = 1; i <= 6; i++) lab.after(0.4 + i * 0.25, () => ((dir = Math.round((to * i) / 6 / 5) * 5), sl?.set(dir)));
      lab.after(2.6, () => ((dark = 1), seg?.set(1)));
      lab.after(3.4, start);
    },
    exit: () => {
      sl = seg = null;
      tb = null;
    }
  });
  tags.add(STATIONS['renew-thermal'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  const o = new THREE.Object3D();
  const UP = v3(0, 1, 0);
  const dark0 = new THREE.Color(0x1c2023);
  const light0 = new THREE.Color(0xd8eef5);
  let ry = 0;
  let sa = SUN[0]!;
  const line = (i: number, a: THREE.Vector3, b: THREE.Vector3, r: number): void => {
    const d = b.clone().sub(a);
    const len = d.length();
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(UP, d.divideScalar(Math.max(1e-5, len)));
    o.scale.set(r, len, r);
    o.updateMatrix();
    beams.setMatrixAt(i, o.matrix);
  };
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const idle = !lab.on;
      const wantDir = idle ? SUN[0]! : dir;
      const wantDark = idle ? 1 : dark;
      ry = ease(ry, wantDir, d, 7);
      sa = ease(sa, idle ? SUN[0]! : sunDeg(), d, 5);
      rig.rotation.y = (ry * Math.PI) / 180;
      const a = (sa * Math.PI) / 180;
      const S = v3(CX + Math.sin(a) * SR * 0.62, SH, CZ + Math.cos(a) * SR * 0.62);
      sun.position.copy(S);
      const bm = bottle.material as THREE.MeshStandardMaterial;
      bm.color.lerpColors(light0, dark0, ease(bm.userData.k ?? 0, wantDark, d, 6));
      bm.userData.k = ease(bm.userData.k ?? 0, wantDark, d, 6);
      bm.opacity = 0.42 + 0.2 * bm.userData.k;
      if (going) {
        temp = ease(temp, cap() + 0.02, d, 1.1);
        if (temp >= cap() - 0.01) {
          temp = cap();
          going = false;
          finish();
        }
      }
      shown = ease(shown, idle ? 0.9 : temp, d, 8);
      fillBar.scale.y = Math.max(0.004, 0.8 * clamp01(shown));
      tb?.set(temp);
      (egg.material as THREE.MeshStandardMaterial).color.setHex(shown > EGG ? 0xffffff : 0xf6ead6);
      egg.scale.setScalar(shown > EGG ? 1.06 : 1);
      // 빛줄기: 해 → 판의 다섯 점 → 거울처럼 되비춤(판이 해를 보면 병에 닿게 휜 판으로 모인다)
      const show = idle || lab.easy;
      beams.visible = show;
      if (!show) return;
      const off = ((ry - sa) * Math.PI) / 180;
      const pulse = 0.0045 + 0.001 * Math.sin(t * 4);
      for (let i = 0; i < RAYS; i++) {
        const u = (i / (RAYS - 1)) * 2 - 1;
        // 판 위의 점(회전판 좌표 → 전시대 좌표)
        const local = v3(u * 0.36, 0.3 + (i % 2) * 0.08, -0.29 + Math.abs(u) * 0.13);
        const p = local.applyAxisAngle(UP, rig.rotation.y).add(v3(CX, 0.03, CZ));
        // 다섯 판 조각은 해를 볼 때 병으로 모이게 놓였다. 판이 θ 돌면 되비춘 빛은 2θ 돌아간다
        const toB = v3(CX, 0.18, CZ - 0.02).sub(p);
        const len = toB.length();
        toB.applyAxisAngle(UP, off * 2);
        const hit = Math.abs(off) < (TOL * Math.PI) / 180 + 1e-3;
        const end = p.clone().add(toB.normalize().multiplyScalar(hit ? len - 0.09 : 0.75));
        line(i * 2, S, p, pulse);
        line(i * 2 + 1, p, end, pulse * 1.25);
      }
      beams.instanceMatrix.needsUpdate = true;
    },
    dispose: () => lab.dispose()
  };
}
