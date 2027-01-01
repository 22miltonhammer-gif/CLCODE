import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { changePassword, checkPassword, finishReset, sendReset, type Session } from '../lib/cloud'
import { deleteOnline, isOthers, link, signOut, sync, useSync, type SyncView } from '../lib/sync'
import { zoned } from '../lib/time'
import { Button, Danger, Screen, Title, field, useNav } from '../training/ui'

const ago = (t: number) => {
  const min = Math.floor((Date.now() - t) / 6e4)
  return min < 1 ? 'just now' : min < 60 ? `${min} min ago` : min < 1440 ? `at ${zoned(t).time}` : `${Math.floor(min / 1440)} ${min < 2880 ? 'day' : 'days'} ago`
}
/** One line on how sync is doing. */
export const syncLine = (v: SyncView) =>
  v.ended ? 'Signed out. Sign in to go on syncing' : !v.email ? 'Optional. Same data on phone and computer' : v.busy && !v.synced ? 'Syncing…' : v.error ?? (v.waiting ? `${v.waiting} ${v.waiting === 1 ? 'change' : 'changes'} waiting` : v.synced ? `Synced ${ago(v.synced)}` : 'Not synced yet')

const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className="mt-3 text-[14px] leading-5 text-[#ff8a80]">{children}</p>
const Note = ({ children }: { children: ReactNode }) => <p className="mt-3 text-[14px] leading-5 text-mute">{children}</p>
const Label = ({ text, children }: { text: string; children: ReactNode }) => <label className="mt-3 block"><span className="mb-1.5 block text-[14px] text-mute">{text}</span>{children}</label>
const SHORT = 8

/** Runs one thing at a time and keeps what went wrong. */
function useTask() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const run = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setProblem('')
    try { await fn() } catch (e) { setProblem((e as Error).message || 'That didn’t work. Try again.') }
    setBusy(false)
  }
  return { busy, problem, run }
}

function NewPassword({ label, email, onSave }: { label: string; email?: string; onSave: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState('')
  const { busy, problem, run } = useTask()
  const submit = (e: FormEvent) => { e.preventDefault(); if (password.length >= SHORT) void run(async () => { await onSave(password); setPassword('') }) }
  return (
    <form onSubmit={submit}>
      {email && <input type="email" autoComplete="username" value={email} readOnly hidden />}
      <Label text="New password"><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} /></Label>
      <p className="mt-1.5 text-[13px] text-mute">At least {SHORT} characters.</p>
      {problem && <Problem>{problem}</Problem>}
      <button disabled={busy || password.length < SHORT} className="press mt-3 h-12 w-full rounded-[14px] bg-line font-semibold disabled:text-mute">{busy ? 'Saving…' : label}</button>
    </form>
  )
}

function SignIn({ first }: { first: string }) {
  const { ended } = useSync()
  const [email, setEmail] = useState(first)
  const [password, setPassword] = useState('')
  const [other, setOther] = useState<Session | null>(null)
  const [sent, setSent] = useState(false)
  const { busy, problem, run } = useTask()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSent(false)
    if (!email.trim() || !password) return
    void run(async () => {
      const s = await checkPassword(email, password)
      if (isOthers(s)) return setOther(s)
      await link(s)
    })
  }
  if (other) return (
    <>
      <p className="leading-6">This device holds data from another account. To use {other.email}, that has to be cleared from here first. What the other account has online stays there.</p>
      {problem && <Problem>{problem}</Problem>}
      <Danger solid sure="Tap again to clear and sign in" className="mt-4 w-full" onClick={() => void run(() => link(other, true))}>{busy ? 'Signing in…' : 'Clear this device and sign in'}</Danger>
      <Button kind="plain" className="mt-2 w-full" onClick={() => setOther(null)}>Cancel</Button>
    </>
  )
  return (
    <form onSubmit={submit}>
      <p className="leading-6 text-soft">{ended ? 'You’re signed out. Everything is still on this device. Sign in to go on syncing.' : 'Comet works without an account. Sign in to have the same data on your phone and computer.'}</p>
      <Label text="Email"><input type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></Label>
      <Label text="Password"><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} /></Label>
      {problem && <Problem>{problem}</Problem>}
      <button disabled={busy || !email.trim() || !password} className="press mt-4 h-[52px] w-full rounded-[14px] bg-hot text-[16px] font-bold text-black disabled:bg-line disabled:text-mute">{busy ? 'One moment…' : 'Sign in'}</button>
      <button type="button" disabled={busy || !email.trim()} onClick={() => void run(async () => { await sendReset(email); setSent(true) })} className="press mt-1 h-11 w-full text-[15px] font-semibold text-hot-text disabled:text-mute">Forgot password</button>
      {sent && <p role="status" className="text-center text-[14px] leading-5 text-soft">If that account exists, an email with a link is on its way.</p>}
      {!ended && <Note>What’s on this device is added to your account. Start with the device that has the most in it: where targets or widgets differ, the account’s are used.</Note>}
    </form>
  )
}

function SignedIn() {
  const v = useSync()
  const [changing, setChanging] = useState(false)
  const [done, setDone] = useState('')
  const { busy, problem, run } = useTask()
  const [, redraw] = useState(0)
  useEffect(() => { const id = setInterval(() => redraw((n) => n + 1), 20_000); return () => clearInterval(id) }, [])
  return (
    <>
      <div className="card p-4">
        <p className="truncate font-semibold">{v.email}</p>
        <p role="status" className={`mt-1 text-[14px] leading-5 ${v.error ? 'text-[#ff8a80]' : 'text-mute'}`}>{syncLine(v)}</p>
        {v.error && v.waiting > 0 && <p className="mt-1 text-[14px] leading-5 text-mute">{v.waiting} {v.waiting === 1 ? 'change is' : 'changes are'} saved here and waiting.</p>}
        <Button kind="plain" disabled={v.busy} className="mt-3 w-full" onClick={() => void sync().catch(() => {})}>{v.busy ? 'Syncing…' : 'Sync now'}</Button>
      </div>
      <Note>Changes sync by themselves, and catch up after being offline. If the same thing was edited on two devices, the newest edit is kept. A running workout or focus timer stays on its device until it’s finished.</Note>
      <Title>Account</Title>
      {done && <p role="status" className="mb-2 text-[14px] text-soft">{done}</p>}
      {changing ? <NewPassword label="Save password" email={v.email ?? ''} onSave={async (p) => { await changePassword(p); setChanging(false); setDone('Password changed.') }} />
        : <Button kind="plain" className="w-full" onClick={() => { setDone(''); setChanging(true) }}>Change password</Button>}
      {problem && <Problem>{problem}</Problem>}
      <Button kind="plain" disabled={busy} className="mt-2 w-full" onClick={() => void run(() => signOut())}>Sign out, keep data here</Button>
      <Danger solid sure="Tap again to clear this device" className="mt-2 w-full" onClick={() => void run(() => signOut(true))}>Sign out and clear this device</Danger>
      <Danger sure="Tap again to delete the online copy" className="mt-2 w-full" onClick={() => void run(deleteOnline)}>Delete the online copy</Danger>
      <p className="mt-1 text-center text-[13px] leading-[18px] text-mute">Signs out all devices. Each keeps the data it has.</p>
    </>
  )
}

export function AccountPage({ reset }: { reset?: 'reset' | 'expired' }) {
  const nav = useNav()
  const { email } = useSync()
  const [step, setStep] = useState(reset)
  const [known, setKnown] = useState('')
  if (step === 'reset') return (
    <Screen title="New password">
      <NewPassword label="Save password" onSave={async (p) => { setKnown(await finishReset(p)); setStep(undefined) }} />
      <Button kind="plain" className="mt-2 w-full" onClick={nav.pop}>Cancel</Button>
    </Screen>
  )
  return (
    <Screen title={email ? 'Sync' : 'Sign in'}>
      {step === 'expired' && <p role="alert" className="mb-3 text-[14px] leading-5 text-[#ff8a80]">That link has expired or was already used. Ask for a new one below.</p>}
      {known && <p role="status" className="mb-3 text-[14px] leading-5 text-soft">Password saved. Use it to sign in on your devices.</p>}
      {email ? <SignedIn /> : <SignIn key={known} first={known} />}
    </Screen>
  )
}
