// screen-share 「텔레비전 점유율 (지금)」: 값 S201 그대로 — 삼성전자 발표, 옴디아 집계, 매출 기준, 2025년 29.1%, 2006~2025 20년 연속.
// 다른 회사 이름·숫자 없음. 기준 단추(매출 / 팔린 대수): 팔린 대수 값은 「이 전시에 없어요」. 기준 시점이 판에 늘 보인다.
// 판(글) + 앞의 고리(29.1% 만큼 채운 호). 판매 안내·가격 없음.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { roundRect } from '../../../../musk/kit/text';
import { type Ctx, COOL, light } from '../common';
import { PANEL } from '../data';
import { Board, Demo, type Disp, ease, focusFit, head, tail, txt } from './util';

export const SHARE_POS: [number, number] = [20.6, 9.0];
const SHARE = 29.1;
const BW = 3.0;
const BH = 2.0;
const BY = 1.7;
const RING_R = 0.5;

export function buildShare(c: Ctx): Disp {
  const T = PANEL.share;
  const [OX, OZ] = SHARE_POS;
  light(c, [OX - 3.2, 6.0, OZ], [OX, 1.5, OZ], { color: COOL, intensity: 170, angle: 0.45, lens: 'cool' });

  // 물체는 서쪽(-x)을 본다: 물체 +z → 세계 -x
  const g = new THREE.Group();
  g.name = 'screen-share';
  g.rotation.y = -Math.PI / 2;

  // 받침 틀(정적 — 세계 좌표)
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, BH + 0.12, BW + 0.12), c.M.caseBlack);
  back.position.set(OX + 0.05, BY, OZ);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, BW + 0.14), c.M.glow);
  rim.position.set(OX + 0.05, BY + BH / 2 + 0.075, OZ);
  c.statics.add(back, rim);
  for (const dz of [-BW / 2 + 0.2, BW / 2 - 0.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, BY - BH / 2, 0.08), c.M.frame);
    post.position.set(OX + 0.05, (BY - BH / 2) / 2, OZ + dz);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.5), c.M.frame);
    foot.position.set(OX + 0.05, 0.025, OZ + dz);
    c.statics.add(post, foot);
  }
  c.kit.collider.addBox(OX + 0.05, OZ, 0.35, BW / 2 + 0.1);

  const S = { basis: 0, fill: 1 };
  const board = new Board(1500, 1000, BW, BH, (cg, W, H) => {
    cg.fillStyle = '#0d1420';
    roundRect(cg, 0, 0, W, H, 24);
    cg.fill();
    cg.fillStyle = '#8fd8ff';
    cg.fillRect(0, 0, W, 10);
    txt(cg, T.asOf, W - 40, 60, 30, '#ffd36b', 'right', 900);
    txt(cg, T.boardTitle, 40, 62, 40, '#ffffff', 'left', 900);
    // 오른쪽 글(왼쪽은 앞의 고리 자리)
    const x0 = 700;
    if (S.basis === 0) {
      txt(cg, `${SHARE}%`, x0, 290, 150, '#7fd1ff', 'left', 900);
      txt(cg, T.lineMarket, x0, 370, 40, '#ffffff', 'left', 800);
      txt(cg, T.bases[0]!, x0, 430, 40, '#8ff0d8', 'left', 900);
    } else {
      txt(cg, T.none, x0, 270, 70, '#9fb8d6', 'left', 900);
      txt(cg, T.bases[1]!, x0, 350, 40, '#cfe0f5', 'left', 800);
      txt(cg, T.noneNote, x0, 410, 30, '#9fb8d6', 'left', 700);
    }
    txt(cg, T.lineWho, x0, 500, 32, '#cfe0f5', 'left', 700);
    // 20년 칸(2006~2025)
    txt(cg, T.tilesTitle, 40, 640, 34, '#ffffff', 'left', 900);
    const n = 20;
    const tw = (W - 80) / n;
    for (let i = 0; i < n; i++) {
      const x = 40 + i * tw;
      cg.fillStyle = i === n - 1 ? '#3aa6e0' : '#1f4f8f';
      roundRect(cg, x + 3, 670, tw - 6, 130, 10);
      cg.fill();
      cg.save();
      cg.translate(x + tw / 2 + 9, 790);
      cg.rotate(-Math.PI / 2);
      txt(cg, `${2006 + i}`, 0, 0, 26, '#e6f2ff', 'left', 800);
      cg.restore();
    }
    txt(cg, T.tilesNote, 40, 860, 28, '#9fb8d6', 'left', 700);
    txt(cg, T.stale, 40, 920, 26, '#8aa0bd', 'left', 700);
  });
  board.mesh.position.set(0, BY, 0.0);
  g.add(board.mesh);
  // 고리: 회색 바탕 고리 + 채운 호(29.1%)
  const rx = -BW / 2 + 0.72;
  const ry = BY + 0.32;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.05, 10, 64), new THREE.MeshStandardMaterial({ color: c.bright ? 0x9aa6b4 : 0x3a4658, roughness: 0.5 }));
  baseRing.position.set(rx, ry, 0.08);
  g.add(baseRing);
  const arcGeo = new THREE.TorusGeometry(RING_R, 0.1, 12, 64, (SHARE / 100) * Math.PI * 2);
  const arc = new THREE.Mesh(arcGeo, new THREE.MeshStandardMaterial({ color: 0x3aa6e0, emissive: 0x1a5f8c, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.2 }));
  arc.position.set(rx, ry, 0.12);
  // 12시 방향에서 시계 방향으로
  arc.rotation.set(0, Math.PI, Math.PI / 2);
  arc.rotation.order = 'XYZ';
  g.add(arc);

  const exp = new ShareExp(S, () => board.redraw());
  return {
    object: g,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      const to = S.basis === 0 ? 1 : 0;
      if (Math.abs(S.fill - to) > 1e-4) {
        S.fill = ease(S.fill, to, dt, 6);
        if (Math.abs(S.fill - to) < 0.003) S.fill = to;
        arc.scale.setScalar(Math.max(0.001, S.fill));
        arc.visible = S.fill > 0.01;
      }
    },
    dispose() {
      board.tex.dispose();
    }
  };
}

class ShareExp implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private seg: { set(i: number): void } | null = null;
  private demo = new Demo();
  constructor(
    private S: { basis: number },
    private redraw: () => void
  ) {}
  private pick(i: number): void {
    const T = PANEL.share;
    this.S.basis = i;
    this.seg?.set(i);
    this.redraw();
    const cd = T.cards[i]!;
    this.card?.set(cd[0], cd[1], cd[2]);
    sfx('blip', 0.4);
  }
  enter(x: ExperienceCtx): void {
    const T = PANEL.share;
    head(x, T, 1);
    x.panel.text([T.asOf], 'mk-exp-note');
    this.seg = x.panel.choices(T.bases, (i) => {
      this.demo.stop();
      this.pick(i);
    }, this.S.basis);
    this.card = x.panel.card();
    this.pick(this.S.basis);
    x.panel.button(
      PANEL.common.demo,
      () =>
        this.demo.start([
          [0, () => this.pick(0)],
          [2.2, () => this.pick(1)],
          [4.6, () => this.pick(0)]
        ]),
      true
    );
    tail(x, T);
    const [OX, OZ] = SHARE_POS;
    focusFit(x, { pos: [OX - 4.4, 1.9, OZ + 0.6], target: [OX, 1.6, OZ] }, 1.0);
    x.setOrbitLimits(2, 8);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    if (this.S.basis !== 0) {
      this.S.basis = 0;
      this.redraw();
    }
    this.card = null;
    this.seg = null;
  }
}
