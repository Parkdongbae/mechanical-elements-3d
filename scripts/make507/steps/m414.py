# -*- coding: utf-8 -*-
"""414 소용돌이 기어와 미끄럼 피니언 — 그림으로 보는 조립 단계. 치수·자리는 items/n414.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 세운 7×11 틀 y 0~8(구멍 축 y), 세로 11칸 빔 [−8, 0](x ±8), 7칸 빔 [−16, −8], 판 [−23, −16],
세로 12칸 축은 y −26.25 에서 판 앞을 위아래로 지난다. 그림 자세: 피니언이 홈 가운데쯤(N.A_SHOW)."""
import ldraw as L
from ldraw import printed, mesh_of

import n414 as N

NO = 414
VIEW = dict(az=30, el=24)
F = N.FRAME
ST = N.STUD
YP = N.YP
ZP = -N.r_of(N.A_SHOW)                  # 피니언 높이

def _plate_view():
    """보기용 판: 0.2 mm 층(삼각형 30만 개) 대신 바닥판 + 이 층 + 벽 층 + 허브 넷으로 쌓음(모양·자리는 같음)"""
    import math
    import common as CM
    from shapely.geometry import Point
    zl = N.zlevels()
    low = N.plate_slice(zl[2]).simplify(0.05)
    top = N.plate_slice(zl[-1]).simplify(0.05)
    hub = Point(0, 0).buffer(N.HUB_R, 64).difference(N.P.cross_hole())
    m = CM.layers([(N.base_plan(), 0, N.BASE), (low, N.BASE - 0.01, N.ZTIP), (top, N.ZTIP - 0.01, N.WALL_TOP),
                   (hub, N.WALL_TOP - 0.01, N.HUB_TOP)])
    m = m.rotate((0, 0, -math.degrees(N.A_SHOW)))
    return m.transform(CM.mat(N._TO_WORLD, (0.0, N.Y_PL, 0.0)))


PRINTS = {
    'plate': dict(dat='mm507-414-scroll-plate.dat', title='MM507 414 Scroll Plate (printed)', stl='414-scroll-plate.stl',
                  label='소용돌이 판 A(나선 홈 + 이)', icon='lego/print-414-scroll-plate.svg',
                  make=lambda: mesh_of(_plate_view())),
    'post': dict(dat='mm507-414-post.dat', title='MM507 414 Axle Post (printed)', stl='414-post.stl',
                 label='축 받침 기둥', icon='lego/print-414-post.svg', make=lambda: mesh_of(N.post_at(1))),
}

FOOT_X = [float(F.hole('아랫변', n)[0]) for n in N.FOOT_N]

MESH = [('pinion', 'plate'),            # 피니언이 판 홈 바닥의 이를 묾(n414 가 층별로 겹침 0 을 확인)
        ('axle12', 'post'),             # 12칸 축이 기둥의 눕힌 축 구멍(물방울 꼴)을 지남 — 출력 부품 구멍은 검사 도구가 모름
        ('pin3', 'post'),               # 3칸 핀 끝이 기둥 발의 핀 구멍에 들어감
        ('axle3', 'plate')]             # 3칸 축이 판의 십자 구멍에 꽂힘

STEPS = [
    dict(text='7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번, 왼변·오른변은 아래부터 1~11번이고, '
              '홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 3칸 핀(파랑)을 아래에서 꽂아 두 칸이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', key='pin3', depth=ST) for n in N.FOOT_N]),
    dict(text='3칸 빔(노랑) 두 개를 앞뒤로 눕혀 가운데 구멍을 두 핀에 끼우고, 그 밑에 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 핀 끝에 끼워 발로 써요. '
              '발이 앞으로 길게 나와 틀이 앞으로 넘어지지 않아요.',
         add=[L.beam('beam3_yellow', (x, N.SP_Y[0], N.SP_TOP - 4), (x, N.SP_Y[1], N.SP_TOP - 4), hole='z') for x in FOOT_X]
             + [L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_TOP - 4), (x, N.FOOT_Y[1], N.FOOT_TOP - 4), hole='z') for x in FOOT_X]),
    dict(text='틀 아랫변 3번·5번, 윗변 3번·5번(앞뒤로 뚫린 구멍)에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해요.',
         add=[L.pin_at(F, sd, n, '-y', key='pin3', depth=ST) for sd in ('아랫변', '윗변') for n in (3, 5)]),
    dict(text='11칸 빔(자홍) 두 개를 세로로 대고, 1번(아래)·11번(위) 구멍을 3칸 핀에 끼워요. 핀 끝이 빔 앞으로 한 칸 더 나와 있어요(나중에 기둥을 끼움).',
         add=[L.beam('beam11', (x, -4, -40), (x, -4, 40), hole='y') for x in N.VB_X]),
    dict(text='두 세로 빔의 6번(가운데) 구멍에 핀(검정)을 앞에서 꽂고, 7칸 빔(하늘색)을 가로로 대어 빔 3번·5번 구멍을 두 핀에 끼워요.',
         add=[L.along('pin', (x, -ST, 0), '+y') for x in N.VB_X]
             + [L.beam('beam7', (-24, -12, 0), (24, -12, 0), hole='y')]),
    dict(text='3칸 축(노랑)에 부시(연회색)를 끼우고, 틀 뒤 빈 곳에서 7칸 빔 4번(가운데) 구멍으로 앞으로 꽂아요. 부시는 두 세로 빔 사이에 들어가요. '
              '(그림은 뒤에서 본 모습)',
         add=[L.along('bush', (0, -4, 0), '+y'), L.span('axle3', (0, N.AX3[0], 0), (0, N.AX3[1], 0))],
         view=dict(az=210, el=24, zoom=1.6)),
    dict(text='소용돌이 판을 홈이 앞을 보게 들고, 앞으로 나온 3칸 축 끝에 십자 구멍을 끼워요. 축 끝이 판 허브 앞면과 맞아요.',
         add=[printed('plate')]),
    dict(text='받침 기둥 둘을 축 구멍이 위아래로 가게 들고, 발의 핀 구멍 둘을 세로 빔 위·아래 끝에서 앞으로 나온 3칸 핀에 끼워요.',
         add=[printed('post'), printed('post', shift=(0, 0, -2 * N.POST_Y))]),
    dict(text='12칸 축(빨강)을 아래 기둥 구멍 → 반 부시(노랑) → 12이 기어(검정, 피니언 B) → 위 기둥 구멍 순으로 꽂아요. 피니언을 판 아래쪽 홈에 넣어 이를 물려요.',
         add=[L.span('axle12', (0, YP, N.AX12[0]), (0, YP, N.AX12[1])), L.along('half_bush', (0, YP, sum(N.Z_HB) / 2), '+z'),
              L.tag(L.along('gear12', (0, YP, ZP), '+z'), 'pinion')]),
    dict(text='12칸 축 위 끝에 12이 기어(검정)를 손잡이로 끼워요. 손잡이를 돌리면 피니언이 판을 돌리면서 홈 벽에 밀려 축 위를 미끄러지고, '
              '바깥으로 갈수록 판이 느려지고 안으로 올수록 빨라져요.',
         add=[L.along('gear12', (0, YP, sum(N.Z_KNOB) / 2), '+z')]),
]

AFTER = [N.GUIDE['steps'][-1]]
