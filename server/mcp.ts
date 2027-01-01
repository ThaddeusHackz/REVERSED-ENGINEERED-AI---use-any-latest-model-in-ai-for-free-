import { assertPublicUrl } from './net.js'

const PROTOCOL = '2025-06-18'

interface RpcReply { id?: unknown; result?: unknown; error?: { message?: string } }

/** Reads a JSON or event-stream reply and returns the message answering `id`. */
export async function readReply(response: Response, id: number): Promise<RpcReply> {
  if (!response.headers.get('content-type')?.includes('text/event-stream')) return await response.json() as RpcReply
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      buffer += done ? '\n\n' : decoder.decode(value, { stream: true })
      const events = buffer.split(/\r?\n\r?\n/)
      buffer = events.pop() ?? ''
      for (const event of events) {
        const data = event.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).join('\n')
        if (!data) continue
        const message = JSON.parse(data) as RpcReply
        if (message.id === id) return message
      }
      if (done) throw new Error('The MCP server closed the stream without answering.')
    }
  } finally {
    reader.cancel().catch(() => undefined)
  }
}

export async function mcpRequest(url: string, auth: Record<string, string>, method: string, params: unknown = {}): Promise<unknown> {
  await assertPublicUrl(url)
  let session = ''
  const send = async (body: object) => {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(120_000),
      headers: {
        ...auth,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': PROTOCOL,
        ...(session ? { 'mcp-session-id': session } : {}),
      },
      body: JSON.stringify(body),
    })
    if (response.status === 401 || response.status === 403) throw new Error(`Not authorised (${response.status}). Sign in or update the key for this server.`)
    if (!response.ok) throw new Error(`MCP server returned HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`)
    session = response.headers.get('mcp-session-id') ?? session
    return response
  }
  const call = async (id: number, name: string, value: unknown) => {
    const reply = await readReply(await send({ jsonrpc: '2.0', id, method: name, params: value }), id)
    if (reply.error) throw new Error(reply.error.message ?? 'MCP error')
    return reply.result
  }
  await call(1, 'initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'puter-ai-studio', version: '1.0.0' } })
  await (await send({ jsonrpc: '2.0', method: 'notifications/initialized' })).body?.cancel()
  return call(2, method, params)
}
