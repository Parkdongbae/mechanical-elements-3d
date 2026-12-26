// germ-scope — 놋쇠 판에 작은 렌즈를 박은 옛 현미경(크게 키운 모형). 나사를 돌리면 시료 바늘이 렌즈에서 멀어지거나 가까워지고, 둥근 그림판에 렌즈로 본 모습이 나온다.
// 렌즈와 시료 사이가 렌즈마다 정해진 거리와 맞아야 또렷하다. 배율이 낮으면 또렷해도 작게 보인다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, btn, ease, photoStand, plinthFor, rng, A_COLOR, OK_GREEN } from '../common';
import { EXP, RULE, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Seg, Lab, SMALL, addPaint, addRow, boxG, cylG, localGroup, mesh, paint, pickSeg, rodG, sphG, worldOf } from '../kit';

const D = EXP.scope;
const L = STATIONS['germ-scope'].labels;
/** 또렷한 자리(나사 눈금 0~100): [렌즈][시료] */
const BEST = [
  [64, 70],
  [30, 36]
];
const MX = -0.72;
const MZ = 0.14;
const YAW = 1.0;
const BR = 0.42;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const top = plinthFor(c, s, c.M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  const M = c.M;

  // ── 현미경: 판·렌즈는 멈춰 있고 시료 바늘과 나사만 움직인다 ──
  const mic = new THREE.Group();
  mic.position.set(MX, 0, MZ);
  mic.rotation.y = YAW;
  g.add(mic);
  const brass = 0xc99a3c;
  const dark = 0x8a6322;
  mesh(
    mic,
    M.vc,
    paint(0x5f3a20, cylG(0.3, 0.05, 'y', 0, 0.025, 0.1, 32)),
    paint(brass, boxG(0.34, 0.62, 0.025, 0, 0.4, 0), cylG(0.17, 0.025, 'z', 0, 0.71, 0, 28), boxG(0.12, 0.1, 0.05, 0, 0.09, 0)),
    // 렌즈를 물린 둥근 테(앞·뒤)
    paint(dark, new THREE.TorusGeometry(0.052, 0.014, 8, 28).translate(0, 0.62, 0.016), new THREE.TorusGeometry(0.052, 0.014, 8, 28).translate(0, 0.62, -0.016), ...[-0.13, 0.13].flatMap((x) => [0.16, 0.7].map((y) => cylG(0.012, 0.034, 'z', x, y, 0, 10)))),
    // 나사가 지나는 받침(판 아래쪽에 붙음)
    paint(dark, boxG(0.09, 0.09, 0.42, 0, 0.2, 0.22))
  );
  const lens = new THREE.Mesh(sphG(0.045, 0, 0.62, 0, 20), c.P.get('gm:lens', () => new THREE.MeshStandardMaterial({ color: 0x9fd8ea, emissive: 0x4fa8c8, emissiveIntensity: 0.35, roughness: 0.08 })));
  mic.add(lens);
  // 바늘 묶음(z 로 움직임): 세운 막대 + 바늘 + 시료
  const pin = new THREE.Group();
  mic.add(pin);
  mesh(pin, M.vc, paint(dark, boxG(0.05, 0.3, 0.035, 0, 0.38, 0)), paint(0xb9bec4, rodG([0, 0.52, 0], [0, 0.6, 0], 0.008, 8), rodG([0, 0.6, 0], [0, 0.612, 0], 0.004, 6)));
  const samples = [mesh(pin, M.vc, paint(0x7cc4e0, sphG(0.026, 0, 0.632, 0, 16))), mesh(pin, M.vc, paint(0xb98850, boxG(0.05, 0.045, 0.018, 0, 0.634, 0)))];
  // 조절 나사: 받침 끝에서 돌아간다
  const knob = new THREE.Group();
  knob.position.set(0, 0.2, 0.5);
  mic.add(knob);
  mesh(knob, M.vc, paint(0xb9bec4, cylG(0.014, 0.16, 'z', 0, 0, -0.04, 10)), paint(brass, cylG(0.06, 0.035, 'z', 0, 0, 0.05, 20), boxG(0.16, 0.03, 0.03, 0, 0, 0.05)));
  mesh(mic, M.vc, paint(0x5f3a20, boxG(0.05, 0.16, 0.06, 0, 0.09, 0.36)));

  // ── 둥근 그림판 ──
  let sample = 0;
  let lens1 = 0;
  let pos = 88;
  let cur = 88;
  const small = document.createElement('canvas');
  const sharp = document.createElement('canvas');
  sharp.width = sharp.height = 512;
  const paintSharp = (): void => {
    const q = sharp.getContext('2d')!;
    const k = lens1 ? 1 : 0.34;
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.fillStyle = sample ? '#f3e2bd' : '#cdeaf0';
    q.fillRect(0, 0, 512, 512);
    q.translate(256, 256);
    q.scale(k, k);
    const r = rng(sample ? 5 : 8);
    if (sample) {
      // 코르크: 벌집처럼 다닥다닥 붙은 작은 빈 방과 얇은 벽(방마다 크기와 꼴이 조금씩 다르게)
      const cw = 58;
      const ch = 50;
      q.fillStyle = '#8a5a2c';
      q.fillRect(-900, -900, 1800, 1800);
      for (let j = -18; j <= 18; j++)
        for (let i = -16; i <= 16; i++) {
          const x = i * cw + (j % 2 ? cw / 2 : 0) + (r() - 0.5) * 8;
          const y = j * ch + (r() - 0.5) * 7;
          q.fillStyle = r() > 0.5 ? '#fbf1d8' : '#f3e2b8';
          q.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
            const d = 28 + r() * 4;
            if (k) q.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
            else q.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
          }
          q.closePath();
          q.fill();
        }
    } else {
      // 물방울 속 작은 생물: 단순한 막대·둥근 알·타원(털이 난 것)
      for (let i = 0; i < 150; i++) {
        const x = (r() - 0.5) * 1500;
        const y = (r() - 0.5) * 1500;
        const a = r() * 6.3;
        q.save();
        q.translate(x, y);
        q.rotate(a);
        q.lineWidth = 5;
        if (i % 3 === 0) {
          q.fillStyle = '#6fb04a';
          q.strokeStyle = '#2f6a26';
          q.beginPath();
          q.ellipse(0, 0, 38, 20, 0, 0, 7);
          q.fill();
          q.stroke();
          q.lineWidth = 2.5;
          for (let h = 0; h < 14; h++) {
            const t = (h / 14) * 6.283;
            q.beginPath();
            q.moveTo(Math.cos(t) * 40, Math.sin(t) * 22);
            q.lineTo(Math.cos(t) * 50, Math.sin(t) * 31);
            q.stroke();
          }
        } else if (i % 3 === 1) {
          q.strokeStyle = '#2c6f80';
          q.lineCap = 'round';
          q.lineWidth = 13;
          q.beginPath();
          q.moveTo(-18, 0);
          q.lineTo(18, 0);
          q.stroke();
        } else {
          q.fillStyle = '#c98a2e';
          q.strokeStyle = '#7a4c10';
          q.beginPath();
          q.arc(0, 0, 11, 0, 7);
          q.fill();
          q.stroke();
        }
        q.restore();
      }
    }
  };
  const err = (): number => cur - BEST[lens1]![sample]!;
  const board = new Board(512, 512, BR * 2, BR * 2, (q, w) => {
    const e = Math.abs(err());
    // 흐림: 작게 줄였다가 키운다(어긋난 만큼 더 작게)
    const px = Math.max(5, Math.round(w / (1 + Math.max(0, e - 1.5) * 1.9)));
    small.width = small.height = px;
    const sg = small.getContext('2d')!;
    sg.imageSmoothingEnabled = true;
    sg.imageSmoothingQuality = 'high';
    sg.drawImage(sharp, 0, 0, px, px);
    q.imageSmoothingEnabled = true;
    q.imageSmoothingQuality = 'high';
    const pad = w / px;
    q.drawImage(small, -pad, -pad, w + pad * 2, w + pad * 2);
    const v = q.createRadialGradient(w / 2, w / 2, w * 0.32, w / 2, w / 2, w * 0.5);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(20,16,8,.55)');
    q.fillStyle = v;
    q.fillRect(0, 0, w, w);
  });
  board.mesh.geometry.dispose();
  board.mesh.geometry = new THREE.CircleGeometry(BR, 48);
  board.mesh.position.set(0.3, 0.6, -0.12);
  g.add(board.mesh);
  addPaint(s, top, paint(0x3a3f44, cylG(BR + 0.02, 0.03, 'z', 0.3, 0.6, -0.145, 48), boxG(0.06, 0.2, 0.05, 0.3, 0.1, -0.16)), paint(0x5f3a20, boxG(0.5, 0.03, 0.26, 0.3, 0.015, -0.14)));
  const rimMat = new THREE.MeshBasicMaterial({ color: 0x8a6322, toneMapped: false });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(BR + 0.012, 0.022, 10, 64).translate(0.3, 0.6, -0.115), rimMat);
  g.add(rim);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.lens!, MX + 0.02, 0.97, MZ);
  tg(L.knob!, MX + 0.2, 0.06, 0.62);
  tg(L.view!, 0.3, 0.06, 0.05);
  photoStand(c, s, top, 'germ-scope-leeuwenhoek', { lx: 1.05, lz: -0.45, y: 0.66, width: 0.36 });
  photoStand(c, s, top, 'germ-scope-cork', { lx: -0.72, lz: -0.66, y: 1.2, width: 0.32 });

  // ── 상태 ──
  let done = [false, false];
  let input: { set(v: number): void } | null = null;
  let segS: Seg | null = null;
  let segL: Seg | null = null;
  let last = '';
  const tol = (): number => (lab.easy ? 5 : 3);
  const look = (): void => {
    cur = pos;
    const e = err();
    if (e < -tol()) lab.res?.set('bad', D.near);
    else if (e > tol()) lab.res?.set('bad', D.far);
    else if (!lens1) lab.res?.set('bad', D.weak);
    else {
      done[sample] = true;
      const more = !lab.easy && !lab.demoing && !done.every(Boolean) ? fill(D.more, { 다음: D.samples[1 - sample]! }) : '';
      lab.demoing = false;
      lab.res?.set(more ? 'info' : 'ok', D.ok[sample]! + more);
    }
  };
  const lab: Lab = new Lab(c, s, {
    text: STATIONS['germ-scope'],
    exp: D,
    notes: ['exp', RULE, 'bigger', 'simple'],
    view: { pos: W(0.16, 1.25, 2.55), target: W(0.12, 0.52, 0) },
    bubbleY: top + 1.7,
    controls: (p) => {
      segS = pickSeg(p, D.sample, D.samples, 'sample', (i) => (lab.user(), (sample = i), segS?.set(i)));
      segL = pickSeg(p, D.lens, D.lenses, 'lens', (i) => (lab.user(), (lens1 = i), segL?.set(i)));
      const sl = p.slider({ label: D.knob, min: 0, max: 100, step: 1, value: pos, format: () => '', ends: D.ends, onInput: (v) => (lab.user(), (pos = v), input?.set(v)) });
      sl.input.dataset.k = 'knob';
      input = sl;
      addRow(p, btn(D.go, 'go', () => (lab.user(), look()), 'mk-btn mk-btn-primary'));
    },
    reset: () => {
      sample = lens1 = 0;
      pos = 88;
      done = [false, false];
      input?.set(pos);
      segS?.set(0);
      segL?.set(0);
    },
    demo: () => {
      lab.after(1.2, () => ((lens1 = 1), segL?.set(1)));
      for (let i = 1; i <= 12; i++) lab.after(1.8 + i * 0.22, () => ((pos = 88 - (i / 12) * 58), input?.set(pos)));
      lab.after(5.2, look);
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    exit: () => {
      input = null;
      segS = segL = null;
    }
  });
  tags.add(STATIONS['germ-scope'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  paintSharp();

  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      const prev = cur;
      cur = Math.abs(cur - pos) < 0.05 ? pos : ease(cur, pos, d, 10);
      knob.rotation.z += (cur - prev) * 0.35;
      pin.position.z = 0.085 + (cur / 100) * 0.3;
      samples.forEach((m, i) => (m.visible = i === sample));
      lens.scale.setScalar(1);
      const k = `${sample}|${lens1}|${cur.toFixed(1)}`;
      if (k !== last) {
        const base = `${sample}|${lens1}`;
        if (!last.startsWith(base)) paintSharp();
        last = k;
        board.redraw();
      }
      rimMat.color.set(lab.on && lab.easy && Math.abs(err()) <= tol() ? OK_GREEN : 0x8a6322);
    },
    dispose: () => lab.dispose()
  };
}
