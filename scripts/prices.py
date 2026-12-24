"""Makes src/data/priceHistory.ts from the World Bank's monthly commodity prices.

Usage: python -I scripts/prices.py CMO-Historical-Data-Monthly.xlsx src/data/priceHistory.ts
The file: https://www.worldbank.org/en/research/commodity-markets, "Monthly prices" (CC BY 4.0).
Each number is a month's price against the average of the sixty months before it, in percent.
"""
import re, sys, zipfile
import xml.etree.ElementTree as ET

NS = {'a': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
SERIES = {'iron': 'Iron ore, cfr spot', 'aluminium': 'Aluminum', 'potash': 'Potassium chloride', 'copper': 'Copper', 'nickel': 'Nickel',
          'tin': 'Tin', 'silver': 'Silver', 'gold': 'Gold', 'platinum': 'Platinum', 'gas': 'Natural gas, US'}
FIRST, WINDOW = '1990M01', 60

z = zipfile.ZipFile(sys.argv[1])
strings = [''.join(t.text or '' for t in s.iter('{%s}t' % NS['a'])) for s in ET.fromstring(z.read('xl/sharedStrings.xml'))]
sheets = [s.get('name') for s in ET.fromstring(z.read('xl/workbook.xml')).find('a:sheets', NS)]
rows = []
for x in ET.fromstring(z.read('xl/worksheets/sheet%d.xml' % (sheets.index('Monthly Prices') + 1))).findall('.//a:row', NS):
    r = {}
    for c in x:
        v = c.find('a:v', NS)
        if v is not None:
            r[re.sub(r'\d', '', c.get('r'))] = strings[int(v.text)] if c.get('t') == 's' else v.text
    rows.append(r)
head = next(r for r in rows if 'Copper' in r.values())
months = [r for r in rows if re.fullmatch(r'\d{4}M\d\d', r.get('A', ''))]
updated = next(r['A'] for r in rows if r.get('A', '').startswith('Updated on'))
start = next(i for i, r in enumerate(months) if r['A'] == FIRST)
out = {}
for key, name in SERIES.items():
    col = next(c for c, v in head.items() if v.replace('*', '').strip() == name)
    vals = []
    for r in months:
        try:
            vals.append(float(r.get(col, '')))
        except ValueError:
            if not vals:
                raise SystemExit(f'{key}: no first price')
            vals.append(vals[-1])  # a month without one keeps the last
    out[key] = [round(100 * vals[i] / (sum(vals[i - WINDOW:i]) / WINDOW)) for i in range(start, len(vals))]
with open(sys.argv[2], 'w', encoding='utf8', newline='\n') as f:
    f.write('// Made by scripts/prices.py; do not edit.\n')
    f.write(f'// World Bank Commodity Price Data (The Pink Sheet), {updated[0].lower() + updated[1:]}, CC BY 4.0; changed: each month against the five years before it.\n\n')
    f.write(f"/** The first month there is, and each month's price in percent of the average of the sixty months before it. */\nexport const FIRST_MONTH = '{FIRST}';\nexport const PRICE_HISTORY = {{\n")
    for k, v in out.items():
        f.write(f"  {k}: [{', '.join(map(str, v))}],\n")
    f.write('} as const;\nexport type PriceSeries = keyof typeof PRICE_HISTORY;\n')
for k, v in out.items():
    print(k, len(v), min(v), max(v), v[-1])
