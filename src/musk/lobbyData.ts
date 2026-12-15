// 로비의 모든 글(연표·안내판·안내 로봇·머스크가 한 말). 숫자·날짜는 docs/musk-facts.md 에서만 가져왔다.
// 연표의 「무엇이 달랐나」는 F절, 「머스크가 한 말」은 G절([1차 확인]·화면 추천)만 쓴다.

import type { HallId } from './types';

/** 「무엇이 달랐나」 세 줄 + 함께 알아 둘 것(F절 ①~④) */
export interface TimelineDiff {
  /** ① 그때(없으면 줄을 뺀다) */
  before?: string;
  /** ① 줄 이름: 근거가 확인된 통념이면 「그때 흔한 생각」, 아니면 「그때는」(배경 설명) */
  beforeLabel?: string;
  /** ② 다르게 한 것 */
  did: string;
  didLabel?: string;
  /** ③ 그래서 달라진 것(확인된 결과) */
  after: string;
  afterLabel?: string;
  /** ④ 다른 사람·회사의 기여, 실패·논란, 아직 계획인 것 */
  also?: string;
}

export interface TimelineEvent {
  year: string;
  title: string;
  note: string;
  /** 이 사건과 이어지는 관(없으면 null) */
  hall: Exclude<HallId, 'lobby'> | null;
  diff: TimelineDiff;
}

const COMMON = '그때 흔한 생각';
const THEN = '그때는';

export const TIMELINE: TimelineEvent[] = [
  {
    year: '1995',
    title: 'Zip2 창업',
    note: '인터넷 지도·안내 회사 Zip2를 세웠어요.',
    hall: null,
    diff: {
      beforeLabel: THEN,
      before: '인터넷이 막 퍼지기 시작한 때였어요.',
      did: '지도·안내 정보 소프트웨어를 만들어 신문사 같은 회사에 제공했어요.',
      after: '1999년에 컴퓨터 회사 컴팩이 Zip2를 사들였어요.',
      also: '혼자 세운 게 아니에요. 동생 킴벌 머스크, 그레그 쿠리와 함께 세웠어요.'
    }
  },
  {
    year: '1999',
    title: 'X.com 창업',
    note: '온라인 금융 회사 X.com을 세웠어요. 뒤에 페이팔이 돼요.',
    hall: null,
    diff: {
      beforeLabel: THEN,
      before: '은행 창구에 가서 돈을 맡기고 보내는 방식이 보통이었어요.',
      did: '인터넷으로 은행 일을 보는 회사(온라인 은행)로 시작했어요.',
      after: '2000년에 결제 서비스를 만든 회사 콘피니티와 합쳐 페이팔이 됐어요. 2002년에 이베이가 사들였어요.',
      also: 'X.com은 네 사람이 함께 세웠고, 결제 서비스는 콘피니티 쪽이 만들었어요. 머스크는 합친 뒤 CEO였지만 2000년에 이사회가 CEO를 바꿨어요.'
    }
  },
  {
    year: '2002',
    title: '스페이스X 설립',
    note: '로켓 회사 스페이스X를 세웠어요. 인류가 여러 행성에 사는 것을 그 까닭으로 들었어요.',
    hall: 'spacex',
    diff: {
      beforeLabel: THEN,
      before: '궤도 로켓은 주로 나라 기관과 오래된 큰 회사들이 만들어 왔어요.',
      did: '로켓을 만들어 본 적 없는 새 회사가 첫 로켓 팰컨 1부터 개발했어요.',
      after: '팰컨 1(2008), 팰컨 9(2010), 드래건(2012)을 띄웠고, 2020년 크루 드래건으로 사람을 처음 실어 날랐어요.',
      also: '첫 로켓 팰컨 1은 한 번 쓰고 버리는 로켓이었어요. 1단 재사용은 2015·2017년에야 이뤄졌어요.'
    }
  },
  {
    year: '2004',
    title: '테슬라 투자',
    note: '전기차 회사 테슬라에 투자하고 회장이 됐어요. 2008년에는 CEO가 됐어요.',
    hall: 'tesla',
    diff: {
      beforeLabel: COMMON,
      before: '전기차는 ‘못생기고 느리고 지루하다’는 생각이 있었다고 머스크는 말했어요. GM도 전기차 EV1을 2003년에 단종했어요.',
      did: '값비싼 스포츠카 로드스터(2008, 리튬이온 전지)부터 만들고, 더 큰 차로 넓혀 갔어요.',
      after: '2012년 모델 S가 모터 트렌드 ‘올해의 차’에 뽑혔어요. 전기차로는 처음이었어요.',
      also: '테슬라는 2003년 마틴 에버하드와 마크 타페닝이 세웠어요. 2009년 합의로 머스크를 포함한 5명을 공동 창업자로 인정해요.'
    }
  },
  {
    year: '2008',
    title: '팰컨 1 궤도 도달',
    note: '민간 액체연료 로켓 가운데 처음으로 궤도에 올랐어요. 네 번째 시도였어요.',
    hall: 'spacex',
    diff: {
      beforeLabel: THEN,
      before: '팰컨 1은 세 번 쏘아 세 번 모두 실패했어요.',
      did: '같은 로켓을 고쳐 가며 네 번째 발사에 다시 도전했어요.',
      after: '9월 28일, 모형 위성을 싣고 궤도에 올랐어요. 뒤이어 NASA와 계약을 맺었어요.',
      also: '처음 두 번의 발사는 미국 국방부 쪽 사업이 샀어요. 머스크는 2008년을 ‘인생 최악의 해’라고 불렀어요.'
    }
  },
  {
    year: '2013',
    title: '하이퍼루프 구상',
    note: '공기를 거의 뺀 관 속을 달리는 교통 구상을 발표했어요. 아직 구상이에요.',
    hall: 'boring',
    diff: {
      beforeLabel: THEN,
      before: '도시 사이 먼 길은 고속철도나 비행기로 다녔어요.',
      did: '공기를 거의 뺀 관 속으로 탈것을 보내자는 구상을 백서(설명 문서)로 발표했어요.',
      after: '백서 1년 뒤인 2014년, 다른 회사 하이퍼루프 원이 세워져 이 구상으로 사업을 시작했어요.',
      also: '하이퍼루프 원은 계약을 따지 못하고 2023년 말 영업을 멈췄어요. 하이퍼루프는 아직 구상 단계예요.'
    }
  },
  {
    year: '2015',
    title: '1단 로켓 첫 착륙',
    note: '12월 21일, 팰컨 9의 1단 로켓이 처음으로 돌아와 땅에 섰어요.',
    hall: 'spacex',
    diff: {
      beforeLabel: COMMON,
      before: '로켓을 다시 쓰면 정비 비용이 걱정이었어요. 2014년 NASA 관계자는 ‘업계 대부분은 포기했다’고 말했어요.',
      did: '위성을 올린 1단이 스스로 방향을 돌리고 엔진을 다시 켜서 땅에 내려앉게 했어요.',
      after: '궤도급 로켓의 1단을 처음 되찾았어요. 2017년에는 쓴 1단을 다시 날렸고, 2026년 12월까지 670번 착륙했어요.',
      also: '한 달 앞서 블루 오리진의 뉴 셰퍼드가 우주 문턱까지 갔다가 수직으로 내려앉았어요(궤도 비행은 아님). 스페이스X도 앞서 여러 번 실패했어요.'
    }
  },
  {
    year: '2016',
    title: '뉴럴링크·보링 컴퍼니',
    note: '뇌와 컴퓨터를 잇는 회사와 땅속 터널을 파는 회사를 시작했어요.',
    hall: 'neuralink',
    diff: {
      beforeLabel: THEN,
      before: '둘 다 머스크가 그전에 회사를 해 본 적 없는 분야였어요.',
      did: '뉴럴링크는 가는 실 64가닥(전극 1,024개)을 수술 로봇이 심는 장치를, 보링 컴퍼니는 터널 속을 테슬라 차가 달리는 방식을 택했어요.',
      after: '뉴럴링크는 2024년에 사람 이식을 시작했어요. 라스베이거스 ‘베이거스 루프’는 약 6 km 구간을 운영해요.',
      also: '베이거스 루프는 처음에 자율주행 차로 시간당 4,400명을 목표로 했지만, 사람이 운전하는 차로 승인받았어요. 용량이 작다는 비판도 있어요.'
    }
  },
  {
    year: '2022',
    title: '트위터 인수',
    note: '10월에 트위터를 인수했어요. 2023년에 이름을 X로 바꿨어요.',
    hall: 'energy',
    diff: {
      didLabel: '바뀐 것',
      did: '약 440억 달러에 사들인 뒤 직원 수를 줄이고, 정지됐던 계정을 되살렸어요.',
      afterLabel: '그 뒤',
      after: '일부 큰 광고주가 광고를 멈췄어요. 2023년 7월 이름을 X로, 2024년 주소를 x.com으로 바꿨어요.',
      also: '논란이 큰 사건이에요. 광고가 줄어든 까닭을 두고 평가가 엇갈려요.'
    }
  },
  {
    year: '2023',
    title: 'xAI 설립',
    note: '인공지능 「그록」을 만드는 회사 xAI를 세웠어요.',
    hall: 'energy',
    diff: {
      beforeLabel: THEN,
      before: '이미 여러 회사가 AI 챗봇을 내놓고 있었어요.',
      did: '챗봇 그록을 소셜 미디어 X와 이어서 내놓았어요.',
      after: '멤피스에 큰 데이터센터 ‘콜로서스’를 지었어요. 2025년 X와 합쳤고, 2026년 2월 스페이스X에 합병됐어요.',
      also: '2025년 그록이 근거 없는 주장과 차별적인 글을 올려 xAI가 사과한 일이 있어요.'
    }
  },
  {
    year: '2024',
    title: '뉴럴링크 첫 사람 이식',
    note: '1월에 뉴럴링크가 처음으로 사람에게 장치를 이식했어요. 생각만으로 커서를 움직였어요.',
    hall: 'neuralink',
    diff: {
      beforeLabel: THEN,
      before: '사람 뇌에 장치를 심는 시험은 미국 식품의약국(FDA)의 승인을 먼저 받아야 해요.',
      did: '2023년 5월 승인을 받고, 수술 로봇으로 장치를 심는 임상 시험을 시작했어요.',
      after: '사지가 마비된 노랜드 아르보가 생각만으로 컴퓨터 커서를 움직였어요. 2026년 참가자는 20명이 넘어요.',
      also: '시각을 되찾아 주려는 ‘블라인드사이트’는 아직 개발 중이에요(사람 이식 전).'
    }
  },
  {
    year: '2026',
    title: '옵티머스 초기 생산',
    note: '프리몬트 공장에서 사람 모양 로봇 옵티머스를 처음 만들기 시작했어요.',
    hall: 'optimus',
    diff: {
      beforeLabel: THEN,
      before: '테슬라는 자율주행에 카메라와 신경망을 쓰고 있었어요.',
      did: '차에 쓰던 카메라+신경망 방식을 사람 크기 두 발 로봇에 옮겼어요.',
      after: '2026년 프리몬트 공장에서 초기 생산을 시작했어요.',
      also: '2025년 생산 계획을 줄였고, 손 설계 문제 등으로 늦어졌어요. 손 자유도 22개는 머스크가 밝힌 숫자예요.'
    }
  },
  {
    year: '2026',
    title: '스타링크 약 1만 1천 기',
    note: '3분기 기준, 약 1만 1천 기의 위성이 지구 가까이를 돌며 인터넷을 이어요.',
    hall: 'starlink',
    diff: {
      beforeLabel: COMMON,
      before: '낮은 궤도 위성 사업은 앞서 실패했다는 시각이 있었어요. 이리듐은 1999년 파산 신청을 했고(뒤에 살아남음), 텔레디식은 2002년 사업을 접었어요.',
      did: '약 550 km 낮은 궤도에 위성을 아주 많이 띄우고, 위성끼리 레이저로 데이터를 넘겨요.',
      after: '약 36,000 km 정지궤도 위성보다 신호가 빨리 오가요(수십 밀리초). 가입자 약 1,360만 명, 174개 나라·지역에서 써요.',
      also: '천문학자들은 위성 빛이 별 관측을 방해한다고 걱정해요. 원웹·아마존 카이퍼도 비슷한 사업을 해요.'
    }
  },
  {
    year: '2026',
    title: '스타십 우주선 첫 포획',
    note: '11월, 발사탑의 젓가락 팔이 돌아온 스타십 우주선을 공중에서 붙잡았어요.',
    hall: 'spacex',
    diff: {
      beforeLabel: THEN,
      before: '로켓은 착륙 다리를 펴고 내려앉았어요. 팰컨 9도 다리 4개로 내려요.',
      did: '발사탑 ‘메카질라’의 젓가락 팔이 붙잡게 해서 착륙 다리를 없앴어요.',
      after: '2024년 10월 부스터를, 2026년 11월 우주선을 처음 붙잡았어요. 곧바로 발사대에 다시 올릴 수 있게 하려는 방식이에요.',
      also: '시험 비행 15번 가운데 5번은 실패했어요. 화성 비행과 달 착륙선은 아직 계획이에요.'
    }
  }
];

/** 머스크가 한 말(G절 [1차 확인]·화면 추천만). 문장을 새로 짓거나 다듬지 않는다 */
export interface MuskQuote {
  /** 우리말로 옮긴 말(G절 번역 초안 그대로 또는 뜻을 바꾸지 않은 학생 말) */
  ko: string;
  /** 영어 원문(대본·전사본 그대로). null 이면 원문 대신 enNote */
  en: string | null;
  enNote?: string;
  /** 언제·어디서 */
  when: string;
  /** 오해하지 않게 붙이는 앞뒤 사정(사실만) */
  context?: string;
  /** 이어지는 연표 사건(TIMELINE 번호) */
  event?: number;
  /** 이 말의 색(이어지는 관의 주제색, 없으면 null = 금색) */
  hall: Exclude<HallId, 'lobby'> | null;
}

const CBS2014 = '2014년 3월 방송 · 미국 CBS 「60 미니츠」 인터뷰';

export const QUOTES: MuskQuote[] = [
  {
    ko: '중요한 일이라면 해 봐야 해요. 실패할 가능성이 더 높더라도요.',
    en: null,
    enNote: '영어 원문은 말을 고르다 끊긴 부분이 있어 번역만 실었어요.',
    when: CBS2014,
    context: '테슬라가 성공할 거라 생각하지 않았는데 왜 했느냐는 물음에 한 대답이에요.',
    event: 3,
    hall: 'tesla'
  },
  {
    ko: '테슬라가 성공하리라고는 별로 생각하지 않았어요. 아마 실패할 거라고 생각했어요.',
    en: 'I didn’t really think Tesla would be successful. I thought we would most likely fail.',
    when: CBS2014,
    context: '테슬라의 어려웠던 시절(2008년 무렵)을 돌아보며 한 말이에요.',
    event: 3,
    hall: 'tesla'
  },
  {
    ko: '네 번째도 실패했다면 완전히 끝이었을 거예요.',
    en: 'A fourth failure would have been absolutely game over.',
    when: CBS2014,
    context: '팰컨 1이 세 번 실패한 뒤의 일을 묻자 한 대답이에요.',
    event: 4,
    hall: 'spacex'
  },
  {
    ko: '인류가 여러 행성에 사는 종이 되는 것은 중요해요.',
    en: 'It is important that humanity become a multi-planet species.',
    when: '2012년 방송 · 미국 CBS 「60 미니츠」 인터뷰',
    context: '머스크는 이것이 스페이스X를 세운 진짜 까닭이라고 말했어요.',
    event: 2,
    hall: 'spacex'
  },
  {
    ko: '스페이스X가 인류를 화성에 데려가는 회사가 되면 좋겠어요. 그 모습을 살아서 보고 싶어요.',
    en: 'I’d love to have SpaceX be the company that brings humanity to Mars and I hope I see it while I’m still alive.',
    when: CBS2014,
    context: '바람을 말한 것이에요. 화성에 간 스타십은 아직 없어요.',
    event: 13,
    hall: 'spacex'
  },
  {
    ko: '마음을 끌고 설레게 하는 미래를 갖는 것이 중요하다고 생각해요.',
    en: 'I think it’s important to have a future that is inspiring and appealing.',
    when: '2017년 4월 · TED 2017 대담(캐나다 밴쿠버)',
    hall: null
  },
  {
    ko: '제1원리는 물리학 식으로 세상을 보는 방법이에요. 가장 기본이 되는 사실까지 줄여 보는 거예요.',
    en: 'First principles is kind of a physics way of looking at the world … you kind of boil things down to the most fundamental truths',
    when: '2012년 9월 공개 · 케빈 로즈의 인터뷰 영상 「파운데이션」',
    hall: null
  },
  {
    ko: '우리가 보통 살아가는 방식은 비슷한 것에 빗대어 생각하는 거예요.',
    en: 'So the normal way that we conduct our lives is we, we reason by analogy.',
    when: '2012년 9월 공개 · 케빈 로즈의 인터뷰 영상 「파운데이션」',
    context: '같은 인터뷰에서 ‘제1원리’와 견주어 한 말이에요.',
    hall: null
  },
  {
    ko: '그 재료들을 시장에서 사면 값이 얼마일까요?',
    en: 'What is the spot market value of the material constituents?',
    when: '2012년 9월 공개 · 케빈 로즈의 인터뷰 영상 「파운데이션」',
    context: '배터리는 비싸다는 생각을 따져 볼 때, 배터리를 이루는 재료값부터 셈해 보자며 든 예예요.',
    hall: 'energy'
  },
  {
    ko: '물리학을 공부하고, 비유가 아니라 가장 기본 원리에서부터 생각하는 법을 배우세요.',
    en: '…study physics and learn how to reason from first principles rather than reason by analogy',
    when: '2013년 10월 · 미국물리학회 소식지 「APS 뉴스」 인터뷰 기사',
    context: '기자가 옮겨 적은 머스크의 조언이에요.',
    hall: null
  }
];

/** 로비 둥근 벽 문 사이 8칸에 걸 말(QUOTES 번호, 출구 오른쪽 칸부터 각도가 커지는 차례) */
export const WALL_QUOTES: number[] = [5, 0, 2, 3, 4, 6, 9, 1];

export const LOBBY_TEXT = {
  name: '로비',
  kicker: '일론 머스크 박물관',
  timelineTitle: '머스크 사업 연표',
  timelineIntro: ['바닥의 빛나는 띠가 1995년부터 2026년까지의 연표예요. 사건마다 그때와 무엇이 달랐는지 살펴봐요.'],
  timelineGo: (hall: string) => `「${hall}」 문이 빛나고 있어요`,
  timelineNoHall: '이 사건은 연표에서만 다뤄요',
  tabs: ['연표', '머스크가 한 말'] as [string, string],
  diffTitle: '무엇이 달랐나',
  diffSub: '그때의 생각·방식과 견줘 봐요',
  didLabel: '다르게 한 것',
  afterLabel: '그래서 달라진 것',
  alsoLabel: '함께 알아 둘 것',
  quoteRef: '머스크가 한 말',
  quoteRefGo: '말 전체 보기',
  yearLabel: '연도',
  prev: '이전',
  next: '다음',
  quoteKicker: '머스크가 한 말',
  quoteIntro: '출처를 확인한 말만 골랐어요. 우리말은 뜻이 바뀌지 않게 옮겼어요.',
  quoteTag: '옮긴 말',
  quoteEn: '영어 원문',
  quoteEvent: (year: string, title: string) => `${year} ${title}`,
  quoteEventGo: '연표에서 보기',
  quoteWall: '로비 벽에도 걸려 있어요',
  wallKicker: '머스크가 한 말',
  sign: {
    kicker: '2026년 12월 기준',
    title: '일론 머스크 박물관',
    body: '둘레의 문 7개가 각 관으로 이어져요. 걸어서 다가가 문 앞에서 E 를 누르면 들어가요. 전시대 앞에서는 E 로 살펴보기!'
  },
  robotName: '안내 로봇',
  robotHello: ['안녕하세요! 저는 박물관 안내 로봇이에요.', '어디부터 볼까요? 관을 고르면 바닥에 길을 비춰 드릴게요.'],
  robotControls: ['걷기: W A S D 또는 방향키 (휴대폰은 왼쪽 아래 막대)', '달리기: Shift', '둘러보기: 화면을 끌기', '살펴보기·들어가기: E (휴대폰은 오른쪽 아래 단추)', '탐험 수첩: 오른쪽 위 — 본 전시와 배지를 확인해요'],
  robotGuide: (hall: string) => `「${hall}」까지 길을 비췄어요. 빛나는 점을 따라가세요!`,
  exitLabel: '홈으로 나가기',
  exitKicker: 'EXIT'
};

/** 박물관 HUD 단추 글(환경 모드). 단추에는 「누르면 바뀔 모드」를 쓴다 */
export const MUSEUM_UI = {
  toBright: '밝게',
  toDark: '어둡게',
  themeAria: '전시장 밝기 바꾸기(밝은 전시장 / 어두운 전시장)'
};
