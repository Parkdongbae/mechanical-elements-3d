// ship-origin 「조선소의 첫걸음」(창업 세대): 연표 막대를 1978 → 1979 로 밀면 먼저 창원공장 모형에 불이 켜지고,
// 이어서 바닷가에 도크(배를 만들고 고치는 구덩이)가 파이며 물이 찬다. 첫 배의 이름·종류는 다루지 않으므로 도크는 비어 있다.
// 큰 받침 위의 줄인 모형(공장 · 바닷가 땅 · 도크 · 바다), 옆에 실제 키 사람 인형.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, boxPlinth, clamp01, light, person, smooth, canvasTex, WARM, SHIP_COLOR } from '../common';
import { WEST } from '../data';
import { Demo, demoButton, focusStation, head, tail } from '../ui';

export const ORIGIN_POS: [number, number] = [-23.0, -2.6];
const HW = 2.45;
const HD = 1.65;
const TOP = 0.92;

export function buildOrigin(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = WEST.origin;
  const [ox, oz] = ORIGIN_POS;
  boxPlinth(c, ox, oz, HW, HD, TOP, true);
  const land = c.P.get('or:land', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8fa184 : 0x66705f, roughness: 0.92 }));
  const concrete = c.P.get('or:conc', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xcfd0cd : 0x9fa3a6, roughness: 0.85 }));
  const brick = c.P.get('or:brick', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xa9604a : 0x84483a, roughness: 0.85 }));
  const roofM = c.P.get('or:roof', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x7c8590 : 0x58616b, roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide }));
  const root = new THREE.Group();
  root.position.set(ox, TOP + 0.05, oz); // 땅 두께 0.05 — 로컬 y 0 = 땅 윗면
  c.kit.root.add(root);
  const stat = new THREE.Group();
  root.add(stat);
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, into: THREE.Group = stat): THREE.Mesh => {
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    me.position.set(x, y + h / 2, z);
    into.add(me);
    return me;
  };

  // 땅: 도크 자리(구덩이)만 비우고 세 덩어리. 바다 쪽은 동쪽(+x).
  const LT = 0.05; // 땅 두께
  const lx0 = -2.3;
  const lx1 = 0.95; // 바닷가
  const pitX0 = -0.2;
  const pitZ = 0.33;
  box(lx1 - lx0, LT, 1.5 - pitZ, land, (lx0 + lx1) / 2, -LT, -(1.5 + pitZ) / 2);
  box(lx1 - lx0, LT, 1.5 - pitZ, land, (lx0 + lx1) / 2, -LT, (1.5 + pitZ) / 2);
  box(pitX0 - lx0, LT, pitZ * 2, land, (lx0 + pitX0) / 2, -LT, 0);
  // 구덩이 둘레 콘크리트 가장자리(구덩이가 파인 뒤에야 보이도록 따로)
  const dockRim = new THREE.Group();
  root.add(dockRim);
  for (const sz of [-1, 1]) box(lx1 - pitX0 + 0.04, 0.025, 0.05, concrete, (lx1 + pitX0) / 2, 0, sz * (pitZ + 0.02), dockRim);
  box(0.05, 0.025, pitZ * 2 + 0.09, concrete, pitX0 - 0.025, 0, 0, dockRim);
  dockRim.scale.y = 0.001;
  // 바다 쪽 바닥(구덩이 아래 판 = 덮개가 내려앉는 자리)
  const cover = new THREE.Mesh(new THREE.BoxGeometry(lx1 - pitX0, 0.1, pitZ * 2), land);
  cover.position.set((lx1 + pitX0) / 2, -0.05, 0);
  root.add(cover);
  // 구덩이 물(덮개가 내려앉은 뒤 차오른다)
  const waterM = new THREE.MeshStandardMaterial({ color: 0x1b7fae, transparent: true, opacity: 0.0, roughness: 0.15, metalness: 0.1 });
  const pitWater = new THREE.Mesh(new THREE.PlaneGeometry(lx1 - pitX0 - 0.02, pitZ * 2 - 0.02), waterM);
  pitWater.rotation.x = -Math.PI / 2;
  pitWater.position.set((lx1 + pitX0) / 2, -0.03, 0);
  root.add(pitWater);
  // 도크 문(바다 쪽 끝): 구덩이가 파이고 나서 선다
  const gate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, pitZ * 2 + 0.06), c.M.frame);
  gate.position.set(lx1 + 0.01, -0.2, 0);
  root.add(gate);
  // 바다
  const seaTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#1b6f9c';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 3;
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y = k * 30 + 12 + Math.sin(x * 0.07 + k * 1.7) * 6;
        if (x) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
  });
  seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
  seaTex.repeat.set(1.6, 2.4);
  const sea = new THREE.Mesh(new THREE.BoxGeometry(2.42 - lx1, 0.08, 3.1), new THREE.MeshStandardMaterial({ map: seaTex, roughness: 0.3, metalness: 0.05 }));
  sea.position.set((2.42 + lx1) / 2, -0.045, 0);
  root.add(sea);
  // 바닷가 돌 방파(바다 가장자리 선)
  box(0.1, 0.05, 3.1, concrete, lx1 - 0.02, -0.03, 0);

  // ── 창원공장: 큰 홀(벽돌) + 톱니 지붕 셋 + 굴뚝 + 사무동 ──
  const fx = -1.35;
  const fz = -0.2;
  box(1.5, 0.34, 1.05, brick, fx, 0, fz);
  for (let k = 0; k < 3; k++) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(0.5, 0);
    sh.lineTo(0.5, 0.17);
    sh.lineTo(0.05, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.05, bevelEnabled: false });
    geo.translate(0, 0, -0.525);
    const r = new THREE.Mesh(geo, roofM);
    r.position.set(fx - 0.75 + k * 0.5, 0.34, fz);
    stat.add(r);
  }
  box(0.45, 0.5, 0.45, brick, fx - 0.55, 0, fz - 0.78);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.72, 12), brick);
  chim.position.set(fx + 0.45, 0.36, fz - 0.6);
  stat.add(chim);
  box(0.5, 0.2, 0.4, c.M.cream, fx + 0.15, 0, fz + 0.78);
  box(0.12, 0.2, 0.34, c.M.frame, fx - 0.2, 0, fz + 0.78);
  // 창과 문(불 켜지는 판): 재질 하나, 밝기를 바꾼다
  const winMat = new THREE.MeshStandardMaterial({ color: 0x3a3320, emissive: 0xffc457, emissiveIntensity: 0, roughness: 0.4 });
  const lights = new THREE.Group();
  root.add(lights);
  for (let k = 0; k < 6; k++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.012), winMat);
    w.position.set(fx - 0.62 + k * 0.25, 0.2, fz + 0.531);
    lights.add(w);
  }
  for (let k = 0; k < 3; k++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.15), winMat);
    w.position.set(fx + 0.751, 0.2, fz - 0.3 + k * 0.28);
    lights.add(w);
  }
  const glow = new THREE.PointLight(WARM, 0, 3, 1.5);
  glow.position.set(fx, 0.5, fz + 0.9);
  root.add(glow);

  // 사람 인형(실제 키)과 이름표
  const per = person(c.M.mannequin, 1.7);
  per.position.set(ox + HW + 0.8, 0, oz + 0.2);
  per.rotation.y = -Math.PI / 2 - 0.3;
  c.statics.add(per);
  c.kit.collider.addCircle(ox + HW + 0.8, oz + 0.2, 0.35);
  tags.push(
    { text: T.tagFactory, pos: [ox + fx, TOP + 0.9, oz + fz + 0.1], yaw: 0, color: 0xffc457 },
    { text: T.tagDock, pos: [ox + 0.4, TOP + 0.3, oz + 0.95], yaw: 0, color: SHIP_COLOR },
    { text: T.tagSea, pos: [ox + 1.75, TOP + 0.22, oz + 0.6], yaw: 0, color: 0x6fd3ff },
    { text: T.tagScale, pos: [ox, 0.14, oz + HD + 0.22], yaw: 0, pitch: 0.55, color: 0x8a9aa0 },
    { text: T.tagPerson, pos: [ox + HW + 0.8, 1.95, oz + 0.2], yaw: 0, color: 0xdfe8f2 }
  );
  light(c, [ox + 1.2, 6.6, oz + 3.2], [ox, TOP + 0.2, oz], { intensity: 230, angle: 0.34, lens: 'warm', color: 0xffe3bd });

  // ── 상태 ──
  let v = 0; // 0~100
  let shown = 0; // 화면에 보이는 값(부드럽게 따라감)
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let slider: { set(n: number): void } | null = null;
  const demo = new Demo();
  const setV = (n: number): void => {
    v = n;
    slider?.set(Math.round(n));
    cardRefresh();
  };
  const cardRefresh = (): void => {
    if (v < 8) card?.set('· ·', T.cardTitle, T.note0);
    else if (v < 55) card?.set('1978', T.year78, T.note78);
    else card?.set('1979', T.year79, T.note79);
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T, '조선관 · 창업 세대');
      slider = x.panel.slider({ label: T.slider, min: 0, max: 100, step: 1, value: Math.round(v), ends: ['1978', '1979'], format: (n) => (n < 50 ? '1978' : '1979'), onInput: (n) => (demo.stop(), (v = n), cardRefresh()) });
      demoButton(x, () =>
        demo.start([
          [0, () => setV(0)],
          [1.0, () => setV(24)],
          [3.4, () => setV(46)],
          [5.0, () => setV(70)],
          [7.5, () => setV(100)]
        ])
      );
      card = x.panel.card();
      tail(x, T);
      cardRefresh();
      focusStation(x, { pos: [ox + 1.6, TOP + 2.2, oz + 3.0], target: [ox + 0.1, TOP + 0.1, oz] }, [ox, TOP + 0.1, oz]);
      x.setOrbitLimits(1.6, 6.5);
    },
    update() {},
    exit() {
      demo.stop();
      card = slider = null;
    }
  };
  c.kit.station({ id: 'ship-origin', title: T.title, pos: [ox, oz + 0.1], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 4.2, bubbleY: 2.1, desc: T.desc.filter((s) => s), experience: exp });

  return {
    update(dt, t) {
      demo.update(dt);
      shown += (v - shown) * Math.min(1, dt * 3);
      const f78 = smooth(0.06, 0.45, shown / 100);
      const f79 = smooth(0.55, 0.92, shown / 100);
      winMat.emissiveIntensity = f78 * (c.bright ? 2.2 : 3.2);
      glow.intensity = f78 * (c.bright ? 0.4 : 1) * 3;
      // 덮개가 내려앉고(구덩이가 파임), 가장자리·문·물이 차례로 나타난다
      cover.position.y = -0.05 - 0.04 * clamp01(f79 * 2);
      dockRim.scale.y = Math.max(0.001, clamp01(f79 * 2 - 0.4));
      gate.position.y = -0.2 + 0.2 * clamp01(f79 * 2 - 0.9);
      waterM.opacity = 0.85 * clamp01(f79 * 2 - 1);
      pitWater.position.y = -0.03 + 0.012 * clamp01(f79 * 2 - 1);
      seaTex.offset.x = (t * 0.02) % 1;
    }
  };
}
