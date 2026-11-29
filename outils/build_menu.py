import re, json, os, sys, html as H
sys.path.insert(0, os.path.dirname(__file__))
from carte import CARTE, SAVEURS
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def slugify(t):
    t = t.lower()
    for a, b in [('é','e'),('è','e'),('ê','e'),('à','a'),('â','a'),('ô','o'),('û','u'),('ç','c'),('(',''),(')','')]: t = t.replace(a, b)
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')
def item(name, desc, price, slug):
    img = ''
    if slug and os.path.exists(f'{ROOT}/images/carte/{slug}.webp'):
        img = f'<img class="dish" src="/images/carte/{slug}.webp" alt="{H.escape(name.capitalize())}" loading="lazy" width="800" height="600">'
    d = f'<p>{desc}</p>' if desc else ''
    pr = f'<span class="price">{price}</span>' if price else ''
    cls = 'menu-item has-img' if img else 'menu-item'
    return f'            <div class="{cls}">{img}<div class="txt"><h3>{name}</h3>{pr}{d}</div></div>'
secs, chips, ld = [], [], []
for i, (title, sub, items) in enumerate(CARTE):
    sid = slugify(title)
    chips.append((sid, title.split(' (')[0]))
    sub_html = f'\n            <p class="sub">{sub}</p>' if sub else ''
    if items == "BOULES":
        body = ('            <div class="menu-item"><div class="txt"><h3>BOULE DE GLACE ARTISANALE</h3>'
                '<ul class="price-lines"><li><span>Prix par boule</span><span class="price">3.90 CHF</span></li>'
                '<li><span>Supplément chantilly maison</span><span class="price">1.50 CHF</span></li>'
                '<li><span>Coulis Fraise / Chocolat / Caramel</span><span class="price">1.50 CHF</span></li></ul>'
                '<p class="saveur-title">Saveur</p><ul class="saveurs">' + ''.join(f'<li>{s}</li>' for s in SAVEURS) + '</ul></div></div>')
        ld.append({"@type":"MenuSection","name":title,"hasMenuItem":[{"@type":"MenuItem","name":"BOULE DE GLACE ARTISANALE","offers":{"@type":"Offer","price":"3.90","priceCurrency":"CHF"}}]})
    else:
        body = '\n'.join(item(*it) for it in items)
        mi = []
        for n, d, p, _ in items:
            if not p: continue
            o = {"@type":"MenuItem","name":n,"offers":{"@type":"Offer","price":p.replace(' CHF',''),"priceCurrency":"CHF"}}
            if d: o["description"] = d.replace('<br>', ' ')
            mi.append(o)
        if mi: ld.append({"@type":"MenuSection","name":title,"hasMenuItem":mi})
        elif sub: ld.append({"@type":"MenuSection","name":title,"description":sub})
    opn = ' open' if i in (0, 1, 2) else ''
    secs.append(f'''          <details class="menu-section" id="{sid}"{opn}>
            <summary><h2>{title}</h2></summary>{sub_html}
{body}
          </details>''')
nav = '          <nav class="menu-jump" aria-label="Catégories de la carte">\n' + '\n'.join(f'            <a href="#{a}">{b}</a>' for a, b in chips) + '\n          </nav>\n'
p = f'{ROOT}/menu/index.html'; s = open(p, encoding='utf-8').read()
a = s.index('      <div class="wrap menu-layout">\n        <div>\n') + len('      <div class="wrap menu-layout">\n        <div>\n')
b = s.index('        </div>\n        <aside class="menu-aside">')
s = s[:a] + nav + '\n'.join(secs) + '\n          <p class="note reveal">Allergies ou intolérances ? Signalez-le à notre équipe, nous vous renseignons volontiers.</p>\n' + s[b:]
a = s.index('  <script type="application/ld+json">'); b = s.index('</script>', a) + len('</script>')
s = s[:a] + '  <script type="application/ld+json">\n  ' + json.dumps({"@context":"https://schema.org","@type":"Menu","name":"Menu La Fabrik' à Sion","url":"https://www.lafabrikasion.com/menu","inLanguage":"fr","hasMenuSection":ld}, ensure_ascii=False) + '\n  </script>' + s[b:]
open(p, 'w', encoding='utf-8').write(s)
print(len(secs), 'sections,', s.count('class="dish"'), 'images')
