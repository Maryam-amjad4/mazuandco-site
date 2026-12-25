#!/usr/bin/env python3
"""Writes the Mazu & Co. pages. From the repo folder:   python3 tools/build.py live .
To add a book: one entry in BOOKS, one drawing in art/, run this again."""
import html, json, pathlib, shutil, sys, datetime
HERE = pathlib.Path(__file__).parent; MODE, OUT = sys.argv[1], pathlib.Path(sys.argv[2]); LIVE = MODE == "live"; SITE = "https://mazuandco.vercel.app"
STORE = "https://www.amazon.com/stores/author/B0H4ZYC6TM/about"; PIN = "https://www.pinterest.com/teammazuandco/"; TODAY = datetime.date.today().isoformat()
BOOKS = [
 dict(id="ocean", slug="big-ocean-adventure", t="The Big Ocean Adventure", a=3, z=10, asin="B0HKVXM16N", c="#58bdf0", img="716GlT9vTVL", pic="octopus", r=-2, facts=1,
  line="50 sea creatures, 50 true facts.", copy="Color the creature, read the fact out loud, and wait for the question. There is always a question.", hint="Pick a crayon, then tap the octopus. Something is hidden in its head.", say="Three hearts. A real octopus has three, and blue blood."),
 dict(id="bug", slug="big-bug-adventure", t="The Big Bug Adventure", a=4, z=9, asin="B0H7SYSQBV", c="#c8e85a", img="71nA6+W1vQL", pic="ladybug", r=1, facts=1,
  line="50 insects, 50 true facts.", copy="Bees, butterflies, ladybugs and the ones nobody wants in the kitchen. Each picture comes with one short fact written for kids.", hint="Pick a crayon and color the page. Then watch the ladybug.", say="Gone. Ladybugs help gardens by eating tiny pests called aphids."),
 dict(id="dinosaur", slug="big-dinosaur-adventure", t="The Big Dinosaur Adventure", a=6, z=10, asin="B0HMJ86FG9", c="#ff9a3c", img="712XRLVNaPL", pic="trex", r=2.2, facts=1,
  line="50 dinosaurs, from T. rex to Triceratops.", copy="For the child who corrects you on the names. Every page has a dinosaur to color and a fact to repeat at dinner.", hint="Color the page to find out what this dinosaur was wearing.", say="Feathers. Some dinosaurs had them, just like birds do today."),
 dict(id="first-dinosaur", slug="my-first-dinosaur-coloring-book", t="My First Dinosaur Coloring Book", a=2, z=4, asin="B0H4YD4HRC", c="#6fcf5b", img="71Cda9cfpYL", pic="longneck", r=1.6, facts=0,
  line="Big, easy dinosaurs for little hands.", copy="Thick lines and simple shapes, so a two year old can stay mostly inside them. Mostly is fine. This is the book we started with.", hint="Big shapes, thick lines. Pick a crayon and tap.", say="All done. It approves."),
 dict(id="construction", slug="construction-vehicles-coloring-book", t="Construction Vehicles Coloring Book", a=2, z=4, asin="B0HFQ916XR", c="#ffd23f", img="713YsknLohL", pic="digger", r=-1.4, facts=0,
  line="Diggers, trucks, excavators and cranes.", copy="For anyone who has ever had to stop the stroller next to a building site. Thick lines, simple shapes, no small fiddly parts.", hint="Color the digger and it goes to work.", say="Up it goes. Next load."),
 dict(id="monster-truck", slug="monster-truck-coloring-book", t="Monster Truck Coloring Book", a=4, z=8, asin="B0H765SB5L", c="#ff8fb8", img="71Tn41fFH5L", pic="truck", r=1, facts=0,
  line="Big wheels, ramps and jumps.", copy="Bold, easy pages with a lot of tire. No facts in this one. It is a book about jumping.", hint="Color the truck. There is a ramp behind it for a reason.", say="There it goes. Color it again and it jumps again."),
]
PICS = [("octopus", "Octopus"), ("ladybug", "Ladybug"), ("trex", "T. rex"), ("longneck", "Long neck, thick lines"), ("digger", "Digger, thick lines"), ("truck", "Monster truck"), ("whale", "Whale")]
SAY = {b["pic"]: (b["hint"], b["say"]) for b in BOOKS}; SAY["whale"] = ("Pick a crayon, then tap any part of the picture.", "Finished. The whale says thank you, loudly.")
STORES = [("com", "United States"), ("co.uk", "United Kingdom"), ("ca", "Canada"), ("com.au", "Australia"), ("de", "Germany"), ("fr", "France"), ("it", "Italy"), ("es", "Spain"), ("nl", "Netherlands"), ("pl", "Poland"), ("se", "Sweden"), ("co.jp", "Japan")]
FLAT = {"": "index.html", "books": "books.html", "color": "color.html", "free": "free.html", "about": "about.html"}
e = html.escape
def L(p, frag=""):
    if LIVE: return "/" + p + frag
    return (FLAT[p] if p in FLAT else "book-" + p.split("/")[-1] + ".html") + frag
A = lambda f: ("/assets/" if LIVE else "assets/") + f
cover = lambda b: f"https://m.media-amazon.com/images/I/{b['img']}._SL800_.jpg" if LIVE else A(f"covers/{b['id']}.webp")
art = lambda n: (HERE / "art" / f"{n}.svg").read_text()
still = lambda n: art(n).replace('class="f"', "").replace('role="img"', 'aria-hidden="true"').split(" aria-label=")[0] + ">" + art(n).split(">", 1)[1].replace('class="f"', "")
img = lambda b, extra="", lazy=True: f'<img class="cov" src="{cover(b)}" alt="Cover of {e(b["t"])}" width="619" height="800"{" loading=lazy" if lazy else ""}{extra}>'
ages = lambda b: f"Ages {b['a']} to {b['z']}"
def pic(n): return f'<figure class="pic" data-pic="{n}" data-hint="{e(SAY[n][0])}" data-say="{e(SAY[n][1])}" aria-label="A picture to color">{art(n)}<div class="wax-row" role="group" aria-label="Crayons"></div><div class="do"><button class="btn auto" type="button">Color it for me</button><a class="btn print" {pdf(n)}>Print it</a></div><p class="hint" aria-live="polite">{e(SAY[n][0])}</p></figure>'
def pdf(n): return f'href="{A("print/" + n + ".pdf")}" target="_blank"' if LIVE else 'href="#" data-live="Prints from the live site"'
def page(path, title, desc, body, cls="", ground="", head="", foot="", scripts=("site.js",), index=True):
    url = f"{SITE}/{path}".rstrip("/") + ("/" if not path else ""); cur = lambda p: ' aria-current="page"' if path == p or (p == "books" and path.startswith("books/")) else ""
    nav = "".join(f'<a class="btn" href="{L(p)}"{cur(p)}>{n}</a>' for p, n in (("books", "Books"), ("color", "Color"), ("free", "Free pages"), ("about", "About")))
    meta = f'''<link rel="canonical" href="{url}"><meta name="robots" content="{'index, follow' if index else 'noindex'}"><meta name="theme-color" content="{ground or '#ffffff'}">
<meta name="google-site-verification" content="0CVEVQMWLe1VEVO2A4I7XPFtpwSoKnx1sBIPoSvUDtM">
<meta property="og:type" content="website"><meta property="og:site_name" content="Mazu &amp; Co."><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/images/logo.png"><link rel="apple-touch-icon" href="/images/logo.png">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-N8F4HZQK31"></script><script>window.dataLayer=window.dataLayer||[];window.gtag=function(){{dataLayer.push(arguments)}};gtag('js',new Date());gtag('config','G-N8F4HZQK31');</script>
<script defer src="/_vercel/insights/script.js"></script>
''' if LIVE else ""
    if LIVE and "og:image" not in head: head += f'<meta property="og:image" content="{SITE}/assets/share.png">'
    doc = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(desc)}">
{meta}{head}{'<link rel="stylesheet" href="' + A("stage.css") + '">' if "home.js" in scripts else ""}<link rel="stylesheet" href="{A("site.css")}">
</head><body class="{cls}"{f' style="--g:{ground};background:{ground}"' if ground else ""}>
<a class="skip" href="#main">Skip to content</a>
<header class="site"><a class="logo" href="{L("")}"><img src="{"/images/logo.png" if LIVE else A("logo.png")}" alt="Mazu &amp; Co. home" width="90" height="54"></a><button class="btn menu" type="button" aria-expanded="false">Menu</button><nav aria-label="Main">{nav}</nav></header>
{body}
<footer class="site" id="about"><b>© {TODAY[:4]} Mazu &amp; Co.</b><nav aria-label="Footer"><a href="{L("books")}">Books</a><a href="{L("color")}">Color</a><a href="{L("free")}">Free pages</a><a href="{L("about")}">About</a><a href="{STORE}">Amazon</a><a href="{PIN}">Pinterest</a></nav></footer>
{"".join(f'<script src="{A(s)}"></script>' for s in scripts)}
</body></html>'''
    f = OUT / ((path or "index") + ".html" if LIVE else L(path) if path in FLAT or path.startswith("books/") else path + ".html"); f.parent.mkdir(parents=True, exist_ok=True); f.write_text(doc)
def shelf(): return '<ul class="shelf">' + "".join(f'<li data-from="{b["a"]}" data-to="{b["z"]}"><a href="{L("books/" + b["slug"])}" style="--c:{b["c"]};--r:{b["r"]}deg">{img(b)}<b>{e(b["t"])}</b><span>{ages(b)}. {e(b["line"])}</span></a></li>' for b in BOOKS) + "</ul>"
org = {"@type": "Organization", "@id": SITE + "/#org", "name": "Mazu & Co.", "url": SITE + "/", "logo": SITE + "/images/logo.png", "sameAs": [STORE, PIN]}
ld = lambda *g: '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": list(g)}, ensure_ascii=False) + "</script>\n"
bookld = lambda b: {"@type": "Book", "name": b["t"], "image": f"https://m.media-amazon.com/images/I/{b['img']}._SL800_.jpg", "bookFormat": "https://schema.org/Paperback", "audience": {"@type": "PeopleAudience", "suggestedMinAge": b["a"], "suggestedMaxAge": b["z"]}, "author": {"@id": SITE + "/#org"}, "url": f"{SITE}/books/{b['slug']}", "sameAs": f"https://www.amazon.com/dp/{b['asin']}"}

# ---- home
page("", "Mazu & Co. | Coloring and Activity Books for Kids", "Coloring books for kids ages 2 to 10. Big easy dinosaurs and trucks for toddlers, and The Big Adventure Collection with 50 true facts in each book. Paperbacks on Amazon.", f'''<canvas id="gl" aria-hidden="true"></canvas>
<div id="gauge" aria-label="How much crayon is left"><svg viewBox="0 0 40 240" aria-hidden="true"><g id="cr"><path d="M8 40h24v200H8z" fill="#fff" stroke="#000" stroke-width="4"/><path d="M8 58h24M8 68h24" stroke="#000" stroke-width="4"/><path id="tip" d="M8 40l7-28h10l7 28z" stroke="#000" stroke-width="4" stroke-linejoin="round"/></g></svg></div>
<main id="main">
<section class="scene" id="blank" style="--h:270" data-poster=".62"><div class="stage"><div class="cap wide" data-show="0 .8"><h1 class="line"><span>We left the</span><br><span>best part</span><br><span>blank.</span></h1><p>Coloring books for ages 2 to 10. Six so far, and three of them come with 50 true facts.</p></div></div></section>
<section class="scene" id="octopus" style="--h:380" data-poster=".85"><div class="stage"><div class="cap" data-show=".06 .5"><h2>An octopus has three hearts.</h2><p>Two for the gills. One for everything else.</p></div><div class="cap" data-show=".5 1"><h2>And blue blood.</h2><p>Kids color. You read the fact aloud. Somebody asks a question you cannot answer.</p><p><a class="btn" href="{L("books/big-ocean-adventure")}">See the ocean book</a></p></div></div></section>
<section id="books" class="band navy"><h2>Six books, no batteries.</h2>{shelf()}<p style="margin-top:56px"><a class="btn" href="{L("books")}">Find the right one by age</a></p></section>
<section id="inside" class="band"><div class="two"><div>{pic("truck")}</div><div><h2>Go on, it jumps.</h2><p class="big">There are seven pictures on this site to color in right here. Finish one and something happens.</p><p style="margin-top:26px"><a class="btn" href="{L("color")}">Open the coloring table</a></p></div></div></section>
<section id="free" class="band sun"><h2>Take the crayon you need.</h2><ul class="doors">{"".join(f'<li><a class="door" href="{u}" style="--c:{c};--w:{w}%"><span><b>{q}</b><em>{t}</em></span></a></li>' for q, t, u, c, w in (("Buying a present?", "Find the right book by age", L("books"), "#ff5a4f", 100), ("Need ten quiet minutes?", "Color online, right now", L("color"), "#58bdf0", 93), ("Teaching a class?", "Print seven free pages", L("free"), "#6fcf5b", 86), ("Want more pages?", "Follow us on Pinterest", PIN, "#ff8fb8", 79)))}</ul></section>
</main>''', cls="home", head=ld(org, {"@type": "WebSite", "@id": SITE + "/#site", "url": SITE + "/", "name": "Mazu & Co.", "publisher": {"@id": SITE + "/#org"}}, {"@type": "ItemList", "name": "Mazu & Co. books", "itemListElement": [{"@type": "ListItem", "position": i + 1, "item": bookld(b)} for i, b in enumerate(BOOKS)]}) if LIVE else "", scripts=("stage.js", "kit.js", "home.js", "site.js"))
# ---- books by age
CR = ["#ff5a4f", "#ff9a3c", "#ffd23f", "#6fcf5b", "#58bdf0", "#8fa8ff", "#b58cff", "#ff8fb8", "#c8e85a"]
page("books", "Coloring books by age, 2 to 10 | Mazu & Co.", "Pick your child's age and see which Mazu & Co. coloring books fit. Thick lines for ages 2 to 4, 50 true facts per book for older kids.", f'''<main id="main"><section class="band navy" style="padding-top:40px"><h1>How old is the artist?</h1><fieldset class="ages"><legend>Pick an age</legend>{"".join(f'<label style="--c:{CR[i]}"><input type="radio" name="age" value="{n}" aria-label="{n} years old"><i>{n}</i></label>' for i, n in enumerate(range(2, 11)))}</fieldset><p id="fit" aria-live="polite">Six books. Pick an age and the right ones stay in color.</p>{shelf()}</section></main>''', ground="#17223f")
# ---- one page per book
for i, b in enumerate(BOOKS):
    other = sorted([x for x in BOOKS if x is not b], key=lambda x: (abs(x["a"] - b["a"]), abs(x["z"] - b["z"]))); same = other[0]; step = next((x for x in sorted(other[1:], key=lambda x: x["a"]) if x["a"] > b["a"]), None); lead = "A step up from here"
    if not step: step = min((x for x in other[1:]), key=lambda x: x["a"]); lead = "For a younger brother or sister"
    kind = "50 true facts" if b["facts"] else "Pictures only, no reading"
    page("books/" + b["slug"], f'{b["t"]}, ages {b["a"]} to {b["z"]} | Mazu & Co.', f'{b["t"]}: {b["line"]} A paperback coloring book for ages {b["a"]} to {b["z"]}. Color a sample picture, then find it on your Amazon.', f'''<main id="main"><div class="top"><h1>{e(b["t"])}</h1><div class="trio"><div>{img(b, f' style="--r:{b["r"]}deg"', False)}</div>
<div class="big"><p style="margin-top:0"><b>{ages(b)}. {kind}.</b></p><p>{e(b["copy"])}</p><div class="where"><label for="store">Your Amazon</label><select id="store">{"".join(f'<option value="{v}">{n}</option>' for v, n in STORES)}</select><a class="btn buy" id="buy" data-book="{b["id"]}" data-asin="{b["asin"]}" href="https://www.amazon.com/dp/{b["asin"]}">Buy the paperback</a></div></div>
<div>{pic(b["pic"])}</div></div></div>
<section class="band navy"><div class="swap">{"".join(f'<a href="{L("books/" + x["slug"])}" style="--c:{x["c"]}">{img(x)}<span><em>{t}</em><b>{e(x["t"])}</b><span>{ages(x)}</span></span></a>' for x, t in ((same, "Same age, different obsession" if abs(same["a"] - b["a"]) < 2 else "Try next"), (step, lead)))}</div></section></main>''', ground=b["c"], head=(ld(org, bookld(b)) + f'<meta property="og:image" content="https://m.media-amazon.com/images/I/{b["img"]}._SL800_.jpg">') if LIVE else "")
# ---- coloring table
page("color", "Color online, free | Mazu & Co.", "Seven pictures to color in your browser with crayons: an octopus, a ladybug, a T. rex, a digger, a monster truck and more. Free, no sign-up.", f'''<main id="main"><div class="band" style="padding-top:20px"><h1 style="font-size:clamp(40px,6vw,96px)">The coloring table</h1><div class="table"><div>{pic("octopus")}</div><ul class="thumbs">{"".join(f'<li><button type="button" data-pic="{n}" data-say="{e(SAY[n][1])}" aria-pressed="{str(n == "octopus").lower()}" aria-label="{t}">{still(n)}</button></li>' for n, t in PICS)}</ul></div></div>{"".join(f'<template id="t-{n}">{art(n)}</template>' for n, _ in PICS)}</main>''', ground="#58bdf0")
# ---- free pages
page("free", "Free coloring pages to print | Mazu & Co.", "Seven free coloring pages to print at home: octopus, ladybug, T. rex, whale, monster truck, and two with extra thick lines for toddlers. No email needed.", f'''<main id="main"><section class="band" style="padding-top:20px"><h1>Take one. Take all seven.</h1><p class="big">Print them as often as you like at home or in class. They fit Letter and A4.</p><ul class="sheets">{"".join(f'<li><a class="sheet" style="--r:{r}deg" {pdf(n)} aria-label="Print the {t} page">{still(n)}</a><b>{t}</b><p style="margin-top:12px"><a class="btn" {pdf(n)} aria-label="Print the {t} page">Print</a></p></li>' for (n, t), r in zip(PICS, (-2, 1.5, -1, 2, -1.6, 1, -2.2)))}</ul></section><section class="band navy"><h2>More of them on Pinterest.</h2><p class="big">New pages, sneak peeks and rainy day ideas go there first.</p><p style="margin-top:26px"><a class="btn" href="{PIN}">Follow us on Pinterest</a></p></section></main>''', ground="#ffd23f")
# ---- about
page("about", "Made by two sisters | Mazu & Co.", "Mazu & Co. is a small creative studio run by two sisters. We design every book ourselves, from the first sketch to the fact on the last page.", f'''<main id="main"><section class="band" style="padding-top:20px"><h1>Made by two sisters</h1><div class="two" style="margin-top:56px"><div data-duet><figure class="pic" style="padding-bottom:14px">{art("whale")}</figure><p><button class="btn" type="button">Color it again</button></p></div><div class="big"><p style=margin-top:0>Mazu &amp; Co. is a small creative studio run by two sisters. We design every book ourselves, from the first sketch to the fact on the last page.</p><p>We started with a dinosaur book for toddlers and grew from there into The Big Adventure Collection. Next on our list are more animals, more facts, and free printable pages you can grab any time.</p><p style="margin-top:28px"><a class="btn" href="{L("books")}">See all six books</a></p></div></div></section></main>''', ground="#ff8fb8")
page("404", "This page is still blank | Mazu & Co.", "Nothing here yet.", f'''<main id="main"><div class="band two" style="padding-top:20px"><div><h1>This page is still blank.</h1><p class="big">The address is wrong or the page has moved. You can color this one in, or go somewhere useful.</p><p style="margin-top:26px"><a class="btn" href="{L("books")}">See the books</a></p></div><div>{pic("whale")}</div></div></main>''', index=False)

dst = OUT / "assets"; shutil.copytree(HERE / "static", dst, dirs_exist_ok=True)
if LIVE:
    shutil.rmtree(dst / "covers", ignore_errors=True); (dst / "logo.png").unlink(missing_ok=True)
    urls = ["", "books", *("books/" + b["slug"] for b in BOOKS), "color", "free", "about"]
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{SITE}/{u}</loc><lastmod>{TODAY}</lastmod></url>\n" for u in urls) + "</urlset>\n")
else: shutil.rmtree(dst / "print", ignore_errors=True)
print(MODE, len(list(OUT.rglob("*.html"))), "pages")
