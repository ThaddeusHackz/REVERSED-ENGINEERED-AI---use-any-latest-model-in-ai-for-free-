import { useCallback, useEffect, useState } from 'react'
import { mcpServers } from '../../../server/catalog.ts'
import { services, keyFields } from '../../../server/services.ts'
import { memories, PREVIEW_EVENT, sandboxSession, skills } from '../../lib/agent'
import { finishSignIn, HUB_EVENT, hub, loadHub, mcp, saveHub, signInToServer } from '../../lib/hub'
import './workspace.css'

const tabs = ['Agent', 'Keys', 'Connectors', 'Sandbox'] as const
type Tab = typeof tabs[number]
const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason)

function useHub() {
  const [settings, setSettings] = useState(loadHub)
  useEffect(() => {
    const update = () => setSettings(loadHub())
    window.addEventListener(HUB_EVENT, update)
    return () => window.removeEventListener(HUB_EVENT, update)
  }, [])
  return settings
}

type Status = Record<string, string>

function KeyRow({ env, label, link, secret, state, value }: { env: string; label: string; link: string; secret?: boolean; state?: string; value: string }) {
  const [draft, setDraft] = useState('')
  const save = (next: string) => {
    const keys = { ...loadHub().keys }
    if (next) keys[env] = next
    else delete keys[env]
    saveHub({ keys })
    setDraft('')
  }
  return (
    <form className="ws-key" onSubmit={event => { event.preventDefault(); if (draft.trim()) save(draft.trim()) }}>
      <div><label htmlFor={`key-${env}`}>{label}</label><a href={link} target="_blank" rel="noreferrer">Get ↗</a><span className={`ws-pill ${state === 'missing' || !state ? '' : 'on'}`}>{state === 'browser' ? 'your key' : state === 'server' ? 'saved on server' : 'not set'}</span></div>
      <div>
        <input id={`key-${env}`} type={secret ? 'password' : 'text'} autoComplete="off" value={draft} onChange={event => setDraft(event.target.value)} placeholder={value ? 'Saved in this browser. Paste to replace' : 'Paste a new value'} />
        <button type="submit" disabled={!draft.trim()}>Save</button>
        {value && <button type="button" onClick={() => save('')}>Remove</button>}
      </div>
    </form>
  )
}

function Keys({ status, error, refresh }: { status: Status; error: string; refresh: () => void }) {
  const settings = useHub()
  const [code, setCode] = useState(settings.passcode)
  const [results, setResults] = useState<Record<string, string>>({})
  const test = async (id: string) => {
    setResults(previous => ({ ...previous, [id]: 'Testing…' }))
    try {
      const result = await hub<{ ok: boolean; status: number; detail: string }>('test', { service: id })
      setResults(previous => ({ ...previous, [id]: result.ok ? '✓ Works' : `✗ ${result.status} ${result.detail}` }))
    } catch (reason) { setResults(previous => ({ ...previous, [id]: `✗ ${message(reason)}` })) }
  }
  return (
    <>
      <form className="ws-key" onSubmit={event => { event.preventDefault(); saveHub({ passcode: code.trim() }); refresh() }}>
        <div><label htmlFor="ws-code">Access code</label><span className={`ws-pill ${error ? '' : 'on'}`}>{error ? 'locked' : 'unlocked'}</span></div>
        <div><input id="ws-code" type="password" value={code} onChange={event => setCode(event.target.value)} placeholder="Unlocks the keys saved on the server" /><button type="submit">Unlock</button></div>
        {error && <p className="ws-error">{error}</p>}
      </form>
      <p>A value you paste here stays in this browser and replaces the server one. Use Remove to go back.</p>
      {services.map(service => (
        <section key={service.id}>
          <h3>{service.label}{service.test && <button type="button" onClick={() => test(service.id)}>Test</button>}</h3>
          {results[service.id] && <p className="ws-result">{results[service.id]}</p>}
          {service.keys.map(field => <KeyRow key={field.env} {...field} state={status[field.env]} value={settings.keys[field.env] ?? ''} />)}
        </section>
      ))}
      <section><h3>Other</h3>{keyFields.filter(field => field.env === 'AGENTLY_API_KEY').map(field => <KeyRow key={field.env} {...field} state={status[field.env]} value={settings.keys[field.env] ?? ''} />)}</section>
    </>
  )
}

function Connectors({ status }: { status: Status }) {
  const settings = useHub()
  const [results, setResults] = useState<Record<string, string>>({})
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [token, setToken] = useState('')
  const set = (id: string, value: string) => setResults(previous => ({ ...previous, [id]: value }))
  const check = async (id: string) => {
    set(id, 'Connecting…')
    try {
      const result = await mcp<{ tools: { name: string }[] }>('mcp_tools', id)
      set(id, `✓ ${result.tools.length} tools: ${result.tools.slice(0, 6).map(tool => tool.name).join(', ')}${result.tools.length > 6 ? '…' : ''}`)
    } catch (reason) { set(id, `✗ ${message(reason)}`) }
  }
  const signIn = async (id: string) => {
    set(id, 'Opening sign-in…')
    try { await signInToServer(id) } catch (reason) { set(id, `✗ ${message(reason)}`) }
  }
  const disconnect = (id: string) => {
    const tokens = { ...loadHub().tokens }
    delete tokens[id]
    saveHub({ tokens })
    set(id, '')
  }
  const add = () => {
    const id = `custom-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    saveHub({ custom: [...loadHub().custom.filter(item => item.id !== id), { id, name: name.trim(), url: url.trim() }], tokens: token ? { ...loadHub().tokens, [id]: { accessToken: token.trim() } } : loadHub().tokens })
    setName(''); setUrl(''); setToken('')
  }
  const all = [...mcpServers, ...settings.custom.map(item => ({ ...item, auth: 'token' as const, link: item.url, about: 'Your server.', keyEnv: undefined }))]
  return (
    <>
      <ul>
        {all.map(server => {
          const signedIn = Boolean(settings.tokens[server.id])
          const ready = signedIn || server.auth === 'none' || Boolean(server.keyEnv && status[server.keyEnv] && status[server.keyEnv] !== 'missing')
          return (
            <li key={server.id}>
              <div className="ws-row"><a href={server.link} target="_blank" rel="noreferrer">{server.name} ↗</a><span className={`ws-pill ${ready ? 'on' : ''}`}>{ready ? 'ready' : server.auth === 'oauth' ? 'sign in' : 'needs key'}</span></div>
              <p>{server.about}</p>
              <code>{server.url}</code>
              <div className="ws-row">
                <button type="button" onClick={() => check(server.id)}>Test</button>
                {server.auth === 'oauth' && !signedIn && <button type="button" onClick={() => signIn(server.id)}>Sign in</button>}
                {signedIn && <button type="button" onClick={() => disconnect(server.id)}>Disconnect</button>}
                {(server.auth === 'token' || server.auth === 'oauth') && !signedIn && <button type="button" onClick={() => { const value = window.prompt(`Paste an access token for ${server.name}`); if (value) saveHub({ tokens: { ...loadHub().tokens, [server.id]: { accessToken: value.trim() } } }) }}>Use token</button>}
                {server.id.startsWith('custom-') && <button type="button" onClick={() => { disconnect(server.id); saveHub({ custom: loadHub().custom.filter(item => item.id !== server.id) }) }}>Delete</button>}
              </div>
              {results[server.id] && <p className="ws-result">{results[server.id]}</p>}
            </li>
          )
        })}
      </ul>
      <form className="ws-key" onSubmit={event => { event.preventDefault(); if (name.trim() && url.trim().startsWith('https://')) add() }}>
        <h3>Add any MCP server</h3>
        <input aria-label="Server name" value={name} onChange={event => setName(event.target.value)} placeholder="Name" />
        <input aria-label="Server address" value={url} onChange={event => setUrl(event.target.value)} placeholder="https://…/mcp" />
        <input aria-label="Server token" type="password" value={token} onChange={event => setToken(event.target.value)} placeholder="Token (optional)" />
        <button type="submit">Add server</button>
      </form>
    </>
  )
}

function SandboxTab() {
  const [command, setCommand] = useState('node -v && python3 --version && ls')
  const [output, setOutput] = useState('')
  const [busy, setBusy] = useState(false)
  const call = async (op: string) => {
    setBusy(true)
    try {
      const result = await hub<{ stdout?: string; stderr?: string; exitCode?: number; url?: string; stopped?: boolean }>('sandbox', { session: sandboxSession(), op, command })
      setOutput(result.url ?? (result.stopped ? 'Stopped. Files are kept.' : `${result.stdout ?? ''}${result.stderr ?? ''}\n[exit ${result.exitCode}]`))
    } catch (reason) { setOutput(message(reason)) } finally { setBusy(false) }
  }
  return (
    <>
      <p>A private Linux machine on Vercel that you and the AI share. Your keys are never copied into it.</p>
      <form className="ws-key" onSubmit={event => { event.preventDefault(); call('run') }}>
        <textarea aria-label="Command" rows={3} value={command} onChange={event => setCommand(event.target.value)} />
        <div><button type="submit" disabled={busy}>{busy ? 'Working…' : 'Run'}</button><button type="button" disabled={busy} onClick={() => call('url')}>Port 3000 URL</button><button type="button" disabled={busy} onClick={() => call('stop')}>Stop</button></div>
      </form>
      {output && <pre>{output}</pre>}
    </>
  )
}

export default function Workspace() {
  const settings = useHub()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('Agent')
  const [status, setStatus] = useState<Status>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState('')
  const [notes, setNotes] = useState(memories)

  const refresh = useCallback(() => {
    hub<{ keys: Status }>('status').then(result => { setStatus(result.keys); setError('') }).catch(reason => { setStatus({}); setError(message(reason)) })
  }, [])

  useEffect(() => { if (open) { refresh(); setNotes(memories()) } }, [open, refresh, settings.keys, settings.passcode])

  useEffect(() => {
    const show = (event: Event) => setPreview((event as CustomEvent<string>).detail)
    window.addEventListener(PREVIEW_EVENT, show)
    finishSignIn()
      .then(id => { if (id) { setNotice(`Signed in to ${id}.`); setTab('Connectors'); setOpen(true) } })
      .catch(reason => { setNotice(message(reason)); setOpen(true) })
    return () => window.removeEventListener(PREVIEW_EVENT, show)
  }, [])

  return (
    <>
      <button type="button" className="ws-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : settings.agent ? 'Workspace · agent on' : 'Workspace'}</button>
      {preview && (
        <div className="ws-preview" role="dialog" aria-label="Preview">
          <button type="button" onClick={() => setPreview('')}>Close preview</button>
          <iframe title="AI preview" sandbox="allow-scripts" srcDoc={preview} />
        </div>
      )}
      {open && (
        <aside className="ws-drawer" aria-label="AI workspace">
          <nav>{tabs.map(item => <button type="button" key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}</nav>
          {notice && <p className="ws-result">{notice}</p>}
          {tab === 'Agent' && (
            <>
              <label className="ws-check"><input type="checkbox" checked={settings.agent} onChange={event => saveHub({ agent: event.target.checked })} /> <span><strong>Agent mode</strong>Give the model browser, web, code, API and MCP tools.</span></label>
              <label className="ws-check"><input type="checkbox" checked={settings.autopilot} onChange={event => saveHub({ autopilot: event.target.checked })} /> <span><strong>Autopilot</strong>Skip approval questions. The AI can then change, send or delete things with your keys.</span></label>
              <p>Use a model that supports tool calling. On-device models cannot use tools.</p>
              {error && <p className="ws-error">Keys are locked. Open the Keys tab and enter your access code.</p>}
              <h3>Skills</h3>
              <p>{Object.keys(skills).join(' · ')}</p>
              <p>Ask for one by name, for example “use ui-ux-pro-max”.</p>
              <h3>Memory</h3>
              {notes.length ? <><ul>{notes.map(note => <li key={note}>{note}</li>)}</ul><button type="button" onClick={() => { localStorage.removeItem('studio-memory'); setNotes([]) }}>Clear memory</button></> : <p>Nothing remembered yet.</p>}
            </>
          )}
          {tab === 'Keys' && <Keys status={status} error={error} refresh={refresh} />}
          {tab === 'Connectors' && <Connectors status={status} />}
          {tab === 'Sandbox' && <SandboxTab />}
        </aside>
      )}
    </>
  )
}
