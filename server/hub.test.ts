// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleHub } from './hub.js'
import { isPrivateAddress } from './net.js'

const env = { STUDIO_PASSCODE: 'open-sesame', GITHUB_TOKEN: 'server-secret-token' }
const request = (body: object, headers: Record<string, string> = {}) => new Request('http://x/api/hub', { method: 'POST', headers, body: JSON.stringify(body) })
const unlocked = { 'x-studio-passcode': 'open-sesame' }

describe('workspace hub', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('rejects a missing or wrong access code', async () => {
    expect((await handleHub(request({ action: 'status' }), env)).status).toBe(401)
    expect((await handleHub(request({ action: 'status' }, { 'x-studio-passcode': 'nope' }), env)).status).toBe(401)
  })

  it('keeps server keys locked when no access code is configured', async () => {
    const data = await (await handleHub(request({ action: 'status' }), { GITHUB_TOKEN: 'server-secret-token' })).json()
    expect(data.result.keys.GITHUB_TOKEN).toBe('missing')
  })

  it('never sends a key to another host', async () => {
    for (const path of ['//evil.test/x', 'https://evil.test/x', '@evil.test']) {
      const response = await handleHub(request({ action: 'api', service: 'github', path }, unlocked), env)
      expect(response.status).toBe(400)
    }
  })

  it('lets a browser key win and hides keys echoed by an API', async () => {
    const fetcher = vi.fn(async (_url: URL, init: RequestInit) => new Response(`echo ${(init.headers as Record<string, string>).authorization}`))
    vi.stubGlobal('fetch', fetcher)
    const keys = Buffer.from(JSON.stringify({ GITHUB_TOKEN: 'browser-secret-token' })).toString('base64')
    const response = await handleHub(request({ action: 'api', service: 'github', path: '/user' }, { ...unlocked, 'x-studio-keys': keys }), { ...env, STUDIO_PASSCODE: 'open-sesame' })
    const text = await response.text()
    expect(fetcher).toHaveBeenCalled()
    expect(text).toContain('[hidden key]')
    expect(text).not.toContain('browser-secret-token')
  })

  it('recognises private addresses', () => {
    for (const address of ['127.0.0.1', '10.0.0.8', '169.254.169.254', '192.168.1.1', '::1', '::ffff:127.0.0.1', 'fd00::1']) expect(isPrivateAddress(address)).toBe(true)
    expect(isPrivateAddress('140.82.112.3')).toBe(false)
    expect(isPrivateAddress('192.0.78.23')).toBe(false)
  })
})
