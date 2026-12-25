// ★ 아치 쌓기 전용 장면: 사암 마름돌 벽으로 둘러싼 돌 마당, 가운데 아치 쌓기 모형 하나(크게) + 바닥 이름표(땅·쐐기 꼴 돌 더미·받침).
// 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다.

import * as THREE from 'three';
import { type Ctx, canvasTex, tagSheet, rng, ARCH_COLOR, B_COLOR } from '../common';
import { STACK } from '../data';
import { ArchRig, Y0 } from './models';
import { FONT, css } from '../../../../../musk/kit/text';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 110);

export interface StackScene {
  group: THREE.Group;
  rig: ArchRig;
  update(dt: number, t: number): void;
}

export function buildStackScene(c: Ctx): StackScene {
  const g = new THREE.Group();
  g.name = 'arch:stackYard';
  g.position.copy(ORIGIN);
  g.visible = false;
  // 바닥: 다진 흙 위 판석
  const floorTex = canvasTex(512, 512, (q) => {
    q.fillStyle = '#a58a66';
    q.fillRect(0, 0, 512, 512);
    const r = rng(12);
    for (let i = 0; i < 500; i++) {
      q.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '60,40,20'},${0.04 + r() * 0.05})`;
      q.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 2);
    }
    q.strokeStyle = 'rgba(70,50,30,.35)';
    q.lineWidth = 3;
    for (let y = 0; y < 512; y += 128) {
      q.beginPath();
      q.moveTo(0, y);
      q.lineTo(512, y);
      q.stroke();
      const off = (y / 128) % 2 ? 0 : 96;
      for (let x = off; x < 512; x += 192) {
        q.beginPath();
        q.moveTo(x, y);
        q.lineTo(x, y + 128);
        q.stroke();
      }
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(5, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 1;
  floor.receiveShadow = true;
  g.add(floor);
  // 땅(받침 아래 흙 띠 — 힘의 길이 내려가는 곳)
  const ground = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.04, 1.1), c.M.soil);
  ground.position.set(0, 0.02, 0);
  ground.receiveShadow = true;
  g.add(ground);
  // 벽(사암 마름돌 — 뒤·양옆)
  const wallTex = canvasTex(512, 512, (q) => {
    q.fillStyle = '#8a7050';
    q.fillRect(0, 0, 512, 512);
    const r = rng(19);
    for (let i = 0; i < 8; i++) {
      const off = (i % 2) * 64;
      for (let x = -128; x < 640; x += 128) {
        const v = 0.86 + r() * 0.16;
        q.fillStyle = `rgb(${Math.round(214 * v)},${Math.round(186 * v)},${Math.round(146 * v)})`;
        q.fillRect(x + off + 3, i * 64 + 3, 122, 58);
      }
    }
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92 });
  const wall = (w: number, h: number, x: number, z: number, ry: number): void => {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (w / 2.4), uv.getY(k) * (h / 2.4));
    const m = new THREE.Mesh(geo, wallMat);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    g.add(m);
  };
  wall(16, 9, 0, -3.2, 0);
  wall(10, 9, -8, 1.8, Math.PI / 2);
  wall(10, 9, 8, 1.8, -Math.PI / 2);
  // 천장(나무 판 — 위를 올려다볼 때 빈 하늘이 보이지 않게)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), c.M.woodDark);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 8.9, 1.8);
  g.add(ceil);
  // 뒷벽 간판
  const signTex = canvasTex(1024, 160, (q) => {
    q.fillStyle = '#2a1f16';
    q.fillRect(0, 0, 1024, 160);
    q.fillStyle = css(B_COLOR);
    q.fillRect(0, 0, 14, 160);
    q.fillStyle = '#faf3e8';
    q.font = `900 60px ${FONT}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(STACK.title, 512, 84);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.47), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: c.bright ? 0.45 : 0.7 }));
  sign.position.set(0, 3.45, -3.17);
  g.add(sign);
  // 빛
  const hemi = new THREE.HemisphereLight(0xfff6ea, 0x5a4632, c.bright ? 1.6 : 1.2);
  g.add(hemi);
  const key = new THREE.SpotLight(0xffffff, 260, 0, 0.7, 0.5, 2);
  key.position.set(1.6, 5.2, 4.6);
  key.target.position.set(0.8, 1.2, 0);
  if (c.kit.quality === 'high') {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
  }
  g.add(key, key.target);
  const fill2 = new THREE.PointLight(0xffd8a8, 26, 0, 1.6);
  fill2.position.set(-3.0, 3.0, 2.4);
  g.add(fill2);
  // 모형
  const rig = new ArchRig(c);
  g.add(rig.group);
  // 바닥 이름표(움직이지 않는 것)
  const L = STACK.labels;
  const tags = tagSheet(
    [
      { text: L.abut, pos: [1.5, Y0 - 0.62, 0.42], color: ARCH_COLOR },
      { text: L.ground, pos: [0, 0.1, 0.62], color: ARCH_COLOR },
      { text: L.stone, pos: [2.75, 1.15, 1.05], color: ARCH_COLOR }
    ],
    0.13
  );
  tags.name = 'arch:stackTags';
  g.add(tags);
  return {
    group: g,
    rig,
    update(dt, t) {
      rig.update(dt, t);
    }
  };
}
