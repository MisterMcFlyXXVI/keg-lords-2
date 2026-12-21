#!/usr/bin/env python3
"""Build a PDF report of the dungeon expedition work with all verification screenshots.

Reads verify_shots/dungeon-pilot/report.json and the 18 PNG shots, writes
verify_shots/dungeon-pilot/dungeon-expedition-report.pdf.
Uses embedded Inter fonts from /tmp/report-fonts (static TTF instances from Google Fonts);
falls back to the core Helvetica font if they are missing.
"""
import json
import os
from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, Frame, Image, KeepTogether, PageBreak,
                                PageTemplate, Paragraph, Spacer, Table, TableStyle)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT_DIR = os.path.join(ROOT, 'verify_shots', 'dungeon-pilot')
OUT_FILE = os.path.join(SHOT_DIR, 'dungeon-expedition-report.pdf')
report = json.load(open(os.path.join(SHOT_DIR, 'report.json'), encoding='utf-8'))

FONT_DIR = os.environ.get('REPORT_FONT_DIR', '/tmp/report-fonts')
BODY, SEMI, BOLD = 'Helvetica', 'Helvetica-Bold', 'Helvetica-Bold'
reg = os.path.join(FONT_DIR, 'inter-1.ttf')
if os.path.exists(reg):
    pdfmetrics.registerFont(TTFont('Inter', reg))
    pdfmetrics.registerFont(TTFont('Inter-SemiBold', os.path.join(FONT_DIR, 'inter-2.ttf')))
    pdfmetrics.registerFont(TTFont('Inter-Bold', os.path.join(FONT_DIR, 'inter-3.ttf')))
    BODY, SEMI, BOLD = 'Inter', 'Inter-SemiBold', 'Inter-Bold'
pdfmetrics.registerFontFamily(BODY, normal=BODY, bold=BOLD, italic=BODY, boldItalic=BOLD)

INK = colors.HexColor('#1d1a16')
DARK = colors.HexColor('#14100d')
GOLD = colors.HexColor('#d4a84f')
BONE = colors.HexColor('#efe3c6')
BRONZE = colors.HexColor('#5a4318')
MUTED = colors.HexColor('#6b6257')
GREEN = colors.HexColor('#1f6b2a')
LINE = colors.HexColor('#ddd5c5')
CREAM = colors.HexColor('#f7f1e3')
PAPER = colors.HexColor('#faf7ef')

S = {
    'h1': ParagraphStyle('h1', fontName=BOLD, fontSize=20, leading=24, textColor=GOLD),
    'sub': ParagraphStyle('sub', fontName=BODY, fontSize=8.5, leading=12, textColor=BONE),
    'h3': ParagraphStyle('h3', fontName=BOLD, fontSize=12, leading=15, textColor=BRONZE, spaceBefore=4, spaceAfter=3),
    'h2': ParagraphStyle('h2', fontName=BOLD, fontSize=15, leading=18, textColor=BRONZE, spaceAfter=1),
    'body': ParagraphStyle('body', fontName=BODY, fontSize=8.3, leading=11.2, textColor=INK),
    'bullet': ParagraphStyle('bullet', fontName=BODY, fontSize=8.3, leading=11.2, textColor=INK,
                             leftIndent=9, bulletIndent=1, spaceAfter=3),
    'cell': ParagraphStyle('cell', fontName=BODY, fontSize=7.8, leading=10, textColor=INK),
    'cellb': ParagraphStyle('cellb', fontName=SEMI, fontSize=7.8, leading=10, textColor=INK),
    'head': ParagraphStyle('head', fontName=BOLD, fontSize=7.8, leading=10, textColor=INK),
    'ok': ParagraphStyle('ok', fontName=SEMI, fontSize=7.8, leading=10, textColor=GREEN),
    'meta': ParagraphStyle('meta', fontName=BODY, fontSize=8, leading=11, textColor=MUTED, spaceAfter=6),
    'cap': ParagraphStyle('cap', fontName=BODY, fontSize=7.2, leading=9.4, textColor=colors.HexColor('#3d372f')),
    'capf': ParagraphStyle('capf', fontName=SEMI, fontSize=7.2, leading=9.4, textColor=colors.HexColor('#3d372f')),
}

CONTENT_W = A4[0] - 20 * mm


def code(t):
    return ('<font name="Courier" size="7.4" color="#3d372f">%s</font>' % t)


def bullets(items):
    return [Paragraph(x, S['bullet'], bulletText='\u2022') for x in items]


def data_table(rows):
    data = [[Paragraph(rows[0][0], S['head']), Paragraph(rows[0][1], S['head'])]]
    for a, b, ok in rows[1:]:
        data.append([Paragraph(a, S['cell']), Paragraph(b, S['ok'] if ok else S['cell'])])
    t = Table(data, colWidths=[52 * mm, 40 * mm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f4eee0')),
        ('LINEBELOW', (0, 0), (-1, -1), 0.5, LINE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 2.5), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
        ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]))
    return t


def samples_table(rows):
    widths = [30 * mm, 9 * mm, 17 * mm, 10 * mm, 26 * mm]
    data = [[Paragraph(c, S['head']) for c in rows[0]]]
    for r in rows[1:]:
        data.append([Paragraph(c, S['cell']) for c in r])
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f4eee0')),
        ('LINEBELOW', (0, 0), (-1, -1), 0.5, LINE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ('LEFTPADDING', (0, 0), (-1, -1), 3), ('RIGHTPADDING', (0, 0), (-1, -1), 3),
    ]))
    return t


def note(text):
    t = Table([[ '', Paragraph(text, S['body']) ]], colWidths=[3.2 * mm, 88.8 * mm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, 0), GOLD),
        ('BACKGROUND', (1, 0), (1, 0), CREAM),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (1, 0), (1, 0), 5), ('BOTTOMPADDING', (1, 0), (1, 0), 5),
        ('LEFTPADDING', (1, 0), (1, 0), 7), ('RIGHTPADDING', (1, 0), (1, 0), 7),
        ('LEFTPADDING', (0, 0), (0, 0), 0), ('RIGHTPADDING', (0, 0), (0, 0), 0),
    ]))
    return t


def shot_figure(fname, caption, width):
    path = os.path.join(SHOT_DIR, fname)
    iw, ih = PILImage.open(path).size
    iw_pt, ih_pt = width, width * ih / iw
    img = Image(path, width=iw_pt, height=ih_pt)
    img.hAlign = 'LEFT'
    cap = Paragraph('<font name="%s">%s</font><br/>%s' % (SEMI, fname, caption), S['cap'])
    return [img, Spacer(1, 1.5 * mm), cap]


# ---- page 1: summary ----
left = [
    Paragraph('What changed', S['h3']),
] + bullets([
    code('js/dungeon.js') + ' (new): procedural island room crawler. 480&#215;320 GBA pixel buffer. '
    'Seeded room graphs scaled by island tier. 4 biome tile packs, 7 mirrored room templates, '
    '1px ' + code('#14100d') + ' outlines. Lock-and-clear combat, destructible props and powder kegs, '
    'parchment minimap, deep-room Vault payoff.',
    code('js/island-diorama.js') + ': expedition pin and ENTER EXPEDITION HUD button on 3 pilot islands: '
    'Chicken Cay (tier 1, Plenty), Snake (tier 2, Ancient), Thieves (tier 3, Ancient). '
    'The ship HUD hides while the dungeon is open and returns on exit.',
    code('js/game.js') + ': added ' + code('dungeon') + ' to ' + code('PAD_FREE_EXTRAS') + '.',
    code('index.html') + ': script tag after ' + code('js/fortraid.js') + '. '
    + code('sw.js') + ': cache ' + code('keg-lords-v242') + ' with the new asset.',
    code('tools/verify-dungeon.mjs') + ' (new): Playwright check that writes ' + code('report.json')
    + ' and the 18 screenshots in this PDF.',
]) + [
    Paragraph('Room rules met', S['h3']),
] + bullets([
    'Tier 1: 1&#8211;2 rooms. Tier 2: 4&#8211;6 rooms with 1 dead-end loot alcove. '
    'Tier 3: 8&#8211;10 rooms with locked grates, hazards, campfire shrine, and the Vault at '
    'maximum shortest-path depth from entry.',
    '4 biome packs: Plenty, Ancient, Roar, Frost. Roar and Frost have zero green grass.',
    'Touch targets are at least 44&#215;44 CSS px. Controls do not overlap the playfield or the '
    'minimap. Exit restores ' + code("G.state='play'") + ', the diorama or sail HUD, and the touch controls.',
])

counts = ', '.join('%d/%d' % (sum(1 for c in v['checks'] if c['ok']), len(v['checks'])) for v in report['views'])
total_ok = bool(report.get('ok')) and all(all(c['ok'] for c in v['checks']) for v in report['views'])
right = [
    Paragraph('Checks', S['h3']),
    data_table([
        ['Check', 'Result'],
        [code('node --check') + ' on all touched JS/MJS files', 'Passed', True],
        [code('npm run audit'), 'AUDIT PASSED (92 JS/MJS files)', True],
        [code('node tools/gate.mjs'), 'GATE PASSED: 148 passed, 0 failed, 0 errors', True],
        [code('node tools/verify-dungeon.mjs') + ' at 844&#215;390 and 390&#215;844',
         'ALL CHECKS PASSED (%s)' % counts if total_ok else 'See report.json', total_ok],
        ['Errors during verify', '0 page, 0 console, 0 HTTP', True],
        ['Push', 'origin/main at 353c899', True],
    ]),
    Spacer(1, 2.5 * mm),
    note('<b>Not tested:</b> a full multi-room combat grind was not played from start to finish. '
         'The Vault payoff and full minimap were reached with the ' + code('Dungeon.warp(id, true)')
         + ' and ' + code('Dungeon.reveal()') + ' test hooks. Combat was exercised only to spawn, '
         'shoot, slash, and slam the gate.'),
    Spacer(1, 3 * mm),
    Paragraph('Procedural samples from the seed runs', S['h3']),
    samples_table([
        ['Island', 'Tier', 'Biome', 'Rooms', 'Types'],
        ['chicken (i16-chicken-isle)', '1', 'plenty', '2', 'entry, vault'],
        ['snake', '2', 'ancient', '6', 'entry, combat, combat, combat, vault, alcove (max depth 2)'],
        ['thieves', '3', 'ancient', '9', 'entry, combat, combat, shrine, combat, combat, hazard, vault, hazard (vault depth 3 = max)'],
        ['devil (roar swatch)', '3', 'roar', '9', 'locked biome sample'],
        ['rimehold (frost swatch)', '3', 'frost', '5', 'locked biome sample'],
    ]),
    Spacer(1, 2 * mm),
    Paragraph('Seeded layout is deterministic for the same island id and quest. Touch geometry passed '
              'the 44 CSS px and no-overlap checks at both viewports.', S['body']),
]

cols = Table([[left, right]], colWidths=[93 * mm, 97 * mm])
cols.setStyle(TableStyle([
    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ('LEFTPADDING', (0, 0), (0, 0), 0), ('RIGHTPADDING', (0, 0), (0, 0), 4 * mm),
    ('LEFTPADDING', (1, 0), (1, 0), 2 * mm), ('RIGHTPADDING', (1, 0), (1, 0), 0),
    ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
]))

banner = Table([[Paragraph('Dungeon Expedition &#8212; Report and Screenshots', S['h1'])],
                [Paragraph('Island room crawler in js/dungeon.js &#183; commit 353c899 on origin/main '
                           '&#183; 21 December 2026', S['sub'])]],
               colWidths=[CONTENT_W])
banner.setStyle(TableStyle([
    ('BACKGROUND', (0, 0), (-1, -1), DARK),
    ('LINEBELOW', (0, -1), (-1, -1), 2.5, GOLD),
    ('LEFTPADDING', (0, 0), (-1, -1), 6 * mm), ('RIGHTPADDING', (0, 0), (-1, -1), 6 * mm),
    ('TOPPADDING', (0, 0), (0, 0), 5 * mm), ('BOTTOMPADDING', (0, 0), (0, 0), 1),
    ('TOPPADDING', (0, 1), (0, 1), 0), ('BOTTOMPADDING', (0, 1), (0, 1), 4.5 * mm),
]))

SHOTS = [
    ('entry', 'Entry room. Tier 1 small cay, Plenty biome.'),
    ('combat', 'Combat room. Iron grates are down, enemies are active, powder kegs and crates are present.'),
    ('alcove-map', 'Parchment minimap after exploration. Tier 2 island with the dead-end loot alcove.'),
    ('thieves-entry', 'Thieves stronghold entry room. Tier 3, 9 rooms, Ancient biome.'),
    ('vault', 'Deep-room Vault after clearing. The glowing X payoff is visible.'),
    ('vault-claiming', 'Claiming the deep-room prize at the X.'),
    ('vault-result', 'Expedition Complete result panel.'),
    ('roar', 'Roar biome tile pack. No green grass.'),
    ('frost', 'Frost biome tile pack. No green grass.'),
]

story = [banner, Spacer(1, 5 * mm), cols]

for view in report['views']:
    landscape = view['name'] == '844x390'
    shots = []
    for key, cap in SHOTS:
        fname = 'dun-%s-%s.png' % (view['name'].split('x')[0], key)
        if fname in view['shots']:
            shots.append((fname, cap))
    story.append(PageBreak())
    story.append(Paragraph('%s view' % view['name'].replace('x', ' &#215; '), S['h2']))
    story.append(Paragraph('%d/%d checks passed &#183; page errors %d &#183; console errors %d &#183; '
                           'HTTP errors %d &#183; layout %s'
                           % (sum(1 for c in view['checks'] if c['ok']), len(view['checks']),
                              len(view['errors']['page']), len(view['errors']['console']),
                              len(view['errors']['http']), view['state']['geometry']['mode']), S['meta']))
    if landscape:
        w = 158 * mm
        for fname, cap in shots:
            story.append(KeepTogether(shot_figure(fname, cap, w) + [Spacer(1, 3.5 * mm)]))
    else:
        w = 60 * mm
        rows = []
        for i in range(0, len(shots), 3):
            row = []
            for fname, cap in shots[i:i + 3]:
                cell = shot_figure(fname, cap, w)
                cell[0].hAlign = 'CENTER'
                row.append(cell)
            while len(row) < 3:
                row.append('')
            rows.append(row)
        for r in rows:
            g = Table([r], colWidths=[(CONTENT_W - 8 * mm) / 3.0] * 3)
            g.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0),
                ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
            ]))
            story.append(KeepTogether([g, Spacer(1, 4 * mm)]))


def footer(canv, doc):
    canv.saveState()
    canv.setFont(BODY, 7)
    canv.setFillColor(MUTED)
    canv.drawCentredString(A4[0] / 2.0, 6.5 * mm,
                           'Dungeon Expedition report \u2014 page %d' % doc.page)
    canv.restoreState()


doc = BaseDocTemplate(OUT_FILE, pagesize=A4, leftMargin=10 * mm, rightMargin=10 * mm,
                      topMargin=10 * mm, bottomMargin=12 * mm,
                      title='Dungeon Expedition \u2014 Report and Screenshots',
                      author='Freebuff')
frame = Frame(doc.leftMargin, doc.bottomMargin, CONTENT_W, A4[1] - 10 * mm - 12 * mm,
              leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0, id='main')
doc.addPageTemplates([PageTemplate(id='main', frames=[frame], onPage=footer)])
doc.build(story)
print('PDF written:', OUT_FILE, os.path.getsize(OUT_FILE), 'bytes,', doc.page, 'pages, fonts:', BODY)
