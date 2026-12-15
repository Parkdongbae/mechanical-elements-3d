// 전시대 1: 굴착기 단면 모형 — 긴 받침 위에 반으로 갈라 놓은 굴착기가 스스로 땅을 파 나간다.
// 체험: 네 단계(깎기 → 흙 나르기 → 벽 조각 끼우기 → 밀고 나가기)를 눌러 넘기며 그 부분으로 다가가 본다.

import * as THREE from 'three';
import type { HallKit } from '../../kit/hallkit';
import type { Experience, ExperienceCtx } from '../../types';
import { glowSprite } from '../../kit/fx';
import { textSprite } from '../../kit/text';
import { sfx } from '../../kit/audio';
import { LAYER_NO_REFLECT } from '../../kit/env';
import { TbmRig } from './tbm';
import { longPlinth } from './props';
import { TEXT } from './data';
import { ORANGE } from './consts';

export interface CutawayDisplay {
  rig: TbmRig;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

const S = 0.3; // 모형 축척(실물 1 → 0.3)
const PL_H = 0.78;

export function buildCutaway(kit: HallKit, pos: [number, number]): CutawayDisplay {
  const cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const rig = new TbmRig({ cut, earthX: [-12.4, 3.2], ringEndX: -12.2, worldScale: S, earthTop: 3.6, lowQuality: kit.quality === 'low', layer: LAYER_NO_REFLECT });
  const obj = new THREE.Group();
  obj.add(longPlinth(5.3, 1.7, PL_H));
  const inner = new THREE.Group();
  // 흙 상자 바닥(-3.6)이 받침 윗판 윗면(PL_H)과 같은 높이면 깜박인다: 윗판(두께 5 cm) 속으로 2.5 cm 묻는다
  inner.position.set(4.6 * S, PL_H - 0.025 + 3.6 * S, 0.5);
  inner.scale.setScalar(S);
  inner.add(rig.group);
  obj.add(inner);
  cut.constant = pos[1] + 0.5;
  const exp = new CutawayExperience(kit, rig, inner);
  kit.station({ id: 'tbm', title: TEXT.names.tbm, pos, object: obj, pedestal: 'none', collide: 0, reach: 4.4, spot: false, experience: exp, verb: TEXT.verbs.tbm });
  kit.collider.addBox(pos[0], pos[1], 2.75, 0.95);
  kit.spot({ target: [pos[0] - 0.2, 1.7, pos[1] + 0.2], from: [pos[0] - 1.2, 5.2, pos[1] + 3.4], intensity: 150, angle: 0.55, coneOpacity: 0.06 });
  kit.spot({ target: [pos[0] + 1.6, 1.7, pos[1] + 0.2], from: [pos[0] + 1.8, 5.2, pos[1] + 3.2], intensity: 110, angle: 0.5, coneOpacity: 0.05 });
  const L = new THREE.PointLight(0xffe0b8, 1.4, 6, 2);
  L.position.set(pos[0], 1.9, pos[1] + 1.6);
  kit.root.add(L);
  return {
    rig,
    experience: exp,
    update(dt: number): void {
      // 체험 중 「벽 조각」 단계로 건너뛸 때를 위해 자동 운전은 늘 켜 둔다
      rig.update(dt, rig.autoInput(dt));
    },
    dispose(): void {
      rig.dispose();
    }
  };
}

class CutawayExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private idx = 0;
  private marks = new THREE.Group();
  private glow: THREE.Sprite | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private note: HTMLElement | null = null;
  private count: HTMLElement | null = null;

  constructor(
    private kit: HallKit,
    private rig: TbmRig,
    private inner: THREE.Group
  ) {}

  private w(v: THREE.Vector3): THREE.Vector3 {
    return this.inner.localToWorld(v.clone());
  }

  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = TEXT.tbm;
    x.panel.title(TEXT.names.tbm, TEXT.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    this.note = x.panel.text('', 'mk-exp-note');
    const row = document.createElement('div');
    row.className = 'mk-exp-row';
    x.panel.body.appendChild(row);
    row.append(
      x.panel.button(T.prev, () => this.go(Math.max(0, this.idx - 1))),
      x.panel.button(T.next, () => this.go(Math.min(T.steps.length - 1, this.idx + 1)), true)
    );
    this.count = x.panel.text('', 'mk-exp-note');
    x.panel.text(T.principle);
    x.panel.text(T.scale, 'mk-exp-note');
    this.kit.root.add(this.marks);
    // 이름표
    const names: [string, THREE.Vector3][] = [
      [TEXT.signs.cutter, this.rig.anchors.cutter!],
      [TEXT.signs.screw, this.rig.anchors.screw!],
      [TEXT.signs.belt, this.rig.anchors.belt!],
      [TEXT.signs.bin, this.rig.anchors.bin!],
      [TEXT.signs.erector, this.rig.anchors.erector!],
      [TEXT.signs.jack, this.rig.anchors.jack!]
    ];
    for (const [name, a] of names) {
      const s = textSprite(name, 0.075, { size: 54, bg: 'rgba(10,12,16,0.78)', color: '#ffe2b5', pad: 22, radius: 22, weight: 800 });
      s.position.copy(this.w(a.clone().add(new THREE.Vector3(0, 0.85, 0.2))));
      s.userData.tag = name;
      this.marks.add(s);
    }
    this.glow = glowSprite(ORANGE, 0.34, 0.9);
    this.marks.add(this.glow);
    this.go(0, true);
  }

  private go(i: number, first = false): void {
    const x = this.x;
    if (!x) return;
    this.idx = i;
    const st = TEXT.tbm.steps[i]!;
    this.card?.set(`${i + 1}`, st.title, st.text);
    if (this.note) this.note.textContent = i === 1 ? TEXT.tbm.flow : '';
    if (this.count) this.count.textContent = TEXT.tbm.stepLabel(i + 1, TEXT.tbm.steps.length);
    if (!first) sfx('blip', 0.7);
    const a = this.rig.anchors;
    // 단계별로 비추는 곳과 카메라
    const cfg: { look: THREE.Vector3; mark: THREE.Vector3; dist: number; tags: string[] }[] = [
      { look: new THREE.Vector3(-0.3, 0.2, 0), mark: a.cutter!, dist: 1.5, tags: [TEXT.signs.cutter] },
      { look: new THREE.Vector3(-5.0, 0.2, 0), mark: a.screw!, dist: 3.2, tags: [TEXT.signs.screw, TEXT.signs.belt, TEXT.signs.bin] },
      { look: new THREE.Vector3(-3.7, 0.1, 0), mark: a.erector!, dist: 1.9, tags: [TEXT.signs.erector] },
      { look: new THREE.Vector3(-2.8, 0.3, 0), mark: a.jack!, dist: 1.8, tags: [TEXT.signs.jack] }
    ];
    const c = cfg[i]!;
    const target = this.w(c.look);
    x.focus({ pos: [target.x + 0.12 * c.dist, target.y + 0.1 * c.dist, target.z + c.dist], target: [target.x, target.y, target.z] }, first ? 1.1 : 0.9);
    x.setOrbitLimits(c.dist * 0.5, c.dist * 1.8);
    this.glow!.position.copy(this.w(c.mark));
    for (const s of this.marks.children) if (s.userData.tag) s.visible = c.tags.includes(s.userData.tag as string);
    // 벽 조각 단계: 보여 주기 위해 한 번 밀기를 끝내 둔다
    if (i === 2 && this.rig.s.phase === 'dig') this.rig.skipToFull();
  }

  update(_dt: number, t: number): void {
    if (this.glow) this.glow.scale.setScalar(0.3 + 0.06 * Math.sin(t * 4));
  }

  exit(): void {
    this.marks.removeFromParent();
    this.marks.traverse((o) => {
      const s = o as THREE.Sprite;
      if (s.isSprite) {
        s.material.map?.dispose();
        s.material.dispose();
      }
    });
    this.marks.clear();
    this.x = null;
  }
}
