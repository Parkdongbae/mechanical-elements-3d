# -*- coding: utf-8 -*-
"""219 편심 크라운 기어 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n219.py 를 그대로 읽어 쓴다(틀 윗면 z 0, 빔 z 0~8, 출력 부품은 N.crown_at·pinion_at·bracket_at 자리).

설계(n219): 눕힌 11×15 틀(긴 변이 x)의 왼변·오른변 7번(위아래 구멍)에 15칸 빔 1번·15번을 핀·3칸 핀으로 꽂는다.
크라운 축(6칸 축) = 빔 8번(0, 0), 피니언 받침 = 빔 14번 핀 + 15번 3칸 핀, 피니언 축(7칸 축) = x 방향 높이 36.8."""
import ldraw as L
from ldraw import printed, mesh_of

import n219 as N

NO = 219
VIEW = dict(az=30, el=40)

F = N.FRAME
BX = N.BEAM_X
ZP = N.ZP

PRINTS = {
    'crown': dict(dat='mm507-219-crown.dat', title='MM507 219 Eccentric Crown (printed)', stl='219-crown.stl',
                  label='편심 크라운(기둥 이 30개)', icon='lego/print-219-crown.svg', make=lambda: mesh_of(N.crown_at(0.0))),
    'pinion': dict(dat='mm507-219-long-pinion.dat', title='MM507 219 Long Pinion (printed)', stl='219-long-pinion.stl',
                   label='긴 피니언(이 10개, 길이 32)', icon='lego/print-219-long-pinion.svg', make=lambda: mesh_of(N.pinion_at(0.0))),
    'stand': dict(dat='mm507-219-pinion-stand.dat', title='MM507 219 Pinion Stand (printed)', stl='219-pinion-stand.stl',
                  label='피니언 받침', icon='lego/print-219-pinion-stand.svg', make=lambda: mesh_of(N.bracket_at())),
}

STEPS = [
    dict(text='11×15 틀(하늘색)을 책상에 눕혀요(긴 변이 가로). 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~15번, 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이에요. '
              '네 변 모두 홀수 번은 위아래로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(F)]),
    dict(text='틀 왼변 7번 구멍에 핀(검정)을, 오른변 7번 구멍에 3칸 핀(파랑)을 위에서 꽂아요(둘 다 위아래로 뚫린 구멍). 핀은 반이, 3칸 핀은 두 칸이 위로 나와요.',
         add=[L.pin_at(F, '왼변', 7, '+z', depth=4.0), L.pin_at(F, '오른변', 7, '+z', key='pin3', depth=8.0)]),
    dict(text='15칸 빔(검정)을 틀 위에 가로로 얹어, 빔 1번 구멍(왼쪽 끝)은 왼변 7번의 핀에, 15번 구멍(오른쪽 끝)은 오른변 7번의 3칸 핀에 눌러 끼워요. '
              '3칸 핀은 빔 위로 8 mm 나와 있어요.',
         add=[L.beam('beam15', (BX[0], 0, 4), (BX[14], 0, 4), hole='z')]),
    dict(text='빔 14번 구멍(오른쪽에서 둘째)에 핀(검정)을 꽂아 위로 반 나오게 해요.',
         add=[L.along('pin', (BX[13], 0, 8), '+z')]),
    dict(text='피니언 받침의 구멍 두 개를 빔 14번의 핀과 15번의 3칸 핀에 눌러 끼워요. 받침의 귀 두 장이 위로 서요.',
         add=[printed('stand')]),
    dict(text='6칸 축(빨강)을 빔 8번(가운데) 구멍에 꽂아 아래 끝을 빔 밑면에 맞추고, 부시(연회색) → 반 부시(노랑)를 끼워 빔 위에 얹어요.',
         add=[L.span('axle6', (0, 0, N.AX6[0]), (0, 0, N.AX6[1])),
              L.along('bush', (0, 0, sum(N.Z_BUSH) / 2), '+z'), L.along('half_bush', (0, 0, sum(N.Z_HB) / 2), '+z')]),
    dict(text='편심 크라운을 기둥 이가 위로 오게 들고, 굵은 기둥의 십자 구멍(축 자리)을 6칸 축에 끼워 반 부시 위에 얹어요. 크라운 가운데가 축에서 비켜나 있어요.',
         add=[printed('crown')]),
    dict(text='6칸 축에 12이 기어(검정)를 끼워 크라운의 굵은 기둥 위에 얹고 손잡이로 써요. 축 끝이 기어 위로 조금 나와요.',
         add=[L.along('gear12', (0, 0, sum(N.Z_G12) / 2), '+z')]),
    dict(text='7칸 축(노랑)을 받침 귀 두 구멍에 오른쪽에서 꿰어 왼쪽으로 내밀어요. 오른쪽 끝은 귀 밖으로 한 칸쯤 남겨요.',
         add=[L.span('axle7', (N.AX7[0], 0, ZP), (N.AX7[1], 0, ZP))]),
    dict(text='7칸 축 왼쪽 끝에 긴 피니언을 끼워 받침 귀 앞까지 밀어요. 피니언이 크라운 기둥 이 위에 얹혀 물려요.',
         add=[printed('pinion')]),
    dict(text='7칸 축 오른쪽 끝에 2칸 빔(하늘색)의 십자 구멍을 끼워 깃발로 써요. 손잡이를 고르게 돌리면 크라운이 피니언을 돌리고, '
              '물린 곳이 축에서 멀 때는 깃발이 빨리, 가까울 때는 느리게 돌아요.',
         add=[L.beam('beam2', (N.FLAG_X, 0, ZP), (N.FLAG_X, 0, ZP + 8), hole='x')]),
]

AFTER = [N.GUIDE['steps'][-1]]
