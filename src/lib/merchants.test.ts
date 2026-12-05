import { describe, expect, it } from 'vitest'
import { domainForMerchant, logoUrl, normalizeDomain, transactionDomain } from './merchants'

describe('domainForMerchant', () => {
  it('knows common merchants however they are written', () => {
    expect(domainForMerchant('Starbucks')).toBe('starbucks.com')
    expect(domainForMerchant('starbucks')).toBe('starbucks.com')
    expect(domainForMerchant("Trader Joe's")).toBe('traderjoes.com')
    expect(domainForMerchant('Trader Joe’s')).toBe('traderjoes.com')
    expect(domainForMerchant('Trader Joes')).toBe('traderjoes.com')
    expect(domainForMerchant('Target')).toBe('target.com')
    expect(domainForMerchant('H&M')).toBe('hm.com')
    expect(domainForMerchant('Chick-fil-A')).toBe('chick-fil-a.com')
  })

  it('matches bank-style names that start with a known one', () => {
    expect(domainForMerchant('STARBUCKS #1234 SEATTLE WA')).toBe('starbucks.com')
    expect(domainForMerchant('TARGET 00012345')).toBe('target.com')
  })

  it('prefers the longest match', () => {
    expect(domainForMerchant('Uber Eats')).toBe('ubereats.com')
    expect(domainForMerchant('Uber')).toBe('uber.com')
  })

  it('only matches whole words', () => {
    expect(domainForMerchant('Shellfish Shack')).toBeUndefined()
    expect(domainForMerchant("Applebee's")).toBeUndefined()
    expect(domainForMerchant('Delta Dental')).toBeUndefined()
  })

  it('returns nothing for unknown or empty names', () => {
    expect(domainForMerchant('Café Kitsuné')).toBeUndefined()
    expect(domainForMerchant('')).toBeUndefined()
    expect(domainForMerchant(undefined)).toBeUndefined()
  })
})

describe('normalizeDomain', () => {
  it('turns what people type into a bare domain', () => {
    expect(normalizeDomain('starbucks.com')).toBe('starbucks.com')
    expect(normalizeDomain(' https://www.Starbucks.com/menu?x=1 ')).toBe('starbucks.com')
    expect(normalizeDomain('www.target.com')).toBe('target.com')
    expect(normalizeDomain('shop.tesco.co.uk')).toBe('shop.tesco.co.uk')
    expect(normalizeDomain('cafekitsune.com.')).toBe('cafekitsune.com')
  })

  it('rejects things that are not websites', () => {
    expect(normalizeDomain('')).toBeNull()
    expect(normalizeDomain('starbucks')).toBeNull()
    expect(normalizeDomain('star bucks.com')).toBeNull()
    expect(normalizeDomain('192.168.1.1')).toBeNull()
    expect(normalizeDomain('localhost')).toBeNull()
    expect(normalizeDomain('-bad.com')).toBeNull()
  })
})

describe('transactionDomain', () => {
  it('uses the saved domain first, then the built-in list', () => {
    expect(transactionDomain({ merchant: 'Starbucks', merchantDomain: 'starbucks.co.uk' })).toBe('starbucks.co.uk')
    expect(transactionDomain({ merchant: 'Starbucks' })).toBe('starbucks.com')
    expect(transactionDomain({ merchant: 'Corner Deli' })).toBeUndefined()
  })
})

describe('logoUrl', () => {
  it('points at Hunter', () => {
    expect(logoUrl('starbucks.com')).toBe('https://logos.hunter.io/starbucks.com')
  })
})
