// signal-semaphore-model 완목 신호탑 속 들여다보기: 탑 한 개(막대 하나 + 작은 팔 둘) + 옆의 먼 탑 + 망원경·지키는 사람·부호책.
// 분해 보기(Explode)와 「막대 돌리기」「팔 돌리기」 단추. 안쪽 장치는 보여 주지 않는다. 크기는 실제와 달라요.
import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, addStation, creamBack, hangPhoto, inkCss, light, subHead, addNote, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { PExp, type Part, box, btnRow, cyl, easelAt, loc, mergePieces, mesh, panelView, personGeo, stand } from './util';
import { TowerSet, addTowerBody, armGeo, beamGeo, MAST_TOP, BEAM_L, type Shape } from './tower';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.semModel;
const SLOT = SLOTS['signal-semaphore-model']!;
const D2R = Math.PI / 180;

export function buildModel(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  woodPlinth(c, px, pz, 1.5, 0.75, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;

  // 언덕(풀) 바닥판 + 뒤 판
  box(2.9, 0.05, 1.4, M.grass, 0, 0.025, 0, st);
  box(2.9, 1.5, 0.05, M.wood, 0, 0.75, -0.62, st);
  const TX0 = -0.45;
  addTowerBody(c, st, TX0, 0.05, 0.05, 1);
  const FX = 0.95;
  addTowerBody(c, st, FX, 0.05, -0.25, 0.5);

  // 움직이는 부품 — 모두 dyn 바로 아래(분해 보기 이름표가 같은 좌표에 놓이도록)
  const PIV: [number, number, number] = [TX0, 0.05 + MAST_TOP, 0.05 + 0.07];
  const beamG = new THREE.Group();
  beamG.position.set(...PIV);
  const beamMesh = mesh(beamGeo(), M.ink, 0, 0, 0, beamG);
  const armRG = new THREE.Group();
  armRG.position.set(...PIV);
  const armRPos = new THREE.Group();
  armRG.add(armRPos);
  const armRMesh = mesh(armGeo(), M.hanji, 0, 0, 0.026, armRPos);
  const armLG = new THREE.Group();
  armLG.position.set(...PIV);
  const armLPos = new THREE.Group();
  armLG.add(armLPos);
  const armLMesh = mesh(armGeo(), M.hanji, 0, 0, 0.026, armLPos);
  dyn.add(beamG, armRG, armLG);

  // 망원경(받침 + 놋쇠 통, 먼 탑을 봄), 지키는 사람, 부호책
  const scope = new THREE.Group();
  scope.position.set(0.25, 0.05, 0.35);
  scope.add(
    mesh(
      mergePieces([
        { geo: new THREE.CylinderGeometry(0.02, 0.03, 0.34, 8), p: [0, 0.17, 0] },
        { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.4, 12), p: [0, 0.38, 0], r: [0, 0, Math.PI / 2 - 0.18] }
      ]),
      M.brass
    )
  );
  const keeper = mesh(personGeo(0.55), M.clothDark, -0.95, 0.05, 0.4);
  const book = new THREE.Group();
  book.position.set(0.0, 0.05, 0.55);
  box(0.34, 0.03, 0.24, M.wood, 0, 0.015, 0, book);
  box(0.3, 0.03, 0.2, M.hanji, 0, 0.04, 0, book);
  dyn.add(scope, keeper, book);

  // 모양 번호판(체험용 부호책의 숫자 — 체험용 꼬리표)
  const num = { n: 0, w: '' };
  const board = new Board(512, 220, 0.9, 0.39, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    g.fillStyle = inkCss(c.bright);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 56px ${FONT}`;
    g.fillText(num.n ? `숫자 ${num.n}` : '숫자 —', w / 2, h * 0.36);
    g.font = `700 36px ${FONT}`;
    g.fillText('체험용 숫자예요', w / 2, h * 0.76);
  });
  board.mesh.position.set(0.55, 1.35, -0.58);
  dyn.add(board.mesh);

  // 먼 탑의 막대·팔
  const far = new TowerSet(c, [[FX, 0.05, -0.25]], 0.5);
  dyn.add(far.group);

  // 자세
  const cur: Shape = [0, 0, 0];
  const tgt: Shape = [0, 0, 0];
  const apply = (): void => {
    const br = cur[0] * D2R;
    beamMesh.rotation.z = br;
    armRPos.position.set(Math.cos(br) * (BEAM_L / 2), Math.sin(br) * (BEAM_L / 2), 0);
    armRMesh.rotation.z = br + cur[2] * D2R;
    armLPos.position.set(-Math.cos(br) * (BEAM_L / 2), -Math.sin(br) * (BEAM_L / 2), 0);
    armLMesh.rotation.z = br + Math.PI - cur[1] * D2R;
  };
  apply();
  const readNum = (): void => {
    const hit = TX.book.find((b) => b.s[0] === tgt[0] && b.s[1] % 360 === tgt[1] % 360 && b.s[2] % 360 === tgt[2] % 360);
    num.n = hit ? hit.n : 0;
    board.redraw();
  };
  const go = (): void => {
    far.set(0, [...tgt] as Shape);
    readNum();
  };

  // 분해 보기
  const ex = new Explode(
    [
      { obj: beamG, dir: [0, 0.5, 0.6], dist: 0.35, label: S.tags.beam, labelOffset: [0, 0.2, 0] },
      { obj: armRG, dir: [0.8, 0.4, 0.5], dist: 0.35, label: S.tags.arm, labelOffset: [0.2, 0.22, 0] },
      { obj: armLG, dir: [-0.8, 0.4, 0.5], dist: 0.35 },
      { obj: scope, dir: [0.4, 0.3, 0.7], dist: 0.3, label: S.tags.scope, labelOffset: [0, 0.14, 0] },
      { obj: keeper, dir: [-0.6, 0.1, 0.5], dist: 0.3, label: S.tags.keeper, labelOffset: [0, 0.2, 0] },
      { obj: book, dir: [0, 0.1, 0.8], dist: 0.3, label: S.tags.book, labelOffset: [0, 0.1, 0] }
    ],
    { bright: c.bright, color: C_COLOR, labelH: 0.075 }
  );
  ex.labels.visible = false;
  dyn.add(ex.labels);

  // 정적 이름표(걷는 동안)
  const tg = (t: string, x: number, y: number, z: number): void => tags.add(t, loc(px, PH, pz, yaw, x, y, z), { yaw, color: C_COLOR });
  tg(S.tags.tower, TX0 - 0.1, 0.62, 0.35);
  tg(S.tags.beam, TX0, 1.42, 0.3);
  tg(S.tags.scope, 0.25, 0.62, 0.55);

  // 사진
  easelAt(c, (p, y) => hangPhoto(c, S.id, p, y, 0.7), px, pz, yaw, 1.85, 0.15);
  light(c, [px + Math.sin(yaw) * 2.2, 3.9, pz + Math.cos(yaw) * 2.2], [px, PH + 0.6, pz], { intensity: 150, angle: 0.5, lens: 'cool', color: 0xf0f4ff });

  const exp = new PExp({
    title: S.title,
    line: S.line,
    desc: S.desc,
    view: panelView(px, PH, pz, yaw, 3.9, 1.4, 0.05, 0.6),
    viewPhone: panelView(px, PH, pz, yaw, 4.8, 1.8, 0, 0.6),
    six: { ...S.six, also: S.also },
    notes: ['size'],
    more: S.more,
    orbit: [1.6, 6.5],
    build(x, p) {
      ex.labels.visible = true;
      explodeSlider(p, ex, TEXT.ui.explode);
      subHead(p, '막대와 팔 돌려 보기');
      btnRow(p, [
        {
          label: S.beamBtn,
          onClick: () => {
            tgt[0] = (tgt[0] + 45) % 180;
            go();
          }
        },
        {
          label: S.armBtn,
          onClick: () => {
            tgt[1] = (tgt[1] + 45) % 360;
            tgt[2] = (tgt[2] + 45) % 360;
            go();
          }
        }
      ]);
      p.text(S.inner, 'mk-exp-note');
      addNote(p, 'exp');
      void x;
    },
    update(dt) {
      for (let k = 0; k < 3; k++) cur[k] = cur[k]! + (tgt[k]! - cur[k]!) * (1 - Math.exp(-8 * dt));
      apply();
      ex.update(dt);
    },
    exit() {
      ex.set(0, true);
      ex.labels.visible = false;
      tgt[0] = tgt[1] = tgt[2] = 0;
      cur[0] = cur[1] = cur[2] = 0;
      apply();
      go();
    }
  }, S.id);
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.0, bubbleY: 2.3 });
  void cyl;
  return {
    stations: 1,
    update(dt) {
      far.update(dt);
    }
  };
}
