import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../../netlify/functions/assistant.mts'
import { recent, snapshot, type Turn } from './assistant'
import { parse } from './parse'
import { DEFAULT_TARGETS, type Entry } from './types'

const now = Date.parse('2026-12-31T14:00:00Z')
const today = '2026-12-31'
const log = (...texts: string[]) => texts.map((t, i) => ({ ...parse(t, now)!.draft, id: `${i}`, created: now }) as Entry)

describe('what the assistant sees', () => {
  const s = snapshot(log('200g chicken breast', 'water 500ml', 'note secret thought', 'todo call bank p1', 'event dentist tomorrow at 15:30', 'weight 78kg', '5km run 25m yesterday'), today, DEFAULT_TARGETS, now)
  it('has today, tasks, events, training and body', () => {
    for (const t of ['2026-12-31, 15:00', '500 ml water', '200g chicken breast', 'Call bank, priority 1', '1 Jan 15:30: Dentist', '78.0 kg', 'Wed 30 Dec: Run, 5 km']) expect(s).toContain(t)
  })
  it('leaves notes out', () => expect(s).not.toContain('secret'))
  it('stays within the size the function accepts', () => {
    const many = log(...Array.from({ length: 300 }, (_, i) => `todo ${'long words '.repeat(60)}${i}`), ...Array(300).fill('200g chicken breast, 1 banana'))
    expect(snapshot(many, today, DEFAULT_TARGETS, now).length).toBeLessThanOrEqual(8000)
  })
  it('sends recent turns, starting with the person', () => {
    const turns = Array.from({ length: 12 }, (_, i): Turn => ({ id: i, role: i % 2 ? 'assistant' : 'user', content: `m${i}`, entries: i % 2 ? ['water 500ml'] : [], at: now })).concat({ id: 12, role: 'user', content: 'x'.repeat(3000), entries: [], at: now })
    const r = recent(turns)
    expect(r[0].role).toBe('user')
    expect(r.length).toBeLessThanOrEqual(9)
    expect(r[1].content).toContain('Suggested: water 500ml')
    expect(r.at(-1)!.content.length).toBe(2000)
  })
})

describe('line forms taught to the assistant', () => {
  it.each([
    ['200g chicken breast, 150g cooked rice, 1 banana', 'food'], ['chicken burrito 750kcal 40p 80c 28f', 'food'], ['chicken burrito 750kcal 40p 80c 28f yesterday', 'food'],
    ['water 500ml', 'metric'], ['push workout 60m', 'workout'], ['5km run 27m', 'workout'], ['bench press 4x8 80kg', 'workout'],
    ['weight 78.4kg', 'metric'], ['steps 9000', 'metric'], ['body fat 15%', 'metric'], ['hrv 60', 'metric'], ['resting hr 52', 'metric'],
    ['todo call the bank tomorrow', 'task'], ['event dentist 14 jan at 15:30', 'event'], ['event team meeting tomorrow 10:00-11:00', 'event'], ['note idea for the garage', 'note'],
  ])('%s', (line, kind) => {
    const p = parse(line, now)!
    expect(p.draft.kind).toBe(kind)
    expect(p.warning).toBeUndefined()
    if (line.includes('750kcal')) expect((p.draft as { items: unknown[] }).items).toMatchObject([{ kcal: 750, p: 40, c: 80, f: 28 }])
  })
})

describe('function', () => {
  let server: Server
  let sent: any
  let answer: [number, unknown]
  const message = (text: string, stop_reason = 'end_turn') => ({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text }], stop_reason, usage: { input_tokens: 1, output_tokens: 1 } })
  const call = (body: unknown) => handler(new Request('http://x/api/assistant', { method: 'POST', body: JSON.stringify(body) }))
  const turns = [{ role: 'user', content: 'hi' }]
  beforeAll(async () => {
    server = createServer((req, res) => {
      let b = ''
      req.on('data', (c) => { b += c }).on('end', () => {
        sent = { url: req.url, ...JSON.parse(b) }
        res.writeHead(answer[0], { 'content-type': 'application/json', 'x-should-retry': 'false' }).end(JSON.stringify(answer[1]))
      })
    })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    process.env.ANTHROPIC_API_KEY = 'test'
    process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterAll(() => { server.close() })
  beforeEach(() => { sent = undefined })

  it('returns the reply and the lines to add', async () => {
    answer = [200, message('{"reply":"Nice.","entries":["water 500ml"]}')]
    const r = await call({ turns, log: 'L' })
    expect(await r.json()).toEqual({ reply: 'Nice.', entries: ['water 500ml'] })
    expect(sent.url).toBe('/v1/messages')
    expect(sent.messages).toEqual([{ role: 'user', content: 'hi\n\n<log>\nL\n</log>' }])
    expect(sent.output_config).toMatchObject({ effort: 'low', format: { type: 'json_schema' } })
  })
  it.each([
    [429, { type: 'error', error: { type: 'rate_limit_error', message: 'x' } }, 429, 'busy'],
    [401, { type: 'error', error: { type: 'authentication_error', message: 'x' } }, 503, 'off'],
    [400, { type: 'error', error: { type: 'invalid_request_error', message: 'x' } }, 502, 'failed'],
    [200, message('', 'refusal'), 422, 'refused'],
    [200, message('{"reply":"cut', 'max_tokens'), 502, 'failed'],
  ])('reports a problem (%i)', async (status, body, out, error) => {
    answer = [status, body]
    const r = await call({ turns, log: '' })
    expect([r.status, await r.json()]).toEqual([out, { error }])
  })
  it('turns away malformed requests without calling the AI', async () => {
    for (const b of [null, {}, { turns: [], log: '' }, { turns: [{ role: 'system', content: 'x' }], log: '' }, { turns, log: 'x'.repeat(8001) }, { turns: [{ role: 'user', content: 'x'.repeat(2001) }], log: '' }])
      expect((await call(b)).status).toBe(400)
    expect(sent).toBeUndefined()
  })
})
