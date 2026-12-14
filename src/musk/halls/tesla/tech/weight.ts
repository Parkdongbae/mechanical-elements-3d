// B-1 무게중심 실험: 둥근 굽은 길을 도는 같은 차 두 대 — 배터리를 바닥에 깐 차 / 지붕에 얹은 차.
// 빠르게 돌면 바깥으로 기울어지고(원심 효과), 무게중심이 높은 차는 더 많이 기울다가 뒤집힌다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../types';
import type { HallKit } from '../../../kit/hallkit';
import { TEXT } from '../data';
import { miniCar } from '../../../kit/minis';
import { emissive } from '../../../kit/mats';
import { glowSprite } from '../../../kit/fx';
import { sfx } from '../../../kit/audio';
import { approach, bakeToOne, type Exhibit } from './common';

const R_ROAD = 1.22;
const G = 9.8;

interface Runner {
  holder: THREE.Group;
  pivot: THREE.Group;
  car: THREE.Group;
  /** 무게중심 높이(모형 m) */
  h: number;
  lean: number;
  flipped: number;
  dot: THREE.Sprite;
  label: string;
}

export function weightExhibit(kit: HallKit): Exhibit {
  const root = new THREE.Group();
  // 둥근 길(아스팔트 + 흰 줄)
  const road = new THREE.Mesh(new THREE.RingGeometry(R_ROAD - 0.32, R_ROAD + 0.32, 96), new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.85 }));
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.004;
  root.add(road);
  const lineM = emissive(0xf5f5f5, 1.2);
  for (const r of [R_ROAD - 0.3, R_ROAD + 0.3]) {
    const l = new THREE.Mesh(new THREE.RingGeometry(r - 0.012, r, 96), lineM);
    l.rotation.x = -Math.PI / 2;
    l.position.y = 0.006;
    root.add(l);
  }
  const mid = new THREE.Mesh(new THREE.RingGeometry(R_ROAD - 0.006, R_ROAD + 0.006, 96, 1), emissive(0xffc93a, 1.5));
  mid.rotation.x = -Math.PI / 2;
  mid.position.y = 0.007;
  root.add(mid);

  const battM = new THREE.MeshStandardMaterial({ color: 0x2a6fe0, emissive: 0x1a4fc0, emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.4 });
  const mk = (color: number, roof: boolean, label: string): Runner => {
    const holder = new THREE.Group();
    const pivot = new THREE.Group();
    holder.add(pivot);
    const car = new THREE.Group();
    const m = miniCar(color);
    m.object.scale.multiplyScalar(0.62);
    car.add(m.object);
    // 배터리 상자(바닥 또는 지붕)
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.24), battM);
    b.position.set(-0.02, roof ? 0.285 : 0.06, 0);
    car.add(b);
    const h = roof ? 0.27 : 0.1;
    const dot = glowSprite(roof ? 0xff5a5a : 0x5fd7ff, 0.18, 0.95);
    (dot.material as THREE.SpriteMaterial).depthTest = false;
    dot.renderOrder = 9;
    dot.position.set(0, h, 0);
    car.add(dot);
    // 바깥 바퀴 선을 축으로 기울게: pivot 은 바깥쪽(로컬 −z) 바퀴 선에
    pivot.position.z = -0.17;
    car.position.z = 0.17;
    pivot.add(car);
    bakeToOne(car, [], { metal: 0.3, rough: 0.3 });
    root.add(holder);
    return { holder, pivot, car, h, lean: 0, flipped: 0, dot, label };
  };
  const runners = [mk(0x2f6fd6, false, TEXT.weight.choices[0]!), mk(0xd8262e, true, TEXT.weight.choices[1]!)];
  bakeToOne(root, runners.map((r) => r.holder), { metal: 0.1, rough: 0.7 });
  let ang = 0;
  let speed = 0.5; // 0~1
  let leanMeter: { set(k: number, text?: string): void } | null = null;
  let active = false;

  const step = (dt: number): void => {
    const v = 0.25 + speed * 1.25; // 모형 속도 m/s
    ang += (v / R_ROAD) * dt;
    const a = (v * v) / R_ROAD; // 원심 가속도(모형)
    // 실물처럼 보이도록 배율: 모형 가속도를 실물 g 단위로
    const aReal = a * 4;
    runners.forEach((r, i) => {
      const th = ang + i * Math.PI;
      r.holder.position.set(Math.cos(th) * R_ROAD, 0.01, Math.sin(th) * R_ROAD);
      r.holder.rotation.y = -th - Math.PI / 2;
      const tip = aReal * r.h > G * 0.17; // 뒤집히는 조건: 원심 × 높이 > 중력 × 반 너비
      if (tip && r.flipped === 0 && active) {
        r.flipped = 0.0001;
        sfx('wrong', 0.5);
      }
      if (r.flipped > 0) {
        r.flipped += dt;
        r.lean = Math.min(Math.PI / 2, r.lean + dt * 3);
        if (r.flipped > 2.4) {
          r.flipped = 0;
          r.lean = 0;
        }
      } else {
        const target = Math.min(0.5, (aReal * r.h) / (G * 0.17)) * 0.32;
        r.lean = approach(r.lean, target, 1.2, dt);
      }
      r.pivot.rotation.x = -r.lean;
    });
    if (leanMeter) {
      const k = runners[1]!.lean / (Math.PI / 2);
      leanMeter.set(Math.min(1, k * 2.5), runners[1]!.flipped > 0 ? '!' : `${Math.round((runners[1]!.lean * 180) / Math.PI)}° / ${Math.round((runners[0]!.lean * 180) / Math.PI)}°`);
    }
  };

  const experience = {
    enter(x: ExperienceCtx): void {
      active = true;
      x.panel.title(TEXT.weight.title, TEXT.techWall.kicker);
      x.panel.text(TEXT.weight.intro);
      x.panel.slider({ label: TEXT.weight.run, min: 0, max: 100, value: Math.round(speed * 100), format: (v) => `${v}%`, onInput: (v) => (speed = v / 100) });
      leanMeter = x.panel.meter(`${TEXT.weight.lean} (${TEXT.weight.choices[1]} / ${TEXT.weight.choices[0]})`);
      x.panel.text([`${TEXT.weight.choices[0]} — ${TEXT.weight.resultLow}`, `${TEXT.weight.choices[1]} — ${TEXT.weight.resultHigh}`], 'mk-exp-note');
      x.panel.text(TEXT.weight.why, 'mk-exp-small');
      const w = new THREE.Vector3();
      root.getWorldPosition(w);
      x.focus({ pos: [w.x + 2.4, w.y + 1.9, w.z + 2.6], target: [w.x, w.y + 0.15, w.z] }, 1.0);
      x.setOrbitLimits(1.8, 6);
    },
    update(): void {},
    exit(): void {
      active = false;
      speed = 0.5;
      leanMeter = null;
      for (const r of runners) {
        r.flipped = 0;
        r.lean = 0;
      }
    }
  };
  void kit;
  return { object: root, experience, tick: (dt) => step(dt) };
}
