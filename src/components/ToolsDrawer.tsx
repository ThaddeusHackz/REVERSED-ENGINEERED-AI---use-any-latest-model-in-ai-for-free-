import { useState } from 'react'
import { BROWSING_KEY, browsingEnabled } from '../lib/browse'
import '../styles/tools.css'

const servers: [name: string, endpoint: string, access: string, link: string][] = [
  ['Composio', 'https://connect.composio.dev/mcp', 'Sign in', 'https://dashboard.composio.dev'],
  ['Browser Use', 'https://api.browser-use.com/v3/mcp', 'API key', 'https://cloud.browser-use.com/settings'],
  ['Exa Search', 'https://mcp.exa.ai/mcp', 'No sign-in', 'https://docs.exa.ai/reference/exa-mcp'],
  ['Context7', 'https://mcp.context7.com/mcp', 'No sign-in needed to start', 'https://context7.com/dashboard'],
  ['DeepWiki', 'https://mcp.deepwiki.com/mcp', 'No sign-in', 'https://docs.devin.ai/work-with-devin/deepwiki-mcp'],
  ['Hugging Face', 'https://huggingface.co/mcp', 'No sign-in needed to start', 'https://huggingface.co/settings/mcp'],
  ['Firecrawl', 'https://mcp.firecrawl.dev/v2/mcp', 'API key for full use', 'https://www.firecrawl.dev/app/api-keys'],
  ['Puter', 'https://mcp.puter.com/mcp', 'Sign in', 'https://docs.puter.com/mcp/'],
  ['GitHub', 'https://api.githubcopilot.com/mcp/', 'Token', 'https://github.com/settings/personal-access-tokens/new'],
  ['Linear', 'https://mcp.linear.app/mcp', 'Sign in', 'https://linear.app/docs/mcp'],
  ['Notion', 'https://mcp.notion.com/mcp', 'Sign in', 'https://developers.notion.com/docs/mcp'],
  ['Vercel', 'https://mcp.vercel.com', 'Sign in', 'https://vercel.com/docs/mcp'],
  ['Supabase', 'https://mcp.supabase.com/mcp', 'Sign in', 'https://supabase.com/docs/guides/getting-started/mcp'],
  ['Sentry', 'https://mcp.sentry.dev/mcp', 'Sign in', 'https://docs.sentry.io/product/sentry-mcp/'],
  ['Stripe', 'https://mcp.stripe.com', 'Sign in', 'https://docs.stripe.com/mcp'],
  ['Figma', 'https://mcp.figma.com/mcp', 'Sign in', 'https://developers.figma.com/docs/figma-mcp-server/'],
]

export default function ToolsDrawer() {
  const [open, setOpen] = useState(false)
  const [browsing, setBrowsing] = useState(browsingEnabled)

  const toggle = (value: boolean) => {
    try { localStorage.setItem(BROWSING_KEY, String(value)) } catch { return }
    setBrowsing(value)
  }

  return (
    <>
      <button type="button" className="tools-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : browsing ? 'Tools · web on' : 'Tools'}</button>
      {open && (
        <aside className="tools-drawer" aria-label="Tools and MCP">
          <h2>Web browsing</h2>
          <label><input type="checkbox" checked={browsing} onChange={event => toggle(event.target.checked)} /> Let hosted models open public web pages</label>
          <p>Needs a Puter sign-in and a model that supports tools. On-device models cannot browse. Pages are read only: no clicking or logging in.</p>
          <h2>MCP servers</h2>
          <p>Links and addresses to use in an MCP client. The Studio does not connect to these yet.</p>
          <ul>
            {servers.map(([name, endpoint, access, link]) => (
              <li key={name}><a href={link} target="_blank" rel="noreferrer">{name} ↗</a><span>{access}</span><code>{endpoint}</code></li>
            ))}
          </ul>
        </aside>
      )}
    </>
  )
}
