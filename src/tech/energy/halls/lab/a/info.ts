// lab-info 「② 정보 수집」 — 태양 전지 · 프로펠러를 단 전동기 · 압전 소자 · 펠티에 소자(EV2-012·020·021). 부품마다 조건을 바꾸면 자기 계기의 바늘이 움직인다.
// 부품과 계기는 전선 두 가닥(나가는 줄·되돌아오는 줄)으로 이어진 닫힌 길이다. 압전 소자는 누르는 순간과 떼는 순간에 잠깐, 서로 반대쪽으로 바늘이 움직이고, 가만히 누르고 있으면 돌아온다.
// 「누르고 있기」는 단추 밖(창 전체)에서 떼어도 떼어진다.
// 그리기 호출: 해 1 + 날개 1 + 바람 1 + 누르는 판 1 + 두 면 1 + 바늘 1 + 점 4.

import * as THREE from 'three';
import { Board, type Ctx, type Part, type TagBag, btn, clamp01, ease, el, plinthFor, A_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FlowDots, Lab, LampSet, PROBES, type Pt, SMALL, type Seg, addStat, boxG, cylG, localGroup, mergeGeos, pickSeg, rodG, worldOf } from '../kit';
import { motorG, propG, solarG } from '../gear';
import { ENERGY_PHOTOS } from '../../../photos';
import { findPhoto, photoFigure } from '../../../../shared/photo';
import { FONT } from '../../../../../musk/kit/text';

const D = EXP.info;
const T = STATIONS['lab-info'];
const PX = [-0.96, -0.32, 0.32, 0.96];
/** 부품 가운데 z, 계기 가운데 z */
const PZ = -0.2;
const MZ = 0.42;
const MR = 0.2;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 받침 판과 부품 ──
  addStat(c, s, top, PX.map((x) => boxG(0.58, 0.03, 1.34, x, 0.015, 0.02)), M.white);
  for (const p of solarG(c, 0.42)) {
    for (const q of p.geos) q.translate(PX[0]!, 0.03, PZ);
    addStat(c, s, top, p.geos, p.mat);
  }
  for (const p of motorG(c, 0.062, 0.34)) {
    for (const q of p.geos) q.translate(PX[1]!, 0.03, PZ - 0.06);
    addStat(c, s, top, p.geos, p.mat);
  }
  // 압전 소자: 놋쇠 원판 위 흰 원판, 누르는 판은 스프링 기둥 둘 위
  addStat(c, s, top, [cylG(0.15, 0.012, 'y', PX[2]!, 0.05, PZ, 36)], M.brass);
  addStat(c, s, top, [cylG(0.1, 0.012, 'y', PX[2]!, 0.062, PZ, 32)], M.paper);
  addStat(c, s, top, [-1, 1].map((k) => rodG([PX[2]! + k * 0.19, 0.03, PZ], [PX[2]! + k * 0.19, 0.36, PZ], 0.012, 10)), M.steel);
  // 펠티에 소자: 흰 판 둘 사이 검은 알갱이 줄
  addStat(c, s, top, [-1, 1].map((k) => boxG(0.3, 0.016, 0.3, PX[3]!, 0.19 + k * 0.03, PZ)), M.paper);
  const pel: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) pel.push(boxG(0.035, 0.044, 0.035, PX[3]! + (i - 2) * 0.057, 0.19, PZ + (j - 2) * 0.057));
  addStat(c, s, top, pel, M.iron);

  // ── 계기(눈금 판 넷을 한 그림으로) ──
  const dial = new Board(1024, 256, 1, 1, (q, w, h) => {
    for (let i = 0; i < 4; i++) {
      const cx = (i + 0.5) * (w / 4);
      q.fillStyle = '#fffdf4';
      q.fillRect(i * (w / 4), 0, w / 4, h);
      q.strokeStyle = '#2a2140';
      q.lineWidth = 6;
      q.beginPath();
      q.arc(cx, h * 0.82, h * 0.58, Math.PI * 1.17, Math.PI * 1.83);
      q.stroke();
      for (let k = -4; k <= 4; k++) {
        const a = -Math.PI / 2 + k * 0.24;
        const r0 = h * (k % 4 ? 0.52 : 0.46);
        q.beginPath();
        q.moveTo(cx + Math.cos(a) * r0, h * 0.82 + Math.sin(a) * r0);
        q.lineTo(cx + Math.cos(a) * h * 0.58, h * 0.82 + Math.sin(a) * h * 0.58);
        q.stroke();
      }
      q.fillStyle = '#5b3a8c';
      q.font = `900 34px ${FONT}`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.fillText('0', cx, h * 0.14);
    }
  });
  const TILT = -0.95;
  const faces = PX.map((x, i) => {
    const p = new THREE.PlaneGeometry(MR * 1.7, MR * 1.7);
    const uv = p.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 4);
    return p.rotateX(TILT).translate(x, 0.151, MZ);
  });
  const face = new THREE.Mesh(mergeGeos(faces), dial.mesh.material as THREE.Material);
  addStat(c, s, top, PX.flatMap((x) => [boxG(MR * 1.95, 0.05, MR * 1.95).rotateX(TILT + Math.PI / 2).translate(x, 0.124, MZ - 0.02)]), M.steelDark);
  addStat(c, s, top, PX.map((x) => boxG(MR * 1.8, 0.06, 0.16, x, 0.05, MZ - 0.05)), M.steelDark);
  const pivot = (x: number): THREE.Vector3 => new THREE.Vector3(0, -MR * 1.7 * 0.32, 0.012).applyEuler(new THREE.Euler(TILT, 0, 0)).add(new THREE.Vector3(x, 0.151, MZ));
  const needle = new THREE.InstancedMesh(boxG(0.009, MR * 0.95, 0.006, 0, MR * 0.42, 0), new THREE.MeshBasicMaterial({ color: 0xd8342a, toneMapped: false }), 4);
  needle.frustumCulled = false;

  // ── 전선: 부품 → 계기(+ 붉은 줄) → 부품(− 푸른 줄) ──
  const from: [number, number][] = [[0.2, 0.05], [0.13, 0.05], [0.15, 0.052], [0.2, 0.2]];
  const paths = PX.map((x, i) => {
    const [dx, y] = from[i]!;
    const k = 0.235;
    // 압전 소자의 두 줄은 서로 다른 면에 닿는다(한 줄은 놋쇠 판, 한 줄은 그 위 흰 판)
    const inner: Pt = i === 2 ? [x + 0.08, 0.078, PZ + 0.02] : [x + dx * 0.55, y, PZ + 0.02];
    return { out: [i === 2 ? [x - 0.125, 0.06, PZ + 0.02] : [x - dx * 0.55, y, PZ + 0.02], [x - k, 0.05, PZ + 0.08], [x - k, 0.05, MZ], [x - 0.13, 0.06, MZ]] as Pt[], back: [[x + 0.13, 0.06, MZ], [x + k, 0.05, MZ], [x + k, 0.05, PZ + 0.08], inner] as Pt[] };
  });
  const run = (p: Pt[]): THREE.BufferGeometry[] => p.slice(1).map((q, i) => rodG(p[i]!, q, 0.009, 8));
  addStat(c, s, top, paths.flatMap((p) => run(p.out)), M.plus);
  addStat(c, s, top, paths.flatMap((p) => run(p.back)), M.minus);
  const lift = (p: Pt[]): Pt[] => p.map(([x, y, z]) => [x, y + 0.006, z]);
  const loops = paths.map((p) => [...lift(p.out), ...lift(p.back)]);
  const dots = loops.map((p) => new FlowDots(p, 22, 0.016, M.elec));

  // ── 조건을 보여 주는 것 ──
  const sun = new LampSet([[PX[0]!, 0.78, PZ + 0.02]], new THREE.SphereGeometry(0.075, 24, 16), 0x6c7075, 0xffc21a);
  addStat(c, s, top, [rodG([PX[0]! - 0.24, 0.03, PZ - 0.3], [PX[0]! - 0.24, 0.92, PZ - 0.3], 0.012, 10), rodG([PX[0]! - 0.24, 0.92, PZ - 0.3], [PX[0]!, 0.88, PZ + 0.02], 0.01, 10), cylG(0.035, 0.05, 'y', PX[0]!, 0.865, PZ + 0.02, 16)], M.steelDark);
  const prop = new THREE.Mesh(propG(0.24, 3, -1, 0.9), M.white);
  prop.position.set(PX[1]!, 0.37, PZ - 0.06 + 0.062 * 2.25);
  const gust = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6).rotateX(Math.PI / 2), M.wind, 7);
  gust.frustumCulled = false;
  const pad = new THREE.Mesh(mergeGeos([boxG(0.44, 0.03, 0.12, 0, 0, 0), cylG(0.05, 0.16, 'y', 0, -0.09, 0, 24), cylG(0.045, 0.1, 'y', 0, 0.06, 0, 24)]), M.wood);
  const plates = new LampSet([[PX[3]!, 0.26, PZ], [PX[3]!, 0.12, PZ]], boxG(0.34, 0.06, 0.34), 0xb7bcc2, 0xe8502c);
  const cool = new LampSet([[PX[3]!, 0.119, PZ]], boxG(0.343, 0.062, 0.343), 0xb7bcc2, 0x2f8fe0);
  g.add(face, needle, ...dots.map((q) => q.mesh), sun.mesh, prop, gust, pad, plates.mesh, cool.mesh);
  addStat(c, s, top, [-1, 1].flatMap((a) => [-1, 1].map((b) => rodG([PX[3]! + a * 0.14, 0.03, PZ + b * 0.14], [PX[3]! + a * 0.14, 0.1, PZ + b * 0.14], 0.01, 8))), M.steelDark);

  const names = [T.labels.solar!, T.labels.wind!, T.labels.piezo!, T.labels.peltier!];
  names.forEach((t, i) => SMALL.bag.add(t, W(PX[i]!, 0.068, 0.665), { yaw: s.yaw, pitch: 0.7, color: A_COLOR }));

  // ── 상태 ──
  let part = 0;
  /** 조건: 해 0·1, 바람 0·1·2, 누름, 온도 0·1 */
  let sunK = 0;
  let windK = 0;
  let held = false;
  let heat = 0;
  /** 누르거나 떼는 순간 남은 시간(초) */
  let pulse = 0;
  /** 그 전기의 방향: 누를 때 1 · 뗄 때 −1 */
  let sign: 1 | -1 = 1;
  const known = [false, false, false, false];
  const found = [false, false, false, false];
  let partSeg: Seg | null = null;
  let host: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let panel: Parameters<typeof pickSeg>[0] | null = null;
  let holdB: HTMLButtonElement | null = null;
  const press = (): void => {
    if (held) return;
    held = true;
    pulse = 0.55;
    sign = 1;
    holdB?.classList.add('lw-on');
    say();
  };
  const release = (): void => {
    if (!held) return;
    held = false;
    pulse = 0.55;
    sign = -1;
    holdB?.classList.remove('lw-on');
    if (lab.on && part === 2) say();
  };
  /** 전기를 내지 않고 누름만 거둔다(부품·난이도를 바꾸거나 시범을 멈출 때) */
  const letGo = (): void => {
    held = false;
    pulse = 0;
    holdB?.classList.remove('lw-on');
  };
  /** 부품 i 가 지금 내는 전기(0 없음 · 1 가득) — 조작 상태만으로 셈한다 */
  const power = (i: number): number => (i === 0 ? sunK : i === 1 ? [0, 0, 1][windK]! : i === 2 ? (pulse > 0 ? 1 : 0) : heat);
  const say = (): void => {
    const on = power(part) > 0;
    if (on && !found[part]) found[part] = true;
    if (count) count.textContent = fill(D.found, { 수: found.filter(Boolean).length });
    if (part === 1 && windK === 1) return void lab.res?.set('bad', D.weak);
    if (!on) return void lab.res?.set('info', D.off[part]!);
    const text = part === 2 && sign < 0 ? D.released : D.on[part]!;
    lab.res?.set('ok', found.every(Boolean) ? `${text} ${D.ok}` : text);
  };
  const calm = (): void => {
    sunK = windK = heat = 0;
    letGo();
  };
  /** 고른 부품의 조작 칸 */
  const show = (): void => {
    const h = host;
    const p = panel;
    if (!h || !p) return;
    h.innerHTML = '';
    holdB = null;
    partSeg?.set(part);
    if (count) count.textContent = fill(D.found, { 수: found.filter(Boolean).length });
    if (!lab.easy && !known[part]) {
      h.appendChild(el('div', 'lw-sec', D.ask));
      const box = el('div', 'lw-why');
      [2, 0, 3, 1].forEach((i) => {
        const b = btn(D.sources[i]!, `src${i}`, () => {
          lab.user();
          if (i !== part) {
            b.classList.add('bad');
            return void lab.res?.set('bad', fill(D.askBad, { 것: D.sources[i]! }));
          }
          known[part] = true;
          show();
          lab.res?.set('ok', D.tells[part]!);
        }, '');
        box.appendChild(b);
      });
      h.appendChild(box);
      return;
    }
    h.appendChild(el('p', 'lw-tip', D.tells[part]));
    const n0 = p.body.childElementCount;
    if (part === 0) pickSeg(p, D.cond, D.sun, 'sun', (i) => (lab.user(), (sunK = i), say()), sunK);
    else if (part === 1) pickSeg(p, D.cond, D.wind, 'wind', (i) => (lab.user(), (windK = i), say()), windK);
    else if (part === 3) pickSeg(p, D.cond, D.heat, 'heat', (i) => (lab.user(), (heat = i), say()), heat);
    h.append(...[...p.body.children].slice(n0));
    if (part === 2) {
      h.appendChild(el('div', 'lw-sec', D.cond));
      const b = btn(D.press, 'press', () => undefined, 'mk-btn mk-btn-primary');
      b.style.touchAction = 'none';
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.focus();
        if (lab.demoing) letGo();
        lab.user();
        press();
      });
      b.addEventListener('keydown', (e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) (lab.user(), press());
      });
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      holdB = b;
      h.append(b, el('p', 'mk-exp-note', D.pressTip));
    }
  };
  // 떼는 신호는 창 전체에서 받는다(단추 밖에서 떼거나 창이 가려져도 눌린 채로 남지 않게)
  const ends = ['pointerup', 'pointercancel', 'blur'] as const;
  const keyUp = (e: KeyboardEvent): void => void ((e.key === ' ' || e.key === 'Enter') && release());

  const lab: Lab = new Lab(c, s, {
    text: T,
    exp: D,
    notes: ['simple', 'exp'],
    view: { pos: W(0, 1.55, 2.55), target: W(0, 0.28, 0.05) },
    bubbleY: top + 1.4,
    controls: (p) => {
      panel = p;
      partSeg = pickSeg(p, D.part, D.parts, 'part', (i) => {
        lab.user();
        letGo();
        part = i;
        show();
        if (lab.easy || known[i]) say();
        else lab.res?.set('', '');
      });
      host = el('div', 'lw-host');
      count = el('p', 'lw-count');
      p.body.append(host, count);
    },
    below: (p) => {
      lab.idea(p, D.ideas, D.ideaOk, D.ideaBad);
      // 실제 태양 전지 사진(이 박물관의 사진 표에서)
      const f = findPhoto(ENERGY_PHOTOS, 'renew-pv-array');
      const fig = f && photoFigure('energy', f, f.title);
      if (fig) p.body.appendChild(fig);
    },
    enter: () => {
      for (const e of ends) window.addEventListener(e, release);
      window.addEventListener('keyup', keyUp);
    },
    level: () => {
      known.fill(false);
      found.fill(false);
      calm();
      show();
    },
    reset: () => {
      part = 0;
      known.fill(false);
      found.fill(false);
      calm();
      show();
    },
    demo: () => {
      known.fill(true);
      const go = (i: number, at: number, f: () => void): void => {
        lab.after(at, () => ((part = i), show()));
        lab.after(at + 0.9, () => (f(), show(), say()));
      };
      go(0, 0.6, () => (sunK = 1));
      go(1, 3.2, () => (windK = 2));
      go(2, 5.8, press);
      lab.after(7.6, release);
      lab.after(8.0, press);
      lab.after(8.8, release);
      go(3, 9.4, () => (heat = 1));
      lab.after(10.6, () => (lab.demoing = false));
    },
    exit: () => {
      for (const e of ends) window.removeEventListener(e, release);
      window.removeEventListener('keyup', keyUp);
      partSeg = null;
      host = count = holdB = null;
      panel = null;
    }
  });
  tags.add(T.title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  PX.forEach((_, i) => PROBES.list.push({ name: `info${i}`, live: () => power(i) > 0, dots: [dots[i]!] }));

  const DUM = new THREE.Object3D();
  const nk = [0, 0, 0, 0];
  /** 압전 소자의 점이 지금 가는 쪽 */
  let way: 1 | -1 = 1;
  let w = 0;
  let py = 0.36;
  let idle = 0;
  let gx = 0;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 쉬는 동안: 네 부품이 차례로 일한다
        idle = (idle + d) % 12;
        const k = Math.floor(idle / 3);
        const u = idle % 3;
        const on = u > 0.5 && u < 2.6;
        sunK = k === 0 && on ? 1 : 0;
        windK = k === 1 && on ? 2 : 0;
        heat = k === 3 && on ? 1 : 0;
        const pr = k === 2 && on && u % 1 < 0.6;
        if (pr !== held) {
          pulse = 0.35;
          sign = pr ? 1 : -1;
        }
        held = pr;
      }
      pulse = Math.max(0, pulse - d);
      for (let i = 0; i < 4; i++) {
        const v = power(i);
        if (i === 2 && sign !== way) {
          way = sign;
          dots[2]!.setPath(way > 0 ? loops[2]! : [...loops[2]!].reverse());
        }
        dots[i]!.update(d, v > 0 ? 0.55 : 0);
        nk[i] = ease(nk[i]!, v > 0 ? (i === 2 ? 0.72 * sign : 0.72) : i === 1 && windK === 1 ? 0.06 : 0, d, i === 2 ? 14 : 6);
        DUM.position.copy(pivot(PX[i]!));
        DUM.rotation.set(TILT, 0, 0);
        DUM.rotateZ(-nk[i]!);
        DUM.scale.setScalar(1);
        DUM.updateMatrix();
        needle.setMatrixAt(i, DUM.matrix);
      }
      needle.instanceMatrix.needsUpdate = true;
      sun.set(0, sunK);
      w = ease(w, [0, 1.4, 11][windK]!, d, 3);
      prop.rotation.z += w * d;
      gust.visible = windK > 0;
      if (windK) {
        gx += d * (windK === 2 ? 0.9 : 0.25);
        for (let i = 0; i < 7; i++) {
          const u = (gx + i * 0.143) % 0.6;
          const a = i * 2.4;
          DUM.rotation.set(0, 0, 0);
          DUM.position.set(PX[1]! + Math.cos(a) * 0.05 * (1 + (i % 4)), 0.37 + Math.sin(a) * 0.05 * (1 + (i % 4)), PZ + 0.12 + (0.6 - u));
          DUM.scale.set(1, 1, (windK === 2 ? 0.16 : 0.07) * clamp01(Math.min(u, 0.6 - u) * 10) + 1e-4);
          DUM.updateMatrix();
          gust.setMatrixAt(i, DUM.matrix);
        }
        gust.instanceMatrix.needsUpdate = true;
      }
      py = ease(py, held ? 0.238 : 0.32, d, 22);
      pad.position.set(PX[2]!, py, PZ);
      plates.set(0, heat);
      cool.set(0, heat);
      void t;
    },
    dispose: () => lab.dispose()
  };
}
