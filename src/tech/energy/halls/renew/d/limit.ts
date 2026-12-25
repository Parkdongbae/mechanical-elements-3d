// renew-limit 「해가 지고 바람이 멎으면?」 — 시각·하늘·바람을 바꾸면 태양광 전등과 풍력 전등이 따로 켜지고 꺼진다(EV2-019·020). 세 가지 때를 찾는다(보통은 구름 낀 낮까지 넷).
// 뒤 판: 좋은 점 셋·살필 점 셋을 같은 크기로. 어느 쪽이 답이라고 말하지 않는다.
// 보는 쪽 = 남쪽: 전지판이 보는 쪽을 향하고, 해는 오른쪽(동)에서 떠서 왼쪽(서)으로 진다.
// 그리기 호출: 하늘 1 · 별 1 · 해 1 · 구름 1 · 바람 점 1 · 날개 1 · 전구 2 · 전기 점 2 · 판 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, clamp01, ease, el, plinthFor, D_COLOR } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { FONT, roundRect } from '../../../../../musk/kit/text';
import { type Pt, type Seg, FlowDots, Lab, SMALL, addStat, boxG, cylG, localGroup, mergeGeos, pairG, pickSeg, rodG, shift, worldOf } from '../kit';
import { Bulbs, bladeG, genG, pvMat } from '../power';

const D = EXP.limit;
const L = STATIONS['renew-limit'].labels;
const PX = -0.68;
const TX = 0.62;
const HUB = 0.66;
/** 전선 두 가닥의 반 간격 */
const OFF: Pt = [0.024, 0, 0];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowD);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 뒤 판(좋은 점·살필 점) ──
  const bd = new Board(1840, 440, 2.3, 0.55, (q, w, h) => {
    q.fillStyle = '#262233';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    const col = (x: number, title: string, rows: string[], color: string): void => {
      q.fillStyle = 'rgba(255,255,255,.07)';
      roundRect(q, x, 22, 874, h - 44, 20);
      q.fill();
      q.textAlign = 'left';
      q.textBaseline = 'middle';
      q.fillStyle = color;
      q.font = `900 56px ${FONT}`;
      q.fillText(title, x + 34, 78);
      rows.forEach((t, i) => {
        const y = 170 + i * 88;
        q.fillStyle = color;
        q.beginPath();
        q.arc(x + 48, y, 11, 0, Math.PI * 2);
        q.fill();
        q.fillStyle = '#ffffff';
        let fs = 50;
        q.font = `800 ${fs}px ${FONT}`;
        while (q.measureText(t).width > 770) q.font = `800 ${--fs}px ${FONT}`;
        q.fillText(t, x + 78, y + 2);
      });
    };
    col(32, D.good, D.goods, '#8fd6ff');
    col(934, D.care, D.cares, '#ffcf7a');
  });
  bd.mesh.position.set(...W(0, 1.5, -0.62));
  bd.mesh.rotation.y = s.yaw;
  c.kit.root.add(bd.mesh);
  addStat(c, s, top, [boxG(2.36, 0.61, 0.03, 0, 1.5, -0.64), rodG([-1.1, 0, -0.66], [-1.1, 1.2, -0.66], 0.016), rodG([1.1, 0, -0.66], [1.1, 1.2, -0.66], 0.016)], M.woodDark);

  // ── 땅과 두 발전 장치 ──
  addStat(c, s, top, [boxG(2.5, 0.05, 1.46, 0, 0.025, 0)], M.grass);
  // 전지판: 보는 쪽(남)을 향해 35° 세움
  const pv = boxG(0.72, 0.025, 0.48, 0, 0, 0);
  pv.rotateX(0.61);
  pv.translate(PX, 0.3, 0.02);
  const rim = boxG(0.75, 0.02, 0.51, 0, -0.012, 0);
  rim.rotateX(0.61);
  rim.translate(PX, 0.3, 0.02);
  addStat(c, s, top, [pv], pvMat(c));
  addStat(c, s, top, [rim, rodG([PX - 0.26, 0.05, -0.12], [PX - 0.26, 0.37, -0.12], 0.014), rodG([PX + 0.26, 0.05, -0.12], [PX + 0.26, 0.37, -0.12], 0.014), rodG([PX - 0.26, 0.05, 0.16], [PX - 0.26, 0.19, 0.16], 0.014), rodG([PX + 0.26, 0.05, 0.16], [PX + 0.26, 0.19, 0.16], 0.014)], M.steel);
  // 풍력: 기둥 + 상자 속 발전기
  addStat(c, s, top, [cylG(0.022, HUB - 0.05, 'y', TX, (HUB + 0.02) / 2, -0.12, 18, 0.036)], M.wall);
  addStat(c, s, top, [boxG(0.1, 0.1, 0.24, TX, HUB + 0.02, -0.14)], M.glass);
  const gen = genG(0, 0, 0, 0.034, -0.045);
  for (const q of [...gen.iron, ...gen.copper]) {
    q.rotateY(Math.PI / 2);
    q.translate(TX, HUB + 0.02, -0.18);
  }
  addStat(c, s, top, gen.iron, M.iron);
  addStat(c, s, top, gen.copper, M.copper);
  const wa: Pt[] = [
    [PX, 0.17, 0.2],
    [PX, 0.06, 0.3],
    [PX, 0.06, 0.52]
  ];
  const wb: Pt[] = [
    [TX, HUB, -0.12],
    [TX, 0.06, -0.09],
    [TX, 0.06, 0.52]
  ];
  // 전선은 두 가닥(나가서 전등을 거쳐 되돌아오는 닫힌 길)
  addStat(c, s, top, [...pairG(wa, 0.0065, OFF), ...pairG(wb.slice(1), 0.0065, OFF)], M.copper);
  const bulbs = new Bulbs(c, s, top + 0.05, [[PX, 0, 0.56], [TX, 0, 0.56]], 0.085);
  bulbs.group.position.y = 0.05;

  // ── 하늘 ──
  const skyM = new THREE.MeshBasicMaterial({ color: 0x8fd0f2, toneMapped: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), skyM);
  sky.position.set(0, 0.6, -0.6);
  const starM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false });
  const stars = new THREE.InstancedMesh(new THREE.CircleGeometry(0.008, 8), starM, 26);
  const o = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    o.position.set(-1.12 + ((i * 0.7549) % 1) * 2.24, 0.45 + ((i * 0.5698) % 1) * 0.66, -0.595);
    o.scale.setScalar(0.7 + (i % 3) * 0.35);
    o.updateMatrix();
    stars.setMatrixAt(i, o.matrix);
  }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), c.P.get('rn:sun', () => new THREE.MeshBasicMaterial({ color: 0xffc93a, toneMapped: false })));
  const cg: THREE.BufferGeometry[] = [[0, 0, 0.15], [0.17, -0.02, 0.12], [-0.17, -0.02, 0.12], [0.08, 0.07, 0.11], [-0.1, 0.06, 0.1]].map(([x, y, r]) => {
    const q = new THREE.SphereGeometry(r!, 18, 12);
    q.scale(1, 0.7, 0.7);
    q.translate(x!, y!, 0);
    return q;
  });
  const cloud = new THREE.Mesh(mergeGeos(cg), c.P.get('rn:cloud', () => new THREE.MeshStandardMaterial({ color: 0xe6ebf0, emissive: 0x9aa6b2, emissiveIntensity: 0.35, roughness: 1 })));
  // 날개(비스듬히 고정)
  const rg: THREE.BufferGeometry[] = [cylG(0.026, 0.045, 'z', 0, 0, 0, 16), cylG(0.009, 0.1, 'z', 0, 0, -0.06, 10)];
  for (let i = 0; i < 3; i++) {
    const b = bladeG(0.36);
    b.rotateY(-0.6);
    b.translate(0, 0.02, 0);
    b.rotateZ((i * Math.PI * 2) / 3);
    rg.push(b);
  }
  const rotor = new THREE.Mesh(mergeGeos(rg), M.wall);
  rotor.position.set(TX, HUB + 0.02, 0.03);
  const wind = new FlowDots([[TX - 0.3, HUB + 0.2, 0.7], [TX - 0.3, HUB + 0.2, -0.5], [TX + 0.3, HUB - 0.16, 0.7], [TX + 0.3, HUB - 0.16, -0.5]], 24, 0.014, M.wind);
  const ea = new FlowDots(shift(wa, OFF), 6, 0.016, M.elec);
  const eb = new FlowDots(shift(wb, OFF), 12, 0.016, M.elec);
  g.add(sky, stars, sun, cloud, rotor, wind.mesh, ea.mesh, eb.mesh, bulbs.group);

  const tg = (t: string, x: number, y: number, z: number): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: D_COLOR });
  tg(L.pv!, PX + 0.32, 0.1, 0.36);
  tg(L.blade!, TX + 0.34, 0.2, 0.05);
  tg(L.lampA!, PX - 0.36, 0.11, 0.64);
  tg(L.lampB!, TX - 0.36, 0.11, 0.64);

  // ── 상태 ──
  let hour = 12;
  let cl = 0;
  let wd = 2;
  let got = [false, false, false, false];
  let won = false;
  let segs: Seg[] = [];
  let sl: { set(v: number): void } | null = null;
  let cloudBox: HTMLElement | null = null;
  let list: HTMLElement[] = [];
  let hint: HTMLElement | null = null;

  const day = (): boolean => hour >= 7 && hour <= 17;
  const need = (): number => (lab.easy ? 3 : 4);
  const paint = (): void => {
    if (cloudBox) cloudBox.style.display = lab.easy ? 'none' : '';
    list.forEach((e, i) => {
      e.style.display = i < need() ? '' : 'none';
      e.textContent = `${got[i] ? '✓' : '○'} ${[...D.finds, D.findCloud][i]}`;
    });
    if (hint) {
      const next = got.slice(0, need()).indexOf(false);
      hint.style.display = lab.easy && next >= 0 ? '' : 'none';
      hint.textContent = next >= 0 ? [...D.hints, D.hintCloud][next]! : '';
    }
  };
  const change = (): void => {
    const sunOn = day();
    const w = wd === 2;
    const had = got.filter(Boolean).length;
    if (sunOn && cl) got[3] = true;
    else if (sunOn && !w) got[0] = true;
    if (!sunOn) got[w ? 1 : 2] = true;
    paint();
    if (!won && got.slice(0, need()).every(Boolean)) {
      won = true;
      lab.demoing = false;
      return void lab.res?.set('ok', D.success);
    }
    // 찾아야 할 때를 새로 찾았으면 초록 줄로
    const k = got.filter(Boolean).length > had ? 'ok' : 'info';
    if (sunOn && cl) lab.res?.set(k, D.dim);
    else if (wd === 1) lab.res?.set(k, D.weak);
    else if (sunOn) lab.res?.set(k, w ? D.both : D.onlySun);
    else lab.res?.set(k, w ? D.onlyWind : D.none);
  };
  const sync = (): void => {
    sl?.set(hour);
    segs[0]?.set(cl);
    segs[1]?.set(wd);
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-limit'],
    exp: D,
    notes: ['simple'],
    view: { pos: W(0, 1.5, 3.0), target: W(0, 0.78, 0) },
    bubbleY: top + 2.0,
    controls: (p) => {
      const q = p.slider({
        label: D.hour,
        min: 0,
        max: 23,
        step: 1,
        value: 12,
        ends: D.hourEnds,
        format: (v) => fill(D.hourN, { 수: v }),
        onInput: (v) => {
          lab.user();
          hour = v;
          change();
        }
      });
      q.input.dataset.k = 'hour';
      sl = q;
      const n0 = p.body.childElementCount;
      const a = pickSeg(p, D.cloud, D.clouds, 'cloud', (i) => (lab.user(), (cl = i), change()));
      cloudBox = el('div');
      cloudBox.append(...[...p.body.children].slice(n0));
      p.body.appendChild(cloudBox);
      segs = [a, pickSeg(p, D.wind, D.winds, 'wind', (i) => (lab.user(), (wd = i), change()), 2)];
      p.body.appendChild(el('div', 'rn-sec', D.find));
      list = [0, 1, 2, 3].map((i) => {
        const e = el('p', 'rn-state');
        e.dataset.k = `find${i}`;
        p.body.appendChild(e);
        return e;
      });
      hint = el('p', 'rn-tip');
      p.body.appendChild(hint);
    },
    level: () => {
      got = [false, false, false, false];
      won = false;
      cl = 0;
      lab.res?.set('', '');
      sync();
      paint();
    },
    reset: () => {
      hour = 12;
      cl = 0;
      wd = 2;
      got = [false, false, false, false];
      won = false;
      sync();
      paint();
    },
    demo: () => {
      const t0 = lab.easy ? 0 : 3.4;
      if (t0) {
        lab.after(0.8, () => ((cl = 1), sync(), change()));
        lab.after(3.2, () => ((cl = 0), sync(), change()));
      }
      lab.after(t0 + 1.0, () => ((wd = 0), sync(), change()));
      lab.after(t0 + 3.2, () => ((wd = 2), sync(), change()));
      for (let i = 1; i <= 9; i++) lab.after(t0 + 4.2 + i * 0.25, () => ((hour = 12 + i), sync(), change()));
      lab.after(t0 + 8.6, () => ((wd = 0), sync(), change()));
    },
    exit: () => {
      segs = [];
      sl = null;
      cloudBox = hint = null;
      list = [];
    }
  });
  tags.add(STATIONS['renew-limit'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: D_COLOR });

  const noon = new THREE.Color(0x8fd0f2);
  const dusk = new THREE.Color(0xf0a878);
  const night = new THREE.Color(0x131a36);
  const grayS = new THREE.Color(0xaab4bd);
  let hh = 12;
  let ck = 0;
  let w = 0;
  let la = 1;
  let lb = 1;
  let auto = 9;
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (!lab.on) {
        // 전시 모습: 하루가 천천히 지나간다(바람은 한밤에 멎는다)
        auto = (auto + d * 0.8) % 24;
        hh = auto;
      } else hh = ease(hh, hour, d, 7);
      const cc = lab.on ? cl : 0;
      const ww = lab.on ? wd : hh > 21 || hh < 4 ? 0 : 2;
      ck = ease(ck, cc, d, 4);
      const up = Math.sin(((hh - 6) / 12) * Math.PI);
      const a = ((hh - 6) / 12) * Math.PI;
      sun.visible = up > -0.05;
      sun.position.set(Math.cos(a) * 1.08, 0.3 + Math.max(-0.1, up) * 0.72, -0.35);
      const lightK = clamp01(up * 2.2);
      skyM.color.copy(night).lerp(dusk, clamp01(up * 5 + 0.6)).lerp(noon, lightK);
      if (ck > 0.01) skyM.color.lerp(grayS, ck * 0.7 * lightK);
      starM.opacity = clamp01(-up * 3);
      cloud.visible = ck > 0.02;
      cloud.position.set(sun.position.x, sun.position.y - 0.02, -0.18);
      cloud.scale.setScalar(Math.max(0.01, ck));
      const wantA = up > 0.15 ? (cc ? 0.2 : 1) : 0;
      la = ease(la, wantA, d, 5);
      bulbs.set(0, la < 0.02 ? 0 : la);
      ea.update(d, la > 0.05 ? 0.12 + la * 0.3 : 0);
      w = ease(w, ww === 2 ? 4.2 : ww === 1 ? 0.35 : 0, d, 1.8);
      if (w < 0.02) w = 0;
      rotor.rotation.z -= w * d;
      wind.update(d, ww === 0 ? 0 : ww === 1 ? 0.35 : 1.1);
      lb = clamp01((w - 1.6) / 2);
      bulbs.set(1, lb);
      eb.update(d, lb > 0.05 ? 0.42 : 0);
      void t;
    },
    dispose: () => lab.dispose()
  };
}
