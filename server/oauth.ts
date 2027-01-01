import { createHash, randomBytes } from 'node:crypto'
import { safeFetch } from './net.js'

type Json = Record<string, any>

async function getJson(url: string): Promise<Json | null> {
  try {
    const response = await safeFetch(url, { headers: { accept: 'application/json' } })
    return response.ok ? await response.json() as Json : null
  } catch { return null }
}

function wellKnown(base: string, name: string) {
  const url = new URL(base)
  const path = url.pathname.replace(/\/$/, '')
  return [...new Set([`${url.origin}/.well-known/${name}${path}`, `${url.origin}${path}/.well-known/${name}`, `${url.origin}/.well-known/${name}`])]
}

async function first(urls: string[], accept: (value: Json) => boolean) {
  for (const url of urls) {
    const value = await getJson(url)
    if (value && accept(value)) return value
  }
  return null
}

export async function discover(mcpUrl: string) {
  let resourceUrl = ''
  let scope = ''
  const probe = await safeFetch(mcpUrl, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) })
  const challenge = probe.headers.get('www-authenticate') ?? ''
  resourceUrl = /resource_metadata="([^"]+)"/.exec(challenge)?.[1] ?? ''
  scope = /scope="([^"]+)"/.exec(challenge)?.[1] ?? ''
  await probe.body?.cancel()

  const resource = await first(resourceUrl ? [resourceUrl] : wellKnown(mcpUrl, 'oauth-protected-resource'), value => Array.isArray(value.authorization_servers))
  const issuer: string = resource?.authorization_servers?.[0] ?? new URL(mcpUrl).origin
  const metadata = await first(
    [...wellKnown(issuer, 'oauth-authorization-server'), ...wellKnown(issuer, 'openid-configuration')],
    value => Boolean(value.authorization_endpoint && value.token_endpoint),
  )
  if (!metadata) throw new Error('This server does not publish a sign-in configuration.')
  if (!scope) scope = (resource?.scopes_supported ?? []).join(' ')
  return { metadata, scope, resource: (resource?.resource as string | undefined) ?? mcpUrl }
}

/** Dynamic client registration plus PKCE. The browser keeps the verifier. */
export async function startSignIn(mcpUrl: string, redirectUri: string) {
  const { metadata, scope, resource } = await discover(mcpUrl)
  if (!metadata.registration_endpoint) throw new Error('This server does not allow new apps to sign in. Paste a token instead.')
  const registration = await safeFetch(metadata.registration_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ client_name: 'Puter AI Studio', redirect_uris: [redirectUri], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', ...(scope ? { scope } : {}) }),
  })
  if (!registration.ok) throw new Error(`Sign-in registration was refused (${registration.status}): ${(await registration.text()).slice(0, 200)}`)
  const client = await registration.json() as Json
  const verifier = randomBytes(48).toString('base64url')
  const state = randomBytes(24).toString('base64url')
  const url = new URL(metadata.authorization_endpoint)
  if (url.protocol !== 'https:') throw new Error('Unsafe sign-in address.')
  const query: Record<string, string> = { response_type: 'code', client_id: client.client_id, redirect_uri: redirectUri, state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', resource }
  if (scope) query.scope = scope
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value)
  return { authorizationUrl: url.href, state, verifier, tokenEndpoint: metadata.token_endpoint as string, clientId: client.client_id as string, clientSecret: client.client_secret as string | undefined, redirectUri, resource }
}

export async function exchangeToken(input: Json) {
  const body = new URLSearchParams({ client_id: String(input.clientId), resource: String(input.resource) })
  if (input.clientSecret) body.set('client_secret', String(input.clientSecret))
  if (input.refreshToken) {
    body.set('grant_type', 'refresh_token')
    body.set('refresh_token', String(input.refreshToken))
  } else {
    body.set('grant_type', 'authorization_code')
    body.set('code', String(input.code))
    body.set('redirect_uri', String(input.redirectUri))
    body.set('code_verifier', String(input.verifier))
  }
  const response = await safeFetch(String(input.tokenEndpoint), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: body.toString() })
  const token = await response.json().catch(() => ({})) as Json
  if (!response.ok || !token.access_token) throw new Error(`Sign-in failed: ${token.error_description ?? token.error ?? response.status}`)
  return { accessToken: token.access_token as string, refreshToken: token.refresh_token as string | undefined, expiresAt: token.expires_in ? Date.now() + Number(token.expires_in) * 1000 : undefined }
}
