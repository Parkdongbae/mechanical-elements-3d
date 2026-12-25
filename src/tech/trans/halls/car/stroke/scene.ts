// ★ 엔진 시험실 전용 장면: 블록 벽·노란 선 바닥의 시험실, 가운데 강철 시험대 위에 4행정 기관 단면 모형 하나(크게).
// 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다.

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, rng, A_COLOR, TUBE } from '../common';
import { FOUR } from '../data';
import { FourStrokeModel, Y_HEAD } from './models';
import { FONT, css } from '../../../../../musk/kit/text';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 90);
/** 모형 크기와 크랭크 가운데 높이 */
export const SCALE = 1.4;
export const CRANK_Y = 0.95;

export interface StrokeScene {
  group: THREE.Group;
  model: FourStrokeModel;
  update(dt: number, t: number): void;
}

export function buildStrokeScene(c: Ctx): StrokeScene {
  const g = new THREE.Group();
  g.name = 'car:strokeRoom';
  g.position.copy(ORIGIN);
  g.visible = false;
  // 바닥(회색 에폭시 + 노란 안전선)
  const floorTex = canvasTex(512, 512, (q) => {
    q.fillStyle = '#5d5f62';
    q.fillRect(0, 0, 512, 512);
    const r = rng(4);
    for (let i = 0; i < 300; i++) {
      q.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`;
      q.fillRect(r() * 512, r() * 512, 2, 2);
    }
    q.strokeStyle = 'rgba(0,0,0,.18)';
    q.lineWidth = 2;
    for (const v of [0, 256]) {
      q.beginPath();
      q.moveTo(v, 0);
      q.lineTo(v, 512);
      q.moveTo(0, v);
      q.lineTo(512, v);
      q.stroke();
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(4, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.6, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);
  // 시험대 둘레 노란 선(바닥 띠)
  const yl = c.M.yellow;
  for (const [w, d, x, z] of [
    [2.6, 0.08, 0, -1.0],
    [2.6, 0.08, 0, 1.0],
    [0.08, 2.0, -1.3, 0],
    [0.08, 2.0, 1.3, 0]
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.006, d), yl);
    s.position.set(x, 0.004, z);
    g.add(s);
  }
  // 벽(칠한 블록 — 뒤·양옆)
  const blockTex = canvasTex(512, 512, (q) => {
    q.fillStyle = '#3c3a38';
    q.fillRect(0, 0, 512, 512);
    const r = rng(8);
    for (let i = 0; i < 5; i++) {
      const off = (i % 2) * 128;
      for (let x = -256; x < 768; x += 256) {
        const v = 0.9 + r() * 0.1;
        q.fillStyle = `rgb(${Math.round(150 * v)},${Math.round(146 * v)},${Math.round(140 * v)})`;
        q.fillRect(x + off + 3, i * 102 + 3, 250, 96);
      }
    }
  });
  blockTex.wrapS = blockTex.wrapT = THREE.RepeatWrapping;
  const block = new THREE.MeshStandardMaterial({ map: blockTex, roughness: 0.92 });
  const wall = (w: number, h: number, x: number, z: number, ry: number): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (w / 1.6), uv.getY(k) * h);
    const m = new THREE.Mesh(geo, block);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    g.add(m);
  };
  wall(10, 4.4, 0, -3.0, 0);
  wall(6, 4.4, -5, 0, Math.PI / 2);
  wall(6, 4.4, 5, 0, -Math.PI / 2);
  // 벽의 붉은 띠 + 천장 형광등 둘
  const band = new THREE.Mesh(new THREE.BoxGeometry(10, 0.18, 0.02), c.M.red);
  band.position.set(0, 1.1, -2.98);
  g.add(band);
  for (const x of [-1.6, 1.6]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.2), c.M.tube);
    lamp.position.set(x, 4.2, 0.4);
    g.add(lamp);
  }
  // 시험대(강철 틀) — 윗면 높이 = 모형 바닥
  const baseY = CRANK_Y - 0.345 * SCALE;
  const st = c.M.steelDark;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.0), c.M.steel);
  top.position.set(0, baseY - 0.03, -0.1);
  g.add(top);
  for (const sx of [-0.68, 0.68])
    for (const sz of [-0.52, 0.32]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, baseY - 0.06, 0.07), st);
      leg.position.set(sx, (baseY - 0.06) / 2, sz);
      g.add(leg);
    }
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.8), st);
  shelf.position.set(0, 0.18, -0.1);
  g.add(shelf);
  // 시험대 옆 계기 상자와 연료 통(소품)
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.4), c.M.red);
  box.position.set(-2.4, 0.45, -2.2);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 16), c.M.blue);
  can.position.set(2.6, 0.3, -2.3);
  g.add(box, can);
  // 간판(뒤 벽)
  const signTex = canvasTex(1024, 160, (q) => {
    q.fillStyle = '#231c1a';
    q.fillRect(0, 0, 1024, 160);
    q.fillStyle = css(A_COLOR);
    q.fillRect(0, 0, 14, 160);
    q.fillStyle = '#f8f3ef';
    q.font = `900 64px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(FOUR.boothTag, 512, 84);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.53), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.45 : 0.7 }));
  sign.position.set(0, 3.55, -2.97);
  g.add(sign);
  // 빛
  const hemi = new THREE.HemisphereLight(0xf4f8ff, 0x40362e, c.bright ? 1.5 : 1.1);
  g.add(hemi);
  const key = new THREE.SpotLight(0xffffff, 240, 0, 0.6, 0.5, 2);
  key.position.set(1.2, 4.2, 3.4);
  key.target.position.set(0, 1.5, 0);
  g.add(key, key.target);
  const fill2 = new THREE.PointLight(TUBE, 30, 0, 1.6);
  fill2.position.set(-2.6, 3.0, 1.8);
  g.add(fill2);
  // 모형
  const model = new FourStrokeModel(c, { scale: SCALE });
  model.group.position.set(0, CRANK_Y, 0);
  g.add(model.group);
  // 부품 이름표(앞을 본다, 부품 옆 빈자리)
  const L = FOUR.labels;
  const S = SCALE;
  const y0 = CRANK_Y;
  const tags = tagSheet(
    [
      { text: L.inPipe, pos: [-0.62 * S, y0 + 1.14 * S, 0.05], color: 0x4f8fd8 },
      { text: L.exPipe, pos: [0.62 * S, y0 + 1.14 * S, 0.05], color: 0xd8743f },
      { text: L.cam, pos: [-0.3 * S, y0 + 1.25 * S, 0.05], color: A_COLOR },
      { text: L.plug, pos: [0.2 * S, y0 + (Y_HEAD + 0.34) * S, 0.05], color: A_COLOR },
      { text: L.cylinder, pos: [-0.42 * S, y0 + 0.62 * S, 0.12], color: A_COLOR },
      { text: L.piston, pos: [0.6 * S, y0 + 0.62 * S, 0.12], color: A_COLOR },
      { text: L.rod, pos: [0.36 * S, y0 + 0.2 * S, 0.12], color: A_COLOR },
      { text: L.crank, pos: [0, y0 - 0.22 * S, 0.42], color: A_COLOR },
      { text: L.flywheel, pos: [-0.52 * S, y0 - 0.05 * S, -0.3], color: A_COLOR }
    ],
    0.07
  );
  tags.name = 'car:strokeTags';
  g.add(tags);
  return {
    group: g,
    model,
    update() {}
  };
}
