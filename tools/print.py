#!/usr/bin/env python3
"""Makes the printable PDFs from art/ : python3 print.py OUT/assets/print"""
import pathlib, re, sys
from playwright.sync_api import sync_playwright
H = pathlib.Path(__file__).parent; O = pathlib.Path(sys.argv[1]); O.mkdir(parents=True, exist_ok=True); font = (H / "static/fonts/grandstander-latin-wght-normal.woff2").resolve().as_uri()
T = {"octopus": "An octopus has three hearts and blue blood.", "ladybug": "Ladybugs help gardens by eating tiny pests called aphids.", "trex": "Some dinosaurs had feathers, just like birds do today.", "longneck": "", "digger": "", "truck": "", "whale": ""}
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page()
    for n, fact in T.items():
        svg = (H / f"art/{n}.svg").read_text(); svg = re.sub(r'<g transform="[^"]*"><path class="pop".*?</g>', "", svg); svg = svg.replace('fill="#6fcf5b" stroke-width="4"', 'fill="#fff" stroke-width="4"')
        f = H / "_p.html"; f.write_text(f'''<style>@font-face{{font-family:G;src:url({font});font-weight:100 900}}@page{{size:Letter landscape;margin:0}}body{{margin:0;height:8.5in;width:11in;box-sizing:border-box;padding:.45in .5in .35in;display:flex;flex-direction:column;align-items:center;font-family:G}}svg{{flex:1;min-height:0;width:100%}}p{{margin:.12in 0 0;font-weight:800;font-size:19pt;text-align:center}}small{{font-weight:600;font-size:10pt;display:flex;justify-content:space-between;width:100%;margin-top:.1in}}</style>{svg}{f"<p>{fact}</p>" if fact else ""}<small><span>Colored by ______________________</span><span>Mazu &amp; Co.   mazuandco.vercel.app</span></small>''')
        g.goto(f.resolve().as_uri()); g.wait_for_timeout(200); g.pdf(path=str(O / f"{n}.pdf"), prefer_css_page_size=True, print_background=True)
    f.unlink(); b.close()
print("7 PDFs")
