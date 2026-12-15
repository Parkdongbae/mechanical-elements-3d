// 전시대 「댐 쌓기 체험」: 사력댐 하나. 암석·필터층·심벽을 쌓고(빼고) 저수지 수위를 올려 버티는지 본다.
// 심벽이 없으면 물이 댐을 지나 새고, 필터층이 없으면 심벽 흙이 씻겨 나가고, 암석이 없으면 물이 미는 힘에 밀린다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { boxPlinth, light, toggleRow, type Ctx, type Zone } from '../common';
import { TEXT } from '../data';
import { sfx } from '../../../../musk/kit/audio';
import { DamModel, type DamParts } from './model';
/** 쌓기 모형 배율과 받침 높이 */
const S = 2.2;
const PH = 0.55;

type Outcome = 'idle' | 'low' | 'ok' | 'noCore' | 'noFilter' | 'noRock';

function evaluate(p: DamParts, lv: number): { outcome: Outcome; seep: 'none' | 'blocked' | 'leak' | 'piping'; leak: number; tilt: number } {
  if (!p.rock && !p.filter && !p.core) return { outcome: 'idle', seep: 'none', leak: 0, tilt: 0 };
  const done = p.rock && p.filter && p.core;
  const seepLow = lv < 0.04 ? 'none' : 'blocked';
  if (!p.core) return { outcome: lv < 0.2 ? 'low' : 'noCore', seep: lv < 0.04 ? 'none' : 'leak', leak: lv, tilt: 0 };
  if (!p.filter) return lv > 0.5 ? { outcome: 'noFilter', seep: 'piping', leak: (lv - 0.5) * 1.6, tilt: 0 } : { outcome: 'low', seep: seepLow, leak: 0, tilt: 0 };
  if (!p.rock) return lv > 0.45 ? { outcome: 'noRock', seep: seepLow, leak: 0, tilt: Math.min(0.34, (lv - 0.45) * 0.9) } : { outcome: 'low', seep: seepLow, leak: 0, tilt: 0 };
  void done;
  return { outcome: lv > 0.12 ? 'ok' : 'low', seep: seepLow, leak: 0, tilt: 0 };
}

class PlayExp implements Experience {
  private parts: DamParts = { rock: false, filter: false, core: false };
  private lv = 0;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private toggles: ReturnType<typeof toggleRow> | null = null;
  private slider: { set(v: number): void } | null = null;
  constructor(
    private m: DamModel,
    private pos: [number, number]
  ) {}
  private apply(first = false): void {
    const T = TEXT.dam;
    this.m.setParts(this.parts);
    this.m.setLevel(this.lv);
    const r = evaluate(this.parts, this.lv);
    this.m.setSeep(r.seep, r.leak);
    this.m.setTilt(r.tilt);
    const map = { idle: T.stateIdle, low: T.stateLow, ok: T.stateOk, noCore: T.stateNoCore, noFilter: T.stateNoFilter, noRock: T.stateNoRock } as const;
    const msg = this.parts.rock || this.parts.filter || this.parts.core ? map[r.outcome] : T.stateIdle;
    this.card?.set(...(msg as unknown as [string, string, string]));
    const word = r.leak < 0.12 ? T.leakWords[0] : r.leak < 0.55 ? T.leakWords[1] : T.leakWords[2];
    this.meter?.set(r.leak, word);
    if (!first && (r.outcome === 'noCore' || r.outcome === 'noFilter' || r.outcome === 'noRock')) sfx('wrong', 0.4);
  }
  enter(x: ExperienceCtx): void {
    const T = TEXT.dam;
    x.panel.title(TEXT.names.damPlay, T.kicker);
    x.panel.text(T.playIntro);
    this.toggles = toggleRow(x.panel, T.parts, (i, on) => {
      const k = (['rock', 'filter', 'core'] as const)[i]!;
      this.parts = { ...this.parts, [k]: on };
      sfx('blip', 0.6);
      this.apply();
    });
    this.slider = x.panel.slider({ label: T.level, min: 0, max: 100, value: Math.round(this.lv * 100), format: (v) => `${v}%`, onInput: (v) => {
      this.lv = v / 100;
      this.apply();
    } });
    x.panel.button(T.reset, () => {
      this.parts = { rock: false, filter: false, core: false };
      this.lv = 0;
      this.slider?.set(0);
      for (let i = 0; i < 3; i++) this.toggles?.set(i, false);
      this.apply();
    });
    this.meter = x.panel.meter(T.leakMeter);
    this.card = x.panel.card();
    x.panel.text(T.playHow);
    x.panel.text(T.playPrinciple);
    x.panel.text(T.playKnow, 'mk-exp-note');
    x.panel.text(TEXT.scaleNote, 'mk-exp-note');
    (['rock', 'filter', 'core'] as const).forEach((k, i) => this.toggles?.set(i, this.parts[k]));
    this.apply(true);
    const [sx, sz] = this.pos;
    // 앞(남쪽)에 다목적댐 받침이 있어 높은 곳에서 내려다본다
    x.focus({ pos: [sx, PH + 4.2, sz + 6.4], target: [sx - 0.4, PH + 0.5, sz] });
    x.setOrbitLimits(3, 14);
  }
  update(): void {}
  exit(): void {
    this.parts = { rock: false, filter: false, core: false };
    this.lv = 0;
    this.m.setParts(this.parts, true);
    this.m.setLevel(0);
    this.m.setSeep('none', 0);
    this.m.setTilt(0);
  }
}

export function buildDamPlay(c: Ctx, pos: [number, number]): Zone {
  boxPlinth(c, pos[0], pos[1], 1.75 * S, 0.33 * S, PH, true);
  const obj = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(S);
  obj.add(inner);
  const model = new DamModel({ mode: 'play' }, c.kit.bright, S);
  model.setParts({ rock: false, filter: false, core: false }, true);
  inner.add(model.group);
  c.kit.station({ id: 'dam-play', title: TEXT.names.damPlay, pos, object: obj, pedestal: 'none', collide: 0, reach: 3.8, spot: false, experience: new PlayExp(model, pos), verb: TEXT.verbs.damPlay });
  obj.position.y = PH;
  light(c, [pos[0] - 1.6, 8.2, pos[1] + 3.6], [pos[0], PH + 0.4, pos[1]], { angle: 0.5, intensity: 190 });
  return {
    stations: 1,
    update(dt) {
      model.update(dt);
    },
    dispose() {}
  };
}
