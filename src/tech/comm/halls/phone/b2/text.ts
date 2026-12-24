// 전화관 구역 B 나머지(korea·strowger·dial·amp) 전용 낱말·안내 글 — data.ts 의 TEXT 에 없는 것만 여기에 둔다(새 사실 없음: 모두 data.ts 글을 풀어 쓰거나 조작 안내).
// 체험용 숫자·연습용 이름에는 창에서 note.ts 의 꼬리표를 붙인다.

import { TEXT, ieyo } from '../data';

const K = TEXT.korea;
const A = TEXT.amp;

export const T = {
  korea: {
    feeHead: '요금표',
    feeTag: '전화소',
    barTitle: '전화 가입자 수',
    yearA: '1902년 초',
    yearB: '1905년',
    waitLabel: '기다리는 사람',
    waitNo: '없어요',
    waitYes: '있어요',
    minutes: (n: number): string => `${n}분`
  },

  strowger: {
    names: ['약국', '우체국', '학교', '시장'],
    hundred: '백의 자리',
    targetEasy: '이어 볼 번호',
    targetEasyNote: '체험용 번호예요. 백·십·일 단추를 번호의 숫자만큼 눌러요.',
    targetNormal: '이어 볼 가입자',
    targetNormalNote: '위의 번호판에서 이름을 찾아 그 번호를 눌러요. 이름은 연습용이에요.',
    start: '단추를 눌러 팔을 움직여 봐요. 백은 옆 줄, 십은 위, 일은 돌아가는 칸을 한 단계씩 정해요.',
    max: '이 모형은 한 자리가 세 단계까지만 있어요. 처음으로 돌려 다시 해 봐요.',
    step: (b: number, l: number, k: number): string => `백 ${b}번, 십 ${l}번, 일 ${k}번 눌렀어요.`,
    incomplete: '백·십·일 자리를 모두 눌러야 팔이 접점에 닿아요.',
    number: (n: number): string => `팔이 닿은 접점의 번호는 ${n}번이에요.`,
    btnTail: ' 단추',
    nextBtn: '다른 번호로',
    six: {
      why: '스트로저는 교환원이 자기 손님의 전화를 잘못 잇는 일에 답답해했다고 전해져요.',
      who: '스트로저는 1889년에 자동 전화 교환기 특허를 신청했고, 1891년 3월 10일 미국 특허 제447,918호 「자동 전화 교환기」를 받았어요.',
      build: '교환기의 회전 팔이 움직여 원하는 번호의 접점에 닿으면 두 선이 이어져요.',
      use: '처음에는 백·십·일의 자리마다 단추를 눌러 번호를 보냈어요.',
      first: '스트로저 방식의 첫 자동 교환국은 1892년 미국 인디애나주 라포트에서 문을 열었어요.',
      next: '회전 다이얼'
    }
  },

  dial: {
    armTag: TEXT.strowger.tags.arm,
    graphTitle: '선의 전류',
    graphRate: '1초에 10번 꼴',
    graphOn: '흐름',
    graphOff: '끊김',
    count: '끊긴 횟수',
    targetEasy: '이 숫자를 보내 봐요',
    targetEasyNote: '숫자의 구멍을 고르고, 다이얼 돌리기 손잡이를 끝까지 끌었다 놓아요. 0은 열 번이에요.',
    targetNormal: '이 번호를 차례로 보내 봐요',
    targetNormalNote: (n: number): string => `${n}번째 숫자를 보내요. 숫자마다 구멍을 고르고 돌렸다 놓아요.`,
    entered: (s: string): string => (s ? `보낸 숫자: ${s}` : '아직 보낸 숫자가 없어요.'),
    start: '구멍을 고르고 다이얼 돌리기 손잡이를 끌어 멈춤쇠까지 돌린 뒤 놓아요.',
    returning: '용수철로 돌아오는 동안 접점이 열렸다 닫혀요. 그래프를 봐요.',
    notTarget: (s: string): string => `보내려던 숫자는 ${ieyo(s)}.`,
    numberDone: (s: string): string => `번호 ${s}, 모두 보냈어요.`,
    nextDigit: (n: number): string => `이제 ${n}번째 숫자예요.`,
    pickHole: '돌릴 숫자 구멍',
    turn: '다이얼 돌리기',
    turnStart: '처음',
    turnStop: '멈춤쇠',
    nextBtn: '다른 숫자로',
    six: {
      use: '다이얼을 멈춤쇠까지 돌렸다 놓으면, 돌아오면서 선의 전류를 1초에 10번 꼴로 끊었다 이어 숫자를 보내요. 흔히 쓰인 방식에서는 숫자 1은 한 번, 2는 두 번, … 9는 아홉 번, 0은 열 번 끊어요.',
      first: '회전 다이얼은 1896년에 도입됐어요. 스트로저 방식 교환기에 쓰인 다이얼이에요.',
      after: '끊김 하나마다 자동 교환기의 팔이 한 단계씩 움직여요. 옆의 작은 팔 기둥에서 볼 수 있어요.',
      next: '누름 단추 전화'
    }
  },

  amp: {
    thr: '들릴 만큼',
    meterLabel: '도착한 신호',
    meterOk: '들릴 만큼 닿아요',
    meterLow: '너무 약해요',
    placed: (i: number): string => `${i}번 자리에 증폭기를 놓았어요.`,
    removed: (i: number): string => `${i}번 자리의 증폭기를 뺐어요.`,
    sending: '목소리 신호가 뉴욕에서 샌프란시스코로 가요.',
    hintEasy: '초록으로 빛나는 자리에 증폭기를 놓아 봐요. 자리를 누르거나 단추를 눌러도 돼요.',
    hintNormal: '증폭기를 몇 개, 어느 자리에 놓을지 스스로 정해 봐요.',
    lenLabel: '선 길이',
    lenShort: '짧음',
    lenLong: '3,400마일(약 5,500km)',
    /** 선 길이 손잡이 글: 마일 + 킬로미터(1마일 = 약 1.609km 로 환산, 3,400마일은 값 표 V2-050 의 약 5,500km) */
    lenFmt: (mi: number): string => `${mi.toLocaleString('ko-KR')}마일(약 ${(mi === 3400 ? 5500 : Math.round((mi * 1.609) / 10) * 10).toLocaleString('ko-KR')}km)`,
    /** 진공관이 힘을 새로 만드는 것처럼 보이지 않게(교과서 원리 — 판정 둘째 묶음 공통) */
    power: '증폭기가 없던 힘을 만드는 것은 아니에요. 큰 전류는 증폭기의 전원이 흘려 주고, 진공관은 작은 신호로 그 큰 전류를 조절해요.',
    slotLabel: '증폭기 놓을 자리',
    slotName: (i: number): string => `${i}번 자리`,
    sendBtn: '목소리 보내기',
    clearBtn: '증폭기 모두 빼기',
    cleared: '증폭기를 모두 뺐어요.',
    demoPlace: '증폭기를 세 곳에 놓았어요.',
    six: {
      why: '선을 따라 약해지는 목소리 신호를 키우려고 했어요.',
      who: A.tube[0]!,
      build: A.tube[1]!,
      use: '선 중간에 진공관(오디언) 증폭기를 놓아 신호를 키웠어요. 피츠버그, 오마하, 솔트레이크시티에서 신호를 키웠어요.',
      first: '1915년 1월 25일 뉴욕의 벨과 샌프란시스코의 왓슨이 대륙을 가로지르는 기념 통화를 했어요. 이 전화선의 첫 시험은 1914년 7월에 있었어요.',
      after: '약 3,400마일(약 5,500km)이 되는 선으로 목소리를 보냈어요. 그래도 목소리를 보내려면 늘 선이 있어야 했어요.',
      next: '전파관'
    }
  }
};

void K;
