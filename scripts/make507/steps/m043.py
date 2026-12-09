# -*- coding: utf-8 -*-
"""043 엇각 기어 (2) — 그림으로 보는 조립 단계. 치수·자리는 items/n043.py 를 그대로 읽는다.

좌표: x 오른쪽, y 뒤, z 위. 7×11 틀을 긴 변이 아래로 가게 세움(y 0~8, 아랫변 1번 구멍 (0, 4, 0)).
75° 받침은 틀 앞면(y 0)에 윗변 5·7번(앞뒤로 뚫린 구멍) 핀으로 붙고, 두 축은 받침 앞 한 점(꼭짓점)에서 75° 로 만난다.
번호 좌표(x, 위, 앞) → 단계 좌표는 N.S3. 발: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀, 7칸 빔 둘."""
import ldraw as L
from ldraw import printed, mesh_of

import n043 as N

NO = 43
VIEW = dict(az=-32, el=30)
F = N.FRAME
TH, PS = N.pose()


def ring(nm):
    for n, key, a, t0, t1 in N.axis_rings():
        if n == nm:
            return L.along(key, N.S3(N.on_axis(a, (t0 + t1) / 2)), N.S3v(a))
    raise KeyError(nm)


def axle(key, a, t0, n):
    return L.span(key, N.S3(N.on_axis(a, t0)), N.S3(N.on_axis(a, t0 + n * N.STUD)))


PRINTS = {
    'blk': dict(dat='mm507-043-angle-block.dat', title='MM507 043 75deg Angle Block (printed)', stl='043-angle-block.stl',
                label='75° 받침(두 축 구멍 ±37.5°)', icon='lego/print-043-angle-block.svg', make=lambda: mesh_of(N.to_step(N.block_world()))),
    'g18': dict(dat='mm507-043-bevel-18.dat', title='MM507 043 Bevel Gear 18 (printed)', stl='043-bevel-18.stl',
                label='원뿔 기어 18이(큰 것, 피동)', icon='lego/print-043-bevel-18.svg', make=lambda: mesh_of(N.to_step(N.g1_world(PS)))),
    'g13': dict(dat='mm507-043-bevel-13.dat', title='MM507 043 Bevel Gear 13 (printed)', stl='043-bevel-13.stl',
                label='원뿔 기어 13이(작은 것, 구동)', icon='lego/print-043-bevel-13.svg', make=lambda: mesh_of(N.to_step(N.g2_world(TH)))),
}
MESH = [('g18', 'g13')]          # 두 원뿔 기어의 이가 맞물림(n043 의 입체 검사에서 겹친 부피 0)

STEPS = [
    dict(text='7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫려 있어요.',
         add=[L.frame(F)]),
    dict(text='아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. '
              '기어가 앞으로 나오므로 발도 앞쪽으로 길게 나와요.',
         add=[L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - sum(N.FOOT_PIN) / 2) for n in N.FOOT_N]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='윗변 5번·7번(앞뒤로 뚫린 구멍)에 핀(검정)을 앞에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '윗변', n, '-y') for n in (5, 7)]),
    dict(text='75° 받침을 넓은 면이 틀에 닿게 대고 두 핀에 끼워요. 받침의 기운 구멍 두 개는 틀 위로 올라와 있어요.',
         add=[printed('blk')]),
    dict(text='큰 기어 축(5칸, 연회색): 앞에서 반 부시(노랑) → 큰 기어(18이, 넓은 쪽이 뒤) → 부시(연회색) 2개 차례로 끼우고, '
              '받침 왼쪽 기운 구멍에 꽂아요(축 끝은 받침 속에서 멈춰요).',
         add=[axle('axle5', N.A1, N.T1F, 5), ring('큰 반 부시'), printed('g18'), ring('큰 부시 1'), ring('큰 부시 2')],
         view=dict(az=-32, el=30, zoom=1.4, dy=0.2)),
    dict(text='작은 기어 축(7칸, 노랑): 앞에서 반 부시 → 작은 기어(13이) → 부시 → 반 부시 차례로 끼우고, 받침 오른쪽 기운 구멍에 꽂으며 두 기어를 물려요.',
         add=[axle('axle7', N.A2, N.T2F, 7), ring('작은 앞 반 부시'), printed('g13'), ring('작은 부시'), ring('작은 뒤 반 부시')],
         view=dict(az=-32, el=30, zoom=1.4, dy=0.2)),
    dict(text='받침 뒤로 나온 작은 기어 축 끝에 12이 기어(검정)를 손잡이로 끼워요. 손잡이를 돌리면 작은 기어가 큰 기어를 13/18 빠르기로 돌려요. (그림은 뒤에서 본 모습)',
         add=[ring('손잡이 12이 기어')], view=dict(az=200, el=30, zoom=1.3, dy=0.2)),
]

AFTER = [N.GUIDE['steps'][-1]]
