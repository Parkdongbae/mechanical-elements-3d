// 전시대 「두 가지 댐 단면」: 콘크리트 중력댐과 사력댐(암석 · 필터층 · 심벽)을 나란히 놓은 단면 모형.
// 수위를 올리면 사력댐 속으로 스며드는 물길이 파란 점으로 보인다. 심벽이 있는 단면은 심벽 앞에서 멈추고, 없는 단면은 댐을 지나 새어 나간다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { boxPlinth, light, type Ctx, type Zone } from '../common';
import { TEXT } from '../data';
import { DamModel } from './model';

export const DAM_PLINTH_H = 0.72;
/** 단면 모형 배율(길이 약 12 m, 댐 높이 약 1.3 m — 사람 키보다 크게) */
const S = 3;
const PH = 0.42;

class SectionExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private core = true;
  private lv = 0.6;
  constructor(
    private m: DamModel,
    private pos: [number, number]
  ) {}
  private apply(): void {
    const T = TEXT.dam;
    this.m.setCoreOn(this.core);
    this.m.setLevel(this.lv);
    if (this.lv < 0.04) {
      this.m.setSeep('none', 0);
      this.card?.set(...(T.seepIdle as [string, string, string]));
    } else if (this.core) {
      this.m.setSeep('blocked', 0);
      this.card?.set(...(T.seepOk as [string, string, string]));
    } else {
      this.m.setSeep('leak', this.lv);
      this.card?.set(...(T.seepLeak as [string, string, string]));
    }
  }
  enter(x: ExperienceCtx): void {
    const T = TEXT.dam;
    x.panel.title(TEXT.names.damSection, T.kicker);
    x.panel.text(T.sectionIntro);
    x.panel.text(T.sectionFacts, 'mk-exp-note');
    x.panel.text(T.pickLabel, 'mk-exp-note');
    x.panel.choices(T.pick, (i) => {
      this.core = i === 0;
      this.apply();
    }, this.core ? 0 : 1);
    x.panel.slider({ label: T.level, min: 0, max: 100, value: Math.round(this.lv * 100), format: (v) => `${v}%`, onInput: (v) => {
      this.lv = v / 100;
      this.apply();
    } });
    this.card = x.panel.card();
    x.panel.text(T.sectionHow);
    x.panel.text(T.sectionPrinciple);
    x.panel.text(T.gravityNote);
    x.panel.text(T.sectionKnow, 'mk-exp-note');
    x.panel.text(TEXT.scaleNote, 'mk-exp-note');
    this.apply();
    const [sx, sz] = this.pos;
    // 앞(남쪽)에 댐 쌓기 받침이 있어 높은 곳에서 내려다본다
    x.focus({ pos: [sx - 0.5, PH + 5.2, sz + 8.2], target: [sx - 1.2, PH + 0.7, sz + 0.2] });
    x.setOrbitLimits(3, 16);
  }
  update(): void {}
  exit(): void {
    this.core = true;
    this.lv = 0.6;
    this.m.setCoreOn(true);
    this.m.setLevel(0.6);
    this.m.setSeep('blocked', 0);
  }
}

export function buildDamSection(c: Ctx, pos: [number, number]): Zone {
  boxPlinth(c, pos[0], pos[1], 2.0 * S + 0.12, 0.31 * S + 0.08, PH, true);
  const obj = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(S);
  obj.add(inner);
  const model = new DamModel({ mode: 'section' }, c.kit.bright, S);
  model.setLevel(0.6);
  model.setSeep('blocked', 0);
  inner.add(model.group);
  c.kit.station({ id: 'dam-section', title: TEXT.names.damSection, pos, object: obj, pedestal: 'none', collide: 0, reach: 4.2, spot: false, experience: new SectionExp(model, pos), verb: TEXT.verbs.damSection });
  obj.position.y = PH;
  light(c, [pos[0] - 3.6, 8.2, pos[1] + 4.0], [pos[0] - 3.2, PH + 0.6, pos[1]], { angle: 0.5, intensity: 200 });
  light(c, [pos[0] + 3.6, 8.2, pos[1] + 4.0], [pos[0] + 2.6, PH + 0.6, pos[1]], { angle: 0.5, intensity: 180 });
  return {
    stations: 1,
    update(dt) {
      model.update(dt);
    },
    dispose() {}
  };
}
