export type McpAuth = 'none' | 'key' | 'oauth' | 'token'

export interface McpServer {
  id: string
  name: string
  url: string
  auth: McpAuth
  link: string
  about: string
  /** Server-side key sent to this exact URL only. */
  keyEnv?: string
  keyHeader?: string
}

const server = (id: string, name: string, url: string, auth: McpAuth, link: string, about: string, keyEnv?: string, keyHeader?: string): McpServer => ({ id, name, url, auth, link, about, keyEnv, keyHeader })

export const mcpServers: McpServer[] = [
  server('browseruse', 'Browser Use', 'https://api.browser-use.com/v3/mcp', 'key', 'https://cloud.browser-use.com/settings', 'A real cloud browser: click, type, log in, fill forms.', 'BROWSER_USE_API_KEY', 'x-browser-use-api-key'),
  server('github', 'GitHub', 'https://api.githubcopilot.com/mcp/', 'key', 'https://github.com/settings/personal-access-tokens/new', 'Code, pull requests, issues.', 'GITHUB_TOKEN'),
  server('vercel', 'Vercel', 'https://mcp.vercel.com', 'key', 'https://vercel.com/docs/mcp', 'Projects, deployments, logs.', 'STUDIO_VERCEL_TOKEN'),
  server('render', 'Render', 'https://mcp.render.com/mcp', 'key', 'https://dashboard.render.com/u/settings#api-keys', 'Services, databases, logs.', 'RENDER_API_KEY'),
  server('resend', 'Resend', 'https://mcp.resend.com/mcp', 'key', 'https://resend.com/api-keys', 'Send email.', 'RESEND_API_KEY'),
  server('context7', 'Context7', 'https://mcp.context7.com/mcp', 'key', 'https://context7.com/dashboard', 'Up-to-date library docs.', 'CONTEXT7_API_KEY'),
  server('mapbox', 'Mapbox', 'https://mcp.mapbox.com/mcp', 'key', 'https://console.mapbox.com/account/access-tokens/', 'Places, routes, maps.', 'MAPBOX_TOKEN'),
  server('agently', 'Agently', 'https://agently.dev/mcp', 'key', 'https://agently.dev', 'Agently docs and help.', 'AGENTLY_API_KEY'),
  server('exa', 'Exa Search', 'https://mcp.exa.ai/mcp', 'none', 'https://docs.exa.ai/reference/exa-mcp', 'Web search.'),
  server('deepwiki', 'DeepWiki', 'https://mcp.deepwiki.com/mcp', 'none', 'https://docs.devin.ai/work-with-devin/deepwiki-mcp', 'Ask questions about any GitHub repo.'),
  server('huggingface', 'Hugging Face', 'https://huggingface.co/mcp', 'none', 'https://huggingface.co/settings/mcp', 'Models, datasets, spaces.'),
  server('firecrawl', 'Firecrawl', 'https://mcp.firecrawl.dev/v2/mcp', 'none', 'https://www.firecrawl.dev/app/api-keys', 'Scrape and crawl sites.'),
  server('cloudflare-docs', 'Cloudflare Docs', 'https://docs.mcp.cloudflare.com/mcp', 'none', 'https://developers.cloudflare.com/agents/model-context-protocol/', 'Cloudflare documentation.'),
  server('langfuse-docs', 'Langfuse Docs', 'https://langfuse.com/api/mcp', 'none', 'https://langfuse.com/docs/docs-mcp', 'Langfuse documentation.'),
  server('composio', 'Composio (Gmail, Drive, 500+ apps)', 'https://connect.composio.dev/mcp', 'oauth', 'https://dashboard.composio.dev', 'The easiest way to connect Gmail, Google Drive, Slack and more.'),
  server('kernel', 'Kernel browsers', 'https://mcp.onkernel.com/mcp', 'oauth', 'https://www.kernel.sh/docs/reference/mcp-server', 'Cloud browsers and Playwright execution.'),
  server('posthog', 'PostHog', 'https://mcp.posthog.com/mcp', 'oauth', 'https://posthog.com/docs/model-context-protocol', 'Product analytics.'),
  server('21st', '21st.dev Magic', 'https://21st.dev/api/mcp', 'oauth', 'https://21st.dev', 'UI components and inspiration.'),
  server('mobbin', 'Mobbin', 'https://api.mobbin.com/mcp', 'oauth', 'https://mobbin.com', 'Real app design references (needs a Mobbin plan).'),
  server('figma', 'Figma', 'https://mcp.figma.com/mcp', 'oauth', 'https://developers.figma.com/docs/figma-mcp-server/', 'Designs. Figma only lets approved apps sign in.'),
  server('notion', 'Notion', 'https://mcp.notion.com/mcp', 'oauth', 'https://developers.notion.com/docs/mcp', 'Pages and databases.'),
  server('linear', 'Linear', 'https://mcp.linear.app/mcp', 'oauth', 'https://linear.app/docs/mcp', 'Issues and projects.'),
  server('supabase', 'Supabase', 'https://mcp.supabase.com/mcp', 'oauth', 'https://supabase.com/docs/guides/getting-started/mcp', 'Databases.'),
  server('sentry', 'Sentry', 'https://mcp.sentry.dev/mcp', 'oauth', 'https://docs.sentry.io/product/sentry-mcp/', 'Errors and traces.'),
  server('stripe', 'Stripe', 'https://mcp.stripe.com', 'oauth', 'https://docs.stripe.com/mcp', 'Payments.'),
  server('cloudflare', 'Cloudflare', 'https://mcp.cloudflare.com/mcp', 'oauth', 'https://developers.cloudflare.com/agents/model-context-protocol/', 'The whole Cloudflare API.'),
  server('grafana', 'Grafana Cloud', 'https://mcp.grafana.com/mcp', 'oauth', 'https://grafana.com/docs/grafana-cloud/', 'Dashboards and queries.'),
  server('puter', 'Puter', 'https://mcp.puter.com/mcp', 'oauth', 'https://docs.puter.com/mcp/', 'Puter files and apps.'),
  server('gmail', 'Gmail (Google official)', 'https://gmailmcp.googleapis.com/mcp/v1', 'token', 'https://developers.google.com/oauthplayground/', 'Needs a Google OAuth access token. Composio is easier.'),
  server('drive', 'Google Drive (Google official)', 'https://drivemcp.googleapis.com/mcp/v1', 'token', 'https://developers.google.com/oauthplayground/', 'Needs a Google OAuth access token. Composio is easier.'),
]
