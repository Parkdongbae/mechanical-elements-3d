# -*- coding: utf-8 -*-
"""352 중국식 윈들러스(다른 배열) — 그림으로 보는 조립 단계. 치수·자리는 items/n352.py 를 그대로 읽어 쓴다.
좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 앞 받침 틀 [y −8, 0], 뒤 받침 틀 [y 40, 48], 아래 틀 구멍 z 0~112, 위 틀 z 120~232.
앞뒤로 뚫린 홀수 번 구멍만 쓴다: 통 받침 11칸 빔 핀 = 아래 틀 왼변·오른변 5번, 고정 도르래 축 = 위 틀 윗변 3·9번,
5칸 빔 핀 = 아래 틀 왼변·오른변 13·15번과 위 틀 1번, 아래 9칸 축 = 아래 틀 아랫변 1·11번. 그림 자세: 손잡이 2 바퀴(N.SHOW_K)."""
import ldraw as L
from ldraw import printed, mesh_of

import n352 as N

NO = 352
VIEW = dict(az=30, el=20)
FL, FU, BL, BU = N.FRAMES
STUD, GAP, TOP = N.STUD, N.GAP, N.TOP
AXX, AXZ = N.AX
YM = N.y_m_of(N.SHOW_K)
TOPV = dict(zoom=1.9, dx=0.0, dy=0.36)
LOWV = dict(zoom=1.9, dx=0.0, dy=-0.3)

PRINTS = {
    'drum': dict(dat='mm507-352-drum.dat', title='MM507 352 Twin Drum (printed)', stl='352-drum.stl',
                 label='굵은 통·가는 통(한 몸, 십자 구멍)', icon='lego/print-352-drum.svg', make=lambda: mesh_of(N.drum_at())),
    'pul_l': dict(dat='mm507-352-901-pulley-big-l.dat', title='MM507 352 901 Big Pulley L (printed)', stl='901-pulley-big.stl',
                  label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at('big', (N.XL, TOP)))),
    'pul_r': dict(dat='mm507-352-901-pulley-big-r.dat', title='MM507 352 901 Big Pulley R (printed)', stl='901-pulley-big.stl',
                  label='901 큰 도르래', icon='lego/print-901-pulley-big.svg', make=lambda: mesh_of(N.pulley_at('big', (N.XR, TOP)))),
    'pul_s': dict(dat='mm507-352-901-pulley-small.dat', title='MM507 352 901 Small Pulley (printed)', stl='901-pulley-small.stl',
                  label='901 작은 도르래', icon='lego/print-901-pulley-small.svg', make=lambda: mesh_of(N.pulley_at('small', (N.XM, YM)))),
}


def _on(key, x, z, y0, y1):
    return L.along(key, (x, (y0 + y1) / 2, z), '+y')


def _ax(key, x, z, y0, y1):
    return L.span(key, (x, y0, z), (x, y1, z))


def _links(y, out):
    F0, F1 = (FL, FU) if y < 0 else (BL, BU)
    pins = [L.pin_at(F0, s, n, out) for s in ('왼변', '오른변') for n in (13, 15)] + [L.pin_at(F1, s, 1, out) for s in ('왼변', '오른변')]
    return pins + [L.beam('beam5', (x, y, 96.0), (x, y, 128.0), hole='y') for x in (0.0, 80.0)]


def _base(y, out):
    F0 = FL if y < 0 else BL
    return [L.pin_at(F0, s, 5, out) for s in ('왼변', '오른변')] + [L.beam('beam11', (0.0, y, AXZ), (80.0, y, AXZ), hole='y')]


def _top(x, pul):
    sp = [_on('half_bush', x, TOP, N.AX8_Y[0], N.AX8_Y[0] + 4), _on('bush', x, TOP, 0.0, 8.0), printed(pul),
          _on('bush', x, TOP, GAP - 8, GAP), _on('half_bush', x, TOP, N.AX8_Y[1] - 4, N.AX8_Y[1])]
    return [_ax('axle8', x, TOP, *N.AX8_Y)] + sp


STEPS = [
    dict(text='11×15 틀(하늘색) 두 개를 긴 변이 세로가 되게 세워 위아래로 맞대요(앞 받침). 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. '
              '홀수 번은 앞뒤로 뚫린 구멍, 짝수 번은 옆으로 뚫린 구멍이에요.',
         add=[L.frame(FL), L.frame(FU)]),
    dict(text='아래 틀 왼변·오른변 13번·15번과 위 틀 왼변·오른변 1번(앞뒤로 뚫린 구멍)에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 하고, '
              '5칸 빔(자홍) 두 개를 세로로 대어 두 틀을 이어요(빔 한 개에 핀 3개).',
         add=_links(N.OUT_Y[0], '-y')),
    dict(text='같은 받침을 하나 더 만들어 40 mm(5칸) 뒤에 마주 세워요. 5칸 빔은 뒤 받침의 뒷면에 달아요.',
         add=[L.frame(BL), L.frame(BU)] + _links(N.OUT_Y[1], '+y')),
    dict(text='두 받침의 아래 틀 아랫변 1번·11번에 9칸 축(연회색)을 앞에서 꽂아 잇고, 앞뒤 바깥에 부시(연회색)를 끼워 빠지지 않게 해요.',
         add=[_ax('axle9', x, 0.0, *N.AX9_Y) for x in (0.0, 80.0)] + [_on('bush', x, 0.0, y, y + 8) for x in (0.0, 80.0) for y in (-16.0, GAP + 8)]),
    dict(text='통 받침: 앞 아래 틀 왼변·오른변 5번(앞뒤로 뚫린 구멍)에 핀을 뒤에서 꽂고 11칸 빔(자홍)을 가로로 대어 1번·11번 구멍을 끼워요. 뒤 받침도 뒷면에 똑같이 달아요.',
         add=_base(N.OUT_Y[0], '-y') + _base(N.OUT_Y[1], '+y'), view=LOWV),
    dict(text='11칸 축(노랑)을 앞에서 앞 11칸 빔 6번 구멍에 꽂으면서 두 받침 사이에서 부시 2 → 출력한 통(굵은 쪽이 앞) → 부시 2 차례로 꿰고, 뒤 11칸 빔 6번 구멍으로 내보내요.',
         add=[_ax('axle11', AXX, AXZ, *N.AX11_Y), printed('drum')] + [_on('bush', AXX, AXZ, a, b) for a, b in N.DRUM_SP], view=LOWV),
    dict(text='통 축 앞에 2칸 빔(하늘색, 손잡이 팔)의 십자 구멍을 끼워 아래로 늘어뜨리고 반 부시(노랑)로 막아요. 뒤 끝에도 반 부시를 끼워요. 2칸 빔 둥근 구멍에 3칸 핀(파랑)을 꽂아 두 칸이 앞으로 나오게 해요(손잡이).',
         add=[L.beam('beam2', (AXX, N.ARM_Y, AXZ), (AXX, N.ARM_Y, AXZ - STUD), hole='y'),
              _on('half_bush', AXX, AXZ, N.AX11_Y[0], N.AX11_Y[0] + 4), _on('half_bush', AXX, AXZ, N.AX11_Y[1] - 4, N.AX11_Y[1]),
              L.span('pin3', (AXX, -40.0, AXZ - STUD), (AXX, -16.0, AXZ - STUD))], view=LOWV),
    dict(text='윗 들보: 15칸 빔(검정) 두 개를 두 위 틀 사이 윗변 높이에 앞뒤로 넣어요(빔 3번 = 틀 윗변 1번, 두 빔 사이는 도르래 한 칸). 축을 꽂을 때까지 손으로 잡아요.',
         add=[L.beam('beam15', (N.BEAM_X0, y, TOP), (N.BEAM_X0 + 14 * STUD, y, TOP), hole='y') for y in N.TOP_BEAM_Y], view=TOPV),
    dict(text='틀 윗변 3번과 들보 5번 구멍에 8칸 축(검정)을 앞에서 반 부시(노랑) → 앞 틀 → 부시 → 앞 들보 → 901 큰 도르래 → 뒤 들보 → 부시 → 뒤 틀 → 반 부시 차례로 꽂아요.',
         add=_top(N.XL, 'pul_l'), view=TOPV),
    dict(text='오른쪽도 빔 11번 구멍과 틀 윗변 9번에 같은 차례로 8칸 축과 901 큰 도르래를 꽂아요.',
         add=_top(N.XR, 'pul_r'), view=TOPV),
    dict(text='움직도르래: 3칸 빔(노랑) 두 개 사이 1번 구멍에 901 작은 도르래를 3칸 축(노랑)으로, 3번 구멍에 3칸 축(추 거는 축)을 끼워요.',
         add=[printed('pul_s'), _ax('axle3', N.XM, YM, N.ZP - 12, N.ZP + 12), _ax('axle3', N.XM, YM - N.HOOK, N.ZP - 12, N.ZP + 12)] +
             [L.beam('beam3_yellow', (N.XM, y, YM), (N.XM, y, YM - 2 * STUD), hole='y') for y in N.TOP_BEAM_Y]),
]
STEPS[-1]['add'].append(L.string(N.rope3d(), thick=1.0, color='갈색'))
STEPS[-1]['text'] += (' 줄 한 끝을 굵은 통 앞 테 홈에 매듭으로 걸고 감아 왼쪽 고정 도르래 바깥으로 올려 넘기고, 움직도르래 밑을 지나 오른쪽 고정 도르래 위를 넘겨 가는 통 뒤 테 홈까지 내려 감아요(그림의 갈색 줄). '
                      '추 거는 축에 50 g 추를 걸고(추는 그리지 않음) 손잡이를 시계 방향으로 돌리면 굵은 통이 감고 가는 통이 풀어 움직도르래가 올라가요.')

AFTER = [N.GUIDE['steps'][-1]]
