// Each brand's paper band (the sleeve round the middle of a skein), so the shelf shows which yarn is which brand.
// These are drawn in the spirit of each brand's label (its colors and feel), not copies of the real labels.
//   paper   the band's color
//   stripe  an optional colored strip across the band (top and bottom edges)
//   ink     the mark's color
//   mark    what's printed on the band (sparkle yarn shows a sparkle instead, where the brand has one)
//   font    'hand' (the site's handwriting font) or 'bold'
export const BRANDS = {
  'I Love This Yarn': { paper: '#ece6dc', ink: '#c0392b', mark: '♥', sparkleMark: '✦', font: 'bold' },
  'Big Twist': { paper: '#fbfaf5', stripe: '#1f9db0', ink: '#1f6f8b', mark: 'bt', sparkleMark: '✦', font: 'hand' },
  Caron: { paper: '#ffffff', stripe: '#7a2a6b', ink: '#7a2a6b', mark: 'C', sparkleMark: '✦', font: 'bold' },
}

// A plain kraft-paper band, with the brand's first letter, for any other brand
export function sleeveFor(brand) {
  const known = BRANDS[(Object.keys(BRANDS).find((b) => b.toLowerCase() === String(brand ?? '').trim().toLowerCase())) ?? '']
  if (known) return known
  const letter = String(brand ?? '').trim()[0]?.toUpperCase() ?? '•'
  return { paper: '#d9c4a0', ink: '#6b4a2b', mark: letter, sparkleMark: '✦', font: 'bold' }
}

export const BRAND_NAMES = Object.keys(BRANDS)
