export interface OAuthToken {
  accessToken: string
  refreshToken?: string
  expiresAt?: number
  tokenEndpoint?: string
  clientId?: string
  clientSecret?: string
  resource?: string
}

export interface CustomServer { id: string; name: string; url: string }

export interface HubSettings {
  agent: boolean
  autopilot: boolean
  passcode: string
  keys: Record<string, string>
  tokens: Record<string, OAuthToken>
  custom: CustomServer[]
}

const STORE = 'studio-hub-v1'
const PENDING = 'studio-oauth-pending'
export const HUB_EVENT = 'studio-hub-change'

const empty: HubSettings = { agent: false, autopilot: false, passcode: '', keys: {}, tokens: {}, custom: [] }

export function loadHub(): HubSettings {
  try { return { ...empty, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') } } catch { return { ...empty } }
}

export function saveHub(patch: Partial<HubSettings>) {
  const next = { ...loadHub(), ...patch }
  localStorage.setItem(STORE, JSON.stringify(next))
  window.dispatchEvent(new Event(HUB_EVENT))
  return next
}

const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))

export async function hub<T = any>(action: string, payload: Record<string, unknown> = {}, signal?: AbortSignal): Promise<T> {
  const { passcode, keys } = loadHub()
  const response = await fetch('/api/hub', {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      ...(passcode ? { 'x-studio-passcode': passcode.trim() } : {}),
      ...(Object.keys(keys).length ? { 'x-studio-keys': toBase64(JSON.stringify(keys)) } : {}),
    },
    body: JSON.stringify({ ...payload, action }),
  })
  const data = await response.json().catch(() => null) as { result?: T; error?: string } | null
  if (!response.ok || !data) throw new Error(data?.error ?? `The workspace server returned HTTP ${response.status}.`)
  return data.result as T
}

/** Returns a usable sign-in token for an MCP server, refreshing it when it has expired. */
export async function tokenFor(serverId: string): Promise<string | undefined> {
  const saved = loadHub().tokens[serverId]
  if (!saved) return undefined
  if (!saved.expiresAt || saved.expiresAt > Date.now() + 60_000 || !saved.refreshToken) return saved.accessToken
  const fresh = await hub<OAuthToken>('oauth_token', { ...saved })
  saveHub({ tokens: { ...loadHub().tokens, [serverId]: { ...saved, ...fresh, refreshToken: fresh.refreshToken ?? saved.refreshToken } } })
  return fresh.accessToken
}

export async function mcp<T = any>(action: 'mcp_tools' | 'mcp_call', serverId: string, extra: Record<string, unknown> = {}, signal?: AbortSignal) {
  const custom = loadHub().custom.find(item => item.id === serverId)
  return hub<T>(action, { server: serverId, url: custom?.url, token: await tokenFor(serverId), ...extra }, signal)
}

export async function signInToServer(serverId: string) {
  const url = loadHub().custom.find(item => item.id === serverId)?.url
  const started = await hub<{ authorizationUrl: string; state: string }>('oauth_start', { server: serverId, url, redirectUri: `${location.origin}/app` })
  sessionStorage.setItem(PENDING, JSON.stringify({ ...started, serverId }))
  location.assign(started.authorizationUrl)
}

let finishing: Promise<string | null> | null = null

/** Completes a sign-in when the provider redirects back with ?code=. */
export function finishSignIn() {
  finishing ??= (async () => {
    const query = new URLSearchParams(location.search)
    const raw = sessionStorage.getItem(PENDING)
    if (!raw || !(query.get('code') || query.get('error'))) return null
    const pending = JSON.parse(raw)
    if (query.get('state') !== pending.state) return null
    sessionStorage.removeItem(PENDING)
    history.replaceState({}, '', location.pathname)
    if (!query.get('code')) throw new Error(`Sign-in was cancelled: ${query.get('error_description') ?? query.get('error')}`)
    const token = await hub<OAuthToken>('oauth_token', { ...pending, code: query.get('code') })
    const { tokenEndpoint, clientId, clientSecret, resource } = pending
    saveHub({ tokens: { ...loadHub().tokens, [pending.serverId]: { ...token, tokenEndpoint, clientId, clientSecret, resource } } })
    return pending.serverId as string
  })()
  return finishing
}
