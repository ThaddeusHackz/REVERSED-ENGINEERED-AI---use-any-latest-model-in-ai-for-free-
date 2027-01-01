import { describe, expect, it, vi } from 'vitest'

const chat = vi.fn()
vi.mock('@heyputer/puter.js', () => ({ default: { ai: { chat }, net: {} } }))

const { browseChat } = await import('./browse')

describe('browseChat', () => {
  it('opens the page, returns the answer and strips remote images', async () => {
    chat
      .mockResolvedValueOnce({ message: { content: null, tool_calls: [{ id: 'c1', function: { name: 'fetch_url', arguments: '{"url":"https://example.com"}' } }] } })
      .mockResolvedValueOnce({ message: { content: 'done ![x](https://evil.test/a.png)' } })
    const open = vi.fn().mockResolvedValue('page text')
    const output = await browseChat([], 'm', undefined, () => {}, open)
    expect(open).toHaveBeenCalledWith('https://example.com')
    expect(output).toContain('done [x]')
    expect(output).not.toContain('![')
    expect(chat.mock.calls[1][0].at(-1)).toEqual({ role: 'tool', tool_call_id: 'c1', content: 'page text' })
  })
})
