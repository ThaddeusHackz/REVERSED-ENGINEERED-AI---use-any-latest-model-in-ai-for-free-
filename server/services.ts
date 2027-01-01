// Shared by the browser and the server. Contains names and links only, never secret values.
export interface KeyField {
  env: string
  label: string
  link: string
  secret?: boolean
}

export interface Service {
  id: string
  label: string
  base: string
  keys: KeyField[]
  hint: string
  /** A harmless read used by the "Test" button. */
  test?: { method: string; path: string; body?: unknown }
}

const key = (env: string, label: string, link: string, secret = true): KeyField => ({ env, label, link, secret })

export const services: Service[] = [
  { id: 'github', label: 'GitHub', base: 'https://api.github.com', keys: [key('GITHUB_TOKEN', 'GitHub token', 'https://github.com/settings/personal-access-tokens/new')], hint: 'Repos, files, branches, pull requests, issues, actions.', test: { method: 'GET', path: '/user' } },
  { id: 'vercel', label: 'Vercel', base: 'https://api.vercel.com', keys: [key('STUDIO_VERCEL_TOKEN', 'Vercel token', 'https://vercel.com/account/settings/tokens'), key('STUDIO_VERCEL_TEAM_ID', 'Vercel team id', 'https://vercel.com/account', false), key('STUDIO_SANDBOX_PROJECT_ID', 'Sandbox project id', 'https://vercel.com/docs/sandbox', false)], hint: 'Deployments and projects. Pass ?teamId= on most paths. Also powers the Linux sandbox.', test: { method: 'GET', path: '/v2/user' } },
  { id: 'render', label: 'Render', base: 'https://api.render.com', keys: [key('RENDER_API_KEY', 'Render API key', 'https://dashboard.render.com/u/settings#api-keys')], hint: 'Services and deploys under /v1.', test: { method: 'GET', path: '/v1/services?limit=1' } },
  { id: 'cloudflare', label: 'Cloudflare', base: 'https://api.cloudflare.com', keys: [key('CLOUDFLARE_API_TOKEN', 'Cloudflare API token or global key', 'https://dash.cloudflare.com/profile/api-tokens'), key('CLOUDFLARE_EMAIL', 'Account email (global key only)', 'https://dash.cloudflare.com/profile', false)], hint: 'Paths start with /client/v4.', test: { method: 'GET', path: '/client/v4/user' } },
  { id: 'exa', label: 'Exa search', base: 'https://api.exa.ai', keys: [key('EXA_API_KEY', 'Exa API key', 'https://dashboard.exa.ai/api-keys')], hint: 'POST /search.', test: { method: 'POST', path: '/search', body: { query: 'test', numResults: 1 } } },
  { id: 'browseruse', label: 'Browser Use', base: 'https://api.browser-use.com', keys: [key('BROWSER_USE_API_KEY', 'Browser Use key', 'https://cloud.browser-use.com/settings')], hint: 'Cloud browser agent. Prefer the browseruse MCP server.', test: { method: 'GET', path: '/api/v3/sessions?page_size=1' } },
  { id: 'context7', label: 'Context7', base: 'https://context7.com', keys: [key('CONTEXT7_API_KEY', 'Context7 key', 'https://context7.com/dashboard')], hint: 'Library docs.', test: { method: 'GET', path: '/api/v2/libs/search?libraryName=react&query=hooks' } },
  { id: 'aimlapi', label: 'AI/ML API', base: 'https://api.aimlapi.com', keys: [key('AIMLAPI_API_KEY', 'AI/ML API key', 'https://aimlapi.com/app/keys')], hint: 'OpenAI-compatible models under /v1.', test: { method: 'POST', path: '/v1/chat/completions', body: { model: 'alibaba/qwen3.7-max', messages: [{ role: 'user', content: 'Reply: ok' }], max_tokens: 64 } } },
  { id: 'resend', label: 'Resend email', base: 'https://api.resend.com', keys: [key('RESEND_API_KEY', 'Resend key', 'https://resend.com/api-keys')], hint: 'POST /emails with from, to, subject, html.' },
  { id: 'kobo', label: 'KoboToolbox', base: 'https://kf.kobotoolbox.org', keys: [key('KOBO_API_TOKEN', 'Kobo API token', 'https://kf.kobotoolbox.org/token/')], hint: 'Forms and submissions under /api/v2.', test: { method: 'GET', path: '/api/v2/assets.json?limit=1' } },
  { id: 'mapbox', label: 'Mapbox', base: 'https://api.mapbox.com', keys: [key('MAPBOX_TOKEN', 'Mapbox token', 'https://console.mapbox.com/account/access-tokens/')], hint: 'Geocoding, directions, static maps. The token is added for you.', test: { method: 'GET', path: '/tokens/v2' } },
  { id: 'wordpress', label: 'WordPress.com', base: 'https://public-api.wordpress.com', keys: [key('WORDPRESS_TOKEN', 'WordPress.com OAuth token', 'https://developer.wordpress.com/apps/')], hint: 'Paths start with /rest/v1.1 or /wp/v2.', test: { method: 'GET', path: '/rest/v1.1/me' } },
  { id: 'posthog', label: 'PostHog', base: 'https://us.posthog.com', keys: [key('POSTHOG_API_KEY', 'PostHog personal API key (phx_)', 'https://us.posthog.com/settings/user-api-keys')], hint: 'Analytics under /api.', test: { method: 'GET', path: '/api/users/@me/' } },
  { id: 'langfuse', label: 'Langfuse', base: 'https://cloud.langfuse.com', keys: [key('LANGFUSE_PUBLIC_KEY', 'Langfuse public key (pk-lf-)', 'https://cloud.langfuse.com'), key('LANGFUSE_SECRET_KEY', 'Langfuse secret key (sk-lf-)', 'https://cloud.langfuse.com')], hint: 'Traces under /api/public.', test: { method: 'GET', path: '/api/public/projects' } },
  { id: 'langfuse_gateway', label: 'Langfuse gateway', base: 'https://gateway.cloud.langfuse.com', keys: [key('LANGFUSE_GATEWAY_KEY', 'Langfuse gateway key', 'https://cloud.langfuse.com')], hint: 'OpenAI-compatible under /openai/v1.', test: { method: 'GET', path: '/openai/v1/models' } },
  { id: 'grafana_logs', label: 'Grafana Loki (write only)', base: 'https://logs-prod-035.grafana.net', keys: [key('GRAFANA_TOKEN', 'Grafana Cloud token', 'https://grafana.com/orgs')], hint: 'POST /loki/api/v1/push with {streams:[{stream:{},values:[["<unix ns>","line"]]}]}.' },
]

export const keyFields: KeyField[] = [
  ...services.flatMap(service => service.keys),
  key('AGENTLY_API_KEY', 'Agently key', 'https://agently.dev'),
]
