// phone-share 「신호 나누어 쓰기」: 기지국 탑(실물보다 작게 줄인 모형) + 세 사람(전화기 색으로 구분) + 「길 나누기 판」(가로 = 시간, 세로 = 주파수).
// 판의 색 블록이 왼쪽으로 흘러간다: 시간 나누기 = 칸(시간)마다 한 사람, 주파수 나누기 = 줄(주파수)마다 한 사람,
// 부호 나누기 = 모든 칸에 모든 사람의 무늬가 겹치고, 아래 작은 판에서 「내 부호」로 내 것만 골라낸다. 사람이 늘면 잡음 막대가 오른다(모형 값).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { emissive } from '../../../../musk/kit/mats';
import { FONT, css } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, light, person, rod, roundPlinth } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, head, tail } from './ui';

const SX = -0.6;
const SZ = -9.4; // 판 자리
const TOWER: [number, number] = [-2.9, -12.0];
const COLS = [0xff5a6e, 0x3fd0ff, 0xffc83a, 0x7be36a, 0xc78bff, 0xff9a4a, 0x4fe3c8, 0xf0f0f0];
const PEOPLE: [number, number, number][] = [
  [1.3, -12.2, -1.9],
  [2.1, -10.9, -1.6],
  [1.5, -8.6, -1.2]
];

export function buildShare(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.share;
  // ── 기지국 탑(격자 기둥 + 안테나 판 셋) ──
  const [tx, tz] = TOWER;
  roundPlinth(c, tx, tz, 0.7, 0.12);
  const steel = c.M.caseSilver;
  const H = 3.6;
  const legs: [number, number][] = [
    [-0.32, -0.32],
    [0.32, -0.32],
    [0.32, 0.32],
    [-0.32, 0.32]
  ];
  for (const [dx, dz] of legs) c.statics.add(rod([tx + dx, 0.12, tz + dz], [tx + dx * 0.25, H, tz + dz * 0.25], 0.028, steel, 6));
  for (let k = 1; k < 8; k++) {
    const y = 0.12 + (k / 8) * (H - 0.12);
    const s = 1 - (k / 8) * 0.75;
    for (let i = 0; i < 4; i++) {
      const a = legs[i]!;
      const b = legs[(i + 1) % 4]!;
      c.statics.add(rod([tx + a[0] * s, y, tz + a[1] * s], [tx + b[0] * s, y, tz + b[1] * s], 0.012, steel, 4));
      const yn = 0.12 + ((k + 1) / 8) * (H - 0.12);
      const sn = 1 - ((k + 1) / 8) * 0.75;
      if (k < 7) c.statics.add(rod([tx + a[0] * s, y, tz + a[1] * s], [tx + b[0] * sn, yn, tz + b[1] * sn], 0.008, steel, 4));
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.05), c.M.white);
    p.position.set(tx + Math.cos(a) * 0.18, H + 0.1, tz + Math.sin(a) * 0.18);
    p.rotation.y = -a + Math.PI / 2;
    c.statics.add(p);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), c.M.glow);
  beacon.position.set(tx, H + 0.48, tz);
  c.statics.add(beacon);
  c.kit.collider.addCircle(tx, tz, 0.85);
  tags.push({ text: T.tower, pos: [tx + 0.6, 1.1, tz + 0.7], yaw: 0.4 }, { text: T.scale, pos: [tx + 0.6, 0.86, tz + 0.7], yaw: 0.4, color: 0x8a9aa0 });

  // ── 세 사람 + 손에 든 전화기(색) + 기지국으로 오가는 빛 점 ──
  const dots: FlowDots[] = [];
  PEOPLE.forEach(([px, pz, yaw], i) => {
    const p = person(c.M.mannequin, 1.66);
    p.position.set(px, 0, pz);
    p.rotation.y = yaw;
    c.statics.add(p);
    const ph = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.012), c.P.get(`ph:user${i}`, () => emissive(COLS[i]!, 2.4)));
    const hand = new THREE.Vector3(0.24, 1.42, 0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    ph.position.set(px + hand.x, hand.y, pz + hand.z);
    ph.rotation.y = yaw;
    c.statics.add(ph);
    c.kit.collider.addCircle(px, pz, 0.35);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(tx, H + 0.1, tz), new THREE.Vector3((tx + px) / 2, H + 0.6, (tz + pz) / 2), new THREE.Vector3(px + hand.x, hand.y + 0.05, pz + hand.z));
    const d = new FlowDots(curve, { count: 18, color: COLS[i], size: 0.07, speed: 1.4 });
    c.kit.root.add(d);
    dots.push(d);
  });

  // ── 길 나누기 판(캔버스, 그리기 호출 1) ──
  const CW = 1024;
  const CH = 704;
  const cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = CH;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const BW = 2.6;
  const BH = (BW * CH) / CW;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: tex }));
  const BY = 0.95 + BH / 2;
  board.position.set(SX, BY, SZ + 0.04);
  c.kit.root.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.1, BH + 0.1, 0.05), c.M.frame);
  back.position.set(SX, BY, SZ);
  c.statics.add(back);
  for (const dx of [-BW / 2 + 0.2, BW / 2 - 0.2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), c.M.frame);
    leg.position.set(SX + dx, 0.475, SZ - 0.02);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(BW, 0.06, 0.5), c.M.frame);
  foot.position.set(SX, 0.03, SZ);
  c.statics.add(foot);
  c.kit.collider.addBox(SX, SZ, BW / 2 + 0.1, 0.3);
  light(c, [SX, 5.8, SZ + 3], [SX, BY, SZ], { intensity: 120, angle: 0.4, lens: 'mid' });

  let mode = 0;
  let users = 3;
  let phase = 0;
  let redraw = 0;
  const demo = new Demo();
  let meter: { set(k: number, text?: string): void } | null = null;
  let note: HTMLElement | null = null;
  let modePick: { set(i: number): void } | null = null;
  let uSlider: { set(v: number): void } | null = null;
  const NT = 12;
  const NF = 8;
  const gx0 = 130;
  const gy0 = 70;
  const gw = CW - gx0 - 40;
  const gh = 440;
  const paint = (): void => {
    g.fillStyle = '#0b1214';
    g.fillRect(0, 0, CW, CH);
    g.strokeStyle = css(0x19b7a8);
    g.lineWidth = 4;
    g.strokeRect(2, 2, CW - 4, CH - 4);
    g.fillStyle = '#ffffff';
    g.font = `800 34px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(T.modes[mode]!, 24, 18);
    g.textAlign = 'right';
    g.fillStyle = '#9fd8d2';
    g.font = `700 28px ${FONT}`;
    g.fillText(T.people(users), CW - 24, 22);
    // 축
    g.fillStyle = '#9fb4b6';
    g.font = `700 26px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(T.axisTime, gx0 + gw / 2, gy0 + gh + 8);
    g.save();
    g.translate(60, gy0 + gh / 2);
    g.rotate(-Math.PI / 2);
    g.textBaseline = 'middle';
    g.fillText(T.axisFreq, 0, 0);
    g.restore();
    const cw = gw / NT;
    const ch = gh / NF;
    const off = (phase % 1) * cw;
    g.save();
    g.beginPath();
    g.rect(gx0, gy0, gw, gh);
    g.clip();
    for (let k = -1; k <= NT; k++) {
      const col = Math.floor(phase) + k; // 흐르는 시간 칸 번호
      const x = gx0 + (k + 1) * cw - off - cw;
      for (let r = 0; r < NF; r++) {
        const y = gy0 + r * ch;
        if (mode === 0) {
          const u = ((col % users) + users) % users;
          g.fillStyle = css(COLS[u]!);
          g.fillRect(x + 3, y + 3, cw - 6, ch - 6);
        } else if (mode === 1) {
          const u = r % users;
          if (r < Math.max(users, NF)) {
            g.fillStyle = css(COLS[u]!);
            g.fillRect(x + 1, y + 3, cw - 2, ch - 6);
          }
        } else {
          // 모든 사람의 무늬가 겹친다(사람마다 다른 기울기의 줄무늬)
          g.fillStyle = '#101a1c';
          g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
          for (let u = 0; u < users; u++) {
            g.strokeStyle = css(COLS[u]!) + '90';
            g.lineWidth = 2.5;
            const step = 14 + u * 5;
            g.beginPath();
            for (let s = -ch; s < cw; s += step) {
              const flip = ((col * 7 + u * 3 + r) % 2) * 2 - 1;
              g.moveTo(x + s, y + (flip > 0 ? 0 : ch));
              g.lineTo(x + s + ch * 0.6, y + (flip > 0 ? ch : 0));
            }
            g.stroke();
          }
        }
      }
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 2;
    g.strokeRect(gx0, gy0, gw, gh);
    // 아래 줄: 사람 색 견본 / 부호 나누기면 골라낸 내 신호
    const by = gy0 + gh + 56;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    if (mode === 2) {
      g.fillStyle = '#ffffff';
      g.font = `700 26px ${FONT}`;
      g.fillText(T.picked, 24, by + 30);
      const x0 = 420;
      const w = CW - x0 - 40;
      g.fillStyle = '#132022';
      g.fillRect(x0, by, w, 60);
      const noise = (users - 1) / 7;
      for (let i = 0; i < 40; i++) {
        const on = ((Math.floor(phase * 2) + i) % 5) < 3;
        g.fillStyle = css(COLS[0]!);
        g.fillRect(x0 + i * (w / 40) + 2, by + (on ? 8 : 34), w / 40 - 4, 18);
      }
      g.fillStyle = 'rgba(255,255,255,0.55)';
      const n = Math.round(noise * 160);
      for (let i = 0; i < n; i++) {
        const rx = (Math.sin(i * 12.9898 + phase * 3.1) * 43758.5453) % 1;
        const ry = (Math.sin(i * 78.233 + phase * 1.7) * 12345.678) % 1;
        g.fillRect(x0 + Math.abs(rx) * w, by + Math.abs(ry) * 60, 4, 4);
      }
    } else {
      for (let u = 0; u < users; u++) {
        g.fillStyle = css(COLS[u]!);
        g.beginPath();
        g.arc(60 + u * 110, by + 30, 18, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = `700 24px ${FONT}`;
        g.fillText(String(u + 1), 86 + u * 110, by + 31);
      }
    }
    tex.needsUpdate = true;
  };
  paint();
  const apply = (): void => {
    const k = mode === 2 ? (users - 1) / 7 : 0.04;
    meter?.set(k, '');
    if (note) note.textContent = mode === 2 ? T.modeNote[2]! : `${T.modeNote[mode]} ${T.noMix}`;
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      modePick = x.panel.choices(T.modes, (i) => ((mode = i), demo.stop(), apply()), mode);
      uSlider = x.panel.slider({ label: T.users, min: 3, max: 8, value: users, format: (v) => T.people(v), onInput: (v) => ((users = v), demo.stop(), apply()) });
      meter = x.panel.meter(T.noise);
      note = x.panel.text([''], 'mk-exp-note');
      demoButton(x, () =>
        demo.start([
          [0, () => ((mode = 0), (users = 3), modePick?.set(0), uSlider?.set(3), apply())],
          [3, () => ((mode = 1), modePick?.set(1), apply())],
          [6, () => ((mode = 2), modePick?.set(2), apply())],
          [9, () => ((users = 8), uSlider?.set(8), apply())]
        ])
      );
      tail(x, T);
      apply();
      x.focus({ pos: [SX + 0.3, BY + 0.1, SZ + 4.2], target: [SX - 0.5, BY - 0.2, SZ] });
      x.setOrbitLimits(2, 7);
    },
    update() {},
    exit() {
      demo.stop();
      meter = null;
      note = null;
      modePick = null;
      uSlider = null;
    }
  };
  c.kit.station({ id: 'phone-share', title: T.title, pos: [SX, SZ + 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.0, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      phase += dt * 1.2;
      redraw -= dt;
      if (redraw <= 0) {
        // 판이 보일 만한 거리에서만 다시 그린다(멀면 1초에 한 번)
        const cam = c.kit.camera.position;
        const far = Math.hypot(cam.x - SX, cam.z - SZ) > 16;
        redraw = far ? 1 : 1 / 15;
        paint();
      }
      for (const d of dots) d.update(dt);
    }
  };
}
