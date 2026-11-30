// 421 트렁크 기관 — 피스톤 위에 속 빈 통(트렁크)이 서서 머리의 패킹 상자를 지나 위로 나오고, 피트먼이 통 속 핀에서 위 크랭크로 간다(앞 반쪽 단면).
// 내려갈 때 새 증기(흰 점)가 윗방(고리 면)에 들어가고 아랫방 증기(회색 점)는 배기로, 올라갈 때 윗방 증기(옅은 파랑 점)가 밸브 오목을 지나 아랫방으로 건너가 팽창한다.
// 설계표 docs/mm507-sheets/421.md · 키트 kit/k421.ts. 크랭크 각 θ = (π/3)·t 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import {
  K421,
  PATHS,
  chambers421,
  crankPin421,
  crankShaft421,
  crankWeb421,
  cylinder421,
  eccentric421,
  eccentricLink421,
  exhaustPipe421,
  frame421,
  moveDots421,
  passages421,
  pistonArrow421,
  pistonGroup421,
  pitman421,
  seatBlocks421,
  setChamber421,
  state421,
  steamDots421,
  steamInlet421,
  stemGuide421,
  stemHead421,
  stemPin421,
  stuffingBox421,
  valve421,
  valveChest421,
  valveStem421,
  type P3
} from '../kit/k421';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

export default function buildM421(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());

  // ── 고정 껍데기(뒤 반쪽 단면) ──
  g.add(cylinder421(), stuffingBox421(), seatBlocks421(), valveChest421(), passages421(), steamInlet421(), exhaustPipe421(), frame421(), stemGuide421());

  // ── 크랭크(축·팔·편심·핀이 한 몸으로 돎) ──
  const crankRot = new THREE.Group();
  crankRot.name = 'crankRot';
  crankRot.position.set(K421.O[0], K421.O[1], 0);
  crankRot.add(crankShaft421(), crankWeb421(), crankPin421(), eccentric421());
  g.add(crankRot);

  // ── 움직이는 부품 ──
  const pg = pistonGroup421();
  const pitman = pitman421();
  const link = eccentricLink421();
  const stemPin = stemPin421();
  const stemHead = stemHead421();
  const stem = valveStem421();
  const valve = valve421();
  const ch = chambers421();
  const arrow = pistonArrow421();
  g.add(pg, pitman, link, stemPin, stemHead, stem, valve, ch.top, ch.bottom, arrow);

  // ── 증기 점 셋 ──
  const dFresh = steamDots421('dotsFresh', 'white');
  const dXfer = steamDots421('dotsXfer', 'blue');
  const dExh = steamDots421('dotsExh', 'gray');
  g.add(dFresh.group, dXfer.group, dExh.group);

  // ── 회전 화살표(크랭크 축 앞, 시계) ──
  const rot = rotArrow(0.22, false);
  rot.position.set(K421.O[0], K421.O[1], 0.5);
  g.add(rot);

  // ── 이름표 12 ──
  g.add(
    leaderTo(tag('트렁크', v(-1.45, 2.15, 0.55)), 'trunk'),
    leaderTo(tag('피트먼', v(0.45, 2.25, 0.55)), 'pitman'),
    leaderTo(tag('크랭크', v(-1.45, 2.9, 0.55)), 'crankWeb'),
    leaderTo(tag('편심', v(0.7, 2.95, 0.55)), 'eccentricStrap'),
    leaderTo(tag('패킹 상자', v(-1.6, 1.7, 0.55)), 'stuffingBox'),
    leaderTo(tag('윗방', v(-1.6, 1.25, 0.55)), 'chamberTop'),
    leaderTo(tag('피스톤', v(-1.6, 0.85, 0.55)), 'piston'),
    leaderTo(tag('아랫방', v(-1.6, 0.45, 0.55)), 'chamberBottom'),
    leaderTo(tag('미끄럼 밸브', v(1.3, 0.8, 0.55)), 'valve'),
    leaderTo(tag('증기 들어옴', v(1.3, 1.3, 0.55)), 'steamInlet'),
    leaderTo(tag('배기', v(1.4, 0.25, 0.55)), 'exhaustPipe'),
    leaderTo(tag('밸브 막대', v(1.35, 1.7, 0.55)), 'valveStem')
  );

  // 밸브 오목 속을 따라가는 점(길의 4 번 점)은 s 만큼 함께 움직인다
  const shiftY = (p: P3[], idx: number, dy: number): P3[] => p.map((q, i) => (i === idx ? ([q[0], q[1] + dy, q[2]] as P3) : q));

  let st = state421(0);
  const apply = (): void => {
    st = state421(tm);
    const { theta, P, yp, vp, E, ys, s, openFresh, openXfer, openExh, down } = st;
    // 크랭크(한 몸): 앞에서 보아 시계 방향
    crankRot.rotation.z = -theta;
    // 피스톤·트렁크
    pg.position.y = yp;
    // 피트먼: 아래 눈 = 피스톤 핀, 위 눈 = 크랭크 핀(같은 변수)
    pitman.position.set(K421.X0, yp, 0);
    pitman.rotation.z = -Math.atan2(P[0] - K421.X0, P[1] - yp);
    // 편심 띠·막대: 띠는 E 에, 막대는 E → V
    link.position.set(E[0], E[1], 0);
    link.rotation.z = Math.atan2(ys - E[1], K421.XS - E[0]);
    // 크로스헤드·핀·밸브 막대·밸브
    stemPin.position.set(K421.XS, ys, 0);
    stemHead.position.y = ys;
    stem.position.y = 1.04 + s;
    valve.position.y = s;
    // 증기 방: 피스톤 면에서 0.003 묻고, 머리·덮개 면에도 0.003 묻어 매 프레임 늘임
    ch.top.position.y = yp + 0.077;
    ch.top.scale.y = 1.343 - (yp + 0.077);
    ch.bottom.position.y = 0.377;
    ch.bottom.scale.y = yp - 0.097 - 0.377;
    if (down) {
      setChamber421(ch.top, 'fresh');
      setChamber421(ch.bottom, 'exhaust');
    } else {
      setChamber421(ch.top, 'expand');
      setChamber421(ch.bottom, 'expand');
    }
    // 피스톤 방향 화살표
    arrow.visible = Math.abs(vp) > 0.05;
    arrow.position.set(-0.84, yp, 0.52);
    arrow.rotation.z = vp > 0 ? 0 : Math.PI;
    // 증기 점
    const w = K421.PORT_W;
    moveDots421(dFresh.dots, PATHS.fresh, tm, openFresh / w);
    moveDots421(dXfer.dots, shiftY(PATHS.xfer, 4, s), tm, openXfer / w);
    moveDots421(dExh.dots, shiftY(PATHS.exh, 4, s), tm, openExh / w);
  };
  apply();

  return {
    group: g,
    notes: () => {
      const { theta, s } = st;
      const th = (((theta * DEG) % 360) + 360) % 360;
      return [
        { label: '크랭크 각', value: th.toFixed(0) + '°' },
        { label: '행정', value: th < 180 ? '내려감 ↓ — 윗방(고리 면)에 새 고압 증기' : '올라감 ↑ — 윗방 증기가 아랫방으로 건너가 넓은 아랫면에서 팽창' },
        { label: '밸브 위치', value: s.toFixed(3) },
        {
          label: '열림',
          value: s < -0.002 ? '새 증기 → 윗방 ' + (-s).toFixed(3) + ', 아랫방 → 배기 ' + (-s).toFixed(3) : s > 0.002 ? '윗방 → 아랫방 ' + s.toFixed(3) : '모두 닫힘(사점)'
        },
        { label: '면적', value: '윗면(고리) 0.197 : 아랫면 0.306 — 트렁크가 윗면을 0.64 배로 줄임' },
        { label: '메모', value: '밸브·편심·증기 관·크랭크 받침은 판화에 없어 보충했다. 앞 반쪽을 잘라 낸 단면이다' }
      ];
    },
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.12, 1.62, 5.9], target: [0.12, 1.5, 0.2] }
  };
}
