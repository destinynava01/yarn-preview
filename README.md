# Yarn Preview

See a crochet or knitting pattern in the yarn you actually have before you start.

## Run it

```
npm install
npm run dev
```

## How it works

- **Fish** (the main page): an estimate of your fish, drawn stitch by stitch. Pick a yarn for the **top**
  (the tail matches it), the **midbody** and the **belly** (the eye ring matches it), choose an eye, and save
  the ones you like. Add your own eyes: a colored safety eye or bead, a googly eye, or a photo of your eye.
- **Picture tool**: paste a screenshot (Ctrl + V), drop a picture, or click **+**. Then say what it is:
  - **A chart**: the site finds the colors; pick a yarn for each.
  - **A photo of a piece**: make a part for each yarn (Belly, Midbody, Top), fill each one in with the
    magic wand or brush, then pick a yarn for each part. Pieces that share a yarn (a tail that matches the
    top) go in the same part. Light and shadow are kept so the stitches still show.
- **My yarn**: your stash. Each card is half the site's color, half your own photo of the skein (click
  📷 to add it). Colors were measured from the store's photos; open a yarn and click your photo to fix one. Multicolor, self-striping, ombre and sparkle yarn are drawn
  as such.
- **Saved**: every fish (and picture look) you save, side by side.

Everything is kept in your browser (nothing is uploaded).

## Files

| File | What it does |
|---|---|
| `src/yarns.js` | the starting yarn list |
| `src/fish.js` | the fish's shape, stitches, and how each kind of yarn colors them |
| `src/components/Fish.jsx` | draws the fish and the eyes |
| `src/pages/FishPage.jsx` | the Fish page and the eye editor |
| `src/color.js` | finding colors, the magic wand and brush, painting with yarn |
| `src/store.js` | saving (localStorage for small things, IndexedDB for pictures) |
| `src/pages/Preview.jsx` | the main page |
| `src/pages/Stash.jsx` | My yarn |
| `src/pages/Looks.jsx` | Saved looks |
| `src/components/ui.jsx` | buttons, cards, swatches, the yarn picker |
