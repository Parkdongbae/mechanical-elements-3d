// 가까이 보는 두 전시: 지붕 태양광 + 파워월 집 한 채(낮에 채우고 밤에 쓴다), 태양광 발전소 + 메가팩 줄.
// 둘 다 낮과 밤을 천천히 되풀이하며 전기 흐름 점이 방향을 바꾼다.
import * as THREE from 'three';
import { FlowDots, glowSprite } from '../../kit/fx';
import { textSprite } from '../../kit/text';
import { mergeStatic } from '../../kit/merge';
import { TEXT } from './data';
import { makeHouse, makeMats, makeMegapack, makeSolarField, makeTree, polyline, type Megapack } from './parts';

const CYCLE = 18; // 낮 9초 + 밤 9초

function dayNight(t: number): { day: boolean; k: number } {
  const p = (t % CYCLE) / CYCLE;
  const day = p < 0.5;
  const q = day ? p * 2 : (p - 0.5) * 2; // 낮/밤 안에서 0~1
  return { day, k: q };
}

export interface Closeup {
  object: THREE.Group;
  tick(dt: number, t: number): void;
}

function sunMoon(g: THREE.Group, r: number, h: number): { sun: THREE.Group; moon: THREE.Group } {
  const sun = new THREE.Group();
  sun.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1b8 })));
  const sg = glowSprite(0xffc95a, 1.1, 0.7);
  sun.add(sg);
  const moon = new THREE.Group();
  moon.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: 0xdfe8ff })));
  moon.add(glowSprite(0x9bbcff, 0.7, 0.5));
  sun.position.set(r, h, 0);
  moon.position.set(r, h, 0);
  g.add(sun, moon);
  return { sun, moon };
}

/** 지붕 태양광 + 파워월 집 한 채 */
export function buildHouseCloseup(): Closeup {
  const g = new THREE.Group();
  const m = makeMats();
  const S = 1.55;
  const house = makeHouse(m, m.wallA, S);
  g.add(house);
  // 집 둘레 풀밭 + 나무 두 그루
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.95, 0.03, 48), m.ground);
  lawn.position.y = -0.0149;
  g.add(lawn);
  for (const [x, z, s] of [
    [-0.62, -0.3, 1.5],
    [0.58, -0.45, 1.3]
  ] as const) {
    const t = makeTree(m, s);
    t.position.set(x, 0, z);
    g.add(t);
  }
  mergeStatic(g);
  // 흐름: 낮 = 지붕 → 파워월, 밤 = 파워월 → 집(문)
  const p = (x: number, y: number, z: number): [number, number, number] => [x * S, y * S, z * S];
  const charge = new FlowDots(polyline([p(0.0, 0.36, 0.1), p(0.3, 0.33, 0.1), p(0.3, 0.17, 0.05)]), { count: 14, color: 0xffd34a, size: 0.05, speed: 0.55 });
  const use = new FlowDots(polyline([p(0.3, 0.06, 0.05), p(0.3, 0.02, 0.26), p(0.0, 0.02, 0.3), p(0.0, 0.08, 0.215)]), { count: 14, color: 0x7dffa0, size: 0.05, speed: 0.55 });
  g.add(charge, use);
  const { sun, moon } = sunMoon(g, -0.9, 1.5);
  const dayTag = textSprite(TEXT.village.cycleDay, 0.2, { size: 64, color: '#ffe9a6', glow: '#ffb83a' });
  const nightTag = textSprite(TEXT.village.cycleNight, 0.2, { size: 64, color: '#cfe0ff', glow: '#6f95ff' });
  dayTag.position.set(0, 1.15, 0);
  nightTag.position.set(0, 1.15, 0);
  g.add(dayTag, nightTag);
  return {
    object: g,
    tick(dt, t): void {
      const { day, k } = dayNight(t);
      const arc = Math.sin(k * Math.PI);
      sun.visible = day;
      moon.visible = !day;
      const a = k * Math.PI;
      sun.position.set(Math.cos(a) * 0.95, 0.5 + arc * 0.9, -0.9);
      moon.position.set(Math.cos(a) * 0.95, 0.5 + arc * 0.9, -0.9);
      dayTag.visible = day;
      nightTag.visible = !day;
      charge.visible = day && arc > 0.08;
      use.visible = !day;
      charge.update(dt);
      use.update(dt);
      m.window.emissiveIntensity += ((day ? 0.35 : 3.2) - m.window.emissiveIntensity) * Math.min(1, dt * 5);
      m.ground.color.lerp(new THREE.Color(day ? 0x3d7249 : 0x16241c), Math.min(1, dt * 4));
    }
  };
}

/** 태양광 발전소 + 메가팩 줄 */
export function buildPlantCloseup(): Closeup {
  const g = new THREE.Group();
  const m = makeMats();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.24, 0.03, 56), m.pad);
  base.position.y = -0.0149;
  g.add(base);
  const field = makeSolarField(m, 3, 2, 0.6, 0.5);
  field.group.position.set(0, 0, -0.5);
  g.add(field.group);
  const packs: Megapack[] = [];
  for (const x of [-0.72, 0, 0.72]) {
    const mp = makeMegapack(m, 1.35);
    mp.group.position.set(x, 0, 0.62);
    g.add(mp.group);
    packs.push(mp);
  }
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.14), m.dark);
  hub.position.set(0, 0.06, 0.12);
  g.add(hub);
  mergeStatic(g);
  const y = 0.04;
  const feed = new FlowDots(polyline([[0, y, -0.12], [0, y, 0.05]]), { count: 8, color: 0xffd34a, size: 0.05, speed: 0.5 });
  const busL = new FlowDots(polyline([[0, y, 0.19], [0, y, 0.34], [-0.72, y, 0.34], [-0.72, y, 0.46]]), { count: 14, color: 0x7dffa0, size: 0.05, speed: 0.6 });
  const busC = new FlowDots(polyline([[0, y, 0.19], [0, y, 0.46]]), { count: 8, color: 0x7dffa0, size: 0.05, speed: 0.6 });
  const busR = new FlowDots(polyline([[0, y, 0.19], [0, y, 0.34], [0.72, y, 0.34], [0.72, y, 0.46]]), { count: 14, color: 0x7dffa0, size: 0.05, speed: 0.6 });
  // 밤: 메가팩 → 앞 가운데 전봇대(마을로 가는 길) — 받침 판 안에서 끝난다
  const out = new FlowDots(polyline([[-0.72, y, 0.79], [-0.72, y, 0.92], [0, y, 0.92], [0, y, 1.1], [0, 0.32, 1.1]]), { count: 14, color: 0x5fd7ff, size: 0.05, speed: 0.8 });
  const out2 = new FlowDots(polyline([[0.72, y, 0.79], [0.72, y, 0.92], [0, y, 0.92]]), { count: 8, color: 0x5fd7ff, size: 0.05, speed: 0.8 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.36, 10), m.dark);
  pole.position.set(0, 0.18, 1.1);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.016, 0.016), m.dark);
  arm.position.set(0, 0.33, 1.1);
  g.add(pole, arm);
  g.add(feed, busL, busC, busR, out, out2);
  const { sun, moon } = sunMoon(g, -1.0, 1.6);
  const dayTag = textSprite(TEXT.village.cycleDay, 0.2, { size: 64, color: '#ffe9a6', glow: '#ffb83a' });
  const nightTag = textSprite(TEXT.village.cycleNight, 0.2, { size: 64, color: '#cfe0ff', glow: '#6f95ff' });
  dayTag.position.set(0, 1.4, 0);
  nightTag.position.set(0, 1.4, 0);
  g.add(dayTag, nightTag);
  return {
    object: g,
    tick(dt, t): void {
      const { day, k } = dayNight(t);
      const arc = Math.sin(k * Math.PI);
      const a = k * Math.PI;
      sun.visible = day;
      moon.visible = !day;
      sun.position.set(Math.cos(a) * 1.15, 0.7 + arc * 1.0, -1.5);
      moon.position.set(Math.cos(a) * 1.15, 0.7 + arc * 1.0, -1.5);
      dayTag.visible = day;
      nightTag.visible = !day;
      const on = day && arc > 0.08;
      feed.visible = busL.visible = busC.visible = busR.visible = on;
      out.visible = out2.visible = !day;
      for (const d of [feed, busL, busC, busR, out, out2]) d.update(dt);
      // 저장량: 낮에 차고 밤에 줄어든다
      const soc = day ? 0.15 + 0.8 * k : 0.95 - 0.8 * k;
      for (const p of packs) {
        p.bar.scale.x = Math.max(0.0001, 0.62 * 0.8 * soc);
        p.barMat.emissive.setHex(soc < 0.25 ? 0xff7a3a : soc < 0.5 ? 0xf5d63d : 0x3fe07a);
      }
    }
  };
}
