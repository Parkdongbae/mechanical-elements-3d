// 기술 박물관 로비 안내 로봇(일곱 박물관 공용) — 바퀴로 굴러다니는 작은 안내 로봇. 둥근 머리 화면, 주제색 띠. 특정 제품 모양·로고 없음.
// 쓰는 법: const robot = guideRobot(COLOR); kit.talk({ id: 'guide', title, pos: [x, z], object: robot.object, … }); update 에서 robot.tick(t)
// (이병철·이건희 박물관 로비의 안내 로봇과 같은 꼴에 색만 받는다)

import * as THREE from 'three';
import type { Mini } from '../../musk/kit/minis';
import { darkMetal, emissive, gloss } from '../../musk/kit/mats';
import { lightPool } from '../../musk/kit/fx';

export function guideRobot(color: number, eye = 0xffe2a8): Mini {
  const g = new THREE.Group();
  const sway = new THREE.Group();
  g.add(sway);
  const white = gloss(0xf3efe4, 0.25);
  const accent = gloss(color, 0.3);
  const dark = darkMetal({ color: 0x221d16 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.16, 40), dark);
  base.position.y = 0.11;
  g.add(base);
  const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 8, 48), darkMetal({ color: 0x141210, rough: 0.8 }));
  bumper.rotation.x = Math.PI / 2;
  bumper.position.y = 0.07;
  g.add(bumper);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.6, 40), white);
  body.position.y = 0.49;
  body.castShadow = true;
  sway.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.222, 0.06, 40), accent);
  stripe.position.y = 0.4;
  sway.add(stripe);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.02), emissive(color, 3));
  chest.position.set(0, 0.6, 0.19);
  chest.rotation.x = -0.12;
  sway.add(chest);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 20), dark);
  neck.position.y = 0.83;
  sway.add(neck);
  const head = new THREE.Group();
  head.position.y = 1.0;
  sway.add(head);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.17, 36, 24), white);
  shell.scale.set(1.15, 0.9, 1);
  head.add(shell);
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 36, 20, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.28, Math.PI * 0.44),
    new THREE.MeshPhysicalMaterial({ color: 0x0b0907, metalness: 0.5, roughness: 0.06, clearcoat: 1 })
  );
  face.scale.copy(shell.scale);
  head.add(face);
  const eyes: THREE.Mesh[] = [];
  const eyeM = emissive(eye, 5);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.02, 4, 10), eyeM);
    e.position.set(sx * 0.06, 0.01, 0.16);
    e.rotation.z = Math.PI / 2;
    head.add(e);
    eyes.push(e);
  }
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 6, 12), white);
    arm.position.set(sx * 0.24, 0.55, 0.02);
    arm.rotation.z = sx * 0.18;
    sway.add(arm);
  }
  g.add(lightPool(0.65, color, 0.45));
  return {
    object: g,
    tick(t) {
      sway.rotation.z = Math.sin(t * 1.1) * 0.025;
      head.rotation.y = Math.sin(t * 0.6) * 0.25;
      const blink = t % 3.8 < 0.12 ? 0.2 : 1;
      for (const e of eyes) e.scale.x = blink;
    }
  };
}
