// grow-kimchi 「항아리 속 시간 돌리기」 — 앞을 잘라 속이 보이는 옹기 하나. 두는 곳·소금·뚜껑을 정하고 날짜 바퀴를 돌리면 미생물이 먹이를 새콤한 맛으로 바꾼다.
// 셈(체험용): 익음 = 날짜 × 빠르기(서늘 0.14 · 따뜻 0.28) × 소금 몫(알맞게 1 · 안 넣음 0.55 · 아주 많이 0.12). 알맞음 0.62~0.9.
// 다른 미생물은 뚜껑을 열었거나 소금이 없을 때 날마다 는다. 실제 담그는 방법·숫자가 아니다(값 표에 온도·소금 줄이 없어 원리만).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, lerp, photoStand, plinthFor, rng, A_COLOR } from '../common';
import { BIG, EXP, RULE, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Seg, Lab, SMALL, Swarm, addPaint, addRow, bar, cylG, localGroup, paint, paintAll, pickSeg, worldOf } from '../kit';
import { leafG, lidG, onggiG } from '../plants';
import { paintG } from '../kit';

const D = EXP.kimchi;
const L = STATIONS['grow-kimchi'].labels;
const R = 0.42;
const HJ = 0.82;
const OK0 = 0.62;
const OK1 = 0.9;
const RATE = [0.14, 0.28];
const SALT = [0.55, 1, 0.12];

/** 배추 켜와 붉은 소(항아리 속, 반지름 r, 높이 h) */
function kimchiG(r: number, h: number): THREE.BufferGeometry {
  const q = rng(77);
  const list: THREE.BufferGeometry[] = [];
  const layers = 5;
  for (let k = 0; k < layers; k++) {
    const y = 0.05 + (k * h) / layers;
    const rr = r * [0.72, 0.9, 0.97, 0.95, 0.88][k]!;
    list.push(paint(0xefe9c4, cylG(rr * 0.93, h / layers - 0.018, 'y', 0, y + 0.02, 0, 26)));
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + k * 0.2;
      const lf = leafG(0.15, 0.12, 0.1 + q() * 0.35, -0.7, 0.4, 0.6, 5);
      lf.rotateY(a + (q() - 0.5) * 0.7);
      lf.translate(Math.sin(a) * (rr - 0.135), y + 0.045 + q() * 0.02, Math.cos(a) * (rr - 0.135));
      list.push(paintG(lf, i % 3 ? 0xd9dc8c : 0x9fbd5c));
    }
    list.push(paint(0xc8452c, cylG(rr * 0.95, 0.014, 'y', 0, y + h / layers - 0.02, 0, 26)));
  }
  return paintAll(list);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);
  // 볏짚 받침 위 옹기(앞 120° 를 잘라 속이 보인다), 곁에 온전한 작은 항아리 둘
  const JX = 0.1;
  const jar = onggiG(R, HJ, false, 2.1);
  jar.translate(JX, 0.04, 0.05);
  const inner = kimchiG(R * 0.93, HJ * 0.66);
  inner.translate(JX, 0.05, 0.05);
  const j1 = onggiG(0.22, 0.42, true, 0, 0x6b3a22);
  j1.translate(1.0, 0, -0.35);
  const j2 = onggiG(0.17, 0.32, true, 0, 0x84502e);
  j2.translate(1.02, 0, 0.22);
  addPaint(s, top, jar, inner, j1, j2, paint(0xd8b76a, cylG(R * 0.86, 0.04, 'y', JX, 0.02, 0.05, 32)));
  const lid = new THREE.Mesh(lidG(R * 0.94, 0), M.vc);
  g.add(lid);
  // 두는 곳을 보이는 판: 서늘하면 물빛, 따뜻하면 붉은빛 띠
  const mood = new THREE.Mesh(new THREE.TorusGeometry(R * 1.12, 0.02, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4aa0d8, toneMapped: false }));
  mood.position.set(JX, 0.03, 0.05);
  g.add(mood);

  // 앞이 열린 쪽 겉에 보이게: 잘린 면 앞 얇은 켜에 흩는다
  const face = (seed: number) => (i: number): [number, number, number] => {
    // 고르게 흩어지는 자리(황금비 걸음)
    const a = (((i * 0.618034 + seed * 0.137) % 1) - 0.5) * 1.5;
    const y = 0.1 + ((i * 0.754878 + seed * 0.291) % 1) * HJ * 0.62;
    const rr = R * (y < 0.2 ? 0.84 : 0.985);
    return [JX + Math.sin(a) * rr, y + 0.03, 0.05 + Math.cos(a) * rr];
  };
  const good = new Swarm(70, 0.0155, M.microbe, face(5), 0.008, 1.7);
  const other = new Swarm(40, 0.016, c.P.get('gw:otherM', () => new THREE.MeshStandardMaterial({ color: 0x7a5aa8, emissive: 0x7a5aa8, emissiveIntensity: 0.5 })), face(911), 0.01, 1);
  g.add(good.mesh, other.mesh);
  // 이름표가 무엇을 가리키는지 보이게, 같은 노란 알갱이를 접시에 담아 둔다
  addPaint(
    s,
    top,
    paint(0xe8e2d2, cylG(0.13, 0.02, 'y', -0.72, 0.01, 0.2, 28, 0.1)),
    paint(0xf4c83a, ...[0, 1, 2, 3, 4].map((i) => new THREE.SphereGeometry(0.026, 12, 8).scale(1.6, 1, 1).rotateY(i * 1.3).translate(-0.72 + Math.sin(i * 1.257) * 0.06, 0.044, 0.2 + Math.cos(i * 1.257) * 0.06)))
  );

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: A_COLOR });
  tg(L.jar!, JX, 0.075, 0.6);
  tg(L.microbe!, -0.72, 0.06, 0.4);
  tg(L.yard!, 1.0, 0.055, 0.6);
  photoStand(c, s, top, { lx: -0.92, lz: -0.55, y: 0.9, width: 0.56, index: 0 });
  photoStand(c, s, top, { lx: 0.86, lz: -0.7, y: 1.02, width: 0.5, index: 1 });

  let temp = 0;
  let salt = 1;
  let open = 0;
  let day = 0;
  let shown = 0;
  let okDay: [number, number] = [0, 0];
  let segs: Seg[] = [];
  let range: { set(v: number): void } | null = null;
  let bars: Bar[] = [];
  let fit: HTMLElement | null = null;
  let lidK = 0;

  const ripe = (d: number): number => clamp01(d * RATE[temp]! * SALT[salt]!);
  const badG = (d: number): number => clamp01(d * RATE[temp]! * ((open ? 0.75 : 0) + (salt === 0 ? 0.6 : 0)));
  const touch = (): void => {
    lab.user();
    lab.res?.set('', '');
  };
  const sync = (): void => {
    segs[0]?.set(temp);
    segs[1]?.set(salt);
    segs[2]?.set(open);
    range?.set(day);
  };
  const judge = (): void => {
    const v = ripe(day);
    const demo = lab.demoing;
    lab.demoing = false;
    if (day < 1) return lab.res?.set('bad', D.badEarly);
    if (open) return lab.res?.set('bad', D.badLid);
    if (salt === 0) return lab.res?.set('bad', D.badNoSalt);
    if (salt === 2) return lab.res?.set('bad', D.badMuch);
    if (v < OK0) return lab.res?.set('bad', D.badEarly);
    if (v > OK1) return lab.res?.set('bad', D.badLate);
    okDay[temp] = day;
    const v0 = { 곳: D.temps[temp]!, 수: day };
    if (lab.easy || demo) lab.res?.set('ok', fill(D.success, v0));
    else if (okDay[0] && okDay[1]) lab.res?.set('ok', fill(D.successN, { 가: okDay[0], 나: okDay[1] }));
    else lab.res?.set('info', fill(D.half, v0));
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['grow-kimchi'],
    exp: D,
    notes: ['exp', RULE, BIG, 'simple'],
    view: { pos: W(-0.3, 1.25, 2.55), target: W(0.05, 0.5, 0) },
    bubbleY: top + 1.75,
    controls: (p) => {
      segs = [
        pickSeg(p, D.temp, D.temps, 'temp', (i) => (touch(), (temp = i))),
        pickSeg(p, D.salt, D.salts, 'salt', (i) => (touch(), (salt = i)), 1),
        pickSeg(p, D.lid, D.lids, 'lid', (i) => (touch(), (open = i)))
      ];
      // 날짜 바퀴
      const row = p.body.appendChild(el('div', 'gw-sec', ''));
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = '0';
      inp.max = '10';
      inp.step = '1';
      inp.dataset.k = 'day';
      inp.setAttribute('aria-label', D.day);
      inp.style.cssText = 'width:100%;margin:2px 0;accent-color:#c08a2e';
      p.body.appendChild(inp);
      const label = (): void => {
        row.textContent = `${D.day} · ${day === 0 ? D.dayEnds[0] : day === 10 ? D.dayEnds[1] : fill(D.dayV, { 수: day })}`;
      };
      inp.addEventListener('input', () => {
        touch();
        day = Number(inp.value);
        label();
      });
      range = {
        set: (v) => {
          inp.value = String(v);
          label();
        }
      };
      const wrap = p.body.appendChild(el('div'));
      wrap.style.cssText = 'position:relative;display:flow-root';
      bars = [bar(wrap, D.sour, '#e8a13a')];
      fit = el('span');
      fit.dataset.k = 'fit';
      fit.style.cssText = `position:absolute;top:50%;transform:translateY(-50%);height:20px;left:${OK0 * 100}%;width:${(OK1 - OK0) * 100}%;border:2px solid #57c97b;background:rgba(87,201,123,.25);border-radius:6px;box-sizing:border-box`;
      fit.title = D.fit;
      wrap.appendChild(fit);
      bars.push(bar(p.body, D.food, '#7fae4e'), bar(p.body, D.good, '#e0bb3a'), bar(p.body, D.other, '#8a6ab8'));
      addRow(p, btn(D.go, 'go', () => (lab.user(), judge()), 'mk-btn mk-btn-primary'));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => {
      okDay = [0, 0];
      temp = 0;
      salt = 1;
      open = 0;
      day = 0;
      if (fit) fit.style.display = lab.easy ? '' : 'none';
      sync();
    },
    reset: () => {
      temp = 0;
      salt = 1;
      open = 0;
      day = 0;
      okDay = [0, 0];
      sync();
    },
    demo: () => {
      for (let i = 1; i <= 5; i++) lab.after(0.6 + i * 0.7, () => ((day = i), sync()));
      lab.after(5.4, judge);
    },
    exit: () => {
      segs = [];
      range = null;
      bars = [];
      fit = null;
    }
  });
  tags.add(STATIONS['grow-kimchi'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });

  const cool = new THREE.Color(0x4aa0d8);
  const warm = new THREE.Color(0xf0703a);
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      shown = ease(shown, lab.on ? day : 4, d, 3);
      lidK = ease(lidK, lab.on && open ? 1 : 0, d, 4);
      lid.position.set(JX + lidK * 0.02, HJ + 0.04 + lidK * 0.02, 0.05 - lidK * 0.38);
      lid.rotation.x = -lidK * 0.95;
      (mood.material as THREE.MeshBasicMaterial).color.copy(temp ? warm : cool);
      const v = ripe(shown);
      const b = badG(shown);
      // 먹이가 있을 때 늘고, 거의 다 바꾸면 더 늘지 않는다
      good.update(t, lerp(6, 70, clamp01(v * 1.25)) * (salt === 2 ? 0.5 : 1) * (1 - b * 0.35));
      other.update(t, 2 + b * 38);
      bars[0]?.set(v);
      bars[1]?.set(1 - v * 0.95);
      bars[2]?.set(clamp01(0.08 + v * 1.1) * (1 - b * 0.35));
      bars[3]?.set(0.04 + b * 0.96);
    },
    dispose: () => lab.dispose()
  };
}
