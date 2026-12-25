# Mazu & Co.

The website of [Mazu & Co.](https://mazuandco.vercel.app), a small studio run by two sisters who make coloring and activity books for kids ages 2 to 10.

The site works like a coloring book: pages start as black outlines, and crayons fill them in.

## Pages

| Page | Address | What it does |
|---|---|---|
| Home | `/` | A crayon colors the page as you scroll, then the six books |
| Books | `/books` | Pick an age and the books that fit stay in color |
| Book pages | `/books/...` | One page per book, with a picture to color and a link to your Amazon store |
| Color | `/color` | Seven pictures to color online |
| Free pages | `/free` | Seven coloring pages to print |
| About | `/about` | Who we are |

## Run it on your computer

You need Python 3 and Node.

```bash
python3 tools/build.py live .
npx serve .
```

Then open the address it prints. There are no packages to install.

## Change something

The HTML pages are written by a script, so edit the script and not the pages.

| To change | Edit |
|---|---|
| Words, books, links | `tools/build.py` |
| Coloring pictures | `tools/art/*.svg` |
| Colors, layout, crayon behavior | `tools/static/` |

Afterwards run `python3 tools/build.py live .` and commit everything.

**Add a book:** draw its picture in `tools/art/`, add the picture to `PICS` and the book to `BOOKS` in `tools/build.py`, then run the build.

**Remake the printable PDFs** (only when a picture changes):

```bash
pip install playwright && playwright install chromium
python3 tools/print.py assets/print
```

## Folders

```
index.html, books.html, books/ ...   the pages (generated)
assets/                              styles, scripts, fonts, printable PDFs (generated)
images/                              logo
tools/                               the script and sources behind the pages
```

## Publishing

Vercel publishes `main` automatically and makes a preview for every pull request. Visits are counted with Google Analytics and Vercel Web Analytics.

## Rights

Books, covers, logo and drawings © Mazu & Co. The fonts, Grandstander and Atkinson Hyperlegible, are under open licenses kept in `assets/fonts/`.
