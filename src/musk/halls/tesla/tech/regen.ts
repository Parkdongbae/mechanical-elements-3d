// B-3 회생 제동: 바퀴 — 모터 — 배터리를 한 줄로. 가속 페달을 밟으면 배터리 → 모터 → 바퀴로(파란 점),
// 발을 떼면 바퀴가 모터를 돌려 전기를 만들고 바퀴 → 모터 → 배터리로(초록 점) 거꾸로 흐르며 배터리 눈금이 오른다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { TEXT } from '../data';
import { darkMetal, emissive, rubber } from '../../../kit/mats';
import { FlowDots } from '../../../kit/fx';
import { textPlane } from '../../../kit/text';
import { sfx } from '../../../kit/audio';
import { approach, bakeToOne, type Exhibit } from './common';

const DRIVE = 0x5fb8ff;
const REGEN = 0x3cff8a;

export function regenExhibit(kit: HallKit): Exhibit {
  const root = new THREE.Group();
  const y = 0.55;
  // 바퀴(왼쪽, 축 = z)
  const wheel = new THREE.Group();
  wheel.position.set(-1.05, y, 0);
  root.add(wheel);
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.11, 18, 48), rubber());
  wheel.add(tire);
  const rimM = new THREE.MeshStandardMaterial({ color: 0xc2c8d0, metalness: 0.9, roughness: 0.28 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.18, 40), rimM);
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.05), darkMetal({ color: 0x2a2e35 }));
    sp.rotation.z = (i / 5) * Math.PI * 2;
    sp.position.z = 0.1;
    wheel.add(sp);
  }
  const stand = (x: number, h: number): void => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, 0.3), darkMetal({ color: 0x1d2128 }));
    s.position.set(x, h / 2, -0.25);
    root.add(s);
  };
  stand(-1.05, y);
  // 축
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 16), rimM);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(-0.55, y, 0);
  root.add(axle);
  // 모터(가운데)
  const motor = new THREE.Group();
  motor.position.set(0, y, 0);
  root.add(motor);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 40), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.3 }));
  can.rotation.z = Math.PI / 2;
  motor.add(can);
  const motorGlow = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.018, 8, 40), emissive(DRIVE, 3));
  motorGlow.rotation.y = Math.PI / 2;
  motor.add(motorGlow);
  const spinner = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.06), darkMetal({ color: 0x30353c }));
  motor.add(spinner);
  stand(0, y - 0.2);
  // 배터리(오른쪽) + 눈금 10칸
  const batt = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.55), new THREE.MeshStandardMaterial({ color: 0x26303e, metalness: 0.7, roughness: 0.4 }));
  batt.position.set(1.15, 0.21 + 0.02, 0);
  root.add(batt);
  // 눈금 10칸(한 번에 그리기, 칸마다 색)
  const segs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.24, 0.01), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 }), 10);
  {
    const o = new THREE.Object3D();
    for (let i = 0; i < 10; i++) {
      o.position.set(1.15 - 0.36 + i * 0.08, 0.24, 0.28);
      o.updateMatrix();
      segs.setMatrixAt(i, o.matrix);
    }
  }
  root.add(segs);
  const cOn = new THREE.Color(REGEN).multiplyScalar(2.2);
  const cOff = new THREE.Color(0x0f1318);
  const blab = textPlane(TEXT.regen.battery, 0.08, { color: '#ffffff', weight: 800 });
  (blab.material as THREE.Material).side = THREE.FrontSide;
  blab.position.set(1.15, 0.52, 0.18);
  root.add(blab);
  // 흐름 길(바퀴 ↔ 모터 ↔ 배터리)
  const pts = [new THREE.Vector3(-1.05, y + 0.12, 0.2), new THREE.Vector3(-0.55, y + 0.14, 0.2), new THREE.Vector3(0, y + 0.3, 0.12), new THREE.Vector3(0.6, y + 0.12, 0.2), new THREE.Vector3(1.15, 0.47, 0.12)];
  const curve = new THREE.CatmullRomCurve3(pts);
  const dots = new FlowDots(curve, { count: 46, color: DRIVE, size: 0.11, speed: -1.4 });
  root.add(dots);
  // 방향 화살표 3개
  const arrowM = emissive(DRIVE, 3);
  const ARROW_U = [0.2, 0.5, 0.8];
  const arrowI = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.16, 16), arrowM, ARROW_U.length);
  arrowI.frustumCulled = false;
  root.add(arrowI);
  const arrowO = new THREE.Object3D();
  const tmpV = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // 상태
  let pedal = 0.6;
  let v = 0.6; // 0~1 속도
  let soc = 0.55; // 배터리 잔량
  let mode: 'drive' | 'regen' | 'stop' = 'drive';
  let active = false;
  let idleT = 0;
  let card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  let mSpeed: { set(k: number, text?: string): void } | null = null;
  let mBatt: { set(k: number, text?: string): void } | null = null;
  let spin = 0;
  let litNow = -1;
  bakeToOne(wheel, [], { metal: 0.5, rough: 0.45 });
  bakeToOne(root, [wheel, motor, dots, segs, arrowI]);

  const setMode = (m: typeof mode): void => {
    if (m === mode) return;
    mode = m;
    const c = m === 'regen' ? REGEN : DRIVE;
    dots.setColor(c);
    (arrowM as THREE.MeshStandardMaterial).emissive.set(c);
    (motorGlow.material as THREE.MeshStandardMaterial).emissive.set(c);
    dots.visible = m !== 'stop';
    arrowI.visible = m !== 'stop';
    card?.set(m === 'regen' ? TEXT.regen.regen.split(':')[0]! : m === 'drive' ? TEXT.regen.drive.split(':')[0]! : TEXT.regen.stop, m === 'stop' ? '' : (m === 'regen' ? TEXT.regen.regen : TEXT.regen.drive).split(': ')[1] ?? '', '');
    if (active && m !== 'stop') sfx(m === 'regen' ? 'ok' : 'blip', 0.4);
  };

  const experience = {
    enter(x: ExperienceCtx): void {
      active = true;
      x.panel.title(TEXT.regen.title, TEXT.techWall.kicker);
      x.panel.text(TEXT.regen.intro);
      card = x.panel.card();
      x.panel.slider({ label: TEXT.regen.pedal, min: 0, max: 100, value: Math.round(pedal * 100), format: (q) => `${q}%`, ends: TEXT.regen.pedalEnds, onInput: (q) => (pedal = q / 100) });
      mSpeed = x.panel.meter(TEXT.regen.speed);
      mBatt = x.panel.meter(TEXT.regen.battery);
      x.panel.text(TEXT.regen.note, 'mk-exp-small');
      const m = mode;
      mode = 'stop';
      setMode(m);
      const w = new THREE.Vector3();
      root.getWorldPosition(w);
      x.focus({ pos: [w.x + 0.4, w.y + 1.5, w.z + 3.1], target: [w.x, w.y + 0.4, w.z] }, 1.0);
      x.setOrbitLimits(1.8, 6);
    },
    update(): void {},
    exit(): void {
      active = false;
      card = null;
      mSpeed = mBatt = null;
    }
  };

  return {
    object: root,
    experience,
    tick(dt: number): void {
      if (!active) {
        // 걷는 동안: 4초 밟고 3초 떼기를 되풀이
        idleT = (idleT + dt) % 7;
        pedal = idleT < 4 ? 0.65 : 0;
      }
      // 속도: 페달 → 가속, 발 떼면 회생 제동으로 감속
      const acc = pedal * 0.6 - v * 0.12 - (pedal < 0.02 ? 0.1 * Math.min(1, v * 4) : 0);
      v = Math.max(0, Math.min(1, v + acc * dt));
      if (pedal >= 0.02) {
        soc = Math.max(0.05, soc - pedal * v * 0.02 * dt);
        setMode('drive');
      } else if (v > 0.02) {
        soc = Math.min(1, soc + v * 0.05 * dt);
        setMode('regen');
      } else setMode('stop');
      if (!active) soc = approach(soc, 0.55, 0.01, dt);
      spin += v * 6 * dt;
      wheel.rotation.z = -spin;
      spinner.rotation.x = spin * 3;
      dots.speed = (mode === 'regen' ? 1 : -1) * (0.5 + v * 1.6);
      dots.update(dt);
      ARROW_U.forEach((u, i) => {
        curve.getPointAt(u, tmpV);
        curve.getTangentAt(u, tmpT);
        if (mode !== 'regen') tmpT.negate();
        arrowO.position.copy(tmpV);
        arrowO.quaternion.setFromUnitVectors(up, tmpT);
        arrowO.updateMatrix();
        arrowI.setMatrixAt(i, arrowO.matrix);
      });
      arrowI.instanceMatrix.needsUpdate = true;
      const lit = Math.round(soc * 10);
      if (lit !== litNow) {
        litNow = lit;
        for (let i = 0; i < 10; i++) segs.setColorAt(i, i < lit ? cOn : cOff);
        if (segs.instanceColor) segs.instanceColor.needsUpdate = true;
      }
      mSpeed?.set(v, `${Math.round(v * 100)}%`);
      mBatt?.set(soc, `${Math.round(soc * 100)}%`);
      void kit;
    }
  };
}
