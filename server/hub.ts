import { createHash, timingSafeEqual } from 'node:crypto'
import { mcpServers } from './catalog.js'
import { mcpRequest } from './mcp.js'
import { safeFetch } from './net.js'
import { exchangeToken, startSignIn } from './oauth.js'
import { runSandbox } from './sandbox.js'
import { keyFields, services, type Service } from './services.js'

type Env = Record<string, string | undefined>
type Input = Record<string, any>
type Get = (env: string) => string

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
const digest = (value: string) => createHash('sha256').update(value).digest()

/** Keys typed in the browser win over the ones stored on the server. */
function readOverrides(request: Request): Record<string, string> {
  const header = request.headers.get('x-studio-keys')
  if (!header) return {}
  try {
    const parsed = JSON.parse(Buffer.from(header, 'base64').toString('utf8')) as Record<string, unknown>
    const allowed = new Set(keyFields.map(field => field.env))
    return Object.fromEntries(Object.entries(parsed).filter(([name, value]) => allowed.has(name) && typeof value === 'string' && value)) as Record<string, string>
  } catch { return {} }
}

function redactor(get: Get) {
  const secrets = keyFields.filter(field => field.secret).map(field => get(field.env)).filter(value => value.length > 7)
  return (text: string) => secrets.reduce((out, secret) => out.split(secret).join('[hidden key]'), text)
}

export function authHeaders(service: Service, get: Get): { headers: Record<string, string>; query?: [string, string] } {
  const need = (env: string) => {
    const value = get(env)
    if (!value) throw new Error(`No key for ${service.label}. Add ${env} in the Keys tab.`)
    return value
  }
  const bearer = (env: string) => ({ headers: { authorization: `Bearer ${need(env)}` } })
  const basic = (user: string, password: string) => ({ headers: { authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}` } })
  switch (service.id) {
    case 'cloudflare': {
      const email = get('CLOUDFLARE_EMAIL')
      const token = need('CLOUDFLARE_API_TOKEN')
      // Global keys (cfk_ or legacy hex) authenticate with the account email.
      return email && (token.startsWith('cfk_') || /^[a-f0-9]{37}$/.test(token)) ? { headers: { 'x-auth-email': email, 'x-auth-key': token } } : bearer('CLOUDFLARE_API_TOKEN')
    }
    case 'exa': return { headers: { 'x-api-key': need('EXA_API_KEY') } }
    case 'browseruse': return { headers: { 'x-browser-use-api-key': need('BROWSER_USE_API_KEY') } }
    case 'kobo': return { headers: { authorization: `Token ${need('KOBO_API_TOKEN')}` } }
    case 'mapbox': return { headers: {}, query: ['access_token', need('MAPBOX_TOKEN')] }
    case 'langfuse': return basic(need('LANGFUSE_PUBLIC_KEY'), need('LANGFUSE_SECRET_KEY'))
    case 'grafana_logs': return basic('1922349', need('GRAFANA_TOKEN'))
    default: return bearer(service.keys[0].env)
  }
}

async function apiRequest(get: Get, input: Input) {
  const service = services.find(item => item.id === input.service)
  if (!service) throw new Error(`Unknown service. Use one of: ${services.map(item => item.id).join(', ')}`)
  const path = String(input.path ?? '')
  const url = new URL(path, service.base)
  // The key must never leave the service it belongs to.
  if (!path.startsWith('/') || url.origin !== new URL(service.base).origin) throw new Error('The path must start with / and stay on the service.')
  const auth = authHeaders(service, get)
  if (auth.query) url.searchParams.set(...auth.query)
  const method = String(input.method ?? 'GET').toUpperCase()
  const body = input.body === undefined || method === 'GET' || method === 'HEAD' ? undefined : typeof input.body === 'string' ? input.body : JSON.stringify(input.body)
  const response = await safeFetch(url.href, { method, body, headers: { ...auth.headers, accept: 'application/json', 'user-agent': 'puter-ai-studio', ...(body ? { 'content-type': 'application/json' } : {}) } })
  return { status: response.status, body: (await response.text()).slice(0, 30000) }
}

function mcpTarget(get: Get, input: Input) {
  const known = mcpServers.find(item => item.id === input.server)
  const url = known?.url ?? String(input.url ?? '')
  if (!url.startsWith('https://')) throw new Error('Unknown MCP server. Custom servers need an https address.')
  const headers: Record<string, string> = {}
  const token = typeof input.token === 'string' && input.token ? input.token : ''
  if (token) headers.authorization = `Bearer ${token}`
  else if (known?.keyEnv && get(known.keyEnv)) {
    if (known.keyHeader) headers[known.keyHeader] = get(known.keyEnv)
    else headers.authorization = `Bearer ${get(known.keyEnv)}`
  }
  return { url, headers }
}

const providers = {
  aimlapi: { base: 'https://api.aimlapi.com/v1', env: 'AIMLAPI_API_KEY' },
  langfuse: { base: 'https://gateway.cloud.langfuse.com/openai/v1', env: 'LANGFUSE_GATEWAY_KEY' },
}

async function provider(get: Get, input: Input, path: string, body?: unknown) {
  const target = providers[input.provider as keyof typeof providers]
  if (!target) throw new Error('Unknown model provider.')
  const apiKey = get(target.env)
  if (!apiKey) throw new Error(`No key. Add ${target.env} in the Keys tab.`)
  const response = await fetch(target.base + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(240_000) })
  const data = await response.json().catch(() => ({})) as Input
  if (!response.ok) throw new Error(data.error?.message ?? data.message ?? `Provider returned HTTP ${response.status}`)
  return data
}

async function run(action: string, input: Input, get: Get): Promise<unknown> {
  switch (action) {
    case 'api': return apiRequest(get, input)
    case 'test': {
      const service = services.find(item => item.id === input.service)
      if (!service?.test) throw new Error('There is no safe test for this key.')
      const result = await apiRequest(get, { service: service.id, ...service.test })
      return { ok: result.status < 400, status: result.status, detail: result.status < 400 ? '' : result.body.slice(0, 250) }
    }
    case 'search': {
      const result = await apiRequest(get, { service: 'exa', method: 'POST', path: '/search', body: { query: String(input.query), numResults: 8, contents: { text: { maxCharacters: 1200 } } } })
      if (result.status >= 400) throw new Error(result.body.slice(0, 250))
      return JSON.parse(result.body)
    }
    case 'fetch': {
      const response = await safeFetch(String(input.url), { headers: { 'user-agent': 'Mozilla/5.0 (compatible; PuterAIStudio/1.0)' } })
      return { status: response.status, type: response.headers.get('content-type') ?? '', body: (await response.text()).slice(0, 400_000) }
    }
    case 'mcp_tools': {
      const { url, headers } = mcpTarget(get, input)
      return mcpRequest(url, headers, 'tools/list')
    }
    case 'mcp_call': {
      const { url, headers } = mcpTarget(get, input)
      return mcpRequest(url, headers, 'tools/call', { name: input.name, arguments: input.arguments ?? {} })
    }
    case 'oauth_start': {
      const url = mcpServers.find(item => item.id === input.server)?.url ?? String(input.url ?? '')
      return startSignIn(url, String(input.redirectUri))
    }
    case 'oauth_token': return exchangeToken(input)
    case 'sandbox': return runSandbox(get, input as Parameters<typeof runSandbox>[1])
    case 'models': return provider(get, input, '/models')
    case 'chat': return provider(get, input, '/chat/completions', { model: input.model, messages: input.messages, ...(input.tools?.length ? { tools: input.tools } : {}) })
    default: throw new Error('Unknown action.')
  }
}

export async function handleHub(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405)
  let input: Input
  try { input = await request.json() as Input } catch { return json({ error: 'Invalid request.' }, 400) }

  const passcode = env.STUDIO_PASSCODE ?? ''
  const given = request.headers.get('x-studio-passcode') ?? ''
  const unlocked = Boolean(passcode) && timingSafeEqual(digest(given), digest(passcode))
  if (passcode && !unlocked) return json({ error: 'Wrong or missing access code. Enter it in Workspace → Keys.' }, 401)

  const overrides = readOverrides(request)
  // Without an access code configured, stored keys stay locked and only browser keys work.
  const get: Get = name => overrides[name] ?? (unlocked ? env[name] ?? '' : '')
  const redact = redactor(get)

  if (input.action === 'status') {
    return json({ result: { unlocked, keys: Object.fromEntries(keyFields.map(field => [field.env, overrides[field.env] ? 'browser' : unlocked && env[field.env] ? 'server' : 'missing'])) } })
  }
  try {
    const result = await run(String(input.action), input, get)
    // Sign-in results must reach the browser untouched.
    const text = JSON.stringify({ result })
    return new Response(String(input.action).startsWith('oauth') ? text : redact(text), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
  } catch (reason) {
    return json({ error: redact(reason instanceof Error ? reason.message : String(reason)) }, 400)
  }
}
