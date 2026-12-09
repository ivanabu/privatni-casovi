"""Cita rez/*.json (Lighthouse) i pravi:
  rezultati.csv  - sve grupe: n, medijana, standardna devijacija, min, max
  tabele.html    - Tabele 9-12 u formatu iz rada + tabele za prilog + Slika 2
                   (otvori u pregledniku, oznaci i kopiraj u Word)
  slika2_lcp.svg - Slika 2: medijana LCP po scenarijima, obje verzije
Pokretanje:  python3 obradi.py
"""
import csv
import glob
import html
import json
import os
import re
import statistics as st
from collections import defaultdict

POK = {  # naziv: (audit, faktor, broj decimala)
    'FCP (s)': ('first-contentful-paint', 1 / 1000, 2),
    'LCP (s)': ('largest-contentful-paint', 1 / 1000, 2),
    'TBT (ms)': ('total-blocking-time', 1, 0),
    'CLS': ('cumulative-layout-shift', 1, 3),
    'Speed Index (s)': ('speed-index', 1 / 1000, 2),
}
TABELA_POK = list(POK) + ['Lighthouse ocjena']
DECIMALE = {**{k: v[2] for k, v in POK.items()}, 'Lighthouse ocjena': 0,
            'Preneseno (KB)': 0, 'Broj zahtjeva': 0, 'Mrežnih zahtjeva': 0}
STRANICE = [('home', '/home'), ('nastavnici', '/nastavnici'), ('nastavnik', '/nastavnik/:id')]
SCENARIJI = [('S1', 'S1. Prvo učitavanje'), ('S2', 'S2. Ponovljeno učitavanje'), ('S3', 'S3. Spora mreža')]

# grupe[(verzija, profil, scenario, stranica)][pokazatelj] = [vrijednosti]
grupe = defaultdict(lambda: defaultdict(list))
for f in glob.glob('rez/*.json'):
    m = re.match(r'([AB])_(mob|desk)_(S\d)_(\w+)_\d+\.json$', os.path.basename(f))
    if not m:
        continue
    try:
        d = json.load(open(f, encoding='utf8'))
    except Exception:
        continue
    if d.get('runtimeError'):
        continue
    a = d['audits']
    g = grupe[m.groups()]
    for naziv, (aid, fak, _) in POK.items():
        v = a.get(aid, {}).get('numericValue')
        if v is not None:
            g[naziv].append(v * fak)
    g['Lighthouse ocjena'].append(d['categories']['performance']['score'] * 100)
    g['Preneseno (KB)'].append(a['total-byte-weight']['numericValue'] / 1024)
    zahtjevi = a['network-requests']['details']['items']
    g['Broj zahtjeva'].append(len(zahtjevi))
    # Zahtjevi koji su stvarno isli preko mreze; iz service workera ili HTTP kesa dolaze sa 0 bajta
    g['Mrežnih zahtjeva'].append(sum(1 for z in zahtjevi if (z.get('transferSize') or 0) > 0))

if not grupe:
    raise SystemExit('Nema rezultata u rez/. Prvo pokreni: bash mjeri.sh')


def med(k, pok):
    vals = grupe.get(k, {}).get(pok)
    return st.median(vals) if vals else None


def sd(k, pok):
    vals = grupe.get(k, {}).get(pok)
    return st.stdev(vals) if vals and len(vals) > 1 else None


def broj(v, dec):
    if v is None:
        return '–'
    return f'{v:.{dec}f}'.replace('.', ',')


def razlika(a, b):
    if a is None or b is None or a == 0:
        return '–'
    r = (b - a) / a * 100
    return ('+' if r > 0 else '') + f'{r:.1f}'.replace('.', ',') + ' %'


# ---------- rezultati.csv ----------
with open('rezultati.csv', 'w', newline='', encoding='utf8') as out:
    w = csv.writer(out)
    w.writerow(['verzija', 'profil', 'scenario', 'stranica', 'pokazatelj', 'n', 'medijana', 'std_dev', 'min', 'max'])
    for k in sorted(grupe):
        for naziv, vals in grupe[k].items():
            s = st.stdev(vals) if len(vals) > 1 else 0
            w.writerow([*k, naziv, len(vals), round(st.median(vals), 3), round(s, 3),
                        round(min(vals), 3), round(max(vals), 3)])

# ---------- tabele.html ----------
CSS = """body{font-family:Arial,sans-serif;font-size:11pt;color:#0b0b0b;background:#fff;max-width:900px;margin:24px auto;padding:0 16px}
table{border-collapse:collapse;margin:8px 0 28px;width:100%}
th,td{border:1px solid #999;padding:4px 8px;text-align:right}
th{background:#eee}td:first-child,td:nth-child(2),th:first-child,th:nth-child(2){text-align:left}
caption{caption-side:top;text-align:left;font-weight:bold;padding-bottom:6px}
.upozorenje{color:#a33;font-weight:bold}"""


def tabela_pokazatelja(br, naslov, profil, scenario):
    redovi = []
    for sid, sname in STRANICE:
        for pok in TABELA_POK:
            a = med(('A', profil, scenario, sid), pok)
            b = med(('B', profil, scenario, sid), pok)
            redovi.append(f'<tr><td>{sname}</td><td>{pok}</td><td>{broj(a, DECIMALE[pok])}</td>'
                          f'<td>{broj(b, DECIMALE[pok])}</td><td>{razlika(a, b)}</td></tr>')
    return (f'<table><caption>Tabela {br}. {naslov}</caption><tr><th>Stranica</th><th>Pokazatelj</th>'
            f'<th>A (bez PWA)</th><th>B (PWA)</th><th>Razlika</th></tr>{"".join(redovi)}</table>')


def tabela_sd(naslov, profil):
    redovi = []
    for scen, scen_naziv in SCENARIJI:
        for sid, sname in STRANICE:
            for pok in TABELA_POK:
                ka, kb = ('A', profil, scen, sid), ('B', profil, scen, sid)
                if med(ka, pok) is None and med(kb, pok) is None:
                    continue
                dec = DECIMALE[pok] + (1 if DECIMALE[pok] < 3 else 0)
                redovi.append(f'<tr><td>{scen}</td><td>{sname}</td><td>{pok}</td>'
                              f'<td>{broj(med(ka, pok), DECIMALE[pok])} ± {broj(sd(ka, pok), dec)}</td>'
                              f'<td>{broj(med(kb, pok), DECIMALE[pok])} ± {broj(sd(kb, pok), dec)}</td></tr>')
    return (f'<table><caption>{naslov}</caption><tr><th>Scenario</th><th>Stranica</th><th>Pokazatelj</th>'
            f'<th>A: medijana ± SD</th><th>B: medijana ± SD</th></tr>{"".join(redovi)}</table>')


def tabela_prenosa():
    redovi = []
    for scen, scen_naziv in SCENARIJI:
        ka, kb = ('A', 'mob', scen, 'nastavnici'), ('B', 'mob', scen, 'nastavnici')
        redovi.append(f'<tr><td>{scen_naziv}</td><td></td>'
                      f'<td>{broj(med(ka, "Preneseno (KB)"), 0)}</td><td>{broj(med(kb, "Preneseno (KB)"), 0)}</td>'
                      f'<td>{broj(med(ka, "Mrežnih zahtjeva"), 0)}</td><td>{broj(med(kb, "Mrežnih zahtjeva"), 0)}</td></tr>')
    return ('<table><caption>Tabela 12. Prenos podataka po scenarijima, stranica /nastavnici (medijana, n = 10)</caption>'
            '<tr><th>Scenario</th><th></th><th>Preneseno A (KB)</th><th>Preneseno B (KB)</th>'
            '<th>Zahtjeva A</th><th>Zahtjeva B</th></tr>' + ''.join(redovi).replace('<td></td>', '') + '</table>'
            ).replace('<th></th>', '')


# ---------- Slika 2: medijana LCP, mobilni profil (SVG za stampu) ----------
BOJA = {'A': '#eb6834', 'B': '#2a78d6'}  # provjereno validatorom palete (CVD i kontrast prolaze)
INK, INK2, MREZA = '#0b0b0b', '#52514e', '#e3e2de'


def slika_lcp():
    W, H = 900, 380
    lijevo, desno, gore, dole = 56, 16, 64, 56
    panel_w = (W - lijevo - desno) / len(STRANICE)
    plot_h = H - gore - dole
    vrijednosti = [med((v, 'mob', s, sid), 'LCP (s)') for v in 'AB' for s, _ in SCENARIJI for sid, _ in STRANICE]
    vmax = max([v for v in vrijednosti if v is not None] + [2.5])
    korak = 1 if vmax <= 8 else 2
    ymax = (int(vmax / korak) + 1) * korak
    y = lambda v: gore + plot_h - v / ymax * plot_h
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
         f'font-family="Arial, sans-serif" role="img" aria-label="Medijana LCP po scenarijima za verzije A i B">',
         f'<rect width="{W}" height="{H}" fill="#ffffff"/>',
         # legenda iznad grafikona
         f'<rect x="{lijevo}" y="14" width="12" height="12" rx="2" fill="{BOJA["A"]}"/>',
         f'<text x="{lijevo + 18}" y="24" font-size="13" fill="{INK}">A (bez PWA)</text>',
         f'<rect x="{lijevo + 130}" y="14" width="12" height="12" rx="2" fill="{BOJA["B"]}"/>',
         f'<text x="{lijevo + 148}" y="24" font-size="13" fill="{INK}">B (PWA)</text>',
         f'<line x1="{lijevo + 250}" y1="20" x2="{lijevo + 274}" y2="20" stroke="{INK2}" stroke-width="1.5" stroke-dasharray="4 3"/>',
         f'<text x="{lijevo + 280}" y="24" font-size="13" fill="{INK}">granica „dobrog“ LCP (2,5 s)</text>']
    t = 0
    while t <= ymax + 1e-9:  # mreza i y osa (zajednicka za sve panele)
        s.append(f'<line x1="{lijevo}" y1="{y(t):.1f}" x2="{W - desno}" y2="{y(t):.1f}" stroke="{MREZA}" stroke-width="1"/>')
        s.append(f'<text x="{lijevo - 8}" y="{y(t) + 4:.1f}" font-size="12" fill="{INK2}" text-anchor="end">{t}</text>')
        t += korak
    s.append(f'<text x="14" y="{gore + plot_h / 2}" font-size="12" fill="{INK2}" text-anchor="middle" '
             f'transform="rotate(-90 14 {gore + plot_h / 2})">LCP (s)</text>')
    s.append(f'<line x1="{lijevo}" y1="{y(2.5):.1f}" x2="{W - desno}" y2="{y(2.5):.1f}" stroke="{INK2}" '
             f'stroke-width="1.5" stroke-dasharray="4 3"/>')
    bar_w, razmak_grupe = 22, 2
    for pi, (sid, sname) in enumerate(STRANICE):
        x0 = lijevo + pi * panel_w
        s.append(f'<text x="{x0 + panel_w / 2:.1f}" y="{gore - 14}" font-size="13" font-weight="bold" '
                 f'fill="{INK}" text-anchor="middle">{html.escape(sname)}</text>')
        grupa_w = panel_w / len(SCENARIJI)
        for si, (scen, _) in enumerate(SCENARIJI):
            cx = x0 + grupa_w * (si + 0.5)
            for vi, v in enumerate('AB'):
                val = med((v, 'mob', scen, sid), 'LCP (s)')
                bx = cx - bar_w - razmak_grupe / 2 + vi * (bar_w + razmak_grupe)
                if val is None:
                    continue
                top, base = y(val), y(0)
                r = min(4, (base - top) / 2)
                # zaobljen samo gornji kraj, donji sjedi na osnovici
                s.append(f'<path d="M{bx:.1f},{base:.1f} V{top + r:.1f} Q{bx:.1f},{top:.1f} {bx + r:.1f},{top:.1f} '
                         f'H{bx + bar_w - r:.1f} Q{bx + bar_w:.1f},{top:.1f} {bx + bar_w:.1f},{top + r:.1f} V{base:.1f} Z" '
                         f'fill="{BOJA[v]}"><title>{v}, {scen}, {sname}: {broj(val, 2)} s</title></path>')
                s.append(f'<text x="{bx + bar_w / 2:.1f}" y="{top - 5:.1f}" font-size="11" fill="{INK}" '
                         f'text-anchor="middle" stroke="#ffffff" stroke-width="3" paint-order="stroke">{broj(val, 1)}</text>')
            s.append(f'<text x="{cx:.1f}" y="{H - dole + 18}" font-size="12" fill="{INK2}" text-anchor="middle">{scen}</text>')
    s.append(f'<line x1="{lijevo}" y1="{y(0):.1f}" x2="{W - desno}" y2="{y(0):.1f}" stroke="{INK2}" stroke-width="1"/>')
    s.append(f'<text x="{lijevo}" y="{H - 10}" font-size="11" fill="{INK2}">S1 – prvo učitavanje, S2 – ponovljeno, '
             f'S3 – ponovljeno na 3G; mobilni profil, medijana n = 10</text>')
    s.append('</svg>')
    return '\n'.join(s)


svg = slika_lcp()
with open('slika2_lcp.svg', 'w', encoding='utf8') as f:
    f.write(svg)

nedostaje = [f'{"_".join(k)}: {pok} n={len(v)}' for k, g in sorted(grupe.items())
             for pok, v in g.items() if pok == 'LCP (s)' and len(v) < 10]
upozorenje = (f'<p class="upozorenje">Pažnja: neke grupe imaju manje od 10 mjerenja: {html.escape("; ".join(nedostaje))}</p>'
              if nedostaje else '')

with open('tabele.html', 'w', encoding='utf8') as f:
    f.write(f'<!doctype html><html lang="sr"><head><meta charset="utf-8"><title>Rezultati mjerenja</title>'
            f'<style>{CSS}</style></head><body>{upozorenje}'
            + tabela_pokazatelja(9, 'Rezultati prvog učitavanja, profil mobilnog uređaja (medijana, n = 10)', 'mob', 'S1')
            + tabela_pokazatelja(10, 'Rezultati ponovljenog učitavanja, profil mobilnog uređaja (medijana, n = 10)', 'mob', 'S2')
            + tabela_pokazatelja(11, 'Rezultati ponovljenog učitavanja na mreži 3G, profil mobilnog uređaja (medijana, n = 10)', 'mob', 'S3')
            + tabela_prenosa()
            + f'<p><b>Slika 2.</b> Medijana LCP po scenarijima</p>{svg}'
            + '<h2>Prilog</h2>'
            + tabela_sd('Prilog: medijana i standardna devijacija, profil mobilnog uređaja', 'mob')
            + tabela_pokazatelja('P2', 'Prvo učitavanje, profil desktop računara (medijana, n = 10)', 'desk', 'S1')
            + tabela_pokazatelja('P3', 'Ponovljeno učitavanje, profil desktop računara (medijana, n = 10)', 'desk', 'S2')
            + tabela_sd('Prilog: medijana i standardna devijacija, profil desktop računara', 'desk')
            + '</body></html>')

ukupno = sum(len(g['LCP (s)']) for g in grupe.values())
print(f'Obrađeno {ukupno} mjerenja -> rezultati.csv, tabele.html, slika2_lcp.svg')
if nedostaje:
    print('Pažnja: grupe sa manje od 10 mjerenja:\n  ' + '\n  '.join(nedostaje))
