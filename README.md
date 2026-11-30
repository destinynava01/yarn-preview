# Yarn Preview

See a crochet or knitting pattern in the yarn you actually have before you start.

## Run it

```
npm install
npm run dev
```

## How it works

- **Preview**: paste a screenshot (Ctrl + V), drop a picture, or click **+**. Then say what it is:
  - **A chart**: the site finds the colors; pick a yarn for each.
  - **A photo of a piece**: make a part for each yarn (Belly, Midbody, Top), fill each one in with the
    magic wand or brush, then pick a yarn for each part. Pieces that share a yarn (a tail that matches the
    top) go in the same part. Light and shadow are kept so the stitches still show.
- **My yarn**: your stash. Colors start as estimates from the names; open a yarn and use
  **Pick from a photo** to set the real color. Multicolor, self-striping, ombre and sparkle yarn are drawn
  as such.
- **Saved looks**: every combination you save, side by side.

Everything is kept in your browser (nothing is uploaded).

## Files

| File | What it does |
|---|---|
| `src/yarns.js` | the starting yarn list |
| `src/color.js` | finding colors, the magic wand and brush, painting with yarn |
| `src/store.js` | saving (localStorage for small things, IndexedDB for pictures) |
| `src/pages/Preview.jsx` | the main page |
| `src/pages/Stash.jsx` | My yarn |
| `src/pages/Looks.jsx` | Saved looks |
| `src/components/ui.jsx` | buttons, cards, swatches, the yarn picker |
