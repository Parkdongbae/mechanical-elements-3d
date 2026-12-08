# 084 엔진 조속기용 이중 랙 틀 — 창 안쪽 위·아래에 마주 보는 톱니(랙)가 있는 틀 가운데에서 손가락 캠이 계속 돈다.
# 틀이 가운데에 있으면 손가락이 어느 랙에도 닿지 않고, 틀을 내리면 위 랙이 물려 왼쪽으로, 올리면 아래 랙이 물려 오른쪽으로
# 손가락 한 바퀴에 이 한 칸씩 움직인다.
# 설계표: docs/mm507-sheets/084.md (한 손가락 캠, 톱니는 미는 쪽이 곧은 꼴, 아래 랙 = 위 랙을 180° 돌린 것)
# 책의 막대 A(조속기) 대신, 틀을 거는 핀 두 개를 위·가운데·아래 구멍 중 하나에 옮겨 꽂아 틀 높이를 정한다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 84
NAME = "엔진 조속기용 이중 랙 틀"

STEP = STUD              # 틀 높이를 바꾸는 한 칸 8
HUB_R = 6.0              # 손가락 캠 허브
FT_R, FT_C = 3.0, 10.0   # 손가락 끝 둥근 반지름, 끝 중심 반지름 → 닿는 반지름 13
REACH = FT_C + FT_R
TIPY = 16.0              # 가운데일 때 랙 이끝 높이(손가락과 틈 3)
TH_H = 7.0               # 이 높이
PITCH = 14.0             # 이 간격 = 한 바퀴에 움직이는 거리
BASE = 9.0               # 이 밑변(나머지 5 는 평평한 뿌리)
WX = 44.0                # 창 반폭
TRAVEL = 2 * PITCH       # 틀이 가운데에서 좌우로 갈 수 있는 거리 28
PIN_Y = 4 * STUD         # 거는 핀: 틀 로컬 (−24, +32)·(+24, −32)
PIN_X = 3 * STUD
SLOT_H = 5.2             # 핀 4.8 + 틈 0.4
SLOT_HL = TRAVEL + 2.6   # 슬롯 반길이
OUT_X = PIN_X + SLOT_HL + SLOT_H / 2 + 2.5   # 틀 바깥 반폭 59.7
OUT_Y = PIN_Y + SLOT_H / 2 + 2.5  # 틀 바깥 반높이 37.1
ROOT = TIPY + TH_H


def teeth_top():
    """위 랙 이(로컬, 틀 가운데 원점): 곧은 면이 오른쪽(+x 를 봄), 비탈이 왼쪽"""
    out = []
    k0 = int(math.floor(-WX / PITCH)) - 1
    for k in range(k0, -k0 + 2):
        f = k * PITCH + 3.0
        tri = Polygon([(f - BASE, ROOT + 0.5), (f, TIPY), (f, ROOT + 0.5)])
        out.append(tri)
    return unary_union(out).intersection(box(-WX, TIPY - 1, WX, ROOT + 1))


@lru_cache(None)
def frame_body():
    return frame_shell().union(teeth_top()).union(rot(teeth_top(), 180))


@lru_cache(None)
def frame_shell():
    """이 없는 틀(바깥 테 − 창 − 긴 구멍)"""
    outer = box(-OUT_X, -OUT_Y, OUT_X, OUT_Y).buffer(2.0, 16).buffer(-2.0, 16)
    win = box(-WX, -ROOT, WX, ROOT)
    slots = unary_union([
        box(-PIN_X - SLOT_HL, PIN_Y - SLOT_H / 2, -PIN_X + SLOT_HL, PIN_Y + SLOT_H / 2).buffer(0.0),
        box(PIN_X - SLOT_HL, -PIN_Y - SLOT_H / 2, PIN_X + SLOT_HL, -PIN_Y + SLOT_H / 2),
    ])
    rr = unary_union([Point(-PIN_X - SLOT_HL, PIN_Y).buffer(SLOT_H / 2, 24), Point(-PIN_X + SLOT_HL, PIN_Y).buffer(SLOT_H / 2, 24),
                      Point(PIN_X - SLOT_HL, -PIN_Y).buffer(SLOT_H / 2, 24), Point(PIN_X + SLOT_HL, -PIN_Y).buffer(SLOT_H / 2, 24)])
    return outer.difference(win).difference(slots).difference(rr)


def frame_plan():
    return frame_body()


@lru_cache(None)
def finger_body():
    return unary_union([Point(0, 0).buffer(HUB_R, 64), box(0, -FT_R, FT_C, FT_R), Point(FT_C, 0).buffer(FT_R, 48)])


def finger_plan():
    return finger_body().difference(P.cross_hole())


PARTS = [
    dict(file="084-double-rack-frame.stl", label="이중 랙 틀", count=1, make=lambda: CM.layers([(frame_plan(), 0, T)]), probe=[(-PIN_X, PIN_Y), (PIN_X, -PIN_Y), (0, 0)]),
    dict(file="084-finger-cam.stl", label="손가락 캠", count=1, make=lambda: CM.layers([(finger_plan(), 0, T)]), probe=None),
]

MODES = [("내림", -STEP, "위 랙이 물려 왼쪽으로", 9, 1), ("가운데", 0.0, "어느 랙에도 닿지 않음", 10, 2), ("올림", STEP, "아래 랙이 물려 오른쪽으로", 11, 3)]

GUIDE = dict(
    principle="손가락 캠은 늘 같은 쪽으로 돌아요. 틀이 가운데 있으면 손가락이 위·아래 랙 어디에도 닿지 않아요. 틀을 내리면 위 랙의 이가 손가락 길에 들어와 한 바퀴에 이 한 칸씩 왼쪽으로, 틀을 올리면 아래 랙이 들어와 오른쪽으로 밀려요. 조속기는 엔진이 빠르면 틀을 올리고 느리면 내려서 밸브를 조금씩 열고 닫아요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam7", 1, "축 받침"), ("pin", 2), ("pin3", 2, "틀 거는 핀"), ("axle5", 1), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 세로로 세워 뒤판으로 써요. 왼변 구멍을 아래부터 1~11번, 오른변 구멍도 아래부터 1~11번이라고 해요.",
        "7칸 빔(하늘색)을 뒤판 앞에 가로로 대고, 1번·7번 구멍을 왼변·오른변 6번 구멍(가운데)에 핀(검정)으로 달아요. 7칸 빔 4번 구멍이 손가락 캠 축이에요.",
        "5칸 축(연회색)을 뒤에서 부시(뒤판 빈칸 속) → 7칸 빔 4번 순으로 꽂아요. 3칸 핀(파랑) 두 개를 왼변 10번, 오른변 2번 구멍에 뒤에서 꽂아 앞으로 두 칸 나오게 해요(가운데 자리).",
        "이중 랙 틀의 위 긴 구멍을 왼쪽 핀에, 아래 긴 구멍을 오른쪽 핀에 걸어요. 손가락 캠을 축에 끼워 창 가운데에 두고, 앞에 부시와 12이 기어 손잡이를 끼워요.",
        "손잡이를 앞에서 볼 때 반시계로 돌려요. 가운데 자리에서는 틀이 가만히 있어요. 두 핀을 왼변 9번·오른변 1번으로 옮기면(내림) 틀이 왼쪽으로, 11번·3번으로 옮기면(올림) 오른쪽으로 한 바퀴에 한 칸씩 가요.",
    ],
    ask=["손가락 캠이 한 바퀴 돌 때 틀은 얼마나 움직이나요? 이 간격(14 mm)과 같을까요?",
         "손잡이를 거꾸로(시계 방향) 돌리면 어떻게 될까요? 이의 곧은 면과 비탈진 면을 보고 생각해 봐요."],
    note="틀과 손가락 캠 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 틀은 119 mm 로 길어서 프린터 판 가운데에 놓아요.",
    common=[],
    simplify=["책의 막대 A 는 조속기에 이어져 틀을 계속 올리고 내려요. 여기서는 틀을 거는 핀 두 개를 위·가운데·아래 구멍으로 옮겨 꽂아 높이를 바꿔요.",
              "책 그림의 좌우 안내 블록 대신, 틀의 긴 구멍이 핀 위를 미끄러져 왼쪽·오른쪽으로만 움직여요.",
              "책 그림의 틀 뒤 큰 바퀴(캠 축을 돌리는 것) 대신 12이 기어 손잡이로 돌려요. 틀이 끝(좌우 두 칸)에 닿으면 핀을 반대쪽으로 옮겨 되돌려요."],
)


def _frame_at(x, h):
    return mv(frame_body(), x, h)


def _over(fing, x, h):
    fr = _frame_at(x, h)
    try:
        return fing.intersection(fr).area
    except Exception:
        return fing.buffer(0).intersection(fr.buffer(0)).area


@lru_cache(None)
def simulate(h, x0, turns=2.0, step=1.0):
    """손가락을 반시계로 step 씩 돌리고, 틀과 겹치면 틀을 가로로(겹침이 풀리는 쪽으로) 조금씩 민다. [(ψ, 틀 x)], 걸림 여부"""
    x, psi, log, jam = x0, 0.0, [], False
    sgn = -1.0 if h < 0 else 1.0
    while psi <= 360.0 * turns + 1e-9:
        fg = rot(finger_body(), psi)
        if _over(fg, x, h) > 1e-6:
            lo, hi, m = 0.0, None, 0.0
            while m < 3.0:
                m += 0.05
                if _over(fg, x + sgn * m, h) <= 1e-6:
                    hi = m
                    break
                lo = m
            if hi is None:
                jam, hi = True, 0.0
            else:
                for _ in range(12):
                    mm = (lo + hi) / 2
                    if _over(fg, x + sgn * mm, h) > 1e-6:
                        lo = mm
                    else:
                        hi = mm
            x += sgn * hi
        log.append((psi, x))
        psi += step
    return tuple(log), jam


def _scene(f, x, h, psi, title):
    fr, bot, left, right, top = frame(7, 11, -24, -40)
    f.lego(fr, "frame7x11", 0.4, 0.9, dash="4 2")
    hole_numbers(f, left, dx=-7.0, dy=-1.2)
    hole_numbers(f, right, dx=7.0, dy=-1.2)
    g, _ = beam(7, -24, 0)
    f.lego(g, "beam7", 0.5, 0.9, dash="4 2")
    f.printed(_frame_at(x, h), 0.9)
    f.pin(-PIN_X, PIN_Y + h, "pin3")
    f.pin(PIN_X, -PIN_Y + h, "pin3")
    f.lego(Point(0, 0).buffer(3.75, 32), "bush", 1.0, 0.6)
    f.printed(rot(finger_plan(), psi), 1.0, "hp2")
    f.axle(0, 0, psi, key="axle5")
    f.arc_arrow(0, 0, 17, 60, 130)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 52, title, "t", px=True)


def draw():
    out = []
    f = Fig(820, 470)
    f.text(20, 32, "084 이중 랙 틀 + 손가락 캠 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(250, 215, 3.2)
    f.printed(frame_plan())
    f.dimension(-OUT_X, -OUT_Y - 5, OUT_X, -OUT_Y - 5, f"{2 * OUT_X:.0f}", (0, 15))
    f.dimension(OUT_X + 4, -OUT_Y, OUT_X + 4, OUT_Y, f"{2 * OUT_Y:.0f}", (14, 4))
    f.label(-PIN_X + 20, PIN_Y + SLOT_H / 2, OUT_X + 8, 44, "핀을 거는 긴 구멍(위)", "start")
    f.label(PIN_X + 20, -PIN_Y + SLOT_H / 2, OUT_X + 8, -28, "긴 구멍(아래)", "start")
    f.label(3.0, TIPY, 14, 26, "위 랙: 곧은 면이 오른쪽", "start")
    f.label(-3.0, -TIPY, -14, -26, "아래 랙: 곧은 면이 왼쪽", "end")
    f.dimension(3.0, TIPY - 2.5, 3.0 + PITCH, TIPY - 2.5, f"이 간격 {PITCH:.0f}", (0, 13))
    f.at(680, 200, 5.0)
    f.printed(finger_plan())
    cross_mark(f, 0, 0)
    f.path(Point(0, 0).buffer(REACH, 96), "none", C["dim"], 0.8, dash="3 3")
    f.dimension(0, -REACH - 3, REACH, -REACH - 3, f"닿는 반지름 {REACH:.0f}", (0, 15))
    f.text(0, REACH + 5, "손가락 캠", "s")
    notes(f, 385, [f"랙 이: 높이 {TH_H:.0f}, 간격 {PITCH:.0f}. 가운데 자리에서 이끝은 축에서 {TIPY:.0f} → 손가락(닿는 반지름 {REACH:.0f})과 틈 {TIPY - REACH:.0f}.",
                   f"틀을 한 칸(8 mm) 내리면 위 랙 이끝이 {TIPY - STEP:.0f} 까지 내려와 손가락이 {REACH - (TIPY - STEP):.0f} mm 깊이로 물린다.",
                   "긴 구멍은 높이 5.2(핀 4.8), 길이는 좌우로 두 칸(28 mm)씩 움직일 만큼. 뽑기: 그대로 눕혀서, 지지대 없음."], x=20)
    out.append(f.save("084-parts.svg", "084 이중 랙 틀 부품 그림"))

    log, _ = simulate(-STEP, PITCH)
    push = min((r for r in log if 360 <= r[0] < 720 and 80 <= r[0] % 360 <= 110), key=lambda r: abs(r[0] % 360 - 95))
    f = Fig(840, 720)
    f.text(20, 32, "084 조립 — 앞에서 본 모습(뒤판·축 받침 빔은 흐리게)", "h", "start", px=True)
    f.at(215, 245, 2.6)
    _scene(f, push[1], -STEP, push[0] % 360, "내림: 위 랙이 물려 왼쪽으로")
    f.at(620, 245, 2.6)
    _scene(f, 0.0, 0.0, 95.0, "가운데: 닿지 않음")
    f.label(-PIN_X, PIN_Y, -40, 64, "3칸 핀(왼변 10번)", "middle")
    f.label(PIN_X, -PIN_Y, 44, -62, "3칸 핀(오른변 2번)", "middle")
    rows = ["핀 자리(왼변 · 오른변 구멍 번호):"] + [f"  {nm}: 왼변 {a}번 · 오른변 {b}번 → {what}" for nm, _, what, a, b in MODES]
    y = notes(f, 410, rows + [
        "층(뒤 → 앞): 7×11 뒤판(뒤 빈칸에 부시) → 7칸 빔(왼변·오른변 6번에 핀) → 이중 랙 틀·손가락 캠 → 부시 → 12이 기어 손잡이.",
        "손가락 캠 축: 5칸 축, 7칸 빔 4번 구멍. 손잡이는 반시계로만 돌려요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "이중 랙 틀", "1개", frame_plan()), ("print", "손가락 캠", "1개", finger_plan())])
    out.append(f.save("084-assembly.svg", "084 이중 랙 틀 조립 그림"))
    return out


def check():
    dn, jd = simulate(-STEP, PITCH, 3.0)
    up, ju = simulate(STEP, -PITCH, 3.0)

    def at(log, p):
        return min(log, key=lambda r: abs(r[0] - p))[1]

    # 첫 바퀴는 처음 자리에 따라 덜 갈 수 있다(처음 물리는 이가 손가락 길의 어디에 있느냐) → 둘째·셋째 바퀴를 본다
    d0 = at(dn, 360) - at(dn, 0)
    d1, d2 = at(dn, 720) - at(dn, 360), at(dn, 1080) - at(dn, 720)
    u1, u2 = at(up, 720) - at(up, 360), at(up, 1080) - at(up, 720)
    gmin = 9e9
    for d in range(0, 360, 2):
        gmin = min(gmin, rot(finger_body(), d).distance(_frame_at(0.0, 0.0)))
    # 움직이는 동안 틀 끝이 핀에 닿지 않음(슬롯 안)
    xs = [r[1] for r in dn] + [r[1] for r in up]
    slot_ok = max(abs(v) for v in xs) <= TRAVEL + 1e-6
    # 창 옆벽 ~ 손가락(틀이 끝까지 갔을 때)
    side = WX - TRAVEL - REACH
    fb = frame_body()
    w_fin = finger_body().exterior.distance(P.cross_hole())
    thin = thin_area(frame_shell())
    # 밀리는 각(손가락이 이를 미는 동안)
    mv_ang = [r[0] % 360 for i, r in enumerate(dn) if i and 360 <= r[0] < 720 and r[1] != dn[i - 1][1]]
    return [
        ("내림: 한 바퀴에 왼쪽으로 한 칸(14)", abs(d1 + PITCH) < 0.3 and abs(d2 + PITCH) < 0.3, f"둘째 {d1:.2f}, 셋째 {d2:.2f} mm (첫 바퀴 {d0:.2f})"),
        ("올림: 한 바퀴에 오른쪽으로 한 칸(14)", abs(u1 - PITCH) < 0.3 and abs(u2 - PITCH) < 0.3, f"{u1:.2f}, {u2:.2f} mm"),
        ("미는 동안 걸림 없음", not jd and not ju, "걸림 없음" if not (jd or ju) else "걸림"),
        ("가운데: 손가락이 어느 랙에도 닿지 않음", gmin >= 2.0, f"가장 가까운 거리 {gmin:.2f} mm"),
        ("미는 구간(손가락 각)", len(mv_ang) > 0, f"{min(mv_ang):.0f}°~{max(mv_ang):.0f}° (위쪽을 지날 때)" if mv_ang else "없음"),
        ("틀이 긴 구멍 안에서만 움직임(두 칸)", slot_ok, f"틀 x {min(xs):.1f}~{max(xs):.1f} mm"),
        ("틀 끝까지 가도 창 옆벽 ~ 손가락", side >= 1.0, f"{side:.1f} mm"),
        ("살 두께: 손가락 캠 십자 구멍 둘레", w_fin >= 2.0, f"{w_fin:.2f} mm"),
        ("살 두께: 틀(이 빼고, 긴 구멍 둘레 등)", thin < 0.5, f"2 mm 보다 얇은 곳 {thin:.2f} mm²"),
        ("손가락 폭", 2 * FT_R >= 2.0, f"{2 * FT_R:.0f} mm"),
    ]
