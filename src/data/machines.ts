// 미션 기계 정의: 자전거 / 시계 / 러닝머신 / 자동차 조향 장치

import type { Machine } from '../machines/types';
import { Bicycle } from '../machines/Bicycle';
import { Clock } from '../machines/Clock';
import { Treadmill } from '../machines/Treadmill';
import { Steering } from '../machines/Steering';
import { GearHunt } from '../machines/GearHunt';
import { SteelFrame } from '../machines/SteelFrame';
import { MerryGoRound } from '../machines/MerryGoRound';
import { DrivetrainFF } from '../machines/DrivetrainFF';
import { DrivetrainFR } from '../machines/DrivetrainFR';
import { DrivetrainAWD } from '../machines/DrivetrainAWD';
import { DrivetrainHEV } from '../machines/DrivetrainHEV';
import { DrivetrainPHEV } from '../machines/DrivetrainPHEV';
import { DrivetrainEREV } from '../machines/DrivetrainEREV';
import { DrivetrainEVSingle } from '../machines/DrivetrainEVSingle';
import { DrivetrainEVDual } from '../machines/DrivetrainEVDual';
import { CamAutomata } from '../machines/CamAutomata';
import { DiscBrakeRig } from '../machines/DiscBrakeRig';
import { Wiper } from '../machines/Wiper';
import { HandDrill } from '../machines/HandDrill';
import { SewingMachine } from '../machines/SewingMachine';
import { BikeBrake } from '../machines/BikeBrake';
import { DynamoLight } from '../machines/DynamoLight';
import { HandCart } from '../machines/HandCart';
import { CarEngine } from '../machines/CarEngine';
import { Gearbox } from '../machines/Gearbox';
import { Lathe } from '../machines/Lathe';
import { Winch } from '../machines/Winch';
import { Conveyor } from '../machines/Conveyor';
import { Microwave } from '../machines/Microwave';
import { DrumWasher } from '../machines/DrumWasher';
import { Fan } from '../machines/Fan';
import { SwivelChair } from '../machines/SwivelChair';
import { ClickPen } from '../machines/ClickPen';
import { Stapler } from '../machines/Stapler';
import { PencilSharpener } from '../machines/PencilSharpener';
import { AutoUmbrella } from '../machines/AutoUmbrella';
import { PianoKey } from '../machines/PianoKey';
import { Printer } from '../machines/Printer';
import { DoorHandle } from '../machines/DoorHandle';
import { KickScooter } from '../machines/KickScooter';
import { SchoolDesk } from '../machines/SchoolDesk';
import { Swing } from '../machines/Swing';
import { Seesaw } from '../machines/Seesaw';
import { BasketballHoop } from '../machines/BasketballHoop';
import { ClassroomDoor } from '../machines/ClassroomDoor';
import { SlidingWindow } from '../machines/SlidingWindow';
import { SlidingBoard } from '../machines/SlidingBoard';
import { SchoolGate } from '../machines/SchoolGate';
import { Flagpole } from '../machines/Flagpole';
import { FoldingLadder } from '../machines/FoldingLadder';
import type { CameraView } from '../scene/SceneSetup';

export interface StepDef {
  partId: string;
  label: string;
}

/** 홈 화면 미션 묶음 */
export type MachineGroupId = 'life' | 'car' | 'drivetrain' | 'build' | 'structure';

export const MACHINE_GROUPS: { id: MachineGroupId; name: string; desc: string }[] = [
  { id: 'life', name: '생활 속 기계', desc: '매일 쓰는 물건 속 기계요소' },
  { id: 'car', name: '자동차 장치', desc: '조향·제동·와이퍼의 원리' },
  { id: 'drivetrain', name: '자동차 구동방식', desc: '엔진·모터의 힘이 바퀴까지' },
  { id: 'build', name: '기어와 구조물', desc: '기어 장치와 철골 구조' },
  { id: 'structure', name: '학교와 집의 구조물', desc: '교실·운동장·집에서 만나는 구조물' }
];

export interface MachineDef {
  id: string;
  group: MachineGroupId;
  /** 홈 카드에 표시할 한 줄 소개 */
  summary: string;
  /** 이 기계에 맞는 기본 카메라 시점 (없으면 DEFAULT_VIEW) */
  view?: CameraView;
  name: string;
  icon: string;
  missionText: string;
  hint: string;
  completeText: string;
  steps: StepDef[];
  /** 이 머신에서만 부품 표시 이름을 바꿈 (예: 전동축 → 구동축) */
  nameOverrides?: Record<string, string>;
  /** 이 머신에서 그 부품이 어떻게 쓰이는지 덧붙이는 설명(부품 설명 카드 아래 '이 기계에서는' 문단) */
  partNotes?: Record<string, string>;
  create(): Machine;
}

export const MACHINES: MachineDef[] = [
  {
    id: 'bicycle',
    view: { pos: [3.4, 3, 6.2], target: [-0.2, 1.6, 0] },
    group: 'life',
    summary: '페달의 힘이 체인을 타고 뒷바퀴로',
    name: '자전거',
    icon: '🚲',
    missionText: '차축 → 크랭크축 → 스프로킷 → 체인 → 평행 핀 → 스프링 → 블록 브레이크 순서로 자전거를 조립하세요!',
    hint: '축용 차축을 양쪽 바퀴 자리에 장착하면 바퀴가 자동으로 올라가요! 크랭크축을 장착하면 앞 스프로킷도 함께 장착되고, 이어서 전동용 스프로킷·체인, 평행 핀, 안장 밑 스프링(제어용), 마지막엔 바퀴 테를 눌러 멈추는 브레이크(제어용)가 들어가요!',
    completeText: '페달을 밟으면 동력이 전달돼요 🚲💨',
    steps: [
      { partId: 'axle', label: '차축' },
      { partId: 'crankShaft', label: '크랭크축' },
      { partId: 'sprocket', label: '스프로킷' },
      { partId: 'chain', label: '체인' },
      { partId: 'pinParallel', label: '평행 핀' },
      { partId: 'spring', label: '스프링' },
      { partId: 'blockBrake', label: '블록 브레이크' }
    ],
    create: () => new Bicycle()
  },
  {
    id: 'clock',
    view: { pos: [1.5, 2.4, 4.7], target: [0, 1.55, -0.1] },
    group: 'life',
    summary: '태엽과 기어가 바늘을 돌려요',
    name: '시계',
    icon: '⏰',
    missionText: '태엽(스프링)과 기어가 빠진 시계를 고쳐 보세요!',
    hint: '태엽 드럼에는 동력의 원천이 들어가고, 시계 중앙에는 분침을 돌리는 가장 기본적인 기어가 필요해요!',
    completeText: '태엽이 풀리며 바늘이 돌아가요 ⏰',
    steps: [
      { partId: 'spring', label: '스프링(태엽)' },
      { partId: 'spurGear', label: '평 기어' }
    ],
    create: () => new Clock()
  },
  {
    id: 'treadmill',
    view: { pos: [3.5, 3.6, 6.2], target: [0.6, 1.15, 0] },
    group: 'life',
    summary: '모터와 벨트로 달리는 바닥',
    name: '러닝머신',
    icon: '🏃',
    missionText: '베어링과 벨트가 빠진 러닝머신을 고쳐 보세요!',
    hint: '모터 롤러는 마찰을 줄이는 부품이 필요하고, 두 롤러 사이는 조용히 동력을 전달하는 전동용 부품으로 연결해요!',
    completeText: '모터가 롤러를 돌려 벨트가 달려요 🏃💨',
    steps: [
      { partId: 'bearing', label: '볼 베어링' },
      { partId: 'beltPulley', label: '벨트와 풀리' }
    ],
    create: () => new Treadmill()
  },
  {
    id: 'steering',
    view: { pos: [2.8, 2.4, -2.2], target: [0.15, 0.5, 0.15] },
    group: 'car',
    summary: '핸들의 회전이 바퀴 방향으로',
    name: '자동차 핸들',
    icon: '🚗',
    missionText: '래크와 피니언, 링크가 빠진 자동차 핸들을 고쳐 보세요!',
    hint: '핸들의 회전 운동을 직선 운동으로 바꾸는 기어와, 래크의 움직임을 바퀴에 전달하는 연결 막대가 필요해요!',
    completeText: '핸들이 돌아가면 바퀴가 방향을 바꿔요 🚗',
    steps: [
      { partId: 'rackPinion', label: '래크와 피니언' },
      { partId: 'link', label: '링크' }
    ],
    create: () => new Steering()
  },
  {
    id: 'gearhunt',
    view: { pos: [3.7, 3.1, 5.7], target: [0, 0.9, 0] },
    group: 'build',
    summary: '다섯 가지 기어를 순서대로 조립',
    name: '기어의 종류',
    icon: '🔍',
    missionText: '부품을 동력이 전달되는 순서대로 드래그해서 조립하세요!',
    hint: '구동 평기어가 이미 돌고 있어요! 평기어1 → 베벨 기어 → 웜 → 웜휠 → 피니언 → 래크 순서로 동력이 흘러가요.',
    completeText: '기어 장치가 완성됐어요 ⚙️',
    steps: [],
    create: () => new GearHunt()
  },
  {
    id: 'steelframe',
    view: { pos: [3, 2.4, 4.6], target: [0, 1, 0] },
    group: 'build',
    summary: '기둥과 들보를 볼트로 체결',
    name: '철골공사',
    icon: '🏗️',
    missionText: '기둥과 들보가 놓여 있는 철골 구조물! 부재들을 튼튼하게 연결할 기계요소를 아래에서 찾아 선택하세요!',
    hint: '철골 부재를 힘 있게 묶으려면 수나사(볼트)와 암나사(너트)가 맞물린 결합용 기계요소가 필요해요!',
    completeText: '볼트와 너트로 기둥과 들보가 튼튼하게 체결됐어요 🏗️',
    steps: [{ partId: 'bolt', label: '나사(볼트와 너트)' }],
    create: () => new SteelFrame()
  },
  {
    id: 'drivetrain-ff',
    view: { pos: [2.1, 1.7, 2.9], target: [0, 0.3, 0] },
    group: 'drivetrain',
    summary: '엔진이 앞바퀴를 굴려요',
    name: 'FF 전륜구동',
    icon: '🚙',
    missionText: '전륜구동(FF) 자동차예요! 엔진의 동력을 앞바퀴에 전달하는 축과, 바퀴를 받쳐 주는 축을 순서대로 찾아 선택하세요!',
    hint: '모터(엔진)와 맞물려 회전하며 동력을 전달하는 축은 구동축, 바퀴의 회전 중심을 받쳐 주는 축은 차축이에요! 구동축을 먼저 찾으세요.',
    completeText: '구동축과 앞바퀴가 함께 회전해요 🚙💨',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'axle', label: '차축' }
    ],
    create: () => new DrivetrainFF()
  },
  {
    id: 'drivetrain-fr',
    view: { pos: [2.1, 1.7, 2.9], target: [0, 0.3, 0] },
    group: 'drivetrain',
    summary: '엔진의 힘을 뒷바퀴까지',
    name: 'FR 후륜구동',
    icon: '🚗',
    missionText: '후륜구동(FR) 자동차예요! 엔진의 동력이 지나가는 축과, 바퀴를 받쳐 주는 축을 순서대로 찾아 선택하세요!',
    hint: '모터(엔진)와 맞물려 회전하며 동력을 전달하는 축은 구동축, 바퀴의 회전 중심을 받쳐 주는 축은 차축이에요! 앞 차축(차축)을 먼저 찾으세요.',
    completeText: '프로펠러 샤프트와 반축을 타고 뒷바퀴가 힘차게 회전해요 🚗💨',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'axle', label: '차축' },
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'driveShaft', label: '구동축' }
    ],
    create: () => new DrivetrainFR()
  },
  {
    id: 'drivetrain-awd',
    view: { pos: [2.1, 1.7, 2.9], target: [0, 0.3, 0] },
    group: 'drivetrain',
    summary: '네 바퀴 모두에 동력을',
    name: 'AWD 사륜구동',
    icon: '🚘',
    missionText: '사륜구동(AWD) 자동차예요! 엔진의 동력이 네 바퀴까지 전달되는 구동축들을 순서대로 찾아 선택하세요!',
    hint: '엔진의 동력을 전달하는 축은 모두 구동축이에요! 센터 디퍼렌셜에서 갈라져 앞바퀴로 가는 전동축을 먼저 찾으세요!',
    completeText: '센터 디퍼렌셜을 거쳐 네 바퀴가 힘차게 회전해요 🚘💨',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'driveShaft', label: '구동축' }
    ],
    create: () => new DrivetrainAWD()
  },
  {
    id: 'hev',
    view: { pos: [2.1, 2.15, 2.55], target: [0.05, 0.36, 0] },
    group: 'drivetrain',
    summary: '엔진과 모터가 힘을 합쳐요',
    name: '하이브리드(HEV)',
    icon: '🔋',
    missionText: '하이브리드(HEV) 자동차예요! 엔진과 모터의 동력을 앞바퀴에 전달하는 축과, 바퀴를 받쳐 주는 축을 순서대로 찾아 선택하세요!',
    hint: '엔진·모터와 이어져 회전하며 동력을 전달하는 축은 구동축, 바퀴의 회전 중심을 받쳐 주는 축은 차축이에요! 구동축을 먼저 찾으세요.',
    completeText: '엔진과 모터가 번갈아, 또 함께 앞바퀴를 굴려요 🔋⛽',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'axle', label: '차축' }
    ],
    create: () => new DrivetrainHEV()
  },
  {
    id: 'phev',
    view: { pos: [2.1, 2.15, 2.55], target: [0.05, 0.36, 0] },
    group: 'drivetrain',
    summary: '충전해서 전기로 더 멀리',
    name: '플러그인 하이브리드(PHEV)',
    icon: '🔌',
    missionText: '플러그인 하이브리드(PHEV) 자동차예요! 충전한 전기와 엔진의 힘을 앞바퀴에 전달하는 축과, 바퀴를 받쳐 주는 축을 순서대로 찾아 선택하세요!',
    hint: '엔진·모터와 이어져 회전하며 동력을 전달하는 축은 구동축, 바퀴의 회전 중심을 받쳐 주는 축은 차축이에요! 구동축을 먼저 찾으세요.',
    completeText: '충전한 전기로 먼저 달리고, 전지가 줄면 엔진이 도와요 🔌⛽',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'axle', label: '차축' }
    ],
    create: () => new DrivetrainPHEV()
  },
  {
    id: 'erev',
    view: { pos: [2.1, 2.15, 2.55], target: [0.05, 0.36, 0] },
    group: 'drivetrain',
    summary: '엔진은 전기만 만들어요',
    name: '주행거리 연장형(EREV)',
    icon: '🔋',
    missionText: '주행거리 연장형 전기차(EREV)예요! 바퀴는 모터만 굴려요. 모터의 동력을 앞바퀴에 전달하는 축과, 바퀴를 받쳐 주는 축을 순서대로 찾아 선택하세요!',
    hint: '엔진은 바퀴와 이어져 있지 않아요. 바퀴를 굴리는 것은 모터예요! 모터의 동력을 전달하는 축은 구동축, 바퀴의 회전 중심을 받쳐 주는 축은 차축이에요. 구동축을 먼저 찾으세요.',
    completeText: '바퀴는 모터가 굴리고, 엔진은 전기를 만들어 전지를 채워요 🔋',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'axle', label: '차축' }
    ],
    create: () => new DrivetrainEREV()
  },
  {
    id: 'ev-single',
    view: { pos: [2.6, 1.8, 0.5], target: [0, 0.2, -0.15] },
    group: 'drivetrain',
    summary: '모터 하나로 달리는 전기차',
    name: '싱글 모터(2WD)',
    icon: '⚡',
    missionText: '싱글 모터(2WD) 전기차예요! 모터의 동력을 전달하는 축과 바퀴를 받쳐 주는 축을 순서대로 찾아 선택하세요!',
    hint: '모터의 동력을 전달하는 축은 구동축, 바퀴의 회전 중심을 받쳐 주는 축은 차축이에요! 구동축을 먼저 찾으세요.',
    completeText: '구동축과 앞바퀴가 함께 회전해요 ⚡',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'axle', label: '차축' }
    ],
    create: () => new DrivetrainEVSingle()
  },
  {
    id: 'ev-dual',
    view: { pos: [2.6, 1.8, 0.4], target: [0, 0.2, 0] },
    group: 'drivetrain',
    summary: '앞뒤 모터로 네 바퀴 구동',
    name: '듀얼 모터(AWD)',
    icon: '⚡',
    missionText: '듀얼 모터(AWD) 전기차예요! 네 바퀴에 동력을 전달하는 구동축들을 순서대로 찾아 선택하세요!',
    hint: '모터의 동력을 전달하는 축은 모두 구동축이에요! 앞바퀴로 가는 구동 반축을 먼저 찾으세요.',
    completeText: '두 모터의 힘으로 네 바퀴가 힘차게 회전해요 ⚡',
    nameOverrides: { driveShaft: '구동축' },
    steps: [
      { partId: 'driveShaft', label: '구동축' },
      { partId: 'driveShaft', label: '구동축' }
    ],
    create: () => new DrivetrainEVDual()
  },
  {
    id: 'merryround',
    view: { pos: [3, 2.6, 4.6], target: [0, 0.7, 0] },
    group: 'life',
    summary: '베어링으로 부드럽게 빙글빙글',
    name: '회전놀이기구',
    icon: '🎠',
    missionText: '회전 놀이기구가 빙글빙글 돌아가려면 축을 부드럽게 받쳐 주는 기계요소가 필요해요! 아래에서 찾아 선택하세요!',
    hint: '회전판과 축 사이에서 구슬(볼)이 굴러가며 마찰을 줄이는 축용 기계요소가 필요해요!',
    completeText: '볼 베어링 덕분에 회전 놀이기구가 부드럽게 돌아가요 🎠',
    steps: [{ partId: 'bearing', label: '볼 베어링' }],
    create: () => new MerryGoRound()
  },
  {
    id: 'automata',
    view: { pos: [2.9, 2.3, 4], target: [0.1, 0.85, 0] },
    group: 'life',
    summary: '손잡이를 돌리면 인형이 오르락내리락',
    name: '캠 오토마타',
    icon: '🎪',
    missionText: '손잡이를 돌려도 인형이 움직이지 않는 오토마타 장난감! 회전을 전달하는 축과, 회전을 위아래 움직임으로 바꾸는 기계요소를 찾아 조립하세요!',
    hint: '손잡이와 함께 회전하며 동력을 전달하는 축(축용)을 먼저 끼우고, 그 축에 달걀 모양으로 생긴 전동용 기계요소를 달아 주세요!',
    completeText: '캠이 회전하며 인형을 위아래로 움직여요 🎪',
    steps: [
      { partId: 'driveShaft', label: '전동축' },
      { partId: 'cam', label: '캠' }
    ],
    create: () => new CamAutomata()
  },
  {
    id: 'discbrake',
    view: { pos: [3.9, 3.2, 5.2], target: [-0.35, 1.8, 0.2] },
    group: 'car',
    summary: '달리는 바퀴를 패드로 꽉 잡아 멈춰요',
    name: '디스크 브레이크',
    icon: '🛞',
    missionText: '자동차 바퀴가 잘 돌고 잘 멈추게 해 주세요! 바퀴를 매끄럽게 돌게 하는 기계요소와, 바퀴를 멈추게 하는 기계요소를 찾아 조립하세요!',
    hint: '허브 안에서 구슬이 굴러 마찰을 줄이는 축용 기계요소를 먼저 끼우고, 회전하는 원판을 패드로 집어 멈추는 제어용 기계요소를 달아 주세요!',
    completeText: '브레이크를 밟으면 패드가 디스크를 잡아 바퀴가 멈춰요 🛞',
    steps: [
      { partId: 'bearing', label: '볼 베어링' },
      { partId: 'discBrake', label: '디스크 브레이크' }
    ],
    create: () => new DiscBrakeRig()
  },
  {
    id: 'wiper',
    view: { pos: [1.6, 4.4, 5.6], target: [0.1, 1.3, 0.2] },
    group: 'car',
    summary: '모터의 회전이 와이퍼의 왕복 운동으로',
    name: '와이퍼',
    icon: '🌧️',
    missionText: '비가 오는데 와이퍼가 움직이지 않아요! 모터의 빠른 회전을 크게 줄여 주는 기어와, 회전을 좌우 왕복 운동으로 바꾸는 기계요소를 찾아 조립하세요!',
    hint: '큰 감속비가 필요할 때 쓰는 나사 모양 기어(전동용)를 먼저 끼우고, 막대를 핀으로 이어 운동을 바꾸는 전동용 기계요소를 연결하세요!',
    completeText: '웜 기어가 속도를 줄이고 링크가 와이퍼를 좌우로 움직여요 🌧️',
    steps: [
      { partId: 'wormGear', label: '웜과 웜 기어' },
      { partId: 'link', label: '링크' }
    ],
    create: () => new Wiper()
  },
  {
    id: 'handdrill',
    view: { pos: [1.7, 2.5, 4.6], target: [-0.1, 1.72, 0] },
    group: 'life',
    summary: '손잡이의 회전이 직각으로 꺾여 드릴 날로',
    name: '핸드 드릴',
    icon: '🪛',
    missionText: '손잡이를 돌려도 드릴 날이 돌지 않는 핸드 드릴! 직각으로 만나는 두 축 사이에 동력을 전달하는 기어와, 드릴 날까지 회전을 전달하는 축을 찾아 조립하세요!',
    hint: '원뿔 모양으로 생겨 직각으로 만나는 두 축을 이어 주는 전동용 기어를 먼저 끼우고, 회전체와 함께 돌며 동력을 전달하는 축(축용)을 끼워 주세요!',
    completeText: '베벨 기어가 회전 방향을 직각으로 바꿔 드릴 날이 돌아요 🪛',
    steps: [
      { partId: 'bevelGear', label: '베벨 기어' },
      { partId: 'driveShaft', label: '전동축' }
    ],
    create: () => new HandDrill()
  },
  {
    id: 'sewing',
    view: { pos: [2.6, 2.3, 3.4], target: [-0.1, 0.95, 0] },
    group: 'life',
    summary: '모터의 회전이 바늘의 위아래 운동으로',
    name: '재봉틀',
    icon: '🧵',
    missionText: '바늘이 움직이지 않는 재봉틀! 멀리 떨어진 모터의 힘을 조용히 전달하는 기계요소와, 회전 운동을 바늘의 왕복 운동으로 바꾸는 축을 찾아 조립하세요!',
    hint: '두 축의 거리가 멀 때 마찰력으로 조용히 동력을 전달하는 전동용 기계요소를 먼저 걸고, 회전 운동과 왕복 운동을 서로 바꾸는 축(축용)을 끼워 주세요!',
    completeText: '벨트가 모터의 힘을 전하고 크랭크축이 바늘을 위아래로 움직여요 🧵',
    steps: [
      { partId: 'beltPulley', label: '벨트와 풀리' },
      { partId: 'crankShaft', label: '크랭크축' }
    ],
    create: () => new SewingMachine()
  },
  {
    id: 'bikebrake',
    view: { pos: [1.6, 2.4, 3.3], target: [0.05, 1.68, 0] },
    group: 'life',
    summary: '레버를 쥐면 블록이 바퀴 테를 눌러요',
    name: '자전거 브레이크',
    icon: '🚴',
    missionText: '달리는 자전거 바퀴를 멈출 수 없어요! 바퀴 테를 눌러 멈추게 하는 기계요소와, 레버를 놓으면 브레이크가 제자리로 돌아오게 하는 기계요소를 찾아 조립하세요!',
    hint: '브레이크 블록을 바퀴 테에 눌러 마찰력으로 멈추는 제어용 기계요소를 먼저 달고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 끼워 주세요!',
    completeText: '블록이 바퀴 테를 눌러 멈추고, 스프링이 브레이크를 제자리로 돌려요 🚴',
    steps: [
      { partId: 'blockBrake', label: '블록 브레이크' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new BikeBrake()
  },
  {
    id: 'dynamo',
    view: { pos: [2, 2.5, 2.9], target: [0.03, 1.8, 0] },
    group: 'life',
    summary: '바퀴에 닿은 작은 바퀴가 발전기를 돌려요',
    name: '자전거 전조등',
    icon: '🔦',
    missionText: '자전거 전조등에 불이 들어오지 않아요! 타이어에 맞닿아 마찰력으로 회전을 전달받는 기계요소와, 발전기 축을 매끄럽게 받쳐 주는 기계요소를 찾아 조립하세요!',
    hint: '접촉면의 마찰력으로 회전을 전달하는 전동용 기계요소를 먼저 달고, 구슬이 굴러 마찰을 줄이는 축용 기계요소를 끼워 주세요!',
    completeText: '마찰차가 바퀴의 회전을 발전기로 전해 전조등이 켜져요 🔦',
    steps: [
      { partId: 'frictionWheel', label: '마찰차' },
      { partId: 'bearing', label: '볼 베어링' }
    ],
    create: () => new DynamoLight()
  },
  {
    id: 'cart',
    view: { pos: [3, 2.6, 4.2], target: [-0.1, 0.5, 0.5] },
    group: 'life',
    summary: '바퀴를 받치는 축과 빠짐을 막는 핀',
    name: '손수레',
    icon: '🛒',
    missionText: '바퀴가 빠진 손수레를 고쳐 주세요! 바퀴의 회전 중심을 받쳐 주는 축과, 바퀴가 축에서 빠지지 않도록 끝을 벌려 고정하는 기계요소를 찾아 조립하세요!',
    hint: '몸체에 고정되어 바퀴만 회전하게 하는 축(축용)을 먼저 끼우고, 끝이 두 갈래로 갈라진 결합용 핀으로 바퀴를 고정하세요!',
    completeText: '차축이 바퀴를 받치고 분할 핀이 바퀴가 빠지지 않게 잡아 줘요 🛒',
    steps: [
      { partId: 'axle', label: '차축' },
      { partId: 'pinSplit', label: '분할 핀' }
    ],
    create: () => new HandCart()
  },
  {
    id: 'engine',
    view: { pos: [3.4, 2.8, 3.8], target: [0, 1.4, 0] },
    group: 'car',
    summary: '피스톤의 왕복이 회전으로, 캠이 밸브를 열어요',
    name: '자동차 엔진',
    icon: '🔥',
    missionText: '피스톤은 있는데 힘이 바퀴로 가지 못하는 엔진! 피스톤의 왕복 운동을 회전 운동으로 바꾸는 축과, 회전하며 밸브를 눌러 여닫는 기계요소를 찾아 조립하세요!',
    hint: '왕복 운동과 회전 운동을 서로 바꾸는 축(축용)을 먼저 끼우고, 회전 운동을 왕복 운동으로 바꾸는 달걀 모양의 전동용 기계요소를 달아 주세요!',
    completeText: '크랭크축이 피스톤의 왕복을 회전으로 바꾸고 캠이 밸브를 여닫아요 🔥',
    steps: [
      { partId: 'crankShaft', label: '크랭크축' },
      { partId: 'cam', label: '캠' }
    ],
    create: () => new CarEngine()
  },
  {
    id: 'gearbox',
    view: { pos: [2.6, 2.8, 4], target: [-0.2, 1.2, 0] },
    group: 'car',
    summary: '기어를 바꿔 물려 속도와 힘을 조절',
    name: '변속기',
    icon: '⚙️',
    missionText: '엔진의 힘을 바퀴 쪽으로 넘겨주지 못하는 변속기! 회전을 전달하는 축과, 이가 비스듬해 조용하게 맞물리는 기어를 찾아 조립하세요!',
    hint: '회전체에 고정되어 함께 돌며 동력을 전달하는 축(축용)을 먼저 끼우고, 이가 경사져 진동과 소음이 적은 전동용 기어를 맞물려 주세요!',
    completeText: '헬리컬 기어가 조용히 맞물려 속도를 바꿔 전달해요 ⚙️',
    steps: [
      { partId: 'driveShaft', label: '전동축' },
      { partId: 'helicalGear', label: '헬리컬 기어' }
    ],
    create: () => new Gearbox()
  },
  {
    id: 'lathe',
    view: { pos: [-2.4, 2.5, 3.8], target: [-0.3, 1.2, 0] },
    group: 'build',
    summary: '공작물을 돌려 깎는 공작 기계',
    name: '선반',
    icon: '🏭',
    missionText: '공작물이 돌지 않는 선반! 모터의 힘을 주축대로 전달하는 기계요소와, 가깝고 평행한 두 축 사이에 정확하게 동력을 전달하는 기어를 찾아 조립하세요!',
    hint: '멀리 떨어진 모터와 주축대를 잇는 전동용 기계요소를 먼저 걸고, 평행한 두 축 사이에 쓰이는 가장 기본적인 기어를 끼워 주세요!',
    completeText: '벨트와 평 기어가 주축을 돌려 공작물을 깎아요 🏭',
    steps: [
      { partId: 'beltPulley', label: '벨트와 풀리' },
      { partId: 'spurGear', label: '평 기어' }
    ],
    create: () => new Lathe()
  },
  {
    id: 'winch',
    view: { pos: [-1.6, 2.2, 4.4], target: [0.15, 1.25, 0] },
    group: 'build',
    summary: '작은 힘으로 무거운 짐을 천천히 들어 올려요',
    name: '윈치 크레인',
    icon: '🏗️',
    missionText: '무거운 짐을 들어 올리지 못하는 윈치! 손잡이를 축에 고정하는 기계요소와, 큰 감속비로 힘을 키워 주는 기어를 찾아 조립하세요!',
    hint: '끝으로 갈수록 가늘어지는 결합용 핀으로 손잡이를 축에 고정하고, 큰 감속비가 필요할 때 쓰는 나사 모양의 전동용 기어를 끼워 주세요!',
    completeText: '웜 기어가 속도를 크게 줄여 무거운 짐도 천천히 들어 올려요 🏗️',
    steps: [
      { partId: 'pinTaper', label: '테이퍼 핀' },
      { partId: 'wormGear', label: '웜과 웜 기어' }
    ],
    create: () => new Winch()
  },
  {
    id: 'conveyor',
    view: { pos: [3.2, 2.6, 4], target: [0.4, 0.8, 0] },
    group: 'build',
    summary: '체인이 상자를 일정한 속도로 날라요',
    name: '컨베이어',
    icon: '📦',
    missionText: '상자를 나르지 못하는 컨베이어! 체인과 맞물려 돌아가는 톱니바퀴와, 멀리 떨어진 두 축을 미끄럼 없이 이어 주는 기계요소를 찾아 조립하세요!',
    hint: '체인의 이와 맞물리는 전동용 톱니바퀴를 먼저 끼우고, 스프로킷에 걸려 정확하게 동력을 전달하는 전동용 기계요소를 걸어 주세요!',
    completeText: '스프로킷과 체인이 미끄러지지 않고 상자를 날라요 📦',
    steps: [
      { partId: 'sprocket', label: '스프로킷' },
      { partId: 'chain', label: '체인' }
    ],
    create: () => new Conveyor()
  },
  {
    id: 'microwave',
    view: { pos: [1.6, 2.5, 3.8], target: [-0.1, 0.6, 0.2] },
    group: 'life',
    summary: '작은 모터가 회전판을 천천히 돌려요',
    name: '전자레인지',
    icon: '🍲',
    missionText: '음식이 골고루 데워지지 않는 전자레인지! 모터의 빠른 회전을 느리게 줄여 주는 기어와, 회전판을 받치는 롤러가 돌 수 있게 해 주는 축을 찾아 조립하세요!',
    hint: '가깝고 평행한 두 축 사이에 정확하게 동력을 전달하는 전동용 기어를 먼저 끼우고, 몸체에 고정되어 롤러만 회전하게 하는 축(축용)을 끼워 주세요!',
    completeText: '기어가 속도를 줄여 회전판이 천천히 돌고, 음식이 골고루 데워져요 🍲',
    steps: [
      { partId: 'spurGear', label: '평 기어' },
      { partId: 'axle', label: '차축' }
    ],
    create: () => new Microwave()
  },
  {
    id: 'washer',
    view: { pos: [3.2, 2.4, -3.2], target: [0, 1, -0.3] },
    group: 'life',
    summary: '모터와 벨트가 빨래통을 돌려요',
    name: '드럼 세탁기',
    icon: '🧺',
    missionText: '빨래통이 돌지 않는 드럼 세탁기! 모터의 힘을 멀리 떨어진 빨래통 축으로 조용히 전달하는 기계요소와, 탈수할 때 생기는 큰 진동을 줄여 주는 기계요소를 찾아 조립하세요!',
    hint: '두 축의 거리가 멀 때 마찰력으로 조용히 동력을 전달하는 전동용 기계요소를 먼저 걸고, 충격을 완화하는 제어용 기계요소로 빨래통을 매달아 주세요!',
    completeText: '벨트가 빨래통을 돌리고 스프링이 진동을 줄여 줘요 🧺',
    steps: [
      { partId: 'beltPulley', label: '벨트와 풀리' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new DrumWasher()
  },
  {
    id: 'fan',
    view: { pos: [3.6, 2.8, 3], target: [0, 1.6, -0.1] },
    group: 'life',
    summary: '날개가 돌면서 목도 좌우로 돌아요',
    name: '선풍기',
    icon: '🌀',
    missionText: '날개는 도는데 목이 돌지 않는 선풍기! 모터의 빠른 회전을 크게 줄이는 기어와, 그 회전을 좌우 왕복 운동으로 바꾸는 기계요소를 찾아 조립하세요!',
    hint: '큰 감속비가 필요할 때 쓰는 나사 모양의 전동용 기어를 먼저 끼우고, 막대를 핀으로 이어 운동을 바꾸는 전동용 기계요소를 이어서 끼워 주세요!',
    completeText: '웜 기어가 속도를 줄이고 링크가 선풍기 목을 좌우로 움직여요 🌀',
    steps: [
      { partId: 'wormGear', label: '웜과 웜 기어' },
      { partId: 'link', label: '링크' }
    ],
    create: () => new Fan()
  },
  {
    id: 'swivelchair',
    view: { pos: [3.4, 2, 5.2], target: [0, 1.9, 0] },
    group: 'life',
    summary: '빙글 돌고 높이도 오르내려요',
    name: '회전의자',
    icon: '🪑',
    missionText: '뻑뻑해서 돌지 않고 앉으면 덜컹거리는 회전의자! 좌판을 매끄럽게 돌게 하는 기계요소와, 앉을 때 충격을 줄이고 높이를 받쳐 주는 기계요소를 찾아 조립하세요!',
    hint: '구슬이 굴러 마찰을 줄이는 축용 기계요소를 먼저 끼우고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 이어서 끼워 주세요!',
    completeText: '볼 베어링 덕분에 부드럽게 돌고 스프링이 충격을 받아 줘요 🪑',
    steps: [
      { partId: 'bearing', label: '볼 베어링' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new SwivelChair()
  },
  {
    id: 'clickpen',
    view: { pos: [0.3, 1.9, 2.9], target: [-0.05, 0.85, 0] },
    group: 'life',
    summary: '딸깍 누르면 심이 나왔다 들어가요',
    name: '노크식 볼펜',
    icon: '🖊️',
    missionText: '눌러도 심이 나오지 않는 볼펜! 심을 뒤로 밀어 주는 기계요소와, 누를 때마다 심의 위치를 바꿔 주는 기계요소를 찾아 조립하세요!',
    hint: '눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 먼저 끼우고, 회전 운동을 왕복 운동으로 바꾸는 전동용 기계요소를 이어서 끼워 주세요!',
    completeText: '캠이 심의 위치를 바꾸고 스프링이 심을 밀어 올려요 🖊️',
    steps: [
      { partId: 'spring', label: '스프링' },
      { partId: 'cam', label: '캠' }
    ],
    create: () => new ClickPen()
  },
  {
    id: 'stapler',
    view: { pos: [2.6, 2.2, 3.4], target: [0, 0.4, 0] },
    group: 'life',
    summary: '누르면 심이 박히고 다시 올라와요',
    name: '스테이플러',
    icon: '📎',
    missionText: '위아래가 분리되고 눌러도 올라오지 않는 스테이플러! 위아래 몸체를 이어 회전 중심이 되는 기계요소와, 누른 뒤 다시 올려 주는 기계요소를 찾아 조립하세요!',
    hint: '굵기가 일정한 결합용 핀를 먼저 끼우고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 이어서 끼워 주세요!',
    completeText: '핀을 중심으로 몸체가 움직이고 스프링이 제자리로 돌려요 📎',
    steps: [
      { partId: 'pinParallel', label: '평행 핀' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new Stapler()
  },
  {
    id: 'sharpener',
    view: { pos: [1, 3, 8.6], target: [0.2, 1.6, 0] },
    group: 'life',
    summary: '손잡이를 돌리면 나선 칼날이 깎아요',
    name: '연필깎이',
    icon: '✏️',
    missionText: '손잡이를 돌려도 연필이 깎이지 않는 연필깎이! 손잡이의 회전을 전달하는 축과, 이가 비스듬히 나 있는 원통 칼날 기어를 찾아 조립하세요!',
    hint: '회전체와 함께 돌며 동력을 전달하는 축(축용)를 먼저 끼우고, 이가 비스듬한 전동용 기어를 이어서 끼워 주세요!',
    completeText: '손잡이의 회전이 축을 타고 나선 칼날을 돌려 연필을 깎아요 ✏️',
    steps: [
      { partId: 'driveShaft', label: '전동축' },
      { partId: 'helicalGear', label: '헬리컬 기어' }
    ],
    create: () => new PencilSharpener()
  },
  {
    id: 'umbrella',
    view: { pos: [2.6, 1.5, 3.4], target: [0, 1.85, 0] },
    group: 'life',
    summary: '버튼을 누르면 살이 활짝 펴져요',
    name: '자동 우산',
    icon: '☂️',
    missionText: '버튼을 눌러도 펴지지 않는 자동 우산! 우산을 밀어 올리는 힘을 내는 기계요소와, 그 움직임을 우산살이 펴지는 운동으로 바꾸는 기계요소를 찾아 조립하세요!',
    hint: '눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 먼저 끼우고, 막대를 핀으로 이어 운동을 바꾸는 전동용 기계요소를 이어서 끼워 주세요!',
    completeText: '스프링이 밀어 올리고 링크가 우산살을 활짝 펴 줘요 ☂️',
    steps: [
      { partId: 'spring', label: '스프링' },
      { partId: 'link', label: '링크' }
    ],
    create: () => new AutoUmbrella()
  },
  {
    id: 'piano',
    view: { pos: [2, 2.3, 3.6], target: [-0.6, 1, 0] },
    group: 'life',
    summary: '건반을 누르면 해머가 현을 쳐요',
    name: '피아노 건반',
    icon: '🎹',
    missionText: '건반을 눌러도 소리가 나지 않는 피아노! 건반의 움직임을 해머에 전달하는 기계요소와, 해머와 건반을 제자리로 돌려보내는 기계요소를 찾아 조립하세요!',
    hint: '막대를 핀으로 이어 운동을 바꾸는 전동용 기계요소를 먼저 끼우고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 이어서 끼워 주세요!',
    completeText: '링크가 해머를 튕겨 현을 치고 스프링이 제자리로 돌려요 🎹',
    steps: [
      { partId: 'link', label: '링크' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new PianoKey()
  },
  {
    id: 'printer',
    view: { pos: [2.2, 3.2, 3.8], target: [0, 0.6, 0.1] },
    group: 'life',
    summary: '롤러가 종이를 넣고 헤드가 오가요',
    name: '프린터',
    icon: '🖨️',
    missionText: '종이도 들어가지 않고 헤드도 움직이지 않는 프린터! 종이를 눌러 마찰로 밀어 넣는 기계요소와, 모터의 회전으로 헤드를 좌우로 끌어 주는 기계요소를 찾아 조립하세요!',
    hint: '접촉면의 마찰력으로 회전을 전달하는 전동용 기계요소를 먼저 끼우고, 두 축의 거리가 멀 때 쓰는 전동용 기계요소를 이어서 끼워 주세요!',
    completeText: '마찰차가 종이를 밀어 넣고 벨트가 헤드를 좌우로 움직여요 🖨️',
    steps: [
      { partId: 'frictionWheel', label: '마찰차' },
      { partId: 'beltPulley', label: '벨트와 풀리' }
    ],
    create: () => new Printer()
  },
  {
    id: 'doorhandle',
    view: { pos: [1.5, 2.8, 8.5], target: [-1, 1.8, 0] },
    group: 'life',
    summary: '손잡이를 돌리면 걸쇠가 들어가요',
    name: '문 손잡이',
    icon: '🚪',
    missionText: '손잡이를 돌려도 걸쇠가 움직이지 않는 문! 손잡이의 회전을 걸쇠의 직선 운동으로 바꾸는 기계요소와, 손을 놓으면 걸쇠를 다시 내보내는 기계요소를 찾아 조립하세요!',
    hint: '회전 운동을 왕복 운동으로 바꾸는 전동용 기계요소를 먼저 끼우고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 이어서 끼워 주세요!',
    completeText: '캠이 걸쇠를 당기고 스프링이 다시 밀어내요 🚪',
    steps: [
      { partId: 'cam', label: '캠' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new DoorHandle()
  },
  {
    id: 'scooter',
    view: { pos: [4.4, 2.4, 5.6], target: [0.1, 1.35, 0] },
    group: 'life',
    summary: '바퀴가 매끄럽게 굴러요',
    name: '킥보드',
    icon: '🛴',
    missionText: '바퀴가 빠져 굴러가지 않는 킥보드! 바퀴의 회전 중심을 받쳐 주는 축과, 바퀴가 매끄럽게 돌게 해 주는 기계요소를 찾아 조립하세요!',
    hint: '몸체에 고정되어 바퀴만 회전하게 하는 축(축용)를 먼저 끼우고, 구슬이 굴러 마찰을 줄이는 축용 기계요소를 이어서 끼워 주세요!',
    completeText: '차축이 바퀴를 받치고 볼 베어링 덕분에 매끄럽게 굴러가요 🛴',
    steps: [
      { partId: 'axle', label: '차축' },
      { partId: 'bearing', label: '볼 베어링' }
    ],
    create: () => new KickScooter()
  },
  {
    id: 'desk',
    view: { pos: [3.6, 2.8, 5], target: [0, 1, 0.6] },
    group: 'structure',
    summary: '볼트로 조이고 핀으로 높이 조절',
    name: '교실 책걸상',
    icon: '📚',
    missionText: '다리가 흔들리고 높이를 맞출 수 없는 책상! 프레임을 단단히 결합하는 기계요소와, 구멍에 끼워 높이를 고정하는 기계요소를 찾아 조립하세요!',
    hint: '수나사와 암나사가 맞물리는 결합용 기계요소를 먼저 끼우고, 굵기가 일정한 결합용 핀를 이어서 끼워 주세요!',
    completeText: '볼트와 너트가 프레임을 조이고 핀이 높이를 고정해요 📚',
    steps: [
      { partId: 'bolt', label: '나사(볼트와 너트)' },
      { partId: 'pinParallel', label: '평행 핀' }
    ],
    create: () => new SchoolDesk()
  },
  {
    id: 'swing',
    view: { pos: [6.5, 2.8, 5.5], target: [0, 1.5, 0] },
    group: 'structure',
    summary: '베어링 걸이와 체인으로 흔들흔들',
    name: '그네',
    icon: '🎠',
    missionText: '매달 수 없어 탈 수 없는 그네! 가로대에서 그네가 매끄럽게 흔들리게 해 주는 기계요소와, 좌판을 매다는 기계요소를 찾아 조립하세요!',
    hint: '구슬이 굴러 마찰을 줄이는 축용 기계요소를 먼저 끼우고, 원래는 스프로킷에 걸려 동력을 전달하는 전동용 기계요소지만 여기서는 좌판을 매다는 줄로 쓰이는 부품을 이어서 끼워 주세요!',
    completeText: '볼 베어링 걸이가 부드럽게 돌고 체인이 좌판을 매달아요 🎠',
    steps: [
      { partId: 'bearing', label: '볼 베어링' },
      { partId: 'chain', label: '체인' }
    ],
    partNotes: {
      chain:
        '체인은 원래 자전거 페달과 뒷바퀴를 잇는 것처럼 회전 동력을 전달하는 전동용 기계요소로 분류해요. 그네에서는 동력을 전달하지 않고, 무거운 좌판과 사람을 매달아 지탱하는 줄(로프·와이어) 역할로 응용해 쓴 거예요. 이 실험실에서는 체인이라는 부품을 익히려고 그네의 줄로 배치했어요.'
    },
    create: () => new Swing()
  },
  {
    id: 'seesaw',
    view: { pos: [3.2, 2.4, 4.4], target: [0, 0.7, 0] },
    group: 'structure',
    summary: '가운데 축을 중심으로 오르락내리락',
    name: '시소',
    icon: '⚖️',
    missionText: '널빤지가 받침에서 떨어져 있는 시소! 널빤지의 회전 중심을 받쳐 주는 축과, 땅에 닿을 때 충격을 줄여 주는 기계요소를 찾아 조립하세요!',
    hint: '몸체에 고정되어 바퀴만 회전하게 하는 축(축용)를 먼저 끼우고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 이어서 끼워 주세요!',
    completeText: '차축을 중심으로 오르내리고 스프링이 충격을 줄여요 ⚖️',
    steps: [
      { partId: 'axle', label: '차축' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new Seesaw()
  },
  {
    id: 'hoop',
    view: { pos: [-2.1, 3.5, 5.9], target: [-0.2, 2.4, 0] },
    group: 'structure',
    summary: '볼트로 고정하고 림은 스프링으로',
    name: '농구 골대',
    icon: '🏀',
    missionText: '백보드가 떨어질 듯 흔들리는 농구 골대! 백보드와 기둥을 단단히 결합하는 기계요소와, 덩크할 때 림이 꺾였다 돌아오게 하는 기계요소를 찾아 조립하세요!',
    hint: '수나사와 암나사가 맞물리는 결합용 기계요소를 먼저 끼우고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 이어서 끼워 주세요!',
    completeText: '볼트와 너트가 백보드를 고정하고 스프링이 림을 되돌려요 🏀',
    steps: [
      { partId: 'bolt', label: '나사(볼트와 너트)' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new BasketballHoop()
  },
  {
    id: 'door',
    view: { pos: [2.6, 2.4, 4.6], target: [0, 1.5, 0.2] },
    group: 'structure',
    summary: '경첩으로 열리고 저절로 닫혀요',
    name: '교실 문',
    icon: '🚪',
    missionText: '문틀에서 떨어져 있고 열어도 닫히지 않는 문! 경첩의 회전 중심이 되는 기계요소와, 열린 문을 다시 닫아 주는 기계요소를 찾아 조립하세요!',
    hint: '굵기가 일정한 결합용 핀를 먼저 끼우고, 눌렀다 놓으면 원래대로 돌아오는 제어용 기계요소를 이어서 끼워 주세요!',
    completeText: '경첩 핀을 중심으로 열리고 스프링이 문을 다시 닫아요 🚪',
    steps: [
      { partId: 'pinParallel', label: '평행 핀' },
      { partId: 'spring', label: '스프링' }
    ],
    create: () => new ClassroomDoor()
  },
  {
    id: 'window',
    view: { pos: [2.4, 2.0, 4.4], target: [0, 1.3, 0.2] },
    group: 'structure',
    summary: '레일 위를 바퀴로 스르륵',
    name: '미닫이 창문',
    icon: '🪟',
    missionText: '뻑뻑해서 열리지 않는 미닫이 창문! 창틀 바퀴(호차)의 회전 중심을 받치는 축과, 바퀴가 매끄럽게 돌게 하는 기계요소를 찾아 조립하세요!',
    hint: '몸체에 고정되어 바퀴만 회전하게 하는 축(축용)를 먼저 끼우고, 구슬이 굴러 마찰을 줄이는 축용 기계요소를 이어서 끼워 주세요!',
    completeText: '차축이 호차를 받치고 볼 베어링 덕분에 창이 스르륵 열려요 🪟',
    steps: [
      { partId: 'axle', label: '차축' },
      { partId: 'bearing', label: '볼 베어링' }
    ],
    create: () => new SlidingWindow()
  },
  {
    id: 'board',
    view: { pos: [5, 3.4, 5.4], target: [0, 1.8, 0] },
    group: 'structure',
    summary: '두 칠판이 균형을 이루며 오르내려요',
    name: '상하 이동 칠판',
    icon: '📋',
    missionText: '올리면 다시 내려와 버리는 칠판! 위쪽에서 체인과 맞물려 도는 톱니바퀴와, 두 칠판을 이어 서로 균형을 잡게 하는 기계요소를 찾아 조립하세요!',
    hint: '체인의 이와 맞물리는 전동용 톱니바퀴를 먼저 끼우고, 스프로킷에 걸려 미끄럼 없이 동력을 전달하는 전동용 기계요소를 이어서 끼워 주세요!',
    completeText: '체인이 두 칠판을 이어 한쪽을 올리면 다른 쪽이 내려가요 📋',
    steps: [
      { partId: 'sprocket', label: '스프로킷' },
      { partId: 'chain', label: '체인' }
    ],
    create: () => new SlidingBoard()
  },
  {
    id: 'gate',
    view: { pos: [4.2, 3, 5.5], target: [0.9, 1, 0] },
    group: 'structure',
    summary: '모터가 교문을 옆으로 밀어요',
    name: '슬라이딩 교문',
    icon: '🏫',
    missionText: '모터가 돌아도 움직이지 않는 교문! 모터의 회전을 교문의 직선 운동으로 바꾸는 기어와, 교문 아래 바퀴를 받쳐 주는 축을 찾아 조립하세요!',
    hint: '회전 운동과 직선 운동을 서로 바꾸는 전동용 기어를 먼저 끼우고, 몸체에 고정되어 바퀴만 회전하게 하는 축(축용)를 이어서 끼워 주세요!',
    completeText: '래크와 피니언이 교문을 밀고 차축 위의 바퀴가 레일을 굴러요 🏫',
    steps: [
      { partId: 'rackPinion', label: '래크와 피니언' },
      { partId: 'axle', label: '차축' }
    ],
    create: () => new SchoolGate()
  },
  {
    id: 'flagpole',
    view: { pos: [5, 3.6, 10.5], target: [0.3, 3.5, 0.3] },
    group: 'structure',
    summary: '손잡이를 돌려 깃발을 올려요',
    name: '국기 게양대',
    icon: '🚩',
    missionText: '줄을 당겨도 깃발이 올라가지 않는 게양대! 꼭대기에서 줄의 방향을 바꿔 주는 기계요소와, 손잡이를 놓아도 깃발이 내려오지 않게 감속해 주는 기어를 찾아 조립하세요!',
    hint: '두 축의 거리가 멀 때 쓰는 전동용 기계요소를 먼저 끼우고, 큰 감속비가 필요할 때 쓰는 나사 모양의 전동용 기어를 이어서 끼워 주세요!',
    completeText: '풀리가 줄의 방향을 바꾸고 웜 기어가 천천히 감아 올려요 🚩',
    steps: [
      { partId: 'beltPulley', label: '벨트와 풀리' },
      { partId: 'wormGear', label: '웜과 웜 기어' }
    ],
    create: () => new Flagpole()
  },
  {
    id: 'ladder',
    view: { pos: [3.8, 2.4, 5.8], target: [0, 1.5, 0] },
    group: 'structure',
    summary: '펴고 나면 벌어지지 않게 고정',
    name: '접이식 사다리',
    icon: '🪜',
    missionText: '펼치면 주저앉아 버리는 사다리! 두 다리를 이어 벌어지는 각도를 잡아 주는 기계요소와, 그것이 빠지지 않게 끝을 벌려 고정하는 기계요소를 찾아 조립하세요!',
    hint: '막대를 핀으로 이어 운동을 바꾸는 전동용 기계요소를 먼저 끼우고, 끝이 두 갈래로 갈라진 결합용 핀를 이어서 끼워 주세요!',
    completeText: '링크가 벌어짐을 잡아 주고 분할 핀이 빠지지 않게 고정해요 🪜',
    steps: [
      { partId: 'link', label: '링크' },
      { partId: 'pinSplit', label: '분할 핀' }
    ],
    create: () => new FoldingLadder()
  }
];

export function getMachineDef(id: string): MachineDef {
  const found = MACHINES.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown machine: ${id}`);
  return found;
}
