// ★ 기관실 전용 장면: 벽돌 벽·돌 바닥의 기관실 단면, 가운데에 기관 하나(1단계 뉴커먼식 / 2~4단계 와트식)를 놓는다.
// 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다.

import * as THREE from 'three';
import { type Ctx, canvasTex, rng, GAS } from '../common';
import { NewcomenModel, WattModel } from './models';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 90);

export interface EngineScene {
  group: THREE.Group;
  newcomen: NewcomenModel;
  watt: WattModel;
  show(which: 'newcomen' | 'watt'): void;
  update(dt: number, t: number): void;
}

export function buildEngineScene(c: Ctx): EngineScene {
  const g = new THREE.Group();
  g.name = 'steam:engineRoom';
  g.position.copy(ORIGIN);
  g.visible = false;
  // 바닥(돌 판) + 벽(벽돌)
  const floorTex = canvasTex(512, 512, (q) => {
    q.fillStyle = '#6b665d';
    q.fillRect(0, 0, 512, 512);
    const r = rng(3);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const v = 90 + Math.round(r() * 30);
        q.fillStyle = `rgb(${v + 10},${v + 6},${v})`;
        q.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
      }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 2.4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);
  const brickTex = canvasTex(512, 512, (q) => {
    q.fillStyle = '#3a2c24';
    q.fillRect(0, 0, 512, 512);
    const r = rng(9);
    for (let i = 0; i < 8; i++) {
      const off = (i % 2) * 64;
      for (let x = -128; x < 640; x += 128) {
        const v = 0.8 + r() * 0.3;
        q.fillStyle = `rgb(${Math.round(150 * v)},${Math.round(78 * v)},${Math.round(54 * v)})`;
        q.fillRect(x + off + 3, i * 64 + 3, 122, 58);
      }
    }
  });
  brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping;
  const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92 });
  const wall = (w: number, h: number, x: number, z: number, ry: number): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (w / 2), uv.getY(k) * h);
    const m = new THREE.Mesh(geo, brick);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    g.add(m);
  };
  wall(10, 4.6, 0, -3.0, 0);
  wall(6, 4.6, -5, 0, Math.PI / 2);
  wall(6, 4.6, 5, 0, -Math.PI / 2);
  // 높은 창(따뜻한 빛) 둘 + 천장 보
  for (const x of [-2.6, 2.6]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshStandardMaterial({ color: 0x1c242a, emissive: c.bright ? 0xcfe2ee : 0x6f88a8, emissiveIntensity: c.bright ? 0.7 : 0.5 }));
    win.position.set(x, 3.2, -2.98);
    g.add(win);
    for (let i = 1; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.04), c.M.ironDark);
      bar.position.set(x - 0.5 + i / 3, 3.2, -2.96);
      g.add(bar);
    }
  }
  for (const x of [-3, 0, 3]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 6), c.M.castIron);
    b.position.set(x, 4.5, 0);
    g.add(b);
  }
  // 빛
  const hemi = new THREE.HemisphereLight(0xfff3e0, 0x3a3028, c.bright ? 1.4 : 1.0);
  g.add(hemi);
  const key = new THREE.SpotLight(0xffe9cc, 260, 0, 0.6, 0.5, 2);
  key.position.set(1.6, 4.4, 3.2);
  key.target.position.set(0, 1.1, 0);
  g.add(key, key.target);
  const fill2 = new THREE.PointLight(GAS, 30, 0, 1.6);
  fill2.position.set(-2.5, 3.2, 1.5);
  g.add(fill2);
  // 기관 둘
  const newcomen = new NewcomenModel(c, 1.05, { tagH: 0.095 });
  newcomen.group.position.set(0.1, 0, 0);
  const watt = new WattModel(c, 1.0, { tagH: 0.095 });
  watt.group.position.set(-0.2, 0, 0);
  g.add(newcomen.group, watt.group);
  return {
    group: g,
    newcomen,
    watt,
    show(which) {
      newcomen.group.visible = which === 'newcomen';
      watt.group.visible = which === 'watt';
    },
    update(dt, t) {
      if (newcomen.group.visible) newcomen.update(dt, t);
      if (watt.group.visible) watt.update(dt, t);
    }
  };
}
