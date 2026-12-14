// 테슬라 관 B. 기술 연구실(x −25…−11, 서쪽 벽 x = −26): 배터리 셀·팩, 무게중심, 모터·감속기, 회생 제동, 충전·열 관리
// 전시대 5개 + 서쪽 벽 패널(연구실 안내, 기가캐스팅·스티어 바이 와이어·무선 업데이트).

import type { HallKit } from '../../../kit/hallkit';
import type { Zone } from '../zone';
import { TEXT } from '../data';
import * as THREE from 'three';
import { FONT, css, haloTexture, roundRect, wrapText } from '../../../kit/text';
import { cellsExhibit } from './cells';
import { weightExhibit } from './weight';
import { motorExhibit } from './motor';
import { regenExhibit } from './regen';
import { chargeExhibit } from './charge';
import type { Exhibit } from './common';
import type { SpotOpts } from '../../../kit/station';
import { pedestalSet, spotsMerged } from '../lights';

const WALL_X = -25.92;

type Draw = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;

function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, c: string): void {
  g.strokeStyle = c;
  g.fillStyle = c;
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - 14, y1);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - 18, y1 - 11);
  g.lineTo(x1 - 18, y1 + 11);
  g.closePath();
  g.fill();
}

function carOutline(g: CanvasRenderingContext2D, x: number, y: number, w: number, c: string): void {
  const h = w * 0.3;
  g.strokeStyle = c;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x + w * 0.03, y + h * 0.55);
  g.quadraticCurveTo(x + w * 0.25, y + h * 0.42, x + w * 0.32, y + h * 0.4);
  g.quadraticCurveTo(x + w * 0.45, y, x + w * 0.62, y + h * 0.05);
  g.quadraticCurveTo(x + w * 0.85, y + h * 0.2, x + w * 0.98, y + h * 0.5);
  g.lineTo(x + w, y + h);
  g.closePath();
  g.stroke();
  for (const u of [0.22, 0.78]) {
    g.beginPath();
    g.arc(x + w * u, y + h, w * 0.08, 0, Math.PI * 2);
    g.fillStyle = '#0d1016';
    g.fill();
    g.stroke();
  }
}

const DRAWS: Draw[] = [
  // 기가캐스팅: 작은 부품 여러 개 → 큰 주물 한 덩어리
  (g, x, y, w, h) => {
    const cx = x + w * 0.05;
    const cy = y + h * 0.18;
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 ? '#7b8796' : '#a7b2bf';
        g.fillRect(cx + i * w * 0.07, cy + j * h * 0.15, w * 0.06, h * 0.12);
      }
    }
    arrow(g, x + w * 0.42, y + h * 0.48, x + w * 0.58, y + h * 0.48, '#ffd166');
    g.fillStyle = '#c9d2dc';
    g.beginPath();
    const bx = x + w * 0.62;
    const by = y + h * 0.2;
    g.moveTo(bx, by + h * 0.1);
    g.lineTo(bx + w * 0.32, by);
    g.lineTo(bx + w * 0.34, by + h * 0.5);
    g.lineTo(bx + w * 0.02, by + h * 0.58);
    g.closePath();
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.stroke();
  },
  // 스티어 바이 와이어: 운전대 — 전선 — 조향 장치 — 바퀴
  (g, x, y, w, h) => {
    const cy = y + h * 0.5;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(x + w * 0.13, cy, h * 0.22, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(x + w * 0.13 - h * 0.22, cy);
    g.lineTo(x + w * 0.13 + h * 0.22, cy);
    g.stroke();
    g.strokeStyle = '#ffd166';
    g.lineWidth = 4;
    g.setLineDash([10, 8]);
    g.beginPath();
    g.moveTo(x + w * 0.27, cy);
    g.bezierCurveTo(x + w * 0.4, cy - h * 0.25, x + w * 0.5, cy + h * 0.25, x + w * 0.62, cy);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#5fd7ff';
    g.fillRect(x + w * 0.63, cy - h * 0.12, w * 0.13, h * 0.24);
    g.fillStyle = '#1a1d22';
    g.strokeStyle = '#c9d2dc';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(x + w * 0.88, cy, w * 0.05, h * 0.26, 0.25, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  },
  // 무선 업데이트: 구름 → 전파 → 차
  (g, x, y, w, h) => {
    g.fillStyle = '#c9d2dc';
    const cx = x + w * 0.2;
    const cy = y + h * 0.3;
    for (const [dx, dy, r] of [
      [0, 0, 0.11],
      [0.1, -0.05, 0.13],
      [0.2, 0.01, 0.1]
    ] as const) {
      g.beginPath();
      g.arc(cx + dx * w, cy + dy * h, r * h * 1.6, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#5fd7ff';
    g.lineWidth = 5;
    for (let i = 1; i <= 3; i++) {
      g.beginPath();
      g.arc(x + w * 0.5, y + h * 0.42, i * h * 0.1, -0.6, 0.6);
      g.stroke();
    }
    carOutline(g, x + w * 0.58, y + h * 0.45, w * 0.36, '#ffffff');
  }
];

/** 세 칸짜리 넓은 벽 패널(10.5 × 3.3 m, 3072 px) — 앞면 +z */
function widePanel(color: number): THREE.Group {
  const W = 3072;
  const H = 960;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#141922');
  bg.addColorStop(1, '#0b0e13');
  g.fillStyle = bg;
  roundRect(g, 0, 0, W, H, 40);
  g.fill();
  g.strokeStyle = css(color);
  g.lineWidth = 6;
  roundRect(g, 6, 6, W - 12, H - 12, 36);
  g.stroke();
  g.fillStyle = css(color);
  g.fillRect(70, 70, 14, 120);
  g.textBaseline = 'top';
  g.fillStyle = css(color);
  g.font = `800 46px ${FONT}`;
  g.fillText(TEXT.wallTech.kicker, 110, 66);
  g.fillStyle = '#ffffff';
  g.font = `900 92px ${FONT}`;
  g.fillText(TEXT.wallTech.title, 110, 112);
  g.fillStyle = '#b9c6d8';
  g.font = `600 44px ${FONT}`;
  g.fillText(TEXT.wallTech.extra, 1100, 140);
  const colW = (W - 140) / 3;
  TEXT.wallTech.items.forEach((it, i) => {
    const x = 70 + i * colW;
    const y = 260;
    g.fillStyle = 'rgba(255,255,255,0.04)';
    roundRect(g, x + 10, y, colW - 40, H - y - 60, 26);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `900 62px ${FONT}`;
    g.fillText(it.title, x + 50, y + 34);
    g.fillStyle = '#c9d4e2';
    g.font = `600 40px ${FONT}`;
    wrapText(g, it.body, colW - 120).forEach((l, k) => g.fillText(l, x + 50, y + 124 + k * 54));
    DRAWS[i]!(g, x + 50, y + 300, colW - 120, H - y - 400);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const pw = 10.5;
  const ph = (pw * H) / W;
  const grp = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.25 }));
  face.position.z = 0.03;
  grp.add(face);
  const back = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.08, ph + 0.08, 0.04), new THREE.MeshStandardMaterial({ color: 0x111418, metalness: 0.8, roughness: 0.4 }));
  grp.add(back);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(pw + 0.6, ph + 0.6), new THREE.MeshBasicMaterial({ map: haloTexture(), color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.z = -0.03;
  grp.add(halo);
  return grp;
}

export function buildTech(kit: HallKit): Zone {
  const color = kit.color;
  const exhibits: Exhibit[] = [];
  let stations = 0;
  const peds = pedestalSet(kit);
  const spots: SpotOpts[] = [];

  const place = (id: string, title: string, verb: string, ex: Exhibit, pos: [number, number], o: { pedestal: 'round' | 'square' | 'none'; size: number; height: number; reach?: number; bubbleY?: number }): void => {
    // 받침은 한 묶음으로 따로 그린다(그리기 호출 절약) — 전시대 자체는 받침 없음
    if (o.pedestal !== 'none') {
      peds.add(o.pedestal, pos[0], pos[1], o.size, o.height);
      ex.object.position.y = o.height;
    }
    kit.station({ id, title, pos, object: ex.object, pedestal: 'none', size: o.size, reach: o.reach ?? o.size + 1.7, bubbleY: o.bubbleY, spot: false, verb, experience: ex.experience, collide: 0 });
    spots.push({ target: [pos[0], o.height + 0.4, pos[1]], from: [pos[0] + 1.2, kit.ceiling - 0.3, pos[1] + 1.4], angle: o.pedestal === 'none' ? 0.55 : 0.42, intensity: o.pedestal === 'none' ? 380 : 260, cone: false });
    exhibits.push(ex);
    stations++;
  };

  // 1. 배터리 셀과 팩(큰 무대)
  const cells = cellsExhibit(kit);
  place('battery-cells', TEXT.cells.title, TEXT.cells.verb, cells, [-18.4, 9.4], { pedestal: 'none', size: 3.3, height: 0, reach: 4.4, bubbleY: 3.4 });
  kit.collider.addBox(-18.4, 9.4, 3.35, 1.75);
  // 2. 무게중심 실험
  place('battery-weight', TEXT.weight.title, TEXT.weight.verb, weightExhibit(kit), [-14.3, 3.0], { pedestal: 'round', size: 1.75, height: 0.45 });
  // 3. 모터와 감속기
  place('motor-drive', TEXT.motor.title, TEXT.motor.verb, motorExhibit(kit), [-21.0, 2.6], { pedestal: 'square', size: 1.55, height: 0.5 });
  // 4. 회생 제동
  place('regen-braking', TEXT.regen.title, TEXT.regen.verb, regenExhibit(kit), [-14.3, -5.0], { pedestal: 'square', size: 1.75, height: 0.4 });
  // 5. 충전과 열 관리
  place('charging-thermal', TEXT.charge.title, TEXT.charge.verb, chargeExhibit(kit), [-21.0, -5.6], { pedestal: 'square', size: 1.55, height: 0.4 });

  peds.finish();
  spotsMerged(kit, spots);

  // 서쪽 벽 패널
  kit.panel({ title: TEXT.techWall.title, kicker: TEXT.techWall.kicker, body: TEXT.techWall.body, color, pos: [WALL_X, 10.5], rotY: Math.PI / 2, y: 2.4, width: 3.6, ratio: 0.42 });
  // 기가캐스팅·스티어 바이 와이어·무선 업데이트: 넓은 패널 하나(세 칸)
  const wide = widePanel(color);
  wide.position.set(WALL_X + 0.02, 2.35, -2.0);
  wide.rotation.y = Math.PI / 2;
  kit.root.add(wide);

  return {
    stations,
    update(dt: number, t: number): void {
      for (const e of exhibits) e.tick(dt, t);
    },
    dispose(): void {
      exhibits.length = 0;
    }
  };
}
