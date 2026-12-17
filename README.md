# Yarn Preview

See a crochet or knitting pattern in the yarn you actually have before you start.

## Run it

```
npm install
npm run dev
```

## How it works

- **Materials**: your craft drawer. Safety eyes, beads, pearls, marbles, hair clips and anything else, each
  with its color, size, how many you have, a photo, a store link and notes. The eyes here are the ones the
  Picture tool offers.
- **My makes**: the things you've made, with photos, how many you have on hand, the yarn, materials and pattern
  used, and notes. Click a make to unravel the photos of the ones you made; click a photo to name it, say
  which variant it is (flower jellyfish), who you're saving it for, the yarn in it, and when it sold. A sold
  one's photo can stay as an example, or be let go and leave the sale as a tag. **✨ Showcase** makes a page of
  your makes to share: one file (pictures inside) you can send or put online, a read-only copy that leaves out
  notes, who things are saved for, dates, your stash, materials and patterns. Below them, the **pattern library**: PDF patterns (read right on the page) and video or web
  patterns by their link (YouTube plays on the page). Mark what a pattern is (fidget, plushie, scrunchie,
  clothing, bag) and whether it's a variant of another (Flower jellyfish of Jellyfish), then filter by either.
- **Picture tool**: paste a screenshot (Ctrl + V), drop a picture, or click **+**. Then say what it is:
  - **A chart**: the site finds the colors; pick a yarn for each.
  - **A photo of a piece**: make a part for each yarn (Belly, Midbody, Top), fill each one in with the
    magic wand or brush, then pick a yarn for each part. Pieces that share a yarn (a tail that matches the
    top) go in the same part. Light and shadow are kept so the stitches still show.
    **👁️ Find eyes** finds the safety eyes and keeps them as they are (the other parts can't paint over them).
- **My yarn** (the main page): your yarn shelf. Each yarn sits on the shelf as its skeins (one per skein you
  have, up to three), with a tag for its name and count. Click 📷 on a tag to add your photo of the skein; a yarn
  whose color was only guessed takes its color from your photo. Click a skein to fix its colors. Multicolor,
  self-striping, ombre, speckled, stonewash and sparkle yarn are drawn as such.
- **Saved**: one card per pattern. Click one to see all its color options side by side, and **✨ Try new
  colors** to add more. The first save of a painted photo only saves where each part is; every save after that
  adds a color option. Repaint the parts and the next save starts a new pattern.

Everything is kept in your browser (nothing is uploaded).

## Files

| File | What it does |
|---|---|
| `src/yarns.js` | the starting yarn list |
| `src/color.js` | finding colors, the magic wand and brush, painting with yarn |
| `src/eyes.js` | finding safety eyes in a photo, your eye list, drawing eyes |
| `src/materials.js` | the kinds of materials |
| `src/pages/Materials.jsx` | Materials |
| `src/pages/Makes.jsx` | My makes and the pattern library |
| `src/store.js` | saving (localStorage for small things, IndexedDB for pictures) |
| `src/pages/Preview.jsx` | the Picture tool |
| `src/pages/Stash.jsx` | My yarn |
| `src/pages/Looks.jsx` | Saved |
| `src/components/ui.jsx` | buttons, cards, swatches, the yarn picker |
