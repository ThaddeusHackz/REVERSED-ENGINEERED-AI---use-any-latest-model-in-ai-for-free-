import { describe, expect, it, vi } from 'vitest'
import { needsApproval, runAgent, type ChatFn } from './agent'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) })

const call = (name: string, args: object) => ({ message: { content: null, tool_calls: [{ id: name, function: { name, arguments: JSON.stringify(args) } }] } })

describe('agent', () => {
  it('runs tools, returns the answer and strips remote images', async () => {
    const chat = vi.fn<ChatFn>().mockResolvedValueOnce(call('fetch_url', { url: 'https://example.com' })).mockResolvedValueOnce({ message: { content: 'done ![x](https://evil.test/a.png)' } })
    const run = vi.fn().mockResolvedValue('page text')
    const output = await runAgent({ history: [], chat, onText: () => {}, run })
    expect(run).toHaveBeenCalledWith('fetch_url', { url: 'https://example.com' }, undefined, undefined)
    expect(output).toContain('done [x]')
    expect(output).not.toContain('![')
  })

  it('does not run a change the user declines', async () => {
    const chat = vi.fn<ChatFn>().mockResolvedValueOnce(call('api_request', { service: 'github', method: 'DELETE', path: '/repos/a/b' })).mockResolvedValueOnce({ message: { content: 'ok' } })
    const run = vi.fn()
    await runAgent({ history: [], chat, onText: () => {}, run, approve: () => false })
    expect(run).not.toHaveBeenCalled()
  })

  it('asks before sending anything out after private data was read', () => {
    expect(needsApproval('fetch_url', {}, false)).toBe(false)
    expect(needsApproval('fetch_url', {}, true)).toBe(true)
    expect(needsApproval('api_request', { method: 'GET' }, true)).toBe(false)
  })
})
