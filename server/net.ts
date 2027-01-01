import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

export function isPrivateAddress(address: string) {
  const ip = address.toLowerCase()
  if (ip.includes(':')) {
    // Only global unicast IPv6 is allowed; everything local or mapped is rejected.
    return !/^[23]/.test(ip) || ip.startsWith('2002:')
  }
  const [a = 0, b = 0, c = 0] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2))))
    || (a === 198 && (b === 18 || b === 19))
}

/** Refuses addresses that point back into private infrastructure. */
export async function assertPublicUrl(address: string): Promise<URL> {
  const url = new URL(address)
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Only http and https addresses are supported.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const found = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (!found.length || found.some(item => isPrivateAddress(item.address))) throw new Error(`Blocked private address: ${url.hostname}`)
  return url
}

export async function safeFetch(address: string, init: RequestInit = {}, maxHops = 5): Promise<Response> {
  let url = await assertPublicUrl(address)
  for (let hop = 0; hop <= maxHops; hop++) {
    const response = await fetch(url, { ...init, redirect: 'manual', signal: init.signal ?? AbortSignal.timeout(60_000) })
    const location = response.headers.get('location')
    if (response.status < 300 || response.status >= 400 || !location) return response
    // Redirects are only followed for plain reads, so credentials never travel to another host.
    if ((init.method ?? 'GET') !== 'GET') return response
    const next = await assertPublicUrl(new URL(location, url).href)
    if (next.origin !== url.origin) init = { ...init, headers: undefined }
    url = next
  }
  throw new Error('Too many redirects.')
}
