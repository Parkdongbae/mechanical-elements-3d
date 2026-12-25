// 발명 박물관 사진 표 — 이 박물관의 사진 정보는 여기 한 곳에서만 읽는다(src/tech/shared/photo.ts).
// 출처 표는 docs/tech-images-inv.md, 파일은 public/tech/photo/inv/<file> 이다. 꼴은 건설(src/tech/build/photos.ts)과 같다:
// id · file · title · station · author · license · source · edit · w · h(w·h 는 파일에서 읽은 크기).
// 라이선스 글자는 검사기(scripts/tech-image-check.mjs)가 받는 꼴이다: Public domain → license 'PD' · author '공유 저작물'(저작자 이름은 출처 문서에) /
// 공공누리 제1유형(KOGL Type 1) → license '공공누리 제1유형' · author '문화재청'.
// station 은 전시대 id(idea-*·story-*·right-*)이고, 로비 카드에 거는 사진은 연표 카드 번호(C-01~C-20)다. 같은 사진을 더 걸 곳은 출처 문서 「함께 쓸 곳」 칸에 있다.
// 없는 파일을 가리키는 줄은 넣지 않는다.

import type { PhotoInfo } from '../shared/photo';

/** 로비 연표 카드 번호 → 그 카드에 함께 거는 사진 id(출처 문서 「함께 쓸 곳」 칸에서 한 장씩 고름) */
export const INV_LOBBY_PHOTO: Record<number, string> = {
  1: 'idea-effect-wheel',
  3: 'story-type-jikji-plate',
  4: 'story-rain-gongju',
  6: 'story-small-safetypin-hunt',
  7: 'idea-add-eraser-pencil',
  8: 'right-types-bell-patent',
  9: 'story-bulb-edison-carbon',
  11: 'story-zipper-judson-patent',
  12: 'story-zipper-sundback-patent',
  14: 'story-life-hangul-typewriter-type',
  15: 'story-velcro-hooks-loops'
};

export const INV_PHOTOS: PhotoInfo[] = [
  { id: 'story-zipper-sundback-patent', file: 'story-zipper-sundback-patent.webp', title: '1917년 지퍼(떼었다 붙이는 잠금쇠) 특허 도면', station: 'story-zipper', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:001_Sundback_zipper_1917_patent.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1033, h: 1600 },
  { id: 'story-zipper-judson-patent', file: 'story-zipper-judson-patent.webp', title: '1893년 걸쇠 잠금 장치 특허 도면', station: 'story-zipper', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Judson_clasp_locker_patent_1893.png', edit: '그림 파일 형식 바꿈', w: 387, h: 416 },
  { id: 'story-zipper-open', file: 'story-zipper-open.webp', title: '반쯤 열린 지퍼의 이빨', station: 'story-zipper', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Reißverschluss_offen.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1053, h: 1600 },
  { id: 'story-small-safetypin-smith', file: 'story-small-safetypin-smith.webp', title: '옛 미국 특허 도면에 그린 안전핀', station: 'story-small', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Patent_Drawing_for_A._M._Smith%27s_Safety_Pin_-_NARA_-_6277645.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1077, h: 1600 },
  { id: 'story-small-safetypin-hunt', file: 'story-small-safetypin-hunt.webp', title: '안전핀 특허 도면(1849년 특허)', station: 'story-small', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Safety_pin_patent_4.jpg', edit: '그림 파일 형식 바꿈', w: 480, h: 404 },
  { id: 'right-types-bell-patent', file: 'right-types-bell-patent.webp', title: '1876년 전화 특허 도면', station: 'right-types', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Alexander_Graham_Bell%27s_Telephone_Patent_Drawing_and_Oath_-_NARA_-_302052_(page_2).jpg', edit: '그림 파일 형식 바꿈', w: 864, h: 1200 },
  { id: 'right-need-bell-patent-paper', file: 'right-need-bell-patent-paper.webp', title: '1876년 전화 특허 문서 첫 쪽', station: 'right-need', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:USPTO_Telephone_Patent_No._174465.jpg', edit: '그림 파일 형식 바꿈', w: 415, h: 622 },
  { id: 'right-types-candlestick-phones', file: 'right-types-candlestick-phones.webp', title: '박물관에 놓인 옛 막대형 전화기들', station: 'right-types', author: 'Daderot', license: 'CC0', source: 'https://commons.wikimedia.org/wiki/File:Candlestick_telephones_-_Telephone_Museum_-_Waltham,_Massachusetts_-DSC08254.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1067 },
  { id: 'story-bulb-edison-carbon', file: 'story-bulb-edison-carbon.webp', title: '초기 탄소 필라멘트 전구', station: 'story-bulb', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Edison_carbon_filament_light_bulb.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 692, h: 1600 },
  { id: 'story-bulb-double-arch', file: 'story-bulb-double-arch.webp', title: '겹 활 모양 탄소 실을 넣은 1890년쯤 전구', station: 'story-bulb', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Westinghouse_incandescent_light,_carbon_double_arch_filament,_c._1890_-_DSC06545.JPG', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1200, h: 1600 },
  { id: 'story-bulb-sinusoidal', file: 'story-bulb-sinusoidal.webp', title: '물결 모양 탄소 실을 넣은 1885년쯤 전구', station: 'story-bulb', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Weston_Electric_Lighting_Co._incandescent_light,_sinusoidal_filament,_c._1885_-_DSC06551.JPG', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1200, h: 1600 },
  { id: 'story-bulb-single-arch', file: 'story-bulb-single-arch.webp', title: '활 모양 탄소 실을 넣은 1894년쯤 전구', station: 'story-bulb', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:United_Electric_Improvement_Company_incandescent_light,_carbon_single_arch_filament,_c._1894_-_DSC06547.JPG', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1200, h: 1600 },
  { id: 'idea-effect-bulb-socket', file: 'idea-effect-bulb-socket.webp', title: '소켓에서 뺀 옛 전구와 끼운 전구', station: 'idea-effect', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:The_Edison_Incandescent_Lamp_detached_from_and_screwed_in_socket.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1326 },
  { id: 'story-rain-gongju', file: 'story-rain-gongju.webp', title: '공주 충청감영 측우기(국보)', station: 'story-rain', author: '문화재청', license: '공공누리 제1유형', source: 'https://commons.wikimedia.org/wiki/File:공주_충청감영_측우기.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1208, h: 1600 },
  { id: 'story-rain-museum', file: 'story-rain-museum.webp', title: '측우기 실물', station: 'story-rain', author: 'Jocelyndurrey', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:측우기_(1).JPG', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 898 },
  { id: 'right-day-pedestal', file: 'right-day-pedestal.webp', title: '창덕궁에서 가져온 측우기 받침대', station: 'right-day', author: 'Eggmoon', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Rain_Gauge_Pedestal_from_Changdeokgung_at_National_Palace_Museum_of_Korea_03.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1067, h: 1600 },
  { id: 'story-type-jikji-plate', file: 'story-type-jikji-plate.webp', title: '『직지』 금속 활자판 복제품', station: 'story-type', author: 'Kjoonlee', license: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:Replica_metal_print_plate_of_Jikji_Shimche_Yojeol.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1067 },
  { id: 'story-type-metal-blocks', file: 'story-type-metal-blocks.webp', title: '청주고인쇄박물관의 옛 금속 활자', station: 'story-type', author: 'Ken Eckert', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Early_Metal_Blocks,_Cheongju_Early_Printing_Museum.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1200 },
  { id: 'story-type-jikji-book', file: 'story-type-jikji-book.webp', title: '1377년에 찍은 『직지』 책', station: 'story-type', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Korean_book-Jikji-Selected_Teachings_of_Buddhist_Sages_and_Seon_Masters-1377.jpg', edit: '그림 파일 형식 바꿈', w: 500, h: 400 },
  { id: 'story-type-jikji-pages', file: 'story-type-jikji-pages.webp', title: '『직지』 책의 쪽', station: 'story-type', author: 'Zythème', license: 'CC0', source: 'https://commons.wikimedia.org/wiki/File:Jikji.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1154 },
  { id: 'story-velcro-hooks-loops', file: 'story-velcro-hooks-loops.webp', title: '현미경으로 본 갈고리와 고리가 떨어지는 모습', station: 'story-velcro', author: 'Trazyanderson', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Velcro_photomicrograph.jpg', edit: '그림 파일 형식 바꿈', w: 1600, h: 1200 },
  { id: 'story-velcro-micrograph', file: 'story-velcro-micrograph.webp', title: '현미경으로 본 갈고리와 고리 잠금 천', station: 'story-velcro', author: 'Natural Philo', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Micrograph_of_hook_and_loop_fastener,(Velcro_like).jpg', edit: '그림 파일 형식 바꿈', w: 384, h: 256 },
  { id: 'idea-borrow-burdock-hooks', file: 'idea-borrow-burdock-hooks.webp', title: '우엉 열매 가시 끝의 갈고리', station: 'idea-borrow', author: 'M J Richardson', license: 'CC BY-SA 2.0', source: 'https://commons.wikimedia.org/wiki/File:Burdock_burrs_-_detail_of_hooks_-_geograph.org.uk_-_6577174.jpg', edit: '그림 파일 형식 바꿈', w: 1093, h: 1089 },
  { id: 'idea-find-burdock-burrs', file: 'idea-find-burdock-burrs.webp', title: '식물에 달린 우엉 열매', station: 'idea-find', author: 'NinjaRobotPirate', license: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:Burdock_burrs_2024.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 867, h: 1600 },
  { id: 'idea-find-burdock-flower', file: 'idea-find-burdock-flower.webp', title: '우엉 꽃과 가시 달린 열매', station: 'idea-find', author: 'Christian Fischer', license: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:ArctiumLappa4.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1116 },
  { id: 'story-can-warner-patent', file: 'story-can-warner-patent.webp', title: '1858년 통조림 따개 특허 도면', station: 'story-can', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:WarnerOpener.JPG', edit: '그림 파일 형식 바꿈', w: 417, h: 490 },
  { id: 'story-can-bunker-patent', file: 'story-can-bunker-patent.webp', title: '통조림 따개 특허 도면(1931년)', station: 'story-can', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:BunkerOpener.JPG', edit: '그림 파일 형식 바꿈', w: 523, h: 429 },
  { id: 'idea-add-eraser-pencil', file: 'idea-add-eraser-pencil.webp', title: '끝에 지우개가 달린 연필', station: 'idea-add', author: 'Tomasz Sienicki', license: 'CC BY 3.0', source: 'https://commons.wikimedia.org/wiki/File:Eraser_pencil_ubt_047.JPG', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 810 },
  { id: 'idea-effect-wheel', file: 'idea-effect-wheel.webp', title: '가장 오래된 나무 바퀴(차축 달림)', station: 'idea-effect', author: 'Petar Milošević', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Ljubljana_Marshes_Wheel_with_axle_(oldest_wooden_wheel_yet_discovered).jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1225 },
  { id: 'right-what-bioskop-patent', file: 'right-what-bioskop-patent.webp', title: '1895년 독일 특허 증서', station: 'right-what', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Bioskop_Patenturkunde_1895.jpg', edit: '그림 파일 형식 바꿈', w: 718, h: 1038 },
  { id: 'right-what-zettler-patent', file: 'right-what-zettler-patent.webp', title: '1886년 독일 특허 증서', station: 'right-what', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Alois_Zettler_-_DRP_40635_(1886).jpg', edit: '그림 파일 형식 바꿈', w: 690, h: 1024 },
  { id: 'right-period-dutch-patent', file: 'right-period-dutch-patent.webp', title: '1937년 네덜란드 특허 증서', station: 'right-period', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Octrooibewijs_Artur_Simon,_te_%27s_Graveshage,_23_October_1937.jpg', edit: '그림 파일 형식 바꿈', w: 442, h: 625 },
  { id: 'story-life-hangul-typewriter-type', file: 'story-life-hangul-typewriter-type.webp', title: '한글 타자기에 쓰던 글자 활자판', station: 'story-life', author: 'EighteenChild', license: 'CC0', source: 'https://commons.wikimedia.org/wiki/File:淸打機_한글_活字板.jpg', edit: '크기 줄임(긴 변 1100픽셀), 그림 파일 형식 바꿈', w: 1100, h: 825 },
  { id: 'idea-borrow-honeycomb', file: 'idea-borrow-honeycomb.webp', title: '육각형 방이 이어진 벌집', station: 'idea-borrow', author: 'Charles J. Sharp', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Abandoned_bee_honeycomb.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1600, h: 1600 },
  { id: 'right-copy-music-manuscript', file: 'right-copy-music-manuscript.webp', title: '손으로 쓴 악보 원고', station: 'right-copy', author: '공유 저작물', license: 'PD', source: 'https://commons.wikimedia.org/wiki/File:Beethoven_opus_101_manuscript.jpg', edit: '크기 줄임(긴 변 1600픽셀 이하), 그림 파일 형식 바꿈', w: 1032, h: 1600 },
];
