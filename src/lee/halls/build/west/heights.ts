// build-heights 「높이를 나란히 재 보기」: 페트로나스 트윈 타워(451.9 m) · 타이베이 101(508 m) · 부르즈 할리파(828 m)와 사람 하나를 실제의 80분의 1 로 한 줄에 세웠다.
// 건물 이름 단추를 누르면 높이 선이 그 높이로 올라가고 카드가 열린다. 값: B207·B205·B201·B202, 삼성물산의 일은 카드에 따로(타이베이 101 은 삼성이 지었다는 말 없음).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, light, person, ACCENT } from '../common';
import { MINE } from '../data';
import { type Disp, Board, Demo, demoButton, ease, focusFit, head, tail, txt } from '../ui';
import { PERSON_H, TOWER_H, makeBurj, makePetronas, makeTaipei } from './towers';

export const HEIGHTS_POS: [number, number] = [-9.8, -10.2];
const PL_H = 0.3;
/** 건물 가운데 x(전시대 기준) */
const BX = { petronas: -3.0, taipei: 0.3, burj: 3.2, person: -1.3 };
const PERSON_Z = 0.95;

export function buildHeights(c: Ctx, tags: TagItem[]): Disp {
  const T = MINE.heights;
  const [OX, OZ] = HEIGHTS_POS;
  boxPlinth(c, OX, OZ, 4.7, 1.55, PL_H, true);
  // 조명: 서쪽 둘(페트로나스·타이베이), 동쪽 하나(부르즈)
  light(c, [OX - 2.0, 12.6, OZ + 3.6], [OX - 1.4, 3.2, OZ], { intensity: 1000, angle: 0.34, lens: 'mid', color: 0xf2f6ff });
  light(c, [OX + 3.6, 12.6, OZ + 3.6], [OX + 3.0, 5.0, OZ], { intensity: 1100, angle: 0.3, lens: 'mid', color: 0xf2f6ff });

  // 정적 건물(세계 좌표로 합쳐진다)
  const st = new THREE.Group();
  st.position.set(OX, PL_H, OZ);
  const pet = makePetronas(c);
  pet.group.position.set(BX.petronas, 0, 0);
  const tai = makeTaipei(c);
  tai.position.set(BX.taipei, 0, 0);
  const bur = makeBurj(c);
  bur.position.set(BX.burj, 0, 0);
  st.add(pet.group, tai, bur);
  c.statics.add(st);
  // 사람 인형(받침 앞쪽) — 같은 비율
  const pp = person(c.M.mannequin, PERSON_H * 1.0);
  pp.position.set(BX.person, 0, PERSON_Z);
  st.add(pp);

  // 이름표(받침 앞면)
  const lab = (text: string, x: number): void => {
    tags.push({ text, pos: [OX + x, 0.16, OZ + 1.56], color: 0x9aa8b6 });
  };
  lab(T.pickNames[1]!, BX.petronas);
  lab(T.pickNames[2]!, BX.taipei);
  lab(T.pickNames[3]!, BX.burj);
  lab(T.pickNames[0]!, BX.person);

  const root = new THREE.Group();
  root.name = 'build-heights';
  // 높이 선(받침 앞쪽을 가로지르는 가는 막대) + 끝의 높이 표(판)
  const lineMat = emissive(ACCENT, 3.6);
  const line = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.07, 0.07), lineMat);
  line.position.set(0, PL_H + PERSON_H, PERSON_Z + 0.25);
  root.add(line);
  const sel = { i: 0 };
  const board = new Board(1024, 320, 2.0, 0.625, (g, W, H) => {
    g.fillStyle = 'rgba(12,16,22,0.92)';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#f0892a';
    g.fillRect(0, 0, 18, H);
    const i = sel.i;
    const cd = T.cards[i]!;
    txt(g, cd.big, 60, 168, 120, '#ffffff', 'left', 900);
    txt(g, T.pickNames[i]!, 60, 262, 54, '#c9d3e2', 'left', 800);
  });
  board.mesh.position.set(3.55, PL_H + PERSON_H + 0.5, PERSON_Z + 0.26);
  root.add(board.mesh);
  // 선택한 건물 밑의 빛 고리
  const ringMat = emissive(ACCENT, 1.8);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(BX.person, PL_H + 0.004, PERSON_Z);
  root.add(ring);

  const target = { y: PL_H + PERSON_H, x: BX.person, r: 0.1 };
  const set = (i: number): void => {
    sel.i = i;
    const hs = [PERSON_H, TOWER_H.petronas, TOWER_H.taipei, TOWER_H.burj];
    const xs = [BX.person, BX.petronas, BX.taipei, BX.burj];
    const rs = [0.08, 0.72, 0.56, 0.72];
    target.y = PL_H + hs[i]!;
    target.x = xs[i]!;
    target.r = rs[i]!;
    board.redraw();
  };
  set(0);
  const exp = new HeightsExp((i) => set(i), () => sel.i);
  let ringR = 0.1;
  return {
    object: root,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      line.position.y = ease(line.position.y, target.y, dt, 6);
      ring.position.x = ease(ring.position.x, target.x, dt, 6);
      ringR = ease(ringR, target.r, dt, 6);
      ring.scale.setScalar(Math.max(0.1, ringR / 0.66));
    },
    dispose() {
      board.dispose();
      lineMat.dispose();
      ringMat.dispose();
    }
  };
}

class HeightsExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private seg: { set(i: number): void } | null = null;
  private demo = new Demo();
  private x: ExperienceCtx | null = null;
  private atPerson = false;
  constructor(
    private set: (i: number) => void,
    private cur: () => number
  ) {}
  private pick(i: number, silent = false): void {
    const T = MINE.heights;
    this.set(i);
    this.seg?.set(i);
    const cd = T.cards[i]!;
    this.card?.set(cd.big, cd.title, cd.note);
    if (!silent) sfx('blip', 0.4);
    // 사람(2 cm 남짓)은 멀리서 안 보이므로 고르면 사람 곁으로 다가가고, 건물을 고르면 다시 전체를 본다
    if (this.x && !silent && (i === 0) !== this.atPerson) {
      this.atPerson = i === 0;
      this.view();
    }
  }
  private view(): void {
    const x = this.x;
    if (!x) return;
    const [OX, OZ] = HEIGHTS_POS;
    if (this.atPerson) x.focus({ pos: [OX - 1.12, 0.3 + 0.07, OZ + 1.24], target: [OX - 1.3, 0.3 + 0.03, OZ + 0.88] });
    // 바람 전시(동쪽) 판이 받침 아래를 가리지 않게 남서쪽 위에서 본다
    else focusFit(x, { pos: [OX - 4.8, 5.2, OZ + 11.4], target: [OX + 0.4, 4.2, OZ - 0.5] }, [OX + 0.4, 5.2, OZ]);
  }
  enter(x: ExperienceCtx): void {
    const T = MINE.heights;
    this.x = x;
    this.atPerson = false;
    head(x, T, MINE.common.kickerNext);
    this.seg = x.panel.choices(T.pickNames, (i) => {
      this.demo.stop();
      this.pick(i);
    }, this.cur());
    this.card = x.panel.card();
    this.pick(this.cur(), true);
    demoButton(x, () =>
      this.demo.start([
        [0, () => this.pick(0)],
        [2.2, () => this.pick(1)],
        [4.8, () => this.pick(2)],
        [7.4, () => this.pick(3)]
      ])
    );
    x.panel.text([T.scaleNote, T.baseNote], 'mk-exp-note');
    tail(x, T);
    this.view();
    x.setOrbitLimits(0.25, 20);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.set(0);
    this.x = null;
    this.card = null;
    this.seg = null;
  }
}
