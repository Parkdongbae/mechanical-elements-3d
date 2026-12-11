# 뒤판·시험 조각에 새기는 한 획 글자(A~U, 0~9). 글자 칸 x 0~4, y 0~6(위 +).
# 획 모양: GLM-5.3-flash 가 만들고 Opus 가 검토(숫자 1·4 고침). text_shape() 는 Opus 작성.
from shapely import affinity
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

LETTERS = {
    # A: two slanted legs meeting at apex, crossbar at y=2.5
    'A': [
        [(0.0, 0.0), (2.0, 6.0)],
        [(2.0, 6.0), (4.0, 0.0)],
        [(0.83, 2.5), (3.17, 2.5)],
    ],
    # B: stem + two chamfered bowls, lower bowl slightly wider
    'B': [
        [(0.0, 0.0), (0.0, 6.0)],
        [(0.0, 6.0), (3.0, 6.0), (4.0, 4.5), (3.0, 3.0), (0.0, 3.0)],
        [(0.0, 3.0), (3.2, 3.0), (4.0, 2.0), (3.2, 0.0), (0.0, 0.0)],
    ],
    # C: chamfered open curve with terminals at right
    'C': [
        [(3.75, 5.5), (3.0, 6.0), (1.0, 6.0), (0.0, 5.0), (0.0, 1.0),
         (1.0, 0.0), (3.0, 0.0), (3.75, 0.5)],
    ],
    # D: stem + chamfered right bowl closed back to stem base
    'D': [
        [(0.0, 0.0), (0.0, 6.0)],
        [(0.0, 6.0), (3.0, 6.0), (4.0, 4.5), (4.0, 1.5), (3.0, 0.0), (0.0, 0.0)],
    ],
    # E: top, stem, bottom in one stroke; middle bar separate
    'E': [
        [(4.0, 6.0), (0.0, 6.0), (0.0, 0.0), (4.0, 0.0)],
        [(0.0, 3.0), (3.0, 3.0)],
    ],
    # F: top bar + stem in one stroke; middle bar separate
    'F': [
        [(4.0, 6.0), (0.0, 6.0), (0.0, 0.0)],
        [(0.0, 3.0), (3.0, 3.0)],
    ],
    # G: chamfered C-shape with inward spur at mid-right
    'G': [
        [(4.0, 4.75), (3.0, 6.0), (1.0, 6.0), (0.0, 5.0), (0.0, 1.0),
         (1.0, 0.0), (3.0, 0.0), (4.0, 1.0), (4.0, 2.5), (2.2, 2.5)],
    ],
    # H: two stems + center crossbar
    'H': [
        [(0.0, 0.0), (0.0, 6.0)],
        [(4.0, 0.0), (4.0, 6.0)],
        [(0.0, 3.0), (4.0, 3.0)],
    ],
    # I: center stem with top and bottom bars
    'I': [
        [(1.5, 6.0), (2.5, 6.0)],
        [(2.0, 6.0), (2.0, 0.0)],
        [(1.5, 0.0), (2.5, 0.0)],
    ],
    # J: stem dropping into bottom hook
    'J': [
        [(3.0, 6.0), (3.0, 1.0), (2.0, 0.0), (0.5, 0.0)],
    ],
    # K: stem + diagonal down to stem, then out to baseline
    'K': [
        [(0.0, 0.0), (0.0, 6.0)],
        [(4.0, 6.0), (0.0, 2.6), (4.0, 0.0)],
    ],
    # L: vertical stem + baseline
    'L': [
        [(0.0, 6.0), (0.0, 0.0), (4.0, 0.0)],
    ],
    # M: two outer stems with middle V dipping to y=3.5
    'M': [
        [(0.0, 0.0), (0.0, 6.0), (2.0, 3.5), (4.0, 6.0), (4.0, 0.0)],
    ],
    # N: two stems joined by full diagonal
    'N': [
        [(0.0, 0.0), (0.0, 6.0), (4.0, 0.0), (4.0, 6.0)],
    ],
    # O: closed chamfered octagon
    'O': [
        [(1.5, 6.0), (2.5, 6.0), (4.0, 4.5), (4.0, 1.5), (2.5, 0.0),
         (1.5, 0.0), (0.0, 1.5), (0.0, 4.5), (1.5, 6.0)],
    ],
    # P: stem + chamfered upper bowl
    'P': [
        [(0.0, 0.0), (0.0, 6.0)],
        [(0.0, 6.0), (3.0, 6.0), (4.0, 5.0), (4.0, 4.0), (3.0, 3.0), (0.0, 3.0)],
    ],
    # Q: closed octagon + diagonal tail inside lower-right
    'Q': [
        [(1.5, 6.0), (2.5, 6.0), (4.0, 4.5), (4.0, 1.5), (2.5, 0.0),
         (1.5, 0.0), (0.0, 1.5), (0.0, 4.5), (1.5, 6.0)],
        [(2.75, 1.25), (3.75, 0.0)],
    ],
    # R: P bowl + diagonal leg from bowl to baseline
    'R': [
        [(0.0, 0.0), (0.0, 6.0)],
        [(0.0, 6.0), (3.0, 6.0), (4.0, 5.0), (4.0, 4.0), (3.0, 3.0), (0.0, 3.0)],
        [(1.8, 3.0), (4.0, 0.0)],
    ],
    # S: zigzag stroke: top bar, left drop, mid bar, right drop, bottom bar
    'S': [
        [(3.5, 6.0), (1.0, 6.0), (0.0, 5.0), (0.0, 4.0), (1.0, 3.0),
         (3.0, 3.0), (4.0, 2.0), (4.0, 1.0), (3.0, 0.0), (0.5, 0.0)],
    ],
    # T: top bar + center stem
    'T': [
        [(0.0, 6.0), (4.0, 6.0)],
        [(2.0, 6.0), (2.0, 0.0)],
    ],
    # U: chamfered bottom, both sides up to full height
    'U': [
        [(0.0, 6.0), (0.0, 1.0), (1.0, 0.0), (3.0, 0.0), (4.0, 1.0), (4.0, 6.0)],
    ],
}

DIGITS = {
    '0': [[(0, 0), (0, 6), (4, 6), (4, 0), (0, 0)]],
    '1': [[(1, 5), (2, 6), (2, 0)], [(1, 0), (3, 0)]],
    '2': [[(0, 6), (4, 6), (4, 3), (0, 3), (0, 0), (4, 0)]],
    '3': [[(0, 6), (4, 6), (4, 3), (0, 3)], [(4, 3), (4, 0), (0, 0)]],
    '4': [[(0, 6), (0, 3), (4, 3)], [(4, 6), (4, 0)]],
    '5': [[(4, 6), (0, 6), (0, 3), (4, 3), (4, 0), (0, 0)]],
    '6': [[(0, 6), (0, 0), (4, 0), (4, 3), (0, 3)]],
    '7': [[(0, 6), (4, 6), (2, 0)]],
    '8': [[(0, 3), (0, 6), (4, 6), (4, 3), (0, 3)],
          [(0, 3), (0, 0), (4, 0), (4, 3), (0, 3)]],
    '9': [[(4, 0), (4, 6), (0, 6), (0, 3), (4, 3), (4, 0)]],
}

STROKES = {**LETTERS, **DIGITS}


def text_width(s, height, spacing=1.5):
    k = height / 6.0
    return max(0.0, (len(s) * (4 + spacing) - spacing) * k)


def text_shape(s, height, x=0.0, y=0.0, stroke=None, anchor="start", spacing=1.5):
    """문자열 s 의 평면 모양(획을 굵게 한 것). (x, y) = 글자 밑선의 왼쪽/가운데/오른쪽"""
    if not s:
        return Polygon()
    k = height / 6.0
    w = stroke if stroke is not None else height * 0.16
    x0 = x - {"start": 0.0, "middle": text_width(s, height, spacing) / 2, "end": text_width(s, height, spacing)}[anchor]
    out = []
    for n, ch in enumerate(s.upper()):
        for line in STROKES.get(ch, []):
            pts = [(x0 + (n * (4 + spacing) + px) * k, y + py * k) for px, py in line]
            out.append(LineString(pts).buffer(w / 2, cap_style=1, join_style=1))
    return unary_union(out) if out else Polygon()


if __name__ == "__main__":
    for ch in "ABCDEFGHIJKLMNOPQRSTU0123456789":
        g = text_shape(ch, 5)
        assert not g.is_empty and g.is_valid, ch
    print(text_shape("U15", 5).bounds)
