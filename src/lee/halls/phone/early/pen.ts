// phone-pen 「펜으로 쓰는 전화기」: 받침 위 크게 키운 화면에 글자 「가」의 획(코드로 그림)과 위치를 읽는 점 격자.
// 도구(손가락 / 펜)를 골라 짚을 모서리를 고르면 도구가 내려와 닿고, 닿는 넓이 동그라미가 생긴다.
// 손가락 동그라미는 이웃한 획까지 덮고, 펜 동그라미는 짚으려던 모서리만 덮는다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, boxPlinth, canvasTex, light, lerp, roundedSlab } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, head, tail } from './ui';

const PX = -6.8;
const PZ = 4.6;
const PH = 0.8;
const SW = 1.5;
const SH = 1.0;
const TILT = 0.5; // 화면 기울기(앞쪽이 낮다)
/** 짚을 자리(화면 그림 좌표 0~1) */
const TARGETS: [number, number][] = [
  [0.49, 0.36],
  [0.63, 0.5]
];
const R = [0.15, 0.03]; // 손가락·펜 닿는 반지름(m, 모형)

export function buildPen(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.pen;
  boxPlinth(c, PX, PZ, SW / 2 + 0.2, 0.6, PH);
  // 기울어진 화면 묶음(원점 = 화면 가운데, 화면 앞면 +y)
  const pad = new THREE.Group();
  pad.position.set(PX, PH + 0.32, PZ);
  pad.rotation.x = TILT;
  c.kit.root.add(pad);
  const body = new THREE.Mesh(roundedSlab(SW + 0.12, SH + 0.12, 0.05, 0.06, 0.01), c.M.caseBlack);
  body.rotation.x = -Math.PI / 2;
  body.position.y = -0.026;
  pad.add(body);
  const tex = canvasTex(1024, 683, (g) => {
    g.fillStyle = '#f4f6f2';
    g.fillRect(0, 0, 1024, 683);
    // 위치를 읽는 점 격자
    g.fillStyle = 'rgba(25,183,168,0.35)';
    for (let x = 16; x < 1024; x += 32) for (let y = 16; y < 683; y += 32) g.fillRect(x - 2, y - 2, 4, 4);
    const P = (u: number, v: number): [number, number] => [u * 1024, v * 683];
    g.strokeStyle = '#1b2230';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 18;
    g.beginPath();
    g.moveTo(...P(0.37, 0.36));
    g.lineTo(...P(0.49, 0.36));
    g.quadraticCurveTo(...P(0.49, 0.56), ...P(0.38, 0.68));
    g.stroke();
    g.beginPath();
    g.moveTo(...P(0.57, 0.3));
    g.lineTo(...P(0.57, 0.74));
    g.moveTo(...P(0.57, 0.5));
    g.lineTo(...P(0.63, 0.5));
    g.stroke();
  });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.3 }));
  scr.rotation.x = -Math.PI / 2;
  scr.position.y = 0.001;
  pad.add(scr);
  // 받침 다리(화면 뒤)
  const strut = new THREE.Mesh(new THREE.BoxGeometry(SW * 0.6, 0.06, 0.06), c.M.frame);
  strut.position.set(PX, PH + 0.12, PZ - 0.32);
  c.statics.add(strut);
  const toLocal = (u: number, v: number): THREE.Vector3 => new THREE.Vector3((u - 0.5) * SW, 0, (v - 0.5) * SH);
  // 닿는 넓이 동그라미
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x19b7a8, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.004;
  ring.renderOrder = 4;
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x19b7a8, transparent: true, opacity: 0.22, depthWrite: false });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.86, 40), fillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.003;
  fill.renderOrder = 4;
  pad.add(ring, fill);
  // 도구: 손가락(크게 키움)·펜
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b394, roughness: 0.6, transparent: true });
  const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.5, 6, 16), skin);
  finger.geometry.translate(0, 0.36, 0);
  const pen = new THREE.Group();
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 16), c.M.caseGrey);
  tip.rotation.x = Math.PI;
  tip.position.y = 0.035;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 16), c.M.caseBlack);
  barrel.position.y = 0.37;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.04, 16), c.M.glow);
  band.position.y = 0.12;
  pen.add(tip, barrel, band);
  pad.add(finger, pen);
  tags.push({ text: T.scale, pos: [PX + 0.4, PH + 0.04, PZ + 0.63], pitch: 0.5, color: 0x8a9aa0 });
  light(c, [PX + 0.5, 5.8, PZ + 3], [PX, PH + 0.3, PZ], { intensity: 150, angle: 0.34, lens: 'mid' });

  let tool = 1;
  let target = 0;
  let down = 0; // 0 = 위, 1 = 닿음
  let downT = 0;
  const demo = new Demo();
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let toolPick: { set(i: number): void } | null = null;
  let tgtPick: { set(i: number): void } | null = null;
  const press = (): void => {
    downT = 0;
    down = 0;
    card?.set('…', `${T.tools[tool]} · ${T.area}`, '');
  };
  const apply = (): void => {
    const [u, v] = TARGETS[target]!;
    const p = toLocal(u, v);
    const h = lerp(0.6, 0, Math.min(1, down));
    finger.visible = tool === 0;
    pen.visible = tool === 1;
    finger.position.set(p.x, h, p.z);
    pen.position.set(p.x, h, p.z);
    const r = R[tool]!;
    ring.position.set(p.x, 0.004, p.z);
    fill.position.set(p.x, 0.003, p.z);
    ring.scale.setScalar(r);
    fill.scale.setScalar(r);
    ring.visible = fill.visible = down > 0.98;
    skin.opacity = down > 0.98 ? 0.35 : 1;
    skin.depthWrite = skin.opacity > 0.99;
    const miss = tool === 0;
    ringMat.color.set(miss ? 0xff5a4a : 0x19b7a8);
    fillMat.color.set(miss ? 0xff5a4a : 0x19b7a8);
    if (card && down > 0.98) card.set(miss ? '✕' : '✓', `${T.tools[tool]} · ${T.area}`, miss ? T.miss : T.hit);
  };
  apply();

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      toolPick = x.panel.choices(T.tools, (i) => ((tool = i), demo.stop(), press()), tool);
      x.panel.text([T.target], 'mk-exp-note');
      tgtPick = x.panel.choices([...T.targetEnds], (i) => ((target = i), demo.stop(), press()), target);
      card = x.panel.card();
      card.set('…', T.area, '');
      demoButton(x, () =>
        demo.start([
          [0, () => ((tool = 0), (target = 0), toolPick?.set(0), tgtPick?.set(0), press())],
          [3, () => ((tool = 1), toolPick?.set(1), press())],
          [6, () => ((target = 1), tgtPick?.set(1), (tool = 0), toolPick?.set(0), press())],
          [9, () => ((tool = 1), toolPick?.set(1), press())]
        ])
      );
      tail(x, T);
      press();
      x.focus({ pos: [PX + 0.1, PH + 1.9, PZ + 2.0], target: [PX, PH + 0.3, PZ] });
      x.setOrbitLimits(1.4, 5);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      toolPick = tgtPick = null;
    }
  };
  c.kit.station({ id: 'phone-pen', title: T.title, pos: [PX, PZ], object: new THREE.Group(), pedestal: 'none', collide: 0, reach: 2.4, bubbleY: 1.9, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      downT += dt;
      const want = downT > 0.4 ? 1 : 0;
      const p = down;
      down += (want - down) * Math.min(1, dt * 4);
      if (down > 0.985 && want) down = 1;
      if (p !== down) apply();
    }
  };
}
