// fire-flame 「불」 — 돌 화덕 위 나무 조각과 불꽃, 위에 걸린 냄비. 나무 속 에너지가 열(붉은 화살표 → 냄비)과 빛(노란 화살표 → 옆)으로 바뀐다(EV1-001·002).
// 나무 하나로는 냄비가 덜 데워지고 불이 꺼진다. 실패 셋: 연료 없음 · 돌(타지 않음) · 연료가 모자람. 불이 옆으로 번지거나 다치는 장면은 없다.
// 그리기 호출: 나무 1 + 돌 1 + 불꽃 1 + 화살표 2 + 김 1 + 냄비 물 1.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, btn, el, photoStand, plinthFor, tag, clamp01, A_COLOR, HEAT } from '../common';
import { EXP, FORMS, STATIONS, fill } from '../data';
import type { Slot } from '../zone';
import { type Bar, type Pt, Flame, Lab, Puffs, SMALL, addRow, addStat, bar, cylG, localGroup, mergeGeos, rodG, steamMat, v3, worldOf } from '../kit';

const D = EXP.flame;
const L = STATIONS['fire-flame'].labels;
/** 화덕 가운데 x */
const CX = -0.3;
/** 나무 하나가 타는 시간(초)과 냄비가 다 데워지는 데 드는 나무 수 — 체험용 */
const BURN = 4;
const NEED = 3;

/** 화살표 다섯 개를 한 기하로(열: 위로, 빛: 옆으로) */
function arrowsG(list: [Pt, Pt][], r: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (const [a, b] of list) {
    const va = v3(...a);
    const vb = v3(...b);
    const d = vb.clone().sub(va);
    const len = d.length();
    d.normalize();
    const hl = r * 5;
    const mid = va.clone().addScaledVector(d, len - hl);
    gs.push(rodG(a, [mid.x, mid.y, mid.z], r));
    const cone = new THREE.ConeGeometry(r * 2.6, hl, 12);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d));
    const cc = va.clone().addScaledVector(d, len - hl / 2);
    cone.translate(cc.x, cc.y, cc.z);
    gs.push(cone);
  }
  return mergeGeos(gs);
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowA);
  const W = worldOf(s, top);
  const g = localGroup(c, s, top);

  // 화덕: 둥글게 놓은 돌 + 재 바닥, 냄비를 거는 쇠 틀
  const stones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const st = new THREE.IcosahedronGeometry(0.075 + (i % 3) * 0.008, 1);
    st.scale(1.15, 0.8, 1);
    st.rotateY(i);
    st.translate(CX + Math.cos(a) * 0.36, 0.055, Math.sin(a) * 0.36);
    stones.push(st);
  }
  addStat(c, s, top, stones, M.stoneDark);
  addStat(c, s, top, [cylG(0.34, 0.012, 'y', CX, 0.006, 0, 28)], M.coal);
  addStat(
    c,
    s,
    top,
    [
      rodG([CX - 0.5, 0, 0], [CX - 0.5, 1.02, 0], 0.016),
      rodG([CX + 0.5, 0, 0], [CX + 0.5, 1.02, 0], 0.016),
      rodG([CX - 0.54, 1.02, 0], [CX + 0.54, 1.02, 0], 0.016),
      rodG([CX, 1.02, 0], [CX, 0.86, 0], 0.007),
      // 냄비 손잡이
      rodG([CX, 0.86, 0], [CX - 0.19, 0.73, 0], 0.007),
      rodG([CX, 0.86, 0], [CX + 0.19, 0.73, 0], 0.007)
    ],
    M.iron
  );
  const pot = new THREE.LatheGeometry(
    [
      [0, 0.52],
      [0.15, 0.53],
      [0.2, 0.6],
      [0.19, 0.74],
      [0.21, 0.75],
      [0.175, 0.745],
      [0.18, 0.62],
      [0, 0.56]
    ].map(([a, b]) => new THREE.Vector2(a!, b!)),
    28
  );
  pot.translate(CX, 0, 0);
  addStat(c, s, top, [pot], c.P.get('ef:pot', () => new THREE.MeshStandardMaterial({ color: 0x5a5f66, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide })));
  // 옆에 쌓아 둔 나무 조각
  const pile: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) pile.push(cylG(0.045, 0.36, 'z', 0.72 + (i - (3 - r) / 2) * 0.095, 0.045 + r * 0.082, 0.28, 10));
  addStat(c, s, top, pile, M.wood);

  // 움직이는 것
  const logs = new THREE.InstancedMesh(cylG(0.036, 0.44, 'x', 0, 0, 0, 10), M.wood, 5);
  logs.frustumCulled = false;
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), M.stone);
  rock.position.set(CX, 0.1, 0.02);
  const flame = new Flame(13, 0.17, 0.44);
  flame.mesh.position.set(CX, 0.09, 0);
  const heat = new THREE.Mesh(
    arrowsG(
      [
        [[CX - 0.28, 0.32, 0.1], [CX - 0.24, 0.62, 0.1]],
        [[CX + 0.28, 0.32, 0.1], [CX + 0.24, 0.62, 0.1]]
      ],
      0.013
    ),
    M.heat
  );
  const light = new THREE.Mesh(
    arrowsG(
      [
        [[CX - 0.42, 0.3, 0.14], [CX - 0.76, 0.38, 0.2]],
        [[CX + 0.42, 0.3, 0.14], [CX + 0.76, 0.38, 0.2]],
        [[CX + 0.2, 0.2, 0.4], [CX + 0.42, 0.22, 0.66]],
        [[CX - 0.2, 0.2, 0.4], [CX - 0.42, 0.22, 0.66]]
      ],
      0.011
    ),
    M.light
  );
  const heatT = tag(FORMS.heat, 0.055, HEAT);
  heatT.position.set(CX + 0.36, 0.56, 0.14);
  const lightT = tag(FORMS.light, 0.055, 0xffd54a);
  lightT.position.set(CX + 0.68, 0.47, 0.2);
  const puffs = new Puffs(7, steamMat(c));
  g.add(logs, rock, flame.mesh, heat, light, heatT, lightT, puffs.mesh);
  SMALL.bag.add(L.pot!, W(CX - 0.36, 0.8, 0.06), { yaw: s.yaw, color: A_COLOR });
  SMALL.bag.add(L.wood!, W(0.74, 0.44, 0.3), { yaw: s.yaw, color: A_COLOR });
  photoStand(c, s, top, { lx: 0.86, lz: -0.42, y: 0.92, width: 0.72 });

  // 상태
  let wood = 0;
  let stone = false;
  let burning = false;
  let fuel = 0;
  let pot01 = 0;
  let k = 0;
  let won = false;
  let fuelB: Bar | null = null;
  let potB: Bar | null = null;
  let woodEl: HTMLElement | null = null;
  let stoneB: HTMLButtonElement | null = null;

  const paint = (): void => {
    if (woodEl) woodEl.textContent = fill(D.wood, { 수: wood }) + (lab.easy && !burning && wood < NEED ? ` — ${D.hint}` : '');
    rock.visible = stone;
    stoneB?.classList.toggle('ef-on', stone);
  };
  const add = (): void => {
    if (stone) return void lab.res?.set('bad', D.badStone);
    if (wood >= 5) return void lab.res?.set('info', D.full);
    wood++;
    fuel += BURN;
    lab.res?.set(burning ? 'info' : '', burning ? D.burning : '');
    paint();
  };
  const fire = (): void => {
    if (burning) return;
    if (stone) return void lab.res?.set('bad', D.badStone);
    if (wood === 0) return void lab.res?.set('bad', D.badEmpty);
    burning = true;
    lab.res?.set('info', D.burning);
    paint();
  };

  const lab: Lab = new Lab(c, s, {
    text: STATIONS['fire-flame'],
    exp: D,
    notes: ['exp', 'simple', 'faster'],
    view: { pos: W(0.1, 1.25, 2.6), target: W(0, 0.5, 0) },
    bubbleY: top + 1.5,
    controls: (p) => {
      stoneB = btn(D.stone, 'stone', () => {
        lab.user();
        if (burning) return;
        stone = !stone;
        lab.res?.set('', '');
        paint();
      });
      addRow(p, btn(D.add, 'wood', () => (lab.user(), add()), 'mk-btn mk-btn-primary'), stoneB, btn(D.lightUp, 'fire', () => (lab.user(), fire())));
      woodEl = el('p', 'ef-count');
      p.body.appendChild(woodEl);
      fuelB = bar(p.body, D.fuel, 'rgba(168,116,63,.85)');
      potB = bar(p.body, D.pot, 'rgba(232,80,44,.8)');
    },
    below: (p) => lab.idea(p, D.ideas, D.ideaOk, D.ideaBad),
    level: () => paint(),
    reset: () => {
      wood = 0;
      stone = burning = won = false;
      fuel = pot01 = 0;
      paint();
    },
    demo: () => {
      for (let i = 0; i < NEED; i++) lab.after(0.6 + i * 0.6, add);
      lab.after(2.8, fire);
    },
    exit: () => {
      fuelB = potB = null;
      woodEl = null;
      stoneB = null;
    }
  });
  tags.add(STATIONS['fire-flame'].title, W(0, -0.24, 0.815), { yaw: s.yaw, color: A_COLOR });
  paint();

  const dm = new THREE.Object3D();
  return {
    update(dt, t) {
      const d = Math.min(dt, 0.1);
      lab.tick(d);
      // 창을 닫아 두었을 때는 작은 불이 계속 탄다(전시 모습)
      const idle = !lab.on;
      const fire1 = idle || burning;
      if (burning) {
        fuel = Math.max(0, fuel - d);
        pot01 = Math.min(1, pot01 + d / (BURN * (NEED - 0.4)));
        if (pot01 >= 1 && !won) {
          won = true;
          lab.res?.set('ok', D.success);
          lab.demoing = false;
        }
        if (fuel <= 0) {
          burning = false;
          wood = 0;
          if (!won) lab.res?.set('bad', D.badShort);
          won = false;
          paint();
        }
      } else if (!idle) pot01 = Math.max(0, pot01 - d * 0.03);
      k += ((fire1 ? 1 : 0) - k) * (1 - Math.exp(-3 * d));
      flame.update(t, k * (idle ? 0.8 : 1));
      heat.visible = light.visible = heatT.visible = lightT.visible = k > 0.3;
      const pul = 1 + 0.05 * Math.sin(t * 5);
      heat.position.y = 0.03 * Math.sin(t * 5);
      light.scale.set(1, pul, 1);
      const steam = idle ? 0.6 : pot01;
      puffs.update(steam > 0.55, (i) => {
        const u = (t * 0.35 + i / 7) % 1;
        return [CX + Math.sin(i * 2 + t) * 0.06, 0.76 + u * 0.24, Math.cos(i * 3) * 0.06, 0.045 * Math.sin(u * Math.PI) * (steam - 0.3)];
      });
      const n = idle ? 3 : wood;
      const left = idle ? 1 : wood ? clamp01(fuel / (wood * BURN)) : 0;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI) / 3 + 0.3;
        dm.position.set(CX, 0.05 + Math.floor(i / 2) * 0.055, 0);
        dm.rotation.set(0, a, 0);
        const th = i < n ? 0.45 + 0.55 * left : 1e-4;
        dm.scale.set(i < n ? 1 : 1e-4, th, th);
        dm.updateMatrix();
        logs.setMatrixAt(i, dm.matrix);
      }
      logs.instanceMatrix.needsUpdate = true;
      if (lab.on) {
        fuelB?.set(fuel / (5 * BURN));
        potB?.set(pot01);
      }
    },
    dispose: () => lab.dispose()
  };
}
