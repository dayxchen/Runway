/*
 * Merchant logos. Logos come from Hunter's free Logo API
 * (https://hunter.io/api/logo): GET https://logos.hunter.io/{domain} returns
 * the image (PNG, WebP or AVIF), or 404 when it has none. No API key.
 * We need the merchant's domain for that: from the built-in list below,
 * from what the person typed before, or typed now.
 */
import type { Transaction } from './types.js' // .js ending: this file is also used by the server (Node ESM)

/** Common US merchants. Aliases cover other ways people (and banks) write them. */
const KNOWN: { domain: string; names: string[] }[] = [
  // Coffee and food
  { domain: 'starbucks.com', names: ['Starbucks'] },
  { domain: 'dunkindonuts.com', names: ["Dunkin'", 'Dunkin Donuts'] },
  { domain: 'peets.com', names: ["Peet's Coffee", "Peet's"] },
  { domain: 'bluebottlecoffee.com', names: ['Blue Bottle Coffee', 'Blue Bottle'] },
  { domain: 'chipotle.com', names: ['Chipotle'] },
  { domain: 'mcdonalds.com', names: ["McDonald's"] },
  { domain: 'sweetgreen.com', names: ['Sweetgreen'] },
  { domain: 'panerabread.com', names: ['Panera Bread', 'Panera'] },
  { domain: 'chick-fil-a.com', names: ['Chick-fil-A'] },
  { domain: 'tacobell.com', names: ['Taco Bell'] },
  { domain: 'subway.com', names: ['Subway'] },
  { domain: 'dominos.com', names: ["Domino's", "Domino's Pizza"] },
  { domain: 'pizzahut.com', names: ['Pizza Hut'] },
  { domain: 'shakeshack.com', names: ['Shake Shack'] },
  { domain: 'in-n-out.com', names: ['In-N-Out', 'In-N-Out Burger'] },
  { domain: 'doordash.com', names: ['DoorDash'] },
  { domain: 'ubereats.com', names: ['Uber Eats'] },
  { domain: 'grubhub.com', names: ['Grubhub'] },
  // Groceries
  { domain: 'traderjoes.com', names: ["Trader Joe's"] },
  { domain: 'wholefoodsmarket.com', names: ['Whole Foods', 'Whole Foods Market'] },
  { domain: 'safeway.com', names: ['Safeway'] },
  { domain: 'kroger.com', names: ['Kroger'] },
  { domain: 'costco.com', names: ['Costco', 'Costco Wholesale'] },
  { domain: 'aldi.us', names: ['Aldi'] },
  { domain: 'publix.com', names: ['Publix'] },
  { domain: 'heb.com', names: ['H-E-B', 'HEB'] },
  { domain: 'wegmans.com', names: ['Wegmans'] },
  { domain: 'sprouts.com', names: ['Sprouts', 'Sprouts Farmers Market'] },
  { domain: 'instacart.com', names: ['Instacart'] },
  { domain: '7-eleven.com', names: ['7-Eleven', '7 Eleven'] },
  // Shopping
  { domain: 'target.com', names: ['Target'] },
  { domain: 'walmart.com', names: ['Walmart'] },
  { domain: 'amazon.com', names: ['Amazon', 'Amazon.com', 'AMZN Mktp'] },
  { domain: 'cvs.com', names: ['CVS', 'CVS Pharmacy'] },
  { domain: 'walgreens.com', names: ['Walgreens'] },
  { domain: 'homedepot.com', names: ['Home Depot', 'The Home Depot'] },
  { domain: 'lowes.com', names: ["Lowe's"] },
  { domain: 'ikea.com', names: ['IKEA'] },
  { domain: 'bestbuy.com', names: ['Best Buy'] },
  { domain: 'apple.com', names: ['Apple', 'Apple Store'] },
  { domain: 'oldnavy.com', names: ['Old Navy'] },
  { domain: 'gap.com', names: ['Gap'] },
  { domain: 'hm.com', names: ['H&M'] },
  { domain: 'zara.com', names: ['Zara'] },
  { domain: 'uniqlo.com', names: ['Uniqlo'] },
  { domain: 'nike.com', names: ['Nike'] },
  { domain: 'sephora.com', names: ['Sephora'] },
  { domain: 'ulta.com', names: ['Ulta', 'Ulta Beauty'] },
  { domain: 'tjmaxx.com', names: ['TJ Maxx', 'T.J. Maxx'] },
  { domain: 'etsy.com', names: ['Etsy'] },
  { domain: 'ebay.com', names: ['eBay'] },
  // Getting around
  { domain: 'uber.com', names: ['Uber'] },
  { domain: 'lyft.com', names: ['Lyft'] },
  { domain: 'bart.gov', names: ['BART'] },
  { domain: 'amtrak.com', names: ['Amtrak'] },
  { domain: 'shell.com', names: ['Shell'] },
  { domain: 'chevron.com', names: ['Chevron'] },
  { domain: 'southwest.com', names: ['Southwest Airlines'] },
  { domain: 'delta.com', names: ['Delta Air Lines', 'Delta Airlines'] },
  { domain: 'united.com', names: ['United Airlines'] },
  { domain: 'airbnb.com', names: ['Airbnb'] },
  // Subscriptions, bills and fun
  { domain: 'netflix.com', names: ['Netflix'] },
  { domain: 'spotify.com', names: ['Spotify'] },
  { domain: 'hulu.com', names: ['Hulu'] },
  { domain: 'disneyplus.com', names: ['Disney+', 'Disney Plus'] },
  { domain: 'youtube.com', names: ['YouTube', 'YouTube Premium'] },
  { domain: 'verizon.com', names: ['Verizon'] },
  { domain: 'att.com', names: ['AT&T'] },
  { domain: 't-mobile.com', names: ['T-Mobile'] },
  { domain: 'xfinity.com', names: ['Xfinity', 'Comcast'] },
  { domain: 'drafthouse.com', names: ['Alamo Drafthouse'] },
  { domain: 'amctheatres.com', names: ['AMC', 'AMC Theatres'] },
  { domain: 'planetfitness.com', names: ['Planet Fitness'] },
  { domain: 'venmo.com', names: ['Venmo'] },
  { domain: 'paypal.com', names: ['PayPal'] },
]

/** "Trader Joe’s #552" → "trader joes 552": lowercase, no accents, apostrophes or punctuation. */
function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9+&]+/g, ' ')
    .trim()
}

// Longest names first, so "Uber Eats" wins over "Uber".
const LOOKUP = KNOWN.flatMap(({ domain, names }) => names.map((name) => ({ key: normalizeName(name), domain }))).sort(
  (a, b) => b.key.length - a.key.length,
)

/**
 * The domain for a merchant we know: "Starbucks" → "starbucks.com". Also
 * matches bank-style names that start with it ("STARBUCKS #1234 SEATTLE"),
 * but only on a whole word, so "Shellfish Shack" isn't Shell.
 */
export function domainForMerchant(merchant: string | undefined): string | undefined {
  const name = normalizeName(merchant ?? '')
  if (!name) return undefined
  return LOOKUP.find(({ key }) => name === key || name.startsWith(`${key} `))?.domain
}

/**
 * Cleans a typed website into a bare domain, or null if it isn't one:
 * "https://www.Starbucks.com/menu" → "starbucks.com".
 */
export function normalizeDomain(input: string): string | null {
  const text = input.trim().toLowerCase()
  if (!text || /\s/.test(text)) return null
  let host: string
  try {
    host = new URL(text.includes('://') ? text : `https://${text}`).hostname
  } catch {
    return null
  }
  host = host.replace(/^www\./, '').replace(/\.$/, '')
  // A name, a dot, and a real ending: "target.com", "bart.gov", "tesco.co.uk".
  const valid = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)$/.test(host)
  return valid ? host : null
}

/** The domain to show a logo for: the one saved with it, or a known merchant's. */
export function transactionDomain(tx: Pick<Transaction, 'merchant' | 'merchantDomain'>): string | undefined {
  return tx.merchantDomain ?? domainForMerchant(tx.merchant)
}

export function logoUrl(domain: string): string {
  return `https://logos.hunter.io/${encodeURIComponent(domain)}`
}
