# -*- coding: utf-8 -*-
"""117 요크 안의 캠과 롤러 — 그림으로 보는 조립 단계. 치수·자리는 items/n117.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 캠 축 (0, y, 0).
세운 7×11 뒤판(긴 변이 아래, y 4~12) + 발(아랫변 2·10번 옆 구멍 핀 + 7칸 빔), 안내 9칸 빔(아랫변·윗변 3·9번), 뒤 11칸 빔(왼변·오른변 5번),
세운 5×7 요크(y −4~4) 네 모서리에 5칸 빔 두 개(y −12~−4), 5칸 빔 3번 핀에 롤러, 캠·롤러 층 y −19.9~−12.1, 12이 기어 y −28~−20.
그림 자세: 캠 0°(N.yoke_z(0))."""
import ldraw as L
from ldraw import printed, mesh_of

import n117 as N

NO = 117
VIEW = dict(az=30, el=20)
BACKVIEW = dict(az=212, el=20)
F = N.BACK
C0 = 0
YK = N.yoke_frame(C0)
ZC = N.yoke_z(C0)
ZT, ZB = ZC + N.D / 2, ZC - N.D / 2
TH = N.TH

PRINTS = {
    'cam': dict(dat='mm507-117-constant-cam.dat', title='MM507 117 Constant Diameter Cam (printed)', stl='117-constant-cam.stl',
                label='지름 일정 캠', icon='lego/print-117-constant-cam.svg',
                make=lambda: mesh_of(N.cam_at(C0, N.cam_plan().simplify(0.03)))),
    'roller': dict(dat='mm507-117-roller.dat', title='MM507 117 Roller (printed)', stl='117-roller.stl',
                   label='롤러(지름 12)', icon='lego/print-117-roller.svg', make=lambda: mesh_of(N.roller_at(C0, True))),
}

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워 뒤판으로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~7번이고, '
              '홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 앞에서 여섯째 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 뒤판이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='뒤판 아랫변 3번·9번과 윗변 3번·9번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, s, n, '-y') for s in ('아랫변', '윗변') for n in (3, 9)]),
    dict(text='9칸 빔(검정) 두 개를 세로로 세워 1번·7번 구멍(아래부터 센 번호)을 네 핀에 끼워요. 이 두 빔이 요크를 위아래로만 움직이게 잡는 안내 빔이에요.',
         add=[L.beam('beam9', (x, N.Y_YOKE, -32.0), (x, N.Y_YOKE, 32.0), hole='y') for x in N.GX]),
    dict(text='뒤판 왼변 5번·오른변 5번에 핀을 뒤에서 꽂고, 11칸 빔(자홍)을 뒤판 뒤에 가로로 대어 1번·11번 구멍을 끼워요. '
              '11칸 빔 6번(가운데) 구멍이 캠 축 자리예요. (그림은 뒤에서 본 모습)',
         add=[L.pin_at(F, s, 5, '+y') for s in ('왼변', '오른변')] + [L.beam('beam11', (-40.0, N.Y_B11, 0.0), (40.0, N.Y_B11, 0.0), hole='y')],
         view=BACKVIEW),
    dict(text='5×7 틀(검정)을 긴 변이 위아래로 가게 세워 두 안내 빔 사이에 끼워요. 이 틀이 위아래로 움직이는 요크예요. '
              '네 모서리 구멍(앞뒤로 뚫린 구멍)에 핀을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.frame(YK)] + [L.pin_at(YK, s, n, '-y') for s in ('왼변', '오른변') for n in (1, 7)]),
    dict(text='5칸 빔(자홍) 두 개를 요크 위·아래로 가로질러 대고 1번·5번 구멍을 모서리 핀에 끼워요. '
              '(요크 위·아래 변 가운데 구멍은 위아래로 뚫린 옆 구멍이라 롤러를 바로 달 수 없어요.)',
         add=[L.beam('beam5', (-16.0, N.Y_B5, z), (16.0, N.Y_B5, z), hole='y') for z in (ZT, ZB)]),
    dict(text='두 5칸 빔 가운데(3번) 구멍에 핀을 앞에서 꽂고, 롤러를 하나씩 끼워요.',
         add=[L.along('pin', (0.0, N.Y_B5 - TH / 2, z), '+y') for z in (ZT, ZB)]
             + [printed('roller'), printed('roller', shift=(0.0, 0.0, -N.D))],
         view=dict(zoom=1.3)),
    dict(text='7칸 축(노랑)에 부시(연회색)를 끼우고 11칸 빔 6번 구멍에 뒤에서 꽂아요. 축이 뒤판 안 빈칸을 지날 때 부시를 하나 더 끼워 11칸 빔에 붙여요. '
              '두 부시가 11칸 빔을 앞뒤에서 잡아 축이 빠지지 않아요. (그림은 뒤에서 본 모습)',
         add=[L.span('axle7', (0.0, N.AX7[0], 0.0), (0.0, N.AX7[1], 0.0))]
             + [L.along('bush', (0.0, sum(y) / 2, 0.0), '+y') for y in (N.Y_BUSH_RE, N.Y_BUSH_IN)],
         view=BACKVIEW),
    dict(text='앞으로 나온 축에 캠을 두 롤러 사이로 끼워요. 캠이 위·아래 롤러에 함께 닿아요.',
         add=[printed('cam')], view=dict(zoom=1.3)),
    dict(text='축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 손잡이를 돌리면 캠이 한쪽 롤러를 밀고 다른 쪽은 따라와서 요크가 오르내리고, '
              '가장 높은 곳과 낮은 곳에서는 잠깐 멈춰요.',
         add=[L.along('gear12', (0.0, sum(N.Y_G12) / 2, 0.0), '+y')]),
]

AFTER = [N.GUIDE['steps'][-1]]
