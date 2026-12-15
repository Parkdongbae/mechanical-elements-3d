// 「조립에서 고유 모델로」(assembly-to-own): 바닥에 두 줄 길 — 조립 생산(바다 건너 온 부품 상자 → 공장)과
// 고유 모델(직접 한 설계 → 자체 제작·국내 부품 업체 → 공장). 부품 상자 위를 빛 점이 흘러 공장 미니어처로 모인다.
// 서쪽 벽에 두 줄 도해 패널. 체험: 두 방식 단추로 한 줄씩 켜 보며 비교.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FlowDots } from '../../../../musk/kit/fx';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { type Ctx, canvasTex, light, floorDecal, tagSheet, CAR_COLOR, SKY } from '../common';
import { TEXT } from '../data';

const ZA = -4.3; // 조립 생산 줄
const ZB = 0.3; // 고유 모델 줄
const XS = -30.2; // 줄 시작(서쪽)
const XF = -25.0; // 공장 미니어처

export function buildAssembly(c: Ctx): { update(dt: number, t: number): void } {
  const T = TEXT.own;
  const S = c.statics;
  const P = c.P;
  const wood = P.get('car:crate', () => new THREE.MeshStandardMaterial({ color: 0xa47a4a, roughness: 0.8 }));
  const hullM = P.get('car:hull', () => new THREE.MeshStandardMaterial({ color: 0x2d3f58, metalness: 0.4, roughness: 0.5 }));
  const redM = P.get('car:hullRed', () => new THREE.MeshStandardMaterial({ color: 0x8c2f25, metalness: 0.3, roughness: 0.6 }));
  const white = P.get('car:white', () => new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.5 }));
  const grey = P.get('car:factory', () => new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: 0.7 }));
  const roofM = P.get('car:factoryRoof', () => new THREE.MeshStandardMaterial({ color: 0x5f6670, metalness: 0.5, roughness: 0.45 }));
  const paper = P.get('car:paper', () => new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.8 }));
  const iron = P.get('car:iron', () => new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.75, roughness: 0.5 }));

  // ── 바닥: 두 줄 길(바다·화살표·글) ──
  const len = XF - XS + 1.6;
  const floorTex = canvasTex(2048, 1600, (g) => {
    g.clearRect(0, 0, 2048, 1600);
    const pxm = 2048 / len; // m → px
    const zTop = Math.min(ZA, ZB) - 1.6;
    const zy = (z: number): number => (z - zTop) * pxm;
    const xx = (x: number): number => (x - (XS - 0.6)) * pxm;
    const lane = (z: number, col: string, title: string): void => {
      const y = zy(z);
      g.fillStyle = col + '30';
      roundRect(g, 10, y - 150, 2028, 300, 40);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 8;
      roundRect(g, 10, y - 150, 2028, 300, 40);
      g.stroke();
      // 화살표 줄
      g.fillStyle = col;
      for (let x = 340; x < 1700; x += 170) {
        g.beginPath();
        g.moveTo(x, y - 34);
        g.lineTo(x + 70, y);
        g.lineTo(x, y + 34);
        g.lineTo(x + 18, y);
        g.closePath();
        g.fill();
      }
      g.fillStyle = c.bright ? '#2a2420' : '#ffffff';
      g.font = `900 70px ${FONT}`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(title, 40, y + 160);
    };
    // 바다(조립 줄 시작)
    const sea = g.createLinearGradient(0, 0, 420, 0);
    sea.addColorStop(0, '#1f4f7a');
    sea.addColorStop(1, '#2f74a8');
    g.fillStyle = sea;
    roundRect(g, 20, zy(ZA) - 140, 420, 280, 34);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      for (let x = 40; x < 420; x += 10) g.lineTo(x, zy(ZA) - 100 + i * 40 + Math.sin(x * 0.05 + i) * 6);
      g.stroke();
    }
    lane(ZA, '#e07a3a', T.lab.laneA);
    lane(ZB, css(SKY), T.lab.laneB);
    void xx;
  });
  const dz = Math.abs(ZB - ZA) + 3.2;
  floorDecal(c, (XS - 0.6 + XF + 1.0) / 2, (ZA + ZB) / 2, len, dz, floorTex, 0.008);

  // ── 조립 생산 줄: 짐배 + 부품 상자 ──
  const ship = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.75, 0.28);
  shape.lineTo(0.62, 0.28);
  shape.quadraticCurveTo(0.8, 0.26, 0.86, 0.08);
  shape.lineTo(0.62, 0.0);
  shape.lineTo(-0.7, 0.0);
  shape.lineTo(-0.78, 0.12);
  shape.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.42, bevelEnabled: false }), hullM);
  hull.position.z = -0.21;
  ship.add(hull);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.425), redM);
  band.position.set(-0.04, 0.03, 0);
  ship.add(band);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.34), white);
  bridge.position.set(-0.58, 0.41, 0);
  ship.add(bridge);
  ship.position.set(XS + 0.2, 0.0, ZA);
  ship.rotation.y = 0;
  S.add(ship);
  c.kit.collider.addBox(XS + 0.2, ZA, 0.9, 0.35);

  // 부품 상자(한 메시로 여러 개)
  const crates: [number, number, number, number][] = [];
  // 배 위
  for (let i = 0; i < 4; i++) crates.push([XS + 0.0 + i * 0.26 - 0.3, 0.28 + 0.11, ZA + (i % 2 ? 0.08 : -0.08), 0.22]);
  // 부두에 내린 상자 더미
  for (let i = 0; i < 6; i++) crates.push([XS + 1.6 + (i % 3) * 0.48, 0.2 + Math.floor(i / 3) * 0.4, ZA + (i % 2 ? 0.18 : -0.18), 0.4]);
  // 고유 모델: 자체 제작 상자 / 국내 업체 상자
  for (let i = 0; i < 5; i++) crates.push([XS + 1.9 + (i % 3) * 0.42, 0.17 + Math.floor(i / 3) * 0.34, ZB - 0.75 + (i % 2) * 0.1, 0.34]);
  for (let i = 0; i < 5; i++) crates.push([XS + 1.9 + (i % 3) * 0.42, 0.17 + Math.floor(i / 3) * 0.34, ZB + 0.75 - (i % 2) * 0.1, 0.34]);
  const crateTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#a47a4a';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#6a4a2a';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 118, 118);
    g.beginPath();
    g.moveTo(5, 5);
    g.lineTo(123, 123);
    g.stroke();
    g.lineWidth = 3;
    for (let y = 30; y < 128; y += 30) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(128, y);
      g.stroke();
    }
  });
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.8 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), crateMat, crates.length);
  const m4 = new THREE.Matrix4();
  crates.forEach(([x, y, z, s], i) => {
    m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i * 0.37) % 0.3, 0)), new THREE.Vector3(s, s, s));
    inst.setMatrixAt(i, m4);
  });
  inst.castShadow = true;
  inst.receiveShadow = true;
  c.kit.root.add(inst);
  void wood;
  c.kit.collider.addBox(XS + 2.1, ZA, 0.75, 0.42);
  c.kit.collider.addBox(XS + 2.3, ZB, 0.65, 1.0);

  // ── 고유 모델 줄 시작: 설계 책상(제도판) ──
  const desk = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.7), wood);
  top.position.y = 0.9;
  top.rotation.z = 0.35;
  desk.add(top);
  void paper;
  const draw = canvasTex(512, 352, (g) => {
    g.fillStyle = '#eef0f3';
    g.fillRect(0, 0, 512, 352);
    g.strokeStyle = '#9fb6cc';
    g.lineWidth = 1;
    for (let x = 0; x < 512; x += 24) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 352);
      g.stroke();
    }
    for (let y = 0; y < 352; y += 24) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    // 쐐기형 차 옆모습 선(설계도 느낌)
    g.strokeStyle = '#1f3e66';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(40, 250);
    g.lineTo(40, 200);
    g.lineTo(150, 186);
    g.lineTo(220, 120);
    g.lineTo(330, 116);
    g.lineTo(440, 184);
    g.lineTo(478, 190);
    g.lineTo(478, 250);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.arc(130, 252, 38, 0, Math.PI * 2);
    g.arc(390, 252, 38, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(130, 310);
    g.lineTo(390, 310);
    g.stroke();
  });
  const dsheet = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.6), new THREE.MeshStandardMaterial({ map: draw, roughness: 0.8 }));
  // 제도판의 기울기에 맞춘다: 판은 z축으로 0.35 기울었다
  dsheet.quaternion.setFromEuler(new THREE.Euler(0, 0, 0.35)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
  dsheet.position.set(-Math.sin(0.35) * 0.025, 0.9 + Math.cos(0.35) * 0.025, 0);
  desk.add(dsheet);
  for (const [dx, dz2] of [
    [-0.4, -0.28],
    [0.4, -0.28],
    [-0.4, 0.28],
    [0.4, 0.28]
  ] as const) {
    const lh = 0.88 + dx * Math.tan(0.35);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, lh, 0.04), iron);
    leg.position.set(dx, lh / 2, dz2);
    desk.add(leg);
  }
  desk.position.set(XS + 0.4, 0, ZB);
  desk.rotation.y = Math.PI / 2;
  c.kit.root.add(desk);
  c.kit.collider.addBox(XS + 0.4, ZB, 0.4, 0.55);

  // ── 공장 미니어처(톱니 지붕) — 두 줄이 모이는 곳 ──
  const fx = XF;
  const fz = (ZA + ZB) / 2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 5.6), c.M.plinth);
  base.position.set(fx, 0.25, fz);
  S.add(base);
  const btop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.03, 5.62), c.M.plinthTop);
  btop.position.set(fx, 0.515, fz);
  S.add(btop);
  const hall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 3.0), grey);
  hall.position.set(fx, 0.53 + 0.21, fz);
  S.add(hall);
  const tooth = new THREE.Shape();
  tooth.moveTo(0, 0);
  for (let i = 0; i < 5; i++) {
    tooth.lineTo(i * 0.6 + 0.45, 0.22);
    tooth.lineTo(i * 0.6 + 0.45, 0.0);
    tooth.lineTo(i * 0.6 + 0.6, 0.0);
  }
  tooth.lineTo(0, 0);
  const tg2 = new THREE.ExtrudeGeometry(tooth, { depth: 1.2, bevelEnabled: false });
  const roof = new THREE.Mesh(tg2, roofM);
  roof.rotation.y = -Math.PI / 2;
  roof.position.set(fx - 0.6, 0.95, fz - 1.5);
  S.add(roof);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 12), redM);
  chim.position.set(fx + 0.35, 1.2, fz + 1.2);
  S.add(chim);
  c.kit.collider.addBox(fx, fz, 0.85, 2.85);

  // 이름표(한 장)
  const tags = tagSheet(
    [
      { text: T.lab.abroad, pos: [XS + 0.6, 1.05, ZA + 0.5], color: 0xe07a3a },
      { text: T.lab.design, pos: [XS + 0.4, 1.55, ZB], color: SKY },
      { text: T.lab.self, pos: [XS + 2.3, 1.15, ZB - 0.75], color: SKY },
      { text: T.lab.domestic, pos: [XS + 2.3, 1.15, ZB + 0.95], color: SKY },
      { text: T.lab.plant, pos: [fx, 1.75, fz], color: CAR_COLOR }
    ],
    0.11
  );
  tags.rotation.y = 0;
  c.kit.root.add(tags);

  // ── 서쪽 벽 도해 패널 ──
  c.kit.panel({
    title: T.wallTitle,
    kicker: T.kicker,
    body: T.wallBody,
    color: CAR_COLOR,
    pos: [-31 + 0.06, (ZA + ZB) / 2],
    rotY: Math.PI / 2,
    width: 5.0,
    ratio: 0.5,
    y: 2.55,
    drawAt: 'right',
    draw: (g, x, y, w, h) => {
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      const colA = '#f0a070';
      const colB = css(SKY);
      const box = (bx: number, by: number, label: string, col: string): void => {
        g.fillStyle = col + '33';
        g.strokeStyle = col;
        g.lineWidth = 4;
        roundRect(g, bx - 78, by - 32, 156, 64, 14);
        g.fill();
        g.stroke();
        g.fillStyle = '#ffffff';
        g.font = `800 22px ${FONT}`;
        g.fillText(label, bx, by);
      };
      const arrow = (ax: number, ay: number, bx2: number, by2: number, col: string): void => {
        g.strokeStyle = col;
        g.fillStyle = col;
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx2, by2);
        g.stroke();
        const a = Math.atan2(by2 - ay, bx2 - ax);
        g.beginPath();
        g.moveTo(bx2, by2);
        g.lineTo(bx2 - Math.cos(a - 0.4) * 16, by2 - Math.sin(a - 0.4) * 16);
        g.lineTo(bx2 - Math.cos(a + 0.4) * 16, by2 - Math.sin(a + 0.4) * 16);
        g.closePath();
        g.fill();
      };
      const y1 = y + h * 0.2;
      const y2 = y + h * 0.66;
      g.font = `800 22px ${FONT}`;
      g.fillStyle = colA;
      g.fillText(T.lab.laneA, x + w / 2, y1 - 62);
      box(x + 85, y1, T.lab.abroad, colA);
      box(x + w - 85, y1, T.lab.plant, colA);
      arrow(x + 168, y1, x + w - 168, y1, colA);
      g.fillStyle = colB;
      g.font = `800 22px ${FONT}`;
      g.fillText(T.lab.laneB, x + w / 2, y2 - 92);
      box(x + 85, y2, T.lab.design, colB);
      box(x + w / 2, y2 - 44, T.lab.self, colB);
      box(x + w / 2, y2 + 44, T.lab.domestic, colB);
      box(x + w - 85, y2, T.lab.plant, colB);
      arrow(x + 168, y2, x + w / 2 - 82, y2 - 40, colB);
      arrow(x + 168, y2, x + w / 2 - 82, y2 + 40, colB);
      arrow(x + w / 2 + 82, y2 - 40, x + w - 168, y2, colB);
      arrow(x + w / 2 + 82, y2 + 40, x + w - 168, y2, colB);
    }
  });
  light(c, [-27.5, 6.3, (ZA + ZB) / 2 + 1], [-31, 2.4, (ZA + ZB) / 2], { intensity: 220, angle: 0.62, lens: 'warm' });
  light(c, [-27.2, 6.3, (ZA + ZB) / 2 + 2.5], [-27.4, 0.4, (ZA + ZB) / 2], { intensity: 230, angle: 0.55, lens: 'warm' });

  // ── 빛 점 흐름 ──
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const flowA = new FlowDots(new THREE.CatmullRomCurve3([v(XS + 0.1, 0.62, ZA), v(XS + 1.4, 0.85, ZA), v(XS + 2.9, 0.62, ZA), v(fx - 0.7, 0.75, ZA + 0.2), v(fx - 0.2, 0.8, fz - 0.6)]), { count: 22, color: 0xff8a3a, size: 0.07, speed: 0.9 });
  const flowB1 = new FlowDots(new THREE.CatmullRomCurve3([v(XS + 0.5, 1.05, ZB), v(XS + 1.6, 0.85, ZB - 0.6), v(XS + 3.0, 0.7, ZB - 0.6), v(fx - 0.7, 0.75, ZB - 0.2), v(fx - 0.2, 0.8, fz + 0.5)]), { count: 20, color: 0x6fc4ff, size: 0.07, speed: 0.9 });
  const flowB2 = new FlowDots(new THREE.CatmullRomCurve3([v(XS + 0.5, 1.05, ZB), v(XS + 1.6, 0.85, ZB + 0.7), v(XS + 3.0, 0.7, ZB + 0.7), v(fx - 0.7, 0.75, ZB + 0.3), v(fx - 0.2, 0.8, fz + 0.7)]), { count: 20, color: 0x6fc4ff, size: 0.07, speed: 0.9 });
  c.kit.root.add(flowA, flowB1, flowB2);

  // ── 체험 ──
  let mode = -1; // -1 = 둘 다
  const exp: Experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(T.title, T.kicker);
      x.panel.text(T.intro);
      const card = x.panel.card();
      const lane = x.panel.text([T.lanes[0]!]);
      const pick = (i: number): void => {
        mode = i;
        card.set(T.cards[i]!.big, T.cards[i]!.t, T.cards[i]!.n);
        lane.innerHTML = `<p>${T.lanes[i]!}</p>`;
        x.focus(i === 0 ? { pos: [-24.6, 3.0, ZA + 3.6], target: [-28, 0.5, ZA] } : { pos: [-24.6, 3.0, ZB + 3.8], target: [-28, 0.6, ZB] }, 0.8);
      };
      x.panel.choices(T.modes, pick, 0);
      pick(0);
      x.panel.text([T.principle]);
      x.panel.text([T.know], 'mk-exp-note');
      x.setOrbitLimits(2.5, 9);
    },
    update(): void {},
    exit(): void {
      mode = -1;
    }
  };
  c.kit.station({
    id: 'assembly-to-own',
    title: T.title,
    pos: [-27.6, (ZA + ZB) / 2],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.4,
    bubbleY: 1.6,
    verb: T.verb,
    experience: exp
  });

  return {
    update(dt: number): void {
      flowA.visible = mode !== 1;
      flowB1.visible = flowB2.visible = mode !== 0;
      if (flowA.visible) flowA.update(dt);
      if (flowB1.visible) {
        flowB1.update(dt);
        flowB2.update(dt);
      }
    }
  };
}
