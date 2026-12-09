# -*- coding: utf-8 -*-
"""507 아주 느린 회전의 기어열 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n507.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤, z 위 = 번호 파일 높이, 틀 z −0.2 ~ 7.8, 출력 부품은 N.*3d 자리).

설계(n507): 눕힌 11×15 틀(긴 변 x)을 219 처럼 앞으로 한 칸 옮겨(y −48 ~ 32) 15칸 빔 두 끝을 왼변·오른변 7번에 핀으로 꽂는다.
C 받침 다리는 틀 앞·뒤 긴 변의 11·13번에 핀 4개, 윗받침은 빔 5·6번에 핀 2개. 주축 = 빔 8번(12칸 축 둘 + 축 이음), 팔은 −x 쪽."""
import ldraw as L
from ldraw import printed, mesh_of

import n507 as N

NO = 507
VIEW = dict(az=-38, el=18)

F = N.FRAME
T = N.T
HB = N.HB
ZCC = N.ZCC
AD = N.AD
MESH = [('crown', 'ah'), ('crown', 'gear12'), ('e', 'fg'), ('ah', 'fg')]

_X0, _X1 = N.X_BACK - N.U_TIP, N.X_BACK


def _crown_edge(a, b):
    """크라운은 층 계단마다 선이 생기지 않게 뒷면·이끝 면·이뿌리 면에 놓인 모서리만"""
    return any(abs(a[0] - x) < 1e-3 and abs(b[0] - x) < 1e-3 for x in (N.X_BACK, N.X_BACK - N.U_TIP, N.X_BACK - N.U_ROOT))


PRINTS = {
    'crown': dict(dat='mm507-507-crown-c.dat', title='MM507 507 Crown Gear C 120T (printed)', stl='507-crown-C.stl',
                  label='크라운 기어 C(120이, 면에 이)', icon='lego/print-507-crown-C.svg', make=lambda: mesh_of(N.crown3d()), edge=_crown_edge),
    'e': dict(dat='mm507-507-gear-e.dat', title='MM507 507 Gear E 61T (printed)', stl='507-gear-E.stl',
              label='기어 E(61이)', icon='lego/print-507-gear-E.svg', make=lambda: mesh_of(N.e3d())),
    'fg': dict(dat='mm507-507-gears-fg.dat', title='MM507 507 Gears F+G (printed)', stl='507-gears-FG.stl',
               label='F·G 한 몸(49이 + 41이)', icon='lego/print-507-gears-FG.svg', make=lambda: mesh_of(N.fg3d())),
    'ah': dict(dat='mm507-507-gears-ah.dat', title='MM507 507 Short Sleeve H+A (printed)', stl='507-gears-AH.stl',
               label='짧은 대롱 H·A 한 몸(51이 + 12이)', icon='lego/print-507-gears-AH.svg', make=lambda: mesh_of(N.ah3d())),
    'stand': dict(dat='mm507-507-c-stand.dat', title='MM507 507 C Stand (printed)', stl='507-c-stand.stl',
                  label='C 받침(문 모양)', icon='lego/print-507-c-stand.svg', make=lambda: mesh_of(N.arch3d())),
    'post': dict(dat='mm507-507-top-bearing.dat', title='MM507 507 Top Bearing (printed)', stl='507-top-bearing.stl',
                 label='주축 윗받침', icon='lego/print-507-top-bearing.svg', make=lambda: mesh_of(N.post3d())),
}


def _hb(x, z0):
    return L.along('half_bush', (x, 0.0, z0 + HB / 2), '+z')


STEPS = [
    dict(text='11×15 틀(하늘색)을 긴 변이 앞뒤로 가게 눕혀요. 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~15번, 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이고, '
              '네 변 모두 홀수 번만 위아래로 뚫린 구멍이에요. 왼변 7번·오른변 7번에 핀(검정)을 꽂아 반이 위로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, s, 7, '+z', depth=4.0) for s in ('왼변', '오른변')]),
    dict(text='15칸 빔(검정)을 틀 위에 가로로 얹어 1번·15번 구멍(양 끝)을 두 핀에 끼워요. 틀이 빔보다 앞쪽으로 한 칸 더 나와요. 빔 구멍은 왼쪽부터 1~15번이에요.',
         add=[L.beam('beam15', (N.BEAM_X[0], 0.0, sum(N.Z_BEAM) / 2), (N.BEAM_X[14], 0.0, sum(N.Z_BEAM) / 2), hole='z')]),
    dict(text='틀 앞 긴 변(아랫변)과 뒤 긴 변(윗변)의 11번·13번 구멍에 핀(검정) 4개를 꽂아 반이 위로 나오게 해요.',
         add=[L.pin_at(F, s, n, '+z', depth=4.0) for s in ('아랫변', '윗변') for n in (11, 13)]),
    dict(text='C 받침(문 모양)의 두 다리 밑 핀 구멍을 네 핀에 눌러 끼워요. 받침의 앞면(왼쪽)이 주축 쪽을 보고, 가운데 높이에 C 축 구멍이 있어요.',
         add=[printed('stand')]),
    dict(text='15칸 빔 5번·6번 구멍에 핀(검정)을 꽂아 반이 위로 나오게 하고, 주축 윗받침의 발 핀 구멍 둘을 끼워요. 윗받침 팔 끝 구멍이 빔 8번 바로 위에 와요.',
         add=[L.along('pin', (x, 0.0, N.Z_BEAM[1]), '+z') for x in N.POST_PIN_X] + [printed('post')]),
    dict(text='12칸 축(빨강)을 빔 8번 구멍에 아래에서 꽂아 세우고, 반 부시(노랑) → 12이 기어 D(검정)를 끼워 빔 위에 얹어요.',
         add=[L.span('axle12', (0, 0, N.MAIN_AX[0]), (0, 0, N.JOIN[0] + 8.0)), _hb(0.0, N.MAIN_HB[0]),
              L.along('gear12', (0, 0, sum(N.Z_D) / 2), '+z')]),
    dict(text='축 이음(하양)을 12칸 축 위 끝에 끼우고, 다른 12칸 축을 윗받침 구멍으로 위에서 꽂아 축 이음에 이어요. 두 축이 한 주축이 돼요.',
         add=[L.along('joint_white76', (0, 0, sum(N.JOIN) / 2), '+z'), L.span('axle12', (0, 0, N.JOIN[0] + 8.0), (0, 0, N.MAIN_AX[1]))]),
    dict(text='크라운 C 를 이가 주축 쪽을 보게 세우고, 6칸 축(빨강)을 크라운 십자 구멍 → C 받침 구멍 → 부시(연회색) 차례로 꽂아요. C 의 이가 아래의 D 와 물려요.',
         add=[printed('crown'), L.span('axle6', (N.C_AXLE[0], 0, ZCC), (N.C_AXLE[1], 0, ZCC)),
              L.along('bush', (N.ARCH_X[1] + 0.1 + N.BUSH / 2, 0, ZCC), '+x')]),
    dict(text='주축에 반 부시(노랑)를 끼우고, 짧은 대롱(H·A 한 몸)을 A(12이)가 아래로 오게 끼워요. A 가 크라운 C 의 위쪽 이와 물려요.',
         add=[_hb(0.0, N.MAIN_HB[1]), printed('ah')]),
    dict(text='반 부시(노랑) → 기어 E(61이) → 반 부시를 주축에 차례로 끼워요. E 는 십자 구멍이라 주축과 함께 돌아요.',
         add=[_hb(0.0, N.MAIN_HB[2]), printed('e'), _hb(0.0, N.MAIN_HB[3])]),
    dict(text='11칸 빔(자홍) 두 개를 겹쳐 3번·7번 구멍에 핀(검정)을 꽂아 잇고, 11번 구멍에 3칸 핀(파랑)을 꽂아 손잡이로 써요. '
              '팔의 1번 구멍을 주축에 끼우고 위에 반 부시(노랑)를 끼워요. 팔 구멍은 주축 쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (0, 0, N.Z_ARM[0] + T / 2), (-80.0, 0, N.Z_ARM[0] + T / 2), hole='z'),
              L.beam('beam11', (0, 0, N.Z_ARM[0] + 1.5 * T), (-80.0, 0, N.Z_ARM[0] + 1.5 * T), hole='z')]
             + [L.along('pin', (x, 0, N.Z_ARM[0] + T), '+z') for x in N.ARM_PINS]
             + [L.along('pin3', (N.HANDLE_X, 0, N.Z_ARM[0] + 1.5 * T), '+z'), _hb(0.0, N.MAIN_HB[4])]),
    dict(text='6칸 축(빨강)을 팔 9번 구멍에 위에서 꽂으며 아래로 반 부시(노랑) → F·G 한 몸(F 가 위) → 반 부시 차례로 꿰고, 팔 위에도 반 부시를 끼워요. '
              'F 는 E 와, G 는 H 와 물려요. E·H·C 에 연필로 줄을 긋고 손잡이로 팔을 돌리면, 팔 25,000 바퀴에 C 가 한 바퀴 돌아요.',
         add=[L.span('axle6', (-AD, 0, N.PL_AX[0]), (-AD, 0, N.PL_AX[1])), printed('fg')] + [_hb(-AD, z) for z in N.PL_HB]),
]

AFTER = [N.GUIDE['steps'][-1]]
