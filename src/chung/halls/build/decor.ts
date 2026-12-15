// 건설관 방 장식(주인): x = 22 바닥의 「2001 → 지금」 띠, 걸린 표지, 구역 입구 패널, 그때/지금 조명 색.

import * as THREE from 'three';
import { FONT } from '../../../musk/kit/text';
import { emissive } from '../../../musk/kit/mats';
import { WALL_DECOR_FRONT } from '../../../musk/kit/room';
import { TEXT } from './data';
import { NOW_X, D, H, BUILD_COLOR, type Ctx, type Zone, tag, mergeLabelPlanes } from './common';

const NOW_COLOR = 0x6fc3ff;

/** 바닥 띠: u = +z(걸어가는 사람 오른쪽), v = +x(앞). 글자 위쪽이 동쪽(지금 쪽)을 본다 */
function beltFloor(bright: boolean): THREE.Mesh {
  const w = 1.8;
  const len = D - 0.4;
  const PXM = 64;
  const cv = document.createElement('canvas');
  cv.width = Math.round(len * PXM);
  cv.height = Math.round(w * PXM);
  const g = cv.getContext('2d')!;
  const bg = g.createLinearGradient(0, cv.height, 0, 0);
  bg.addColorStop(0, '#3a2c14');
  bg.addColorStop(0.5, '#1b2230');
  bg.addColorStop(1, '#10324a');
  g.fillStyle = bg;
  g.fillRect(0, 0, cv.width, cv.height);
  // 양쪽 가장자리 띠: 서쪽(그때) 노랑 / 동쪽(지금) 하늘색
  g.fillStyle = '#f5c518';
  g.fillRect(0, cv.height - 7, cv.width, 7);
  g.fillStyle = '#6fc3ff';
  g.fillRect(0, 0, cv.width, 7);
  // 앞(동쪽)을 향한 쐐기 무늬
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.lineWidth = 6;
  for (let x = 20; x < cv.width; x += 48) {
    g.beginPath();
    g.moveTo(x, cv.height * 0.62);
    g.lineTo(x + 18, cv.height * 0.38);
    g.lineTo(x + 36, cv.height * 0.62);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 52px ${FONT}`;
  g.fillStyle = '#ffffff';
  for (let k = 0; k < 4; k++) {
    const x = ((k + 0.5) / 4) * cv.width;
    // 글자 윗면이 동쪽을 보게(캔버스 위쪽 = +x)
    g.fillText(TEXT.belt.big, x, cv.height * 0.5);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const x0 = NOW_X - w / 2;
  const x1 = NOW_X + w / 2;
  const z0 = -len / 2;
  const z1 = len / 2;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  // u = (z - z0)/len, v = (x - x0)/w (캔버스 y 는 아래가 0 이라 v 는 위쪽이 1)
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: bright ? 0.35 : 0.85, roughness: 0.55 })
  );
  m.position.y = 0.02;
  m.receiveShadow = true;
  return m;
}

/** 지나가는 문턱에 걸린 표지(앞뒤 양면): 서쪽에서 보면 「지금」, 동쪽에서 보면 「그때」 */
function hangingSign(c: Ctx): THREE.Group {
  const g = new THREE.Group();
  const a = tag(TEXT.belt.sign, 0.55, NOW_COLOR);
  a.position.set(NOW_X - 0.05, 3.5, 0);
  a.rotation.y = -Math.PI / 2;
  const b = tag(TEXT.kickerThen, 0.55, BUILD_COLOR);
  b.position.set(NOW_X + 0.05, 3.5, 0);
  b.rotation.y = Math.PI / 2;
  g.add(a, b);
  // 천장에서 내린 가는 줄(합쳐지는 정적 묶음)
  const wire = (z: number): void => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H - 3.8, 6), c.M.frame);
    m.position.set(NOW_X, 3.8 + (H - 3.8) / 2, z);
    c.statics.add(m);
  };
  wire(-0.6);
  wire(0.6);
  // 앞뒤 두 장을 한 메시로(그리기 호출 줄이기)
  mergeLabelPlanes(g, [a, b]);
  return g;
}

export function buildDecor(c: Ctx): Zone {
  const kit = c.kit;
  kit.root.add(beltFloor(kit.bright));
  kit.root.add(hangingSign(c));
  // 바닥 색 입히기: 그때(서쪽)는 따뜻하게, 지금(동쪽)은 차갑게. 밝은 모드에서도 구역이 다르게 보이도록 옅게 덮는다
  const tint = (x0: number, x1: number, color: number, op: number): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, D - 0.4), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0.007, 0);
    m.renderOrder = 1;
    kit.root.add(m);
  };
  tint(-33.8, NOW_X - 1, kit.bright ? 0xffd9a0 : 0xffb35a, kit.bright ? 0.12 : 0.03);
  tint(NOW_X + 1, 33.8, kit.bright ? 0x9fd4ff : 0x4aa8ff, kit.bright ? 0.2 : 0.07);
  // 문턱 양쪽 바닥 가장자리의 빛 줄(서쪽 노랑, 동쪽 하늘색)
  const edge = (x: number, mat: THREE.Material): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, D - 0.4), mat);
    m.position.set(x, 0.026, 0);
    c.statics.add(m);
  };
  edge(NOW_X - 0.92, c.M.glow);
  edge(NOW_X + 0.92, c.M.glowCool);
  // 지금 쪽 천장 띠(차가운 색)와 그때 쪽 천장 띠(따뜻한 색)
  const warm = emissive(0xffd9a0, 2.4);
  const cool = emissive(0xdcefff, 2.8);
  const bar = (x: number, mat: THREE.Material): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, D - 6), mat);
    m.position.set(x, H - 0.45, 0);
    c.statics.add(m);
  };
  for (const x of [-30, -24, -18, -12, -6, 0, 6, 12, 18]) bar(x, warm);
  for (const x of [25, 28, 31]) bar(x, cool);
  // 입구 패널(북쪽 벽에 붙여, 문턱 양쪽). 벽 장식과 겹치지 않게 벽 면에서 0.07 m 앞
  const wz = -D / 2 + WALL_DECOR_FRONT + 0.035;
  kit.panel({ title: TEXT.gate.title, kicker: TEXT.gate.kicker, body: TEXT.gate.body, color: NOW_COLOR, pos: [NOW_X + 3.4, wz], rotY: 0, width: 4.0, ratio: 0.58 });
  // 「그때」 안내판: 들어오는 문 서쪽 남쪽 벽(북쪽을 본다) — 서쪽 북벽은 터널 산이 가린다
  kit.panel({ title: TEXT.gateThen.title, kicker: TEXT.gateThen.kicker, body: TEXT.gateThen.body, color: BUILD_COLOR, pos: [-4.6, D / 2 - WALL_DECOR_FRONT - 0.035], rotY: Math.PI, y: 2.0, width: 3.2, ratio: 0.5 });
  return { stations: 0, update() {}, dispose() {} };
}
