// 지금 구역 바닥: 전시마다 색 구획과 이름(서쪽에서 동쪽으로 걸어오며 읽는 방향). 투명 캔버스 한 장을 한 평면에(그리기 호출 1).

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { TEXT } from '../data';

const X0 = 18;
const X1 = 28;
const Z0 = -16;
const Z1 = 16;
const PPM = 60;

interface Zone {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  name: string;
  color: string;
}

const F = TEXT.now.floor;
export const ZONES: Zone[] = [
  { x0: 19.4, x1: 27.8, z0: -9.8, z1: -6.4, name: F.euv, color: '90,170,235' },
  { x0: 19.4, x1: 27.8, z0: -3.4, z1: 6.8, name: F.hbm, color: '70,190,170' },
  { x0: 19.4, x1: 27.8, z0: 7.0, z1: 10.8, name: F.dies, color: '120,140,240' },
  { x0: 19.4, x1: 27.8, z0: 11.0, z1: 15.2, name: F.share, color: '240,170,70' }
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
    g.fillStyle = `rgba(${z.color},${kit.bright ? 0.3 : 0.16})`;
    roundRect(g, px(z.x0), pz(z.z0), (z.x1 - z.x0) * PPM, (z.z1 - z.z0) * PPM, 22);
    g.fill();
    g.strokeStyle = `rgba(${z.color},${kit.bright ? 0.75 : 0.6})`;
    g.lineWidth = 4;
    g.setLineDash([18, 12]);
    roundRect(g, px(z.x0) + 3, pz(z.z0) + 3, (z.x1 - z.x0) * PPM - 6, (z.z1 - z.z0) * PPM - 6, 20);
    g.stroke();
    g.setLineDash([]);
    // 서쪽 가장자리에서 동쪽을 보고 읽는 글(글 위 = 동쪽, 읽는 방향 = 남쪽)
    g.save();
    g.translate(px(z.x0) + 0.34 * PPM, pz(z.z1) - 22);
    g.rotate(Math.PI / 2);
    g.textAlign = 'right';
    g.fillStyle = ink;
    g.globalAlpha = 0.85;
    g.font = `800 28px ${FONT}`;
    g.fillText(z.name, 0, 0);
    g.restore();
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
