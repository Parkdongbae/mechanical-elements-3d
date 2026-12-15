// 구역 바닥: 색 구획 + 이름. 투명 캔버스 한 장을 한 평면에(그리기 호출 1).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { OTHERS } from './data';

const X0 = 4;
const X1 = 20;
const Z0 = -13;
const Z1 = 13;
const PPM = 80;

export interface FloorZone {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  name: string;
  color: string;
  lane?: boolean;
  /** 글 위쪽 방향: 기본은 북쪽(남쪽에서 읽음). 'e' 면 서쪽에서 동쪽을 보고 선 관람객이 읽게 */
  up?: 'e';
}

export const ZONES: FloorZone[] = [
  { x0: 9.6, x1: 19.4, z0: -11.9, z1: -7.3, name: OTHERS.floor.zones[0]!, color: '55,140,220' },
  { x0: 15.6, x1: 19.6, z0: -6.2, z1: 3.0, name: OTHERS.floor.zones[1]!, color: '60,170,160', up: 'e' },
  { x0: 6.6, x1: 11.4, z0: -5.6, z1: -0.8, name: OTHERS.floor.zones[2]!, color: '240,170,60' },
  { x0: 8.4, x1: 19.4, z0: 4.4, z1: 11.9, name: OTHERS.floor.zones[3]!, color: '120,110,230' }
];

export function buildFloor(kit: HallKit): THREE.Mesh {
  const W = (X1 - X0) * PPM;
  const H = (Z1 - Z0) * PPM;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const ink = kit.bright ? '#1c3552' : '#dff0ff';
  const px = (x: number): number => (x - X0) * PPM;
  const pz = (z: number): number => (z - Z0) * PPM;
  g.textBaseline = 'alphabetic';
  for (const z of ZONES) {
    g.fillStyle = `rgba(${z.color},${kit.bright ? 0.34 : 0.18})`;
    roundRect(g, px(z.x0), pz(z.z0), (z.x1 - z.x0) * PPM, (z.z1 - z.z0) * PPM, 26);
    g.fill();
    g.strokeStyle = `rgba(${z.color},${kit.bright ? 0.75 : 0.65})`;
    g.lineWidth = 5;
    g.setLineDash([22, 14]);
    roundRect(g, px(z.x0) + 3, pz(z.z0) + 3, (z.x1 - z.x0) * PPM - 6, (z.z1 - z.z0) * PPM - 6, 24);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = ink;
    g.globalAlpha = 0.85;
    g.font = `800 30px ${FONT}`;
    if (z.up === 'e') {
      // 서쪽 가장자리에서 동쪽을 보고 읽는 글(글 위 = 동쪽, 읽는 방향 = 남쪽)
      g.save();
      g.translate(px(z.x0) + 0.28 * PPM, pz(z.z1) - 24);
      g.rotate(Math.PI / 2);
      g.textAlign = 'right';
      g.fillText(z.name, 0, 0);
      g.restore();
    } else {
      g.textAlign = 'left';
      g.fillText(z.name, px(z.x0) + 24, pz(z1Label(z)));
    }
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(X1 - X0, Z1 - Z0),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set((X0 + X1) / 2, 0.006, (Z0 + Z1) / 2);
  m.renderOrder = -1;
  return m;
}

function z1Label(z: FloorZone): number {
  return z.z1 - 0.28;
}
