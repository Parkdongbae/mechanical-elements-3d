# -*- coding: utf-8 -*-
"""123 크랭크 대용 이중 랙 — 그림으로 보는 조립 단계(모델: 부품 자리와 단계).
치수·자리는 items/n123.py 를 그대로 읽어 쓴다(x 오른쪽, y 뒤(앞 = −y), z 위, 가운데 축 = (0, ·, 0)).

설계(n123): 세운 11×15 틀(y 0~8) 왼변·오른변 13번에 11칸 빔(y −8~0)을 핀으로. 틀 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에
핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕혀 발로. 빔 2번 = 왼쪽 축(8칸, 뒤에 큰 바퀴), 6번 = 가운데 축(6칸, 2칸 빔으로 붙듦), 10번 = 오른쪽 축(6칸).
층(뒤 → 앞): 평기어·가운데 기어 → 반 부시·걸림쇠·멈춤쇠 → 부채꼴·랙(안내 블록) → 부시. 그림은 부채꼴이 N.PSI_FIG 돈 자세."""
import ldraw as L
from ldraw import printed, mesh_of

import n123 as N

NO = 123
VIEW = dict(az=28, el=20)
BACK = dict(az=208, el=20)

F = N.FRAME
XL, XR = N.CL[0], N.CR[0]
DX = XR - XL


def m(a):
    return sum(a) / 2


def _edge_y(a, b):
    """앞뒤로 놓인 판 모양 출력 부품: 앞뒤 면(y 가 같은) 모서리만 선으로"""
    return abs(a[1] - b[1]) < 1e-3


PRINTS = {
    'rack': dict(dat='mm507-123-double-rack.dat', title='MM507 123 Double Rack (printed)', stl='123-double-rack.stl',
                 label='이중 랙(멈춤쇠 2개)', icon='lego/print-123-double-rack.svg', make=lambda: mesh_of(N.rack_at()), edge=_edge_y),
    'sector': dict(dat='mm507-123-sector.dat', title='MM507 123 Toothed Sector 12T (printed)', stl='123-sector.stl',
                   label='이 부채꼴(이 12개)', icon='lego/print-123-sector.svg', make=lambda: mesh_of(N.sector_at('왼')), edge=_edge_y),
    'spur': dict(dat='mm507-123-spur.dat', title='MM507 123 Spur Gear 20T (printed)', stl='123-spur.stl',
                 label='평기어 20이', icon='lego/print-123-spur.svg', make=lambda: mesh_of(N.spur_at('왼')), edge=_edge_y),
    'centre': dict(dat='mm507-123-centre-gear.dat', title='MM507 123 Centre Gear 20T with Catch (printed)', stl='123-centre-gear.stl',
                   label='가운데 기어 20이 + 걸림쇠', icon='lego/print-123-centre-gear.svg', make=lambda: mesh_of(N.centre_at()), edge=_edge_y),
    'block': dict(dat='mm507-123-guide-block.dat', title='MM507 123 Guide Block (printed)', stl='123-guide-block.stl',
                  label='안내 블록', icon='lego/print-123-guide-block.svg', make=lambda: mesh_of(N.block_at()), edge=_edge_y),
}


def _on(key, x, ys):
    return L.along(key, (x, m(ys), 0), '+y')


STEPS = [
    dict(text='11×15 틀(하늘색)을 세로로 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~15번이에요. '
              '아랫변 2번·10번은 위아래로 뚫린 옆 구멍이에요. 여기에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 해요.',
         add=[L.frame(F)] + [L.pin_at(F, '아랫변', n, '-z', depth=F.hole('아랫변', n)[2] - m(N.FOOT_PIN)) for n in N.FOOT_N]),
    dict(text='7칸 빔(하늘색) 두 개를 앞뒤로 눕혀, 가운데 4번 구멍을 아래로 나온 두 핀에 끼워 발로 써요. 이제 틀이 넘어지지 않아요.',
         add=[L.beam('beam7', (x, N.FOOT_Y[0], N.FOOT_Z), (x, N.FOOT_Y[1], N.FOOT_Z), hole='z') for x in N.FOOT_X]),
    dict(text='틀 왼변 13번·오른변 13번 구멍(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요.',
         add=[L.pin_at(F, '왼변', 13, '-y'), L.pin_at(F, '오른변', 13, '-y')]),
    dict(text='11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 두 핀에 끼워요. 빔 구멍은 왼쪽부터 1~11번이에요.',
         add=[L.beam('beam11', (-40, m(N.Y_BEAM), 0), (40, m(N.Y_BEAM), 0), hole='y')]),
    dict(text='2칸 빔(하늘색)을 틀 안쪽 빔 뒤에 대고, 둥근 구멍에 핀(검정)을 뒤에서 꽂아 11칸 빔 7번 구멍에 달아요. '
              '6칸 축(빨강)을 앞에서 빔 6번 구멍 → 2칸 빔의 십자 구멍까지 꽂아요. 축은 돌지 않아요(가운데 축). (그림은 뒤에서 본 모습)',
         add=[L.beam('beam2', (0, m(N.Y_FR), 0), (N.PIN2[0], m(N.Y_FR), 0), hole='y'), L.along('pin', (N.PIN2[0], 0, 0), '+y'),
              L.span('axle6', (0, N.AX_C[0], 0), (0, N.AX_C[1], 0))], view=BACK),
    dict(text='가운데 축에 가운데 기어(걸림쇠가 앞)를 끼워 빔 앞에 붙여요. 가운데 기어는 둥근 구멍이라 축 위에서 헛돌아요.',
         add=[printed('centre')]),
    dict(text='왼쪽 축: 8칸 축(검정)에 뒤에서 큰 바퀴를 끼우고, 빔 2번 구멍 → 평기어 → 반 부시(노랑) 차례로 앞으로 꿰어요. 평기어가 가운데 기어에 물려요.',
         add=[_on('wheel_big', XL, N.Y_WHEEL), L.span('axle8', (XL, N.AX_L[0], 0), (XL, N.AX_L[1], 0)), printed('spur'),
              _on('half_bush', XL, N.Y_HB)], mesh=[('spur', 'centre')]),
    dict(text='오른쪽 축: 6칸 축(빨강)에 부시(연회색)를 끼워 틀 안쪽(빔 뒤)에서 빔 10번 구멍에 꽂아 앞으로 나오게 해요. (그림은 뒤에서 본 모습)',
         add=[_on('bush', XR, N.Y_BUSH_R), L.span('axle6', (XR, N.AX_R[0], 0), (XR, N.AX_R[1], 0))], view=BACK),
    dict(text='앞으로 나온 오른쪽 축에 평기어 → 반 부시(노랑) 차례로 끼워요. 평기어가 가운데 기어에 물려요.',
         add=[printed('spur', shift=(DX, 0, 0)), _on('half_bush', XR, N.Y_HB)], mesh=[('spur', 'centre')]),
    dict(text='이중 랙(멈춤쇠가 뒤, 손잡이 구멍이 위)을 가운데 축 앞에 대고, 안내 블록(넓은 판이 앞)을 랙의 긴 홈에 끼워 가운데 축에 꽂은 뒤 부시(연회색)로 막아요.',
         add=[printed('rack'), printed('block'), _on('bush', 0.0, N.Y_BUSH_C)]),
    dict(text='두 이 부채꼴의 이 난 쪽을 같은 쪽으로 맞춰 왼쪽·오른쪽 축 앞 끝에 끼우고 부시(연회색)로 막아요. 왼쪽 부채꼴이 랙 왼쪽 이와 물려요. '
              '랙을 아래로 밀면 왼쪽 부채꼴, 위로 당기면 오른쪽 부채꼴이 물려 두 부채꼴은 늘 시계로, 가운데 기어는 반시계로만 돌아요.',
         add=[printed('sector'), printed('sector', shift=(DX, 0, 0)), _on('bush', XL, N.Y_BUSH_F), _on('bush', XR, N.Y_BUSH_F)],
         mesh=[('sector', 'rack')]),
]
MESH = [('spur', 'centre'), ('sector', 'rack')]

AFTER = [N.GUIDE['steps'][-1]]
