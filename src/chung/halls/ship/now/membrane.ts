// 전시대 membrane: LNG 화물창 벽 확대 모형 — 선체 철판 → 단열층 → 2차 방벽 → 단열층 → 주름 잡힌 얇은 금속판(1차 방벽, 멤브레인).
// 체험: 온도 슬라이더 — 식으면 금속이 줄어들고 주름이 조금 펴진다(크게 키워 보임). 값은 S17·S18.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { Bag } from './hull';
import { tag, disposeTree } from './common';
import { NOW, KICKER } from './data';

export const MEM_SIZE = 0.95;
export const MEM_H = 0.85;

const BW = 1.5;
const BD = 0.8;
const PX = 56;
const PZ = 30;
const A0 = 0.05;
const BASE_Y = 0.05 + 0.12 + 0.012 + 0.12;

function ridge(d: number, w: number): number {
  return Math.exp(-(d * d) / (w * w));
}

/** 주름 높이: x 방향으로 촘촘한 줄, z 방향으로 성긴 줄 */
function height(x: number, z: number, amp: number): number {
  const px = 0.25;
  const pz = 0.5;
  const dx = ((x % px) + px * 1.5) % px - px / 2;
  const dz = ((z % pz) + pz * 1.5) % pz - pz / 2;
  return amp * Math.max(ridge(dx, 0.045), ridge(dz, 0.05) * 0.9);
}

export interface Membrane {
  object: THREE.Group;
  experience: Experience;
}

export function buildMembrane(kit: HallKit): Membrane {
  void kit;
  const g = new THREE.Group();
  const bag = new Bag();
  bag.box(BW, 0.05, BD, 0, 0, 0, 0x6a7480);
  bag.box(BW, 0.12, BD, 0, 0.05, 0, 0xf0e2bf);
  bag.box(BW, 0.012, BD + 0.004, 0, 0.17, 0, 0xe58a3a);
  bag.box(BW, 0.12, BD, 0, 0.182, 0, 0xf6ecd0);
  const stack = bag.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.15 }))!;
  g.add(stack);
  // 주름 판
  const geo = new THREE.PlaneGeometry(BW, BD, PX, PZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const base = new Float32Array(pos.array);
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xcfd8e0, roughness: 0.28, metalness: 0.85, side: THREE.DoubleSide });
  const sheet = new THREE.Mesh(geo, sheetMat);
  sheet.castShadow = sheet.receiveShadow = true;
  g.add(sheet);
  const apply = (k: number): void => {
    const amp = A0 * (1 - 0.42 * k);
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]!;
      const z = base[i * 3 + 2]!;
      // 식으면 판 길이가 줄어 가장자리가 안쪽으로 조금 당겨진다(크게 키움)
      const sx = 1 - 0.018 * k;
      pos.setXYZ(i, x * sx, BASE_Y + 0.004 + height(x, z, amp), z * (1 - 0.01 * k));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    sheetMat.color.setRGB(0.81 - 0.2 * k, 0.85 - 0.06 * k, 0.88 + 0.07 * k);
  };
  apply(0);
  // 이음(용접선): 판 가운데를 가로지르는 빛 띠
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, BD * 0.96), emissive(0xffa040, 2.4));
  seam.position.set(0.125, BASE_Y + 0.008, 0);
  g.add(seam);
  const exp = new MembraneExperience(g, seam, apply);
  return { object: g, experience: exp };
}

class MembraneExperience implements Experience {
  private tags = new THREE.Group();
  private t = 0;
  private k = 0;

  constructor(
    private obj: THREE.Group,
    private seam: THREE.Mesh,
    private apply: (k: number) => void
  ) {}

  enter(x: ExperienceCtx): void {
    const T = NOW.membrane;
    x.panel.title(T.title, KICKER);
    x.panel.text(T.intro);
    const card = x.panel.card();
    card.set(T.card[0], T.card[1], T.card[2]);
    x.panel.text(T.principle);
    x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      value: 0,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      format: (v) => (v === 0 ? T.sliderEnds[0]! : v >= 100 ? T.sliderEnds[1]! : T.temp(Math.round(20 - (v / 100) * 183))),
      onInput: (v) => {
        this.k = v / 100;
        this.apply(this.k);
      }
    });
    x.panel.text(T.shrink);
    x.panel.text(T.weld);
    x.panel.text(T.shrinkNote, 'mk-exp-note');
    x.kit.root.add(this.tags);
    const wp = (lx: number, ly: number, lz: number): THREE.Vector3 => this.obj.localToWorld(new THREE.Vector3(lx, ly, lz));
    const items: [string, number, number, number][] = [
      [T.tags[0]!, -0.45, BASE_Y + 0.2, 0.15],
      [T.tags[1]!, 0.2, BASE_Y + 0.2, -0.3],
      [T.tags[2]!, 0.85, BASE_Y - 0.05, 0.5]
    ];
    for (const [nm, lx, ly, lz] of items) {
      const s = tag(nm, 0.1);
      s.position.copy(wp(lx, ly, lz));
      this.tags.add(s);
    }
    const c = wp(0, BASE_Y, 0);
    x.focus({ pos: [c.x + 0.5, c.y + 1.2, c.z + 2.5], target: [c.x, c.y - 0.05, c.z] }, 1.0);
    x.setOrbitLimits(1.2, 5);
  }

  update(dt: number): void {
    this.t += dt;
    (this.seam.material as THREE.MeshStandardMaterial).emissiveIntensity = 2 + 0.8 * Math.sin(this.t * 3);
  }

  exit(): void {
    this.apply(0);
    (this.seam.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.4;
    this.tags.removeFromParent();
    disposeTree(this.tags);
    this.tags.clear();
  }
}
