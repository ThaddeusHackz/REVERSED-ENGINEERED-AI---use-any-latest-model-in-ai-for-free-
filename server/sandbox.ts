import { Sandbox } from '@vercel/sandbox'

const clip = (text: string) => text.length > 16000 ? `${text.slice(0, 8000)}\n…\n${text.slice(-8000)}` : text

export async function runSandbox(get: (env: string) => string, input: { session: string; op: string; command?: string; path?: string; content?: string }) {
  const token = get('STUDIO_VERCEL_TOKEN')
  const teamId = get('STUDIO_VERCEL_TEAM_ID')
  const projectId = get('STUDIO_SANDBOX_PROJECT_ID')
  if (!token || !teamId || !projectId) throw new Error('The sandbox needs a Vercel token, team id and project id (Keys tab).')
  const name = `studio-${input.session.replace(/[^a-z0-9]/gi, '').slice(0, 24) || 'default'}`
  // No API keys are ever copied into the machine: code there is untrusted.
  const sandbox = await Sandbox.getOrCreate({ name, token, teamId, projectId, timeout: 10 * 60_000, ports: [3000], resume: true })

  if (input.op === 'run') {
    const result = await sandbox.runCommand({ cmd: 'bash', args: ['-lc', String(input.command)], signal: AbortSignal.timeout(240_000) })
    return { exitCode: result.exitCode, stdout: clip(await result.stdout()), stderr: clip(await result.stderr()) }
  }
  if (input.op === 'write') {
    await sandbox.writeFiles([{ path: String(input.path), content: Buffer.from(String(input.content ?? '')) }])
    return { written: input.path }
  }
  if (input.op === 'read') {
    const file = await sandbox.readFileToBuffer({ path: String(input.path) })
    if (!file) throw new Error('File not found.')
    return { content: clip(file.toString('utf8')) }
  }
  if (input.op === 'url') return { url: sandbox.domain(3000) }
  if (input.op === 'stop') {
    await sandbox.stop()
    return { stopped: true }
  }
  throw new Error('Unknown sandbox operation.')
}
