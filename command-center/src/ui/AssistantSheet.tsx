import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Check, Plus, TriangleAlert } from 'lucide-react'
import { ask, PER_DAY, snapshot, type Problem, type Turn } from '../lib/assistant'
import { tick } from '../lib/haptics'
import { parse } from '../lib/parse'
import type { Draft, Entry, Targets } from '../lib/types'
import { signIn } from '../lib/update'
import { describe, KIND } from './kit'
import { Sheet } from './Sheet'

const STARTERS = ['What’s left for today?', 'Suggest a dinner that hits my protein', 'How was my week?', 'Plan my training this week']
const PROBLEM: Record<Problem, string> = {
  offline: 'No connection. The assistant needs internet.',
  signin: 'Your Netlify login has expired. Sign in to use the assistant.',
  busy: 'Too many messages at once. Wait a minute and try again.',
  limit: `That was ${PER_DAY} messages today, the daily limit that keeps the app free. It resets at midnight.`,
  off: 'Netlify’s AI isn’t available right now. The free credits may be used up for this month.',
  refused: 'The assistant can’t help with that one.',
  failed: 'No answer came back. Try again.',
}

export type Chat = { turns: Turn[]; added: string[] }
export const EMPTY_CHAT: Chat = { turns: [], added: [] }

function Suggestion({ line, at, added, onAdd }: { line: string; at: number; added: boolean; onAdd: (d: Draft) => void }) {
  const parsed = parse(line, at)
  if (!parsed) return null
  const { Icon, label } = KIND[parsed.draft.kind]
  const { title } = describe({ ...parsed.draft, id: '', created: at } as Entry, '')
  return (
    <div className="flex items-center gap-3 rounded-[16px] border border-line bg-bg py-2 pl-3.5 pr-2">
      <Icon size={18} className="shrink-0 text-hot-text" aria-label={label} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-5">{title}</p>
        <p className="text-[13px] leading-[18px] text-mute">{parsed.warning ?? parsed.summary}</p>
      </div>
      <button disabled={added} onClick={() => { tick(12); onAdd(parsed.draft) }} aria-label={added ? `${title} added` : `Add ${title}`}
        className={`press flex h-11 shrink-0 items-center gap-1 rounded-[14px] px-3 text-[15px] font-bold ${added ? 'text-mute' : 'bg-hot text-black'}`}>
        {added ? <><Check size={16} strokeWidth={2.75} /> Added</> : <><Plus size={16} strokeWidth={2.75} /> Add</>}
      </button>
    </div>
  )
}

export function AssistantSheet({ entries, targets, today, keyboard, chat, setChat, onAdd, onClose }: {
  entries: Entry[]; targets: Targets; today: string; keyboard: boolean
  chat: Chat; setChat: (f: (c: Chat) => Chat) => void; onAdd: (d: Draft) => void; onClose: () => void
}) {
  const { turns, added } = chat
  const [text, setText] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [turns.length, waiting, problem, keyboard])

  const run = async (next: Turn[]) => {
    setProblem(undefined)
    setWaiting(true)
    const res = await ask(next, snapshot(entries, today, targets, Date.now()), today)
    setWaiting(false)
    if ('problem' in res) return setProblem(res.problem)
    tick()
    const reply: Turn = { id: Date.now(), role: 'assistant', content: res.reply, entries: res.entries, at: Date.now() }
    // Closing the sheet doesn't lose an answer that is still on its way.
    setChat((c) => ({ ...c, turns: [...c.turns, reply] }))
  }
  const send = (content: string) => {
    if (!content.trim() || waiting) return
    tick()
    // A question that got no answer is replaced, so the same thing isn't sent twice.
    const kept = turns.at(-1)?.role === 'user' ? turns.slice(0, -1) : turns
    const next: Turn[] = [...kept, { id: Date.now(), role: 'user', content: content.trim(), entries: [], at: Date.now() }]
    setChat((c) => ({ ...c, turns: next }))
    setText('')
    void run(next)
  }

  return (
    <Sheet title="Assistant" onClose={onClose} footer={
      <form data-draft={text || undefined} onSubmit={(e) => { e.preventDefault(); send(text) }}
        className={`shrink-0 border-t border-line px-3 pt-2 ${keyboard ? 'pb-2' : 'pb-[max(12px,env(safe-area-inset-bottom))]'}`}>
        <div className="flex h-[52px] items-center rounded-[18px] border border-line bg-bg pr-1">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label="Message" placeholder="Ask, or tell me what to log"
            type="text" enterKeyHint="send" autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent pl-4 text-[17px] caret-hot outline-none placeholder:text-mute" />
          <button disabled={!text.trim() || waiting} aria-label="Send" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}
            className="press grid size-11 place-items-center rounded-[14px] bg-hot text-white disabled:opacity-40"><ArrowUp size={22} strokeWidth={2.75} /></button>
        </div>
      </form>
    }>
      <div className="min-h-[38vh] px-4 pb-1" aria-live="polite">
        {!turns.length && (
          <>
            <p className="px-1 pb-3 text-[15px] leading-[21px] text-soft">Ask about your day, or say what you ate or planned and add it with one tap.</p>
            <div className="flex flex-col gap-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} className="press min-h-12 rounded-[16px] border border-line bg-bg px-4 text-left text-[15px] font-semibold">{s}</button>
              ))}
            </div>
            <p className="px-1 pt-3 text-[13px] leading-[18px] text-mute">Your messages and a summary of your log go to Claude through Netlify. Your name and notes stay on this device.</p>
          </>
        )}
        {turns.map((t) => t.role === 'user' ? (
          <p key={t.id} className="mb-4 w-fit max-w-[85%] whitespace-pre-wrap rounded-[18px] bg-line px-4 py-2.5 text-[16px] leading-[22px] [margin-left:auto] [overflow-wrap:anywhere]">{t.content}</p>
        ) : (
          <div key={t.id} className="rise mb-5">
            <p className="whitespace-pre-wrap px-1 text-[16px] leading-[23px] [overflow-wrap:anywhere]">{t.content}</p>
            {t.entries.length > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                {t.entries.map((line, i) => {
                  const key = `${t.id}-${i}`
                  return <Suggestion key={key} line={line} at={t.at} added={added.includes(key)}
                    onAdd={(d) => { onAdd(d); setChat((c) => ({ ...c, added: [...c.added, key] })) }} />
                })}
              </div>
            )}
          </div>
        ))}
        {waiting && <p role="status" className="animate-pulse px-1 pb-4 text-[16px] text-mute">Thinking…</p>}
        {problem && (
          <div role="alert" className="mb-4 rounded-[16px] border border-line bg-bg px-4 py-3">
            <p className="flex items-start gap-2 text-[15px] leading-5"><TriangleAlert size={16} className="mt-0.5 shrink-0 text-hot-text" /> {PROBLEM[problem]}</p>
            {problem === 'signin' ? <button onClick={signIn} className="press mt-1 h-11 text-[15px] font-bold text-hot-text">Sign in to Netlify</button>
              : problem !== 'limit' && problem !== 'refused' && <button onClick={() => void run(turns)} className="press mt-1 h-11 text-[15px] font-bold text-hot-text">Try again</button>}
          </div>
        )}
        <div ref={end} />
      </div>
    </Sheet>
  )
}
