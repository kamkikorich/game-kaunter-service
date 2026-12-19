#!/usr/bin/env python3
"""Composite studio character cards into the two Phase 0 cast boards.

Reads: renders/characters/cards/<id>.png and metadata in app/src/data/roster.ts / tools/blender/char_specs.py.
Writes: renders/characters/staff_prototypes_17.png, customer_prototypes_4.png.
"""
from pathlib import Path
import re
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CARDS = ROOT / 'renders/characters/cards'
OUT = ROOT / 'renders/characters'
FONT_BOLD = '/usr/share/fonts/noto/NotoSans-Bold.ttf'
FONT_REG = '/usr/share/fonts/noto/NotoSans-Regular.ttf'
FONT_MED = '/usr/share/fonts/noto/NotoSans-SemiBold.ttf'
if not Path(FONT_MED).exists():
    FONT_MED = FONT_BOLD
BG_TOP = (9, 28, 49)
BG_BOT = (5, 17, 31)
CREAM = (245, 239, 228)
MUTED = (160, 177, 194)
GOLD = (226, 182, 101)
NAVY = (16, 36, 62)


def F(path, size):
    return ImageFont.truetype(path, size)


def parse_staff():
    txt = (ROOT / 'app/src/data/roster.ts').read_text()
    section = txt[txt.index('STAFF_ROSTER'):txt.index('export const STAFF_BY_ID')]
    blocks = re.findall(r"\{\s*id: 'staff_(\w+)'(.*?)\n  \},", section, flags=re.S)
    staff = []
    for raw_id, block in blocks:
        def field(name):
            m = re.search(rf"{name}: '([^']*)'", block)
            return m.group(1) if m else ''
        sid = 'staff_' + raw_id
        counter = re.search(r"counterRole: '(\w+)'", block)
        assignment = re.search(r"assignment: \{ kind: '(\w+)'", block)
        desk = re.search(r"deskId: '(\w*)'", block)
        staff.append({
            'id': sid, 'name': field('name'), 'role': field('role'), 'unit': field('unit'),
            'gender': field('gender'), 'badge': field('badge'),
            'kind': assignment.group(1) if assignment else 'desk',
            'counterRole': counter.group(1) if counter else None, 'deskId': desk.group(1) if desk else '',
        })
    assert len(staff) == 17, f'expected 17 staff, parsed {len(staff)}'
    return staff


def location_text(s):
    if s['kind'] == 'manager':
        return 'Bilik Pengurus'
    if s['kind'] == 'counter':
        n = '1' if s['counterRole'] == 'officer' else '2'
        role = 'Pegawai' if s['counterRole'] == 'officer' else 'Kerani'
        return f'Kaunter {n} · {role}'
    return f'Pod {s["deskId"][:1]} · Meja {s["deskId"]}' if s['deskId'] else '—'


def gradient_bg(w, h):
    bg = Image.new('RGB', (w, h), BG_TOP)
    px = bg.load()
    for y in range(h):
        t = y / max(1, h - 1)
        col = (int(BG_TOP[0] * (1 - t) + BG_BOT[0] * t), int(BG_TOP[1] * (1 - t) + BG_BOT[1] * t), int(BG_TOP[2] * (1 - t) + BG_BOT[2] * t))
        for x in range(w):
            px[x, y] = col
    return bg


def rounded_card(img, size, radius=18):
    img = img.convert('RGB').resize(size, Image.LANCZOS)
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=255)
    out = Image.new('RGB', size, (0, 0, 0))
    out.paste(img, (0, 0), mask)
    # thin gold/navy outline
    d = ImageDraw.Draw(out)
    d.rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, outline=(58, 84, 112), width=2)
    return out


def board(items, out_file, title, subtitle, footer, cols, card_size, centered_last=True):
    cell_w = card_size[0] + 30
    card_h = card_size[1]
    label_h = 110
    cell_h = card_h + label_h + 22
    margin = 74
    header_h = 204
    rows = (len(items) + cols - 1) // cols
    W = margin * 2 + cols * cell_w - 30
    H = header_h + rows * cell_h + 96
    img = gradient_bg(W, H)
    d = ImageDraw.Draw(img)
    # header
    d.rectangle([margin, 58, margin + 54, 64], fill=GOLD)
    d.text((margin + 74, 46), 'PERKESO KENINGAU  ·  PHASE 0', font=F(FONT_BOLD, 20), fill=GOLD)
    d.text((margin, 83), title, font=F(FONT_BOLD, 58), fill=CREAM)
    d.text((margin, 160), subtitle, font=F(FONT_REG, 22), fill=MUTED)
    tag = 'SYNTHETIC DATA ONLY'
    tw = d.textlength(tag, font=F(FONT_BOLD, 16))
    d.rounded_rectangle([W - margin - tw - 32, 52, W - margin, 88], radius=18, outline=GOLD, width=2)
    d.text((W - margin - tw - 16, 59), tag, font=F(FONT_BOLD, 16), fill=GOLD)
    d.line([(margin, header_h - 24), (W - margin, header_h - 24)], fill=(36, 62, 90), width=2)
    # cards
    for i, s in enumerate(items):
        r, c = divmod(i, cols)
        if centered_last and r == rows - 1 and (len(items) % cols) != 0:
            n_last = len(items) % cols
            offset = (cols - n_last) * cell_w / 2
        else:
            offset = 0
        x = int(margin + c * cell_w + offset)
        y = header_h + r * cell_h
        card_path = CARDS / f"{s['id']}.png"
        if not card_path.exists():
            raise SystemExit(f'missing card {card_path}; run render_character_cards.py first')
        card = rounded_card(Image.open(card_path), card_size)
        img.paste(card, (x, y))
        cy = y + card_h + 14
        nm = s.get('name') or s.get('display_name') or ''
        # name, fitted to card width
        nfs = 23
        while d.textlength(nm, font=F(FONT_BOLD, nfs)) > card_size[0] and nfs > 16:
            nfs -= 1
        d.text((x + 2, cy), nm, font=F(FONT_BOLD, nfs), fill=CREAM)
        role = s.get('role', '')
        rfs = 15
        while d.textlength(role, font=F(FONT_MED, rfs)) > card_size[0] and rfs > 11:
            rfs -= 1
        d.text((x + 2, cy + 33), role, font=F(FONT_MED, rfs), fill=MUTED)
        line3 = f'{location_text(s)} · Badge {s["badge"]}' if 'badge' in s and s.get('badge') else s.get('line3', '')
        d.text((x + 2, cy + 58), line3, font=F(FONT_REG, 15), fill=GOLD)
    # footer
    fy = H - 66
    d.line([(margin, fy - 16), (W - margin, fy - 16)], fill=(36, 62, 90), width=1)
    d.text((margin, fy), footer, font=F(FONT_REG, 15), fill=MUTED)
    img.save(out_file, optimize=True)
    print('WROTE', out_file, img.size)


def main():
    staff = parse_staff()
    board(
        staff,
        OUT / 'staff_prototypes_17.png',
        '17 fictional staff prototypes',
        '9 women · 8 men · 1 manager · 2 counter staff (1 officer, 1 clerk) · 14 at pod desks. Each GLB carries six animation clips.',
        'Bases, rigs and clothing topology: MPFB / MakeHuman Community CC0 assets. Uniform recolours, badges, names, clips and renders are original Phase 0 work. Not real persons.',
        cols=6, card_size=(350, 500), centered_last=False,
    )
    customers = [
        {'id': 'customer_woman_a', 'name': 'Tetamu A', 'role': 'Synthetic customer prototype', 'line3': 'Woman · long hair · light-blue skirt suit', 'badge': ''},
        {'id': 'customer_man_a', 'name': 'Tetamu B', 'role': 'Synthetic customer prototype', 'line3': 'Man · light-blue shirt · charcoal trousers', 'badge': ''},
        {'id': 'customer_woman_b', 'name': 'Tetamu C', 'role': 'Synthetic customer prototype', 'line3': 'Woman · cream skirt suit', 'badge': ''},
        {'id': 'customer_man_b', 'name': 'Tetamu D', 'role': 'Synthetic customer prototype', 'line3': 'Man · taupe shirt · dark trousers', 'badge': ''},
    ]
    board(
        customers,
        OUT / 'customer_prototypes_4.png',
        '4 synthetic customer prototypes',
        'Reused across queue guests with seeded prototype selection, scale variation and animation phase offsets.',
        'MPFB / MakeHuman Community CC0 base assets, recoloured for this prototype. Guests are fictional composites and do not represent real people.',
        cols=4, card_size=(390, 557), centered_last=True,
    )


if __name__ == '__main__':
    main()
