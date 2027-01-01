import { useEffect, useRef, useState } from 'react'
import { ChevronRight, CloudCheck, CloudOff, Download, LayoutGrid, MonitorDown, RefreshCw, Upload } from 'lucide-react'
import { tick } from '../lib/haptics'
import { useInstall } from '../lib/install'
import { screenReport } from '../lib/screen'
import { backup, restore, setName, setRest, setTargets, useStore } from '../lib/store'
import { eraseDevice, useSync } from '../lib/sync'
import { dayOf } from '../lib/time'
import type { Targets } from '../lib/types'
import { useWide } from '../lib/wide'
import { checkUpdate, restart, signIn, type UpdateState } from '../lib/update'
import { useNav } from '../training/ui'
import { syncLine } from '../extras/Account'
import { Sheet } from './Sheet'

const FIELDS: [keyof Targets, string, string][] = [
  ['p', 'Protein', 'g'], ['c', 'Carbs', 'g'], ['f', 'Fat', 'g'], ['kcal', 'Calories', 'kcal'],
  ['water', 'Water', 'ml'], ['sessions', 'Training', '/wk'],
]

const UPDATE: Record<UpdateState, string> = {
  checking: 'Checking for updates…', current: 'Up to date', ready: 'Update ready. Tap to restart',
  signin: 'Updates are blocked. Tap to sign in to Netlify', offline: 'Offline, can’t check for updates',
  failed: 'The update didn’t load. Tap to try again',
}

function Version() {
  const [state, setState] = useState<UpdateState>('checking')
  const check = () => { setState('checking'); void checkUpdate().then(setState) }
  useEffect(check, [])
  const act = state === 'ready' || state === 'signin'
  return (
    <div className="px-5 text-center text-[13px] text-mute">
      <button disabled={state === 'checking'} onClick={state === 'ready' ? restart : state === 'signin' ? signIn : check}
        className={`press h-11 w-full rounded-[14px] text-[15px] font-semibold ${act ? 'bg-hot text-black' : 'text-soft'}`}>{UPDATE[state]}</button>
      <p className="pt-1">Version {__BUILD__}<br />{screenReport()}</p>
    </div>
  )
}

async function exportBackup() {
  const name = `comet-backup-${dayOf(Date.now())}.json`
  const file = new File([backup()], name, { type: 'application/json' })
  // Installed iOS apps can't download files; the share sheet offers "Save to Files".
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'Backup exported.'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return ''
    }
  }
  const url = URL.createObjectURL(file)
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'Backup exported.'
}

export function SettingsSheet({ targets, name, count, onClose }: { targets: Targets; name: string; count: number; onClose: () => void }) {
  const nav = useNav()
  const { rest } = useStore()
  const wide = useWide()
  const account = useSync()
  const CloudIcon = account.busy ? RefreshCw : account.email && !account.error ? CloudCheck : CloudOff
  const install = useInstall()
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [confirming, setConfirming] = useState(false)

  const importFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const r = restore(await f.text())
      setMessage(`Imported ${r.added} new, updated ${r.updated}${r.skipped ? `, skipped ${r.skipped} unreadable` : ''}.`)
    } catch (e) {
      setMessage((e as Error).message)
    }
  }
  const button = 'press flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] bg-line font-semibold'
  return (
    <Sheet title="Settings" onClose={onClose}>
      <label className="mx-5 mt-1 flex h-[52px] items-center gap-3 rounded-[16px] border border-line bg-bg px-4">
        <span className="font-medium">Your name</span>
        <input key={name} defaultValue={name} maxLength={24} placeholder="Comet" enterKeyHint="done" autoComplete="off" autoCorrect="off"
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onBlur={(e) => { if (e.target.value.trim() !== name) setName(e.target.value.trim()) }}
          className="h-11 min-w-0 flex-1 bg-transparent text-right text-[17px] font-semibold outline-none placeholder:text-mute" />
      </label>
      <button onClick={() => { onClose(); nav.push({ name: 'customize' }) }} className="press mx-5 mt-2 flex h-[52px] w-[calc(100%-40px)] items-center gap-2 rounded-[16px] border border-line bg-bg px-4 font-medium"><LayoutGrid size={18} className="text-hot-text" aria-hidden /> Customize Today</button>
      {wide && install && <button onClick={install} className="press mx-5 mt-2 flex h-[52px] w-[calc(100%-40px)] items-center gap-2 rounded-[16px] border border-line bg-bg px-4 font-medium"><MonitorDown size={18} className="text-hot-text" aria-hidden /> Install Comet as an app</button>}
      <button onClick={() => { onClose(); nav.push({ name: 'account' }) }} className="press mx-5 mt-2 flex min-h-[60px] w-[calc(100%-40px)] items-center gap-3 rounded-[16px] border border-line bg-bg px-4 py-2 text-left">
        <CloudIcon size={18} className="shrink-0 text-hot-text" aria-hidden />
        <span className="min-w-0 flex-1"><span className="block font-medium">{account.email ? 'Sync' : 'Sign in to sync'}</span><span className="block text-[13px] leading-[18px] text-mute">{syncLine(account)}</span></span>
        <ChevronRight size={18} className="shrink-0 text-mute" aria-hidden />
      </button>
      <h3 className="px-5 pt-5 text-[17px] font-bold">Targets</h3>
      <div className="mx-5 mt-2 grid grid-cols-2 gap-2">
        {FIELDS.map(([key, label, unit]) => (
          <label key={key} className="flex h-[52px] min-w-0 items-center gap-1 rounded-[14px] border border-line bg-bg px-3">
            <span className="min-w-0 flex-1 truncate text-[15px]">{label}</span>
            <input key={targets[key]} defaultValue={targets[key]} inputMode="decimal" enterKeyHint="done"
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
              onBlur={(e) => {
                const v = Math.round(+e.target.value.replace(',', '.') * 10) / 10
                if (v > 0 && v < 20000) setTargets({ ...targets, [key]: v })
                else e.target.value = String(targets[key])
              }}
              className="h-11 w-14 bg-transparent text-right text-[17px] font-bold outline-none focus:text-hot-text" />
            <span className="w-7 text-[13px] text-mute">{unit}</span>
          </label>
        ))}
      </div>
      <h3 className="px-5 pt-5 text-[17px] font-bold">Rest days</h3>
      <p className="px-5 text-[14px] text-mute">Days a week you can skip logging without losing your day streak.</p>
      <div role="group" aria-label="Rest days a week" className="mx-5 mt-2 flex gap-1.5">
        {[0, 1, 2, 3].map((n) => <button key={n} aria-pressed={rest === n} onClick={() => { tick(); setRest(n) }} className={`press h-11 flex-1 rounded-[12px] font-semibold ${rest === n ? 'bg-hot text-black' : 'bg-line text-soft'}`}>{n || 'None'}</button>)}
      </div>
      <h3 className="px-5 pt-5 text-[17px] font-bold">Backup</h3>
      <p className="px-5 text-[14px] text-mute">
        {count.toLocaleString('en-GB')} entries{account.email ? '' : ', stored only on this device'}. Importing merges, so nothing here is lost.{account.email ? '' : ' Without signing in, your phone and computer don’t share data: export on one, then import the file on the other.'}{wide && ' You can also drop the file on this window.'}
      </p>
      <div className="mt-2 flex gap-2 px-5">
        <button className={button} onClick={async () => setMessage(await exportBackup())}><Download size={17} /> Export JSON</button>
        <button className={button} onClick={() => file.current!.click()}><Upload size={17} /> Import JSON</button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file"
          onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      <p role="status" className="min-h-6 px-5 pt-1.5 text-[14px] text-soft">{message}</p>
      <div className="mt-1 px-5">
        <button onClick={() => {
          if (!confirming) return setConfirming(true)
          const online = !!account.email
          void eraseDevice()
          setConfirming(false)
          setMessage(online ? 'Everything on this device was erased. Your online copy is still there: sign in to get it back.' : 'Everything on this device was erased.')
        }} onBlur={() => setConfirming(false)}
          className={`press h-12 w-full rounded-[14px] font-semibold ${confirming ? 'bg-danger text-white' : 'text-[#ff8a80]'}`}>
          {confirming ? `Tap again to erase all ${count.toLocaleString('en-GB')} entries` : account.email ? 'Sign out and erase this device' : 'Erase everything'}
        </button>
      </div>
      <Version />
    </Sheet>
  )
}
