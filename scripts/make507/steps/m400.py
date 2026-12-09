# -*- coding: utf-8 -*-
"""400 네 동작 이송 장치 — 그림으로 보는 조립 단계. 치수·자리는 items/n400.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 층(y): 11칸 빔 P·Q [0, 8] → 안내 빔·막대 A(세운 5×7 틀)·부시 [−8, 0] → 미는 캠 [−16, −8]
→ 드는 캠·막대 B [−24, −16] → 12이 기어 [−32, −24]. 바닥에 눕힌 7×11 틀(뒤 긴 변 y −8~0)의 옆 구멍에 P·Q 아래 끝을 핀으로 꽂는다.
그림 자세: 캠 각 θ 0(쉼 끝, 막대 A 가 오른쪽 끝, B 가 내려앉음)."""
import ldraw as L
from ldraw import printed, mesh_of

import common as CM
from shapely.affinity import rotate as srot

import n400 as N

NO = 400
VIEW = dict(az=32, el=24)
TH = 0.0
XA = N.a_x(TH)
BE = N.b_angle(TH, XA)
FA = N.frame_a(XA)
FB = N.FRAME_B
STUD = 8.0


def _stand_up(m, y_back):
    """눕혀 뽑은 출력 부품(윗면 = 점 있는 면)을 윗면이 앞(−y)을 보게 세움: 제 (u, v, w) → (u, y_back − w, v)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y_back, 0.0)))


def _part(i):
    return N.PARTS[i]["make"]()


PRINTS = {
    'lift': dict(dat='mm507-400-lift-cam.dat', title='MM507 400 Lift Cam (printed)', stl='400-lift-cam.stl',
                 label='드는 캠(돌기)', icon='lego/print-400-lift-cam.svg',
                 make=lambda: mesh_of(_stand_up(_part(0).rotate((0, 0, TH)), N.Y_LIFT[0]))),
    'push': dict(dat='mm507-400-push-cam.dat', title='MM507 400 Push Cam (printed)', stl='400-push-cam.stl',
                 label='미는 캠', icon='lego/print-400-push-cam.svg',
                 make=lambda: mesh_of(_stand_up(_part(1).rotate((0, 0, TH)), N.Y_PUSH[0]))),
    'bar': dict(dat='mm507-400-bar-b.dat', title='MM507 400 Bar B (printed)', stl='400-bar-b.stl',
                label='막대 B(발·이송 이)', icon='lego/print-400-bar-b.svg',
                make=lambda: mesh_of(_stand_up(_part(2).rotate((0, 0, BE)).translate((XA, N.HY, 0)), N.Y_LIFT[0]))),
}

# 출력 부품 구멍에 꽂히거나 닿는 짝(검사 도구는 출력 부품의 구멍을 모름 — n400.check 의 입체 겹침 검사에서 따로 봄)
MESH = [('axle6', 'push'), ('axle6', 'lift'),          # 축이 두 캠의 십자 구멍에 꽂힘
        ('pin', 'push'), ('pin', 'lift'),                # 두 캠을 잇는 핀(두 캠의 작은 둥근 구멍)
        ('pin_free', 'push'),                            # 미는 핀이 미는 캠 둘레에 닿음
        ('pin3_free', 'bar'),                            # 돌쩌귀 3칸 핀이 막대 B 구멍에
        ('lift', 'bar')]                                 # 막대 B 의 발이 드는 캠 위에 얹힘

LK = srot(N.Point(*N.LOCK), TH, origin=(0, 0))
YB = N.BAND_Y

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 좌우로 가게 바닥에 눕혀요. 뒤 긴 변 구멍은 왼쪽부터 1~11번이고, 짝수 번은 앞뒤로 뚫린 옆 구멍이에요. '
              '뒤 긴 변 2번·8번에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요.',
         add=[L.frame(FB)] + [L.pin_at(FB, '윗변', n, '+y') for n in (2, 8)], view=dict(zoom=1.5, dy=-0.28)),
    dict(text='11칸 빔(자홍) 두 개를 세워 맨 아래 1번 구멍을 두 핀에 끼워요. 왼쪽이 받침 P, 오른쪽이 받침 Q 예요. P·Q 구멍은 아래부터 1~11번이에요.',
         add=[L.beam('beam11', (x, 4.0, N.PQ_Z[0]), (x, 4.0, N.PQ_Z[1]), hole='y') for x in (0.0, N.XB)]),
    dict(text='P·Q 의 3번·11번 구멍에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.along('pin', (x, 0.0, z), '+y') for x in (0.0, N.XB) for z in N.GUIDE_Z]),
    dict(text='11칸 빔(자홍) 두 개를 가로로 대요(구멍은 왼쪽부터 1~11번). 5번 구멍을 P 의 핀에, 11번 구멍을 Q 의 핀에 끼워요. '
              '아래 빔은 P·Q 3번, 위 빔은 P·Q 11번 높이예요. 두 빔이 막대 A 의 안내 길이에요.',
         add=[L.beam('beam11', (N.GUIDE_X[0], -4.0, z), (N.GUIDE_X[1], -4.0, z), hole='y') for z in N.GUIDE_Z]),
    dict(text='5×7 틀(검정)을 세로로(긴 변이 위아래) 두 안내 빔 사이에 끼워요. 이것이 막대 A 예요. 왼쪽·오른쪽으로만 미끄러져요.',
         add=[L.frame(FA)]),
    dict(text='막대 A 의 왼변·오른변 구멍은 아래부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. 왼변 3번에 마찰 없는 핀(연회색)을, '
              '오른변 7번(오른쪽 위 모서리)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(FA, '왼변', 3, '-y', key='pin_free'), L.pin_at(FA, '오른변', 7, '-y')], view=dict(zoom=1.3)),
    dict(text='6칸 축(빨강)에 반 부시(노랑)를 끼우고, P 의 6번 구멍에 뒤에서 앞으로 꽂아요. 축이 A 의 빈 가운데를 지나 앞으로 나와요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle6', (0, N.AXLE_Y[0], 0), (0, N.AXLE_Y[1], 0)), L.along('half_bush', (0, sum(N.HALF_BUSH_Y) / 2, 0), '+y')],
         view=dict(az=212, el=22)),
    dict(text='앞으로 나온 축에 부시(연회색)를 P 앞면까지 밀어 끼워요. 반 부시와 부시가 P 를 앞뒤에서 잡아 축이 빠지지 않아요.',
         add=[L.along('bush', (0, sum(N.BUSH_Y) / 2, 0), '+y')], view=dict(zoom=1.3)),
    dict(text='미는 캠을 점(오목)이 앞을 보게 축에 끼워요. 미는 캠 둘레가 A 의 마찰 없는 핀 오른쪽에 닿아요. '
              '미는 캠의 작은 둥근 구멍에 핀(검정)을 앞에서 반만 꽂아 반이 앞으로 나오게 해요.',
         add=[printed('push'), L.along('pin', (LK.x, sum(N.PIN_Y['lock']) / 2, LK.y), '+y')], view=dict(az=-25, el=16, zoom=1.5)),
    dict(text='드는 캠을 점이 앞을 보게 축에 끼우면서 작은 둥근 구멍을 그 핀에 맞춰요. 핀이 두 캠을 한 몸으로 이어요.',
         add=[printed('lift')], view=dict(az=-25, el=16, zoom=1.5)),
    dict(text='축 앞 끝에 12이 기어(검정)를 손잡이로 끼워요.',
         add=[L.along('gear12', (0, sum(N.Y_GEAR) / 2, 0), '+y')]),
    dict(text='막대 B 를 이가 위, 발이 아래로 가게 대고, 3칸 마찰 없는 핀(황갈색)을 B 의 구멍 → A 의 왼변 7번(왼쪽 위 모서리) 구멍으로 꽂아 달아요. '
              'B 의 발이 드는 캠 위에 얹혀요.',
         add=[printed('bar'), L.along('pin3_free', (XA, sum(N.PIN_Y['hinge']) / 2, N.HY), '+y')]),
    dict(text='Q 의 10번 구멍에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 하고, 그 핀과 A 오른쪽 위 모서리 핀에 흰 고무줄을 걸어요. '
              '손잡이를 반시계로 돌리면 B 가 들리고, A·B 가 왼쪽으로 가고, B 가 내려앉고, 고무줄이 A·B 를 오른쪽으로 되돌려요.',
         add=[L.along('pin3', (N.XB, sum(N.PIN_Y['qband']) / 2, N.BAND_Z), '+y'),
              L.band('band_white', [(XA + 4 * STUD, YB, N.BAND_Z), (N.XB, YB, N.BAND_Z)], normal='y')]),
]

AFTER = ['손잡이를 천천히 돌리며 이송 이 끝이 그리는 네모(올림 → 왼쪽으로 → 내림 → 오른쪽으로)를 봐요. 고무줄을 빼고 돌려 보면 A 가 오른쪽으로 돌아오지 않아요.']
