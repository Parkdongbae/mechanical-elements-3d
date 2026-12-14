// B-2 모터와 감속기: 1/3 축척 차대(모터 1·2·3개 → 굴리는 바퀴와 동력 흐름) + 세워 둔 모터 단면
// (고정자 코일 12개에 삼상 전기를 차례로 → 회전 자기장 → 회전자가 따라 돎) + 1단 감속기 톱니 한 쌍.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { TEXT } from '../data';
import { carDims } from '../cars';
import { buildXray } from '../showroom/xray';
import { darkMetal, emissive, rubber } from '../../../kit/mats';
import { textPlane } from '../../../kit/text';
import { sfx } from '../../../kit/audio';
import { bakeToOne, gearGeo, mergeAlike, type Exhibit } from './common';

export function motorExhibit(kit: HallKit): Exhibit {
  const root = new THREE.Group();
  // ── 1/3 축척 차대 ──
  const d = carDims('model3');
  const chassis = new THREE.Group();
  const S = 0.4;
  chassis.scale.setScalar(S);
  chassis.rotation.y = Math.PI / 2;
  chassis.position.set(-0.15, 0, 0.62);
  root.add(chassis);
  const xr = buildXray(d);
  chassis.add(xr.group);
  const railM = darkMetal({ color: 0x2b3038 });
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, d.L * 0.86), railM);
    rail.position.set(sx * (d.W / 2 - 0.25), d.floorY + 0.05, 0);
    chassis.add(rail);
  }
  const tireM = rubber();
  const hubM = new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.9, roughness: 0.3 });
  // 앞·뒤 바퀴 한 쌍씩(한 축으로 함께 돈다)
  const wheels: THREE.Group[] = [];
  for (const z of [d.zf, d.zr[0]!]) {
    const pair = new THREE.Group();
    pair.position.set(0, d.R, z);
    for (const sx of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(d.R, d.R, d.tw, 32), tireM);
      t.rotation.z = Math.PI / 2;
      t.position.x = sx * d.wx;
      pair.add(t);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(d.R * 0.62, d.R * 0.62, d.tw + 0.01, 32), hubM);
      h.rotation.z = Math.PI / 2;
      h.position.x = sx * d.wx;
      pair.add(h);
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(d.tw + 0.02, d.R * 1.1, 0.05), hubM);
      spoke.position.x = sx * d.wx;
      pair.add(spoke);
    }
    bakeToOne(pair, [], { metal: 0.5, rough: 0.45 }); // 타이어·휠을 한 덩어리로(한 축으로 함께 돈다)
    chassis.add(pair);
    wheels.push(pair);
  }
  bakeToOne(chassis, [xr.group, ...wheels]);

  // ── 모터 단면(세워 둠, 앞면 +z) ──
  const sec = new THREE.Group();
  sec.position.set(-0.3, 0.66, -0.62);
  root.add(sec);
  // 단면을 받치는 받침대(받침 위에 서 있게)
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.34), darkMetal({ color: 0x15181d }));
  foot.position.set(0, -0.6, -0.05);
  sec.add(foot);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 64), darkMetal({ color: 0x15181d }));
  back.rotation.x = Math.PI / 2;
  back.position.z = -0.1;
  sec.add(back);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a929c, metalness: 0.85, roughness: 0.35 });
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 0.55, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.44, 0, Math.PI * 2, true);
  ring.holes.push(hole);
  const yoke = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelEnabled: false, curveSegments: 48 }), steel);
  yoke.position.z = -0.06;
  sec.add(yoke);
  const phaseCoils = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  phaseCoils.forEach((g) => sec.add(g));
  const phaseM = [0xff5a3c, 0x3cff9a, 0x3ca8ff].map((c) => new THREE.MeshStandardMaterial({ color: 0xb8692e, metalness: 0.7, roughness: 0.35, emissive: c, emissiveIntensity: 0 }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.12), steel);
    tooth.position.set(Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0);
    tooth.rotation.z = a - Math.PI / 2;
    sec.add(tooth);
    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.15), phaseM[i % 3]!);
    coil.position.set(Math.cos(a) * 0.395, Math.sin(a) * 0.395, 0);
    coil.rotation.z = a - Math.PI / 2;
    phaseCoils[i % 3]!.add(coil);
  }
  const rotor = new THREE.Group();
  sec.add(rotor);
  const rcore = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 48), darkMetal({ color: 0x3a4048, rough: 0.3 }));
  rcore.rotation.x = Math.PI / 2;
  rotor.add(rcore);
  const nM = new THREE.MeshStandardMaterial({ color: 0xd8323a, emissive: 0x8a0f14, emissiveIntensity: 0.8, roughness: 0.4 });
  const sM = new THREE.MeshStandardMaterial({ color: 0x2f62d8, emissive: 0x0f2a8a, emissiveIntensity: 0.8, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.125), i % 2 ? sM : nM);
    mag.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
    mag.rotation.z = a + Math.PI / 2;
    rotor.add(mag);
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 20), steel);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.1;
  rotor.add(shaft);
  // 회전 자기장 화살표
  const field = new THREE.Group();
  sec.add(field);
  const fM = emissive(0xffe066, 4);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.02), fM);
  fl.position.set(0, 0.05, 0.075);
  field.add(fl);
  const fh = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 16), fM);
  fh.position.set(0, 0.26, 0.075);
  field.add(fh);
  const lab = (t: string, x: number, y: number): void => {
    const p = textPlane(t, 0.065, { color: '#ffffff', weight: 800, bg: 'rgba(10,12,16,0.75)', pad: 10 });
    (p.material as THREE.Material).side = THREE.FrontSide;
    p.position.set(x, y, 0.1);
    sec.add(p);
  };
  lab(TEXT.motor.stator, 0, 0.66);
  lab(TEXT.motor.rotor, 0, -0.16);

  // ── 1단 감속기(작은 톱니 → 큰 톱니) ──
  const gM = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.9, roughness: 0.28 });
  const small = new THREE.Mesh(gearGeo(12, 0.13, 0.06, 0.3), gM);
  const big = new THREE.Mesh(gearGeo(36, 0.37, 0.06, 0.15), gM);
  const gx = 0.98;
  small.position.set(gx, 1.02, -0.62);
  big.position.set(gx, 1.02 - 0.47, -0.62);
  root.add(small, big);
  // 톱니 축을 받치는 세로 판(받침 위에 서 있게)
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.05), darkMetal({ color: 0x1d2128 }));
  bracket.position.set(gx, 0.55, -0.69);
  root.add(bracket);
  for (const gy of [1.02, 0.55]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), darkMetal({ color: 0x9aa3ad }));
    pin.rotation.x = Math.PI / 2;
    pin.position.set(gx, gy, -0.64);
    root.add(pin);
  }
  const gl = textPlane(TEXT.peel.labels.gear, 0.065, { color: '#ffffff', weight: 800, bg: 'rgba(10,12,16,0.75)', pad: 10 });
  (gl.material as THREE.Material).side = THREE.FrontSide;
  gl.position.set(gx, 1.26, -0.56);
  root.add(gl);

  phaseCoils.forEach((g) => mergeAlike(g));
  bakeToOne(rotor);
  mergeAlike(field);
  bakeToOne(root, [chassis, rotor, field, small, big, ...phaseCoils]);
  let motors: 1 | 2 | 3 = 1;
  let speed = 1;
  xr.setMotors(motors);
  let note: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  let th = 0;

  const experience = {
    enter(x: ExperienceCtx): void {
      x.panel.title(TEXT.motor.title, TEXT.techWall.kicker);
      x.panel.text(TEXT.motor.intro);
      note = x.panel.card();
      x.panel.choices(
        TEXT.motor.choices,
        (i) => {
          motors = (i + 1) as 1 | 2 | 3;
          xr.setMotors(motors);
          note?.set(TEXT.motor.choices[i]!, '', TEXT.motor.notes[i]);
          sfx('blip', 0.6);
        },
        motors - 1
      );
      note.set(TEXT.motor.choices[motors - 1]!, '', TEXT.motor.notes[motors - 1]);
      x.panel.slider({ label: TEXT.motor.speed, min: 0, max: 100, value: Math.round(speed * 50), format: (v) => `${v}%`, onInput: (v) => (speed = v / 50) });
      x.panel.text([TEXT.motor.sectionNote, TEXT.motor.gear, TEXT.motor.kinds], 'mk-exp-small');
      x.panel.text(TEXT.motor.linkNote, 'mk-exp-note');
      x.panel.button(TEXT.motor.link, () => kit.navigate('lab/car'));
      const w = new THREE.Vector3();
      root.getWorldPosition(w);
      x.focus({ pos: [w.x + 1.4, w.y + 1.6, w.z + 3.0], target: [w.x + 0.1, w.y + 0.55, w.z - 0.1] }, 1.0);
      x.setOrbitLimits(1.6, 6);
    },
    update(): void {},
    exit(): void {
      note = null;
      speed = 1;
    }
  };

  return {
    object: root,
    experience,
    tick(dt: number): void {
      const w = 1.6 * speed;
      th += w * dt;
      // 삼상: 세 묶음 코일 세기가 120° 씩 어긋나 차례로 밝아짐 → 자기장 방향이 돎
      phaseM.forEach((m, k) => (m.emissiveIntensity = speed > 0.01 ? 2.4 * Math.max(0, Math.cos(th * 2 - (k * Math.PI * 2) / 3)) : 0));
      field.rotation.z = -th;
      rotor.rotation.z = -th;
      small.rotation.z = -th;
      big.rotation.z = th / 3 + Math.PI / 36;
      const roll = th * 0.6;
      wheels.forEach((wh, i) => {
        if (i === 1 || motors >= 2) wh.rotation.x = roll;
      });
      xr.update(dt * speed, 0);
    }
  };
}
