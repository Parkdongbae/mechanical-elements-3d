// 388 우드워스 대패 기계의 이송 롤러 — 매끈한 받침 롤러가 판재를 받치고, 톱니 위쪽 롤러가 판재 윗면을 물어 오른쪽으로 보낸다.
// 위 롤러 반시계(구동 하나), 아래 롤러 시계(굴림), 판재 0.1/s · 8 초마다 되돌림.
// 설계표 docs/mm507-sheets/388.md · 키트 kit/k388.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K388, state388, toothedRoller388, type State388 } from '../kit/k388';
import { castIron, paint, steel, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 축방향 원기둥(rodProfile 은 y 축)을 z 축으로 눌이 z0~z1 에 오게 */
function cylZ(r: number, z0: number, z1: number, c: number, mat: ReturnType<typeof castIron> | ReturnType<typeof steel>): THREE.Mesh {
  const geo = lathe(rodProfile(r, z0, z1, c, c), 32);
  geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
}

export default function buildM388(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ── 틀(주철, 뒤): 판 x −0.62~0.62 · y 0.18~2.95 · z −0.30~−0.27(뒤판 앞면에 붙음) + 축받이 둘 ──
  const frame = new THREE.Group();
  frame.name = 'frame';
  const plate = mesh(new THREE.BoxGeometry(1.24, 2.77, 0.03), castIron());
  plate.position.set(0, 1.565, -0.285);
  frame.add(plate);
  const bearing = (r: number, cy: number): THREE.Mesh => {
    const m = cylZ(r, 0, 0.015, 0.004, castIron());
    m.position.set(0, cy, -0.27);
    return m;
  };
  frame.add(bearing(0.16, K388.U[1]), bearing(0.18, K388.D[1])); // z −0.27~−0.255, 위 r 0.16 · 아래 r 0.18
  setMM(frame, { kind: 'block' });
  g.add(frame);

  // ── 위 롤러(놋쇠, 이 달림) + 위 축·앞 너트(강철, 함께 돎) ──
  const upperRoller = toothedRoller388();
  upperRoller.position.set(K388.U[0], K388.U[1], 0);
  upperRoller.add(cylZ(0.075, -0.3, 0.256, 0.006, steel())); // 축: 뒤 끝은 틀 판에 박힘(z −0.30)
  upperRoller.add(cylZ(0.11, 0.256, 0.29, 0.004, steel())); // 앞 너트
  g.add(upperRoller);

  // ── 아래 롤러(매끈, 강철 r 0.485) + 표시 + 아래 축·앞 너트(주철, 함께 돎) ──
  const lowerRoller = new THREE.Group();
  lowerRoller.name = 'lowerRoller';
  lowerRoller.position.set(K388.D[0], K388.D[1], 0);
  lowerRoller.add(cylZ(K388.R_TIP, -0.25, 0.25, 0.01, steel()));
  const lMark = mesh(new THREE.BoxGeometry(0.08, 0.03, 0.006), paint(0xf2b619));
  lMark.position.set(0.38, 0, 0.253); // z 0.25~0.256
  lowerRoller.add(lMark);
  lowerRoller.add(cylZ(0.1, -0.3, 0.25, 0.008, castIron()));
  lowerRoller.add(cylZ(0.14, 0.25, 0.29, 0.006, castIron()));
  g.add(lowerRoller);

  // ── 판재(밝은 나무): 몸통 x ±1.6 · y 1.685~1.875 · z ±0.21 + 앞면 45° 줄무늬 16(판재 자식, 함께 감) ──
  const board = new THREE.Group();
  board.name = 'board';
  const bh = K388.BOARD_Y[1] - K388.BOARD_Y[0];
  board.add(mesh(new THREE.BoxGeometry(K388.BOARD_L, bh, 0.42), wood(0xd9b77e)));
  const stripes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 16; k++) {
    const s = new THREE.BoxGeometry(0.02, 0.24, 0.004);
    s.rotateZ(Math.PI / 4);
    s.translate(-1.5 + 0.2 * k, 0, 0.212); // 판재 좌표 x 0.1, 0.3, …, 3.1 · z 0.21~0.214
    stripes.push(s);
  }
  board.add(mesh(merge(stripes), paint(0x8a6a3a)));
  board.position.set(0, (K388.BOARD_Y[0] + K388.BOARD_Y[1]) / 2, 0);
  setMM(board, { kind: 'block' });
  g.add(board);

  // ── 받침대 둘(짙은 나무): 윗판 y 1.633~1.683(판재와 0.002 틈) + 다리 둘(받침 윗면 0.18 에 섬) ──
  const table = (name: string, cx: number, lx: number[]): THREE.Group => {
    const t = new THREE.Group();
    t.name = name;
    const top = mesh(new THREE.BoxGeometry(1.39, 0.05, 0.48), wood(0x7a5a3a));
    top.position.set(cx, 1.658, 0);
    t.add(top);
    for (const x of lx) {
      const leg = mesh(new THREE.BoxGeometry(0.06, 1.453, 0.06), wood(0x7a5a3a));
      leg.position.set(x, 0.9065, 0);
      t.add(leg);
    }
    setMM(t, { kind: 'block' });
    return t;
  };
  g.add(table('tableIn', -1.255, [-1.85, -0.66]), table('tableOut', 1.255, [0.66, 1.85]));

  // ── 이송 화살표(고정): 판재 아래 왼쪽에서 오른쪽을 가리킴 — 이름표 지시선 대상이라 덧그림 표식을 안 단다 ──
  const feedArrow = new THREE.Group();
  feedArrow.name = 'feedArrow';
  const bar = mesh(new THREE.BoxGeometry(0.45, 0.03, 0.01), paint(0xc8553d));
  bar.position.set(-1.325, 1.5, 0.25); // x −1.55~−1.10 · y 1.485~1.515 · z 0.245~0.255
  feedArrow.add(bar);
  const head = mesh(extrude(shapeFrom([[-1.1, 1.455], [-1.0, 1.5], [-1.1, 1.545]]), 0.01), paint(0xc8553d));
  head.position.set(0, 0, 0.25);
  feedArrow.add(head);
  g.add(feedArrow);

  // ── 회전 화살표: 위 롤러 오른쪽 위(반시계) · 아래 롤러 오른쪽 아래(시계) ──
  const arrU = rotArrow(0.16, true);
  arrU.position.set(0.72, 2.75, 0.3);
  const arrL = rotArrow(0.16, false);
  arrL.position.set(0.72, 0.8, 0.3);
  g.add(arrU, arrL);

  // ── 이름표 6(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('이 달린 위 롤러', v(-1.1, 2.95, 0.3)), 'upperRoller'),
    leaderTo(tag('매끈한 받침 롤러', v(-1.1, 0.8, 0.3)), 'lowerRoller'),
    leaderTo(tag('판재', v(1.25, 2.3, 0.3)), 'board'),
    leaderTo(tag('틀', v(1.05, 0.55, 0.3)), 'frame'),
    leaderTo(tag('받침대', v(-1.45, 2.35, 0.35)), 'tableIn'),
    leaderTo(tag('이송 방향', v(-1.3, 1.25, 0.35)), 'feedArrow')
  );

  let t = 0;
  let st: State388 = state388(0);
  const apply = (): void => {
    st = state388(t);
    upperRoller.rotation.z = st.thetaU;
    lowerRoller.rotation.z = st.thetaL;
    board.position.x = st.xL + 1.6;
  };
  apply();

  const TAU = Math.PI * 2;
  const DEG = 180 / Math.PI;
  return {
    group: g,
    view: { pos: [0, 2.0, 6.4], target: [0, 1.75, 0] },
    notes: () => [
      { label: '판재 빠르기', value: '0.10 /s 오른쪽' },
      { label: '위 롤러', value: ((((st.thetaU % TAU) + TAU) % TAU) * DEG).toFixed(0) + '° 반시계' },
      { label: '아래 롤러', value: '시계(판재에 굴러 따라 돎)' },
      { label: '닿는 점 빠르기', value: '롤러 0.206 rad/s × 0.485 = 0.100' },
      { label: '메모', value: '위 롤러의 이가 판재 윗면을 물고 반시계로 돌아 판재를 오른쪽으로 보내고, 아래 매끈한 롤러는 판재를 받치며 시계로 굴러 따라 돈다' },
      { label: '메모', value: '판재가 판 밖으로 나가지 않도록 8 초마다 처음 자리로 되돌린다. 대패 날은 판화에 없어 넣지 않았다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
