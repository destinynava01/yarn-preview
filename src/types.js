// What a piece is: a pattern in the library, or a saved picture on Saved, can be any of these (a fidget plushie)
export const TYPES = [['fidget', '\u{1F300}', 'Fidget'], ['plushie', '\u{1F9F8}', 'Plushie'], ['scrunchie', '\u{1F380}', 'Scrunchie'], ['clothing', '\u{1F455}', 'Clothing'], ['bag', '\u{1F45C}', 'Bag']]

// A library pattern's types; a variant with none of its own takes its main pattern's
export const typesOf = (p, library) => (p.types?.length ? p.types : library.find((x) => x.id === p.variantOf && x.id !== p.id)?.types ?? [])
