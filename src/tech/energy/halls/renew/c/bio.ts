// renew-bio 「바이오와 폐기물 에너지」 — 카드(타는 쓰레기·바이오매스) → 고형 연료 기계 → 연료 덩이 → 아궁이의 열 → 물통의 증기 → 터빈 → 발전기 → 집(전기),
// 그리고 아궁이의 열은 따로 관을 따라 집을 데운다(열과 전기를 함께 얻는다, EV2-017).
// 실패: 타지 않는 카드는 튕겨 나옴 / 연료 없음 / 세 덩이보다 적으면 물이 덜 데워져 터빈이 안 돈다(그 뒤 카드가 제자리로 돌아온다).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, clamp01, ease, el, plinthFor, C_COLOR, HEAT } from '../common';
import { EXP, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, Flame, FlowDots, Lab, Puffs, SMALL, addRow, addStat, bar, boxG, cylG, localGroup, pairG, rodG, shift, steamMat, worldOf } from '../kit';
import { CardSet, Village, cardFace, genG, turbineG } from '../power';
import { cardIcon } from '../icons';

const D = EXP.bio;
const L = STATIONS['renew-bio'].labels;
const N = 6;
const NEED = 3;
const BURN = [true, false, true, false, true, true];
const BIO = [false, false, true, false, true, false];
/** 기계·아궁이·터빈·발전기·집 자리 */
const MX = -0.98;
const Z = -0.22;
const FX = -0.24;
const TX = 0.22;
const TY = 0.26;
const GX = 0.58;
const HX = 1.02;
/** 기계 줄을 올린 단의 높이 */
const UP = 0.24;
/** 전선 두 가닥의 반 간격 */
const OFF: Pt = [0, 0, 0.026];

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  // 카드 줄은 전시대 윗면(base)에, 기계 줄은 한 단 높은 곳(top)에 둔다(카드에 가리지 않게)
  const base = plinthFor(c, s, M.glowC);
  const top = base + UP;
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // ── 움직이지 않는 것 ──
  addStat(c, s, base, [boxG(1.98, 0.03, 0.14, -0.2, 0.015, 0.62), boxG(1.98, 0.05, 0.02, -0.2, 0.04, 0.68)], M.wood);
  addStat(c, s, base, [boxG(2.5, UP, 0.96, 0, UP / 2, -0.24)], M.stone);
  // 기계: 몸 + 위 깔때기 + 나오는 미끄럼판
  const hop = new THREE.CylinderGeometry(0.24, 0.1, 0.16, 4, 1, true);
  hop.rotateY(Math.PI / 4);
  hop.translate(MX, 0.5, Z);
  const chute = boxG(0.24, 0.015, 0.15, 0, 0, 0);
  chute.rotateZ(-0.45);
  chute.translate(MX + 0.26, 0.13, Z);
  addStat(c, s, top, [boxG(0.32, 0.36, 0.34, MX, 0.24, Z), chute, boxG(0.3, 0.02, 0.2, MX + 0.44, 0.03, Z)], M.steel);
  const hopM = c.P.get('rn:hopper', () => new THREE.MeshStandardMaterial({ color: 0x5a6670, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide }));
  addStat(c, s, top, [hop, boxG(0.36, 0.05, 0.38, MX, 0.03, Z)], hopM);
  // 아궁이 + 위 물통
  addStat(c, s, top, [boxG(0.05, 0.28, 0.32, FX - 0.15, 0.14, Z), boxG(0.05, 0.28, 0.32, FX + 0.15, 0.14, Z), boxG(0.3, 0.28, 0.04, FX, 0.14, Z - 0.14), boxG(0.36, 0.04, 0.32, FX, 0.3, Z)], M.brick);
  addStat(c, s, top, [cylG(0.13, 0.26, 'y', FX, 0.45, Z, 28), cylG(0.05, 0.05, 'y', FX, 0.6, Z, 18)], M.copper);
  // 증기관 → 터빈
  addStat(c, s, top, [rodG([FX, 0.62, Z], [FX, 0.7, Z], 0.022, 12), rodG([FX, 0.7, Z], [TX - 0.06, 0.7, Z], 0.022, 12), rodG([TX - 0.06, 0.7, Z], [TX - 0.06, TY + 0.09, Z], 0.022, 12)], M.copper);
  addStat(c, s, top, [boxG(0.04, TY, 0.05, TX - 0.13, TY / 2, Z), boxG(0.04, TY, 0.05, TX + 0.13, TY / 2, Z)], M.iron);
  const gen = genG(GX, TY, Z, 0.1, 0);
  addStat(c, s, top, gen.iron, M.iron);
  addStat(c, s, top, gen.copper, M.copper);
  const wire: Pt[] = [
    [GX, TY + 0.1, Z],
    [GX + 0.14, 0.52, Z],
    [HX, 0.38, Z + 0.02]
  ];
  // 전선은 두 가닥(발전기에서 나가 집을 거쳐 되돌아오는 닫힌 길)
  addStat(c, s, top, pairG(wire, 0.0065, OFF), M.copper);
  addStat(c, s, top, [rodG([GX + 0.14, 0, Z], [GX + 0.14, 0.53, Z], 0.012), boxG(0.025, 0.014, 0.09, GX + 0.14, 0.505, Z)], M.woodDark);
  // 열이 가는 관(아궁이 → 집)
  const heatPath: Pt[] = [
    [FX + 0.05, 0.05, Z + 0.17],
    [FX + 0.05, 0.03, 0.14],
    [HX, 0.03, 0.14],
    [HX, 0.03, Z + 0.16]
  ];
  addStat(c, s, top, heatPath.slice(1).map((p, i) => rodG(heatPath[i]!, p, 0.018, 12)), M.brass);
  const home = new Village(c, s, top, [[HX, 0, Z]], 0.3);

  // ── 움직이는 것 ──
  const cards = new CardSet(N, 0.26, 0.32, (q, i, w, h) => cardFace(q, w, h, D.cards[i]!, '#4a4038', (a, x, y, r) => cardIcon(a, D.cards[i]!, x, y, r)));
  const fuelM = c.P.get('rn:pellet', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8a6238 : 0x6b4a28, roughness: 0.95 }));
  const fuel = new THREE.InstancedMesh(cylG(0.03, 0.085, 'x', 0, 0, 0, 12), fuelM, NEED * 4);
  fuel.frustumCulled = false;
  const flame = new Flame(8, 0.1, 0.22);
  flame.mesh.position.set(FX, 0.06, Z + 0.03);
  const spin = new THREE.Mesh(turbineG(1.05, 0.48, 0.14), M.steel);
  spin.position.set(TX, TY, Z);
  const white = c.P.get('rn:steamDot', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45 }));
  const steam = new FlowDots([[FX, 0.6, Z + 0.03], [FX, 0.71, Z + 0.03], [TX - 0.06, 0.71, Z + 0.03], [TX - 0.06, TY + 0.06, Z + 0.03]], 13, 0.019, white);
  const heat = new FlowDots(heatPath.map(([x, y, z]) => [x, y + 0.02, z + 0.005] as Pt), 20, 0.017, M.heat);
  const elec = new FlowDots(shift(wire, OFF), 10, 0.0155, M.elec);
  const puffs = new Puffs(6, steamMat(c));
  g.add(cards.mesh, fuel, flame.mesh, spin, steam.mesh, heat.mesh, elec.mesh, puffs.mesh, home.win.mesh);

  const tg = (t: string, x: number, y: number, z: number, col = C_COLOR): void => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color: col });
  tg(L.press!, MX + 0.02, 0.24, Z + 0.19);
  tg(L.fuel!, MX + 0.42, 0.04, Z + 0.24);
  tg(L.fire!, FX, 0.3, Z + 0.18, HEAT);
  tg(L.steam!, FX + 0.14, 0.8, Z);
  tg(L.turbine!, TX + 0.03, 0.44, Z + 0.08);
  tg(L.gen!, GX - 0.02, 0.075, Z + 0.16);
  tg(L.home!, HX - 0.05, 0.64, Z + 0.05);

  // ── 상태 ──
  const used: number[] = Array(N).fill(0); // 0 앞줄 · 1 기계로 들어감
  const cur: THREE.Vector3[] = [];
  const size: number[] = Array(N).fill(1);
  let bounce = -1;
  let bt = 0;
  /** 기계에서 나온 덩이 수(카드가 들어간 뒤 잠깐 있다가 는다) */
  let lumps = 0;
  /** 0 쉼 · 1 태우는 중(넉넉함) · 2 태우는 중(모자람) */
  let fire = 0;
  let ft = 0;
  let hot = 0;
  let w = 0;
  let done = false;
  let btns: HTMLButtonElement[] = [];
  let fb: Bar | null = null;
  let moved = true;
  const home0 = (i: number): Pt => [-1.03 + i * 0.33, 0.185 - UP, 0.6];
  for (let i = 0; i < N; i++) cur.push(new THREE.Vector3(...home0(i)));

  const paint = (): void => {
    btns.forEach((b, i) => {
      b.disabled = !!used[i] || fire > 0;
      b.classList.toggle('done', !!used[i]);
      b.textContent = lab.easy ? `${D.cards[i]} · ${D.kinds[i]}` : D.cards[i]!;
    });
    fb?.set(lumps / NEED, fill('{수} / 3', { 수: lumps }));
  };
  const add = (i: number): void => {
    if (used[i] || fire) return;
    if (!BURN[i]) {
      bounce = i;
      bt = 0;
      lab.res?.set('bad', fill(D.badCard, { 카드: D.cards[i]! }));
      return;
    }
    if (used.filter(Boolean).length >= NEED) return void lab.res?.set('info', D.full);
    used[i] = 1;
    const n = used.filter(Boolean).length;
    lab.res?.set('info', n >= NEED ? D.full : fill(BIO[i] ? D.okBio : D.okWaste, { 카드: D.cards[i]! }));
    paint();
    lab.after(1.0, () => {
      lumps = used.filter(Boolean).length;
      paint();
    });
  };
  const burn = (): void => {
    if (fire) return;
    const n = used.filter(Boolean).length;
    if (!n) return void lab.res?.set('bad', D.badNone);
    lumps = n;
    ft = 0;
    if (n < NEED) {
      fire = 2;
      lab.res?.set('bad', fill(D.badFew, { 수: n }));
    } else {
      fire = 1;
      lab.res?.set('info', D.burning);
    }
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['renew-bio'],
    exp: D,
    notes: ['simple', 'size'],
    view: { pos: W(-0.05, 1.36, 2.8), target: W(0, 0.22, 0) },
    bubbleY: top + 1.55,
    controls: (p) => {
      p.body.appendChild(el('div', 'rn-sec', D.pick));
      const box = el('div', 'rn-pick');
      btns = D.cards.map((_, i) => btn('', `card${i}`, () => (lab.user(), add(i)), ''));
      box.append(...btns);
      p.body.appendChild(box);
      fb = bar(p.body, D.fuel,'rgba(196,106,60,.85)');
      addRow(p, btn(D.burn, 'burn', () => (lab.user(), burn()), 'mk-btn mk-btn-primary'));
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: paint,
    reset: () => {
      used.fill(0);
      bounce = -1;
      lumps = fire = 0;
      ft = 0;
      done = false;
      moved = true;
      paint();
    },
    demo: () => {
      lab.after(0.7, () => add(0));
      lab.after(2.1, () => add(2));
      lab.after(3.5, () => add(5));
      lab.after(5.2, burn);
    },
    exit: () => {
      btns = [];
      fb = null;
    }
  });
  tags.add(STATIONS['renew-bio'].title, W(0, -0.24 - UP, 0.815), { yaw: s.yaw, color: C_COLOR });

  const o = new THREE.Object3D();
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      if (bounce >= 0 && (bt += d) > 1) bounce = -1;
      if (lab.on || moved) {
        moved = false;
        for (let i = 0; i < N; i++) {
          const h = home0(i);
          const p = cur[i]!;
          let k = 7;
          let tx = h[0];
          let ty = h[1];
          let tz = h[2];
          let sc = 1;
          if (used[i]) {
            // 깔때기 위로 떠갔다가 안으로 들어간다
            const near = Math.hypot(p.x - MX, p.z - Z) < 0.1;
            tx = MX;
            tz = Z;
            ty = near ? 0.4 : 0.82;
            sc = near ? 0.02 : 0.8;
            k = 6;
          } else if (i === bounce) {
            const u = clamp01(bt);
            const go = u < 0.45 ? u / 0.45 : 1 - (u - 0.45) / 0.55;
            p.set(h[0] + (MX - h[0]) * go, h[1] + go * 0.55 + Math.sin(u * Math.PI) * 0.14, h[2] + (Z - h[2]) * go);
            tx = p.x;
            ty = p.y;
            tz = p.z;
          }
          if (Math.abs(p.x - tx) + Math.abs(p.y - ty) + Math.abs(p.z - tz) + Math.abs(size[i]! - sc) > 1e-3) moved = true;
          p.set(ease(p.x, tx, d, k), ease(p.y, ty, d, k), ease(p.z, tz, d, k));
          size[i] = ease(size[i]!, sc, d, 8);
          o.position.copy(p);
          o.rotation.set(-0.26, 0, 0);
          o.scale.setScalar(size[i]!);
          o.updateMatrix();
          cards.set(i, o.matrix);
        }
      }
      const idle = !lab.on;
      if (fire) ft += d;
      const on = idle || fire === 1;
      const small = fire === 2 && ft < 3;
      if (fire === 2 && ft >= 3.4) {
        // 모자라게 태웠다 — 카드가 제자리로 돌아온다
        fire = 0;
        used.fill(0);
        lumps = 0;
        paint();
      }
      flame.update(t, on ? 1 : small ? 0.45 : 0);
      hot = ease(hot, on ? 1 : 0, d, on ? 0.9 : 2);
      const boil = clamp01((hot - 0.55) / 0.35);
      steam.update(d, boil > 0.05 ? 0.6 : 0);
      heat.update(d, hot > 0.3 ? 0.5 : 0);
      w = ease(w, boil * 7, d, 1.6);
      if (w < 0.03) w = 0;
      spin.rotation.x += w * d;
      const lit = clamp01((w - 2.5) / 3.5);
      home.set(0, Math.round(lit * 20) / 20);
      elec.update(d, lit > 0.05 ? 0.4 : 0);
      puffs.update(w > 2.5, (i) => {
        const q = (t * 0.45 + i / 6) % 1;
        return [TX + 0.09 + Math.sin(i * 2.1) * 0.03, TY + 0.1 + q * 0.3, Z - 0.1, 0.016 + q * 0.03 * (1 - q)];
      });
      // 연료 덩이: 판 위에 쌓이고, 태우면 아궁이로 들어간다
      const inFire = idle || fire > 0;
      const count = idle ? NEED : lumps;
      for (let i = 0; i < NEED * 4; i++) {
        const b = Math.floor(i / 4);
        const vis = b < count;
        if (inFire) o.position.set(FX + ((i % 4) - 1.5) * 0.055, 0.035 + b * 0.028, Z + 0.09 - b * 0.03);
        else o.position.set(MX + 0.34 + b * 0.1, 0.07 + (i % 4 > 2 ? 0.045 : 0), Z + ((i % 4) % 3) * 0.062 - 0.06);
        o.rotation.set(0, inFire ? i * 0.7 : 0, 0);
        o.scale.setScalar(vis ? 1 : 1e-4);
        o.updateMatrix();
        fuel.setMatrixAt(i, o.matrix);
      }
      fuel.instanceMatrix.needsUpdate = true;
      if (lab.on && fire === 1 && lit > 0.9 && !done) {
        done = true;
        lab.demoing = false;
        lab.res?.set('ok', D.success);
      }
    },
    dispose: () => lab.dispose()
  };
}
