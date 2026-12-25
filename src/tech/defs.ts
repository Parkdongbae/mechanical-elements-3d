// 열린 기술 박물관의 정의(main.ts 가 라우트 #/tech/<key> 로 등록하고, 홈 카드가 「열림」으로 그린다).
// 박물관을 하나 더 열 때 여기에 한 줄: manu: MANU_DEF.

import type { MuseumDef, TechMuseumKey } from '../musk/types';
import { COMM_DEF } from './comm/def';
import { TRANS_DEF } from './trans/def';
import { MANU_DEF } from './manu/def';
import { BUILD_DEF } from './build/def';
import { INV_DEF } from './inv/def';
import { SOC_DEF } from './soc/def';
import { BIO_DEF } from './bio/def';
import { ENERGY_DEF } from './energy/def';
import { ELEC_DEF } from './elec/def';
import { ROBOT_DEF } from './robot/def';
import { FUSION_DEF } from './fusion/def';

export const TECH_DEFS: Partial<Record<TechMuseumKey, MuseumDef>> = {
  comm: COMM_DEF,
  trans: TRANS_DEF,
  manu: MANU_DEF,
  build: BUILD_DEF,
  inv: INV_DEF,
  soc: SOC_DEF,
  energy: ENERGY_DEF,
  bio: BIO_DEF,
  elec: ELEC_DEF,
  fusion: FUSION_DEF,
  robot: ROBOT_DEF
};
