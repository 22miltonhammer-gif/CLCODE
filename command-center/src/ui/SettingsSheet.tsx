import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { backup, eraseAll, restore, setTargets } from '../lib/store'
import { dayOf } from '../lib/time'
import type { Targets } from '../lib/types'
import { Sheet } from './Sheet'

const FIELDS: [keyof Targets, string, string][] = [
  ['p', 'Protein', 'g'], ['c', 'Carbs', 'g'], ['f', 'Fat', 'g'], ['kcal', 'Calories', 'kcal'],
]

async function exportBackup() {
  const name = `command-backup-${dayOf(Date.now())}.json`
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

export function SettingsSheet({ targets, count, onClose }: { targets: Targets; count: number; onClose: () => void }) {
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
  const button = 'press flex h-12 flex-1 items-center justify-center gap-2 border border-edge font-semibold'
  return (
    <Sheet title="Settings" onClose={onClose}>
      <h3 className="px-4 pt-3 text-[13px] font-semibold text-soft">Daily targets</h3>
      <div className="mt-1 grid grid-cols-2 gap-px border-y border-line bg-line">
        {FIELDS.map(([key, label, unit]) => (
          <label key={key} className="flex h-[52px] items-center gap-1 bg-raised px-4">
            <span className="flex-1 text-[15px]">{label}</span>
            <input key={targets[key]} defaultValue={targets[key]} inputMode="numeric" enterKeyHint="done"
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
              onBlur={(e) => {
                const v = Math.round(+e.target.value.replace(',', '.'))
                if (v > 0 && v < 20000) setTargets({ ...targets, [key]: v })
                else e.target.value = String(targets[key])
              }}
              className="num h-11 w-16 bg-transparent text-right text-[16px] outline-none focus:text-ice" />
            <span className="w-7 text-[13px] text-mute">{unit}</span>
          </label>
        ))}
      </div>
      <h3 className="px-4 pt-4 text-[13px] font-semibold text-soft">Backup</h3>
      <p className="px-4 text-[14px] text-mute">
        {count.toLocaleString('en-GB')} entries, stored only on this device. Importing merges, so nothing here is lost.
      </p>
      <div className="mt-2 flex gap-2 px-4">
        <button className={button} onClick={async () => setMessage(await exportBackup())}><Download size={17} /> Export JSON</button>
        <button className={button} onClick={() => file.current!.click()}><Upload size={17} /> Import JSON</button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file"
          onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      <p role="status" className="min-h-6 px-4 pt-1.5 text-[14px] text-soft">{message}</p>
      <div className="mt-1 border-t border-line px-4 pt-3">
        <button onClick={() => {
          if (!confirming) return setConfirming(true)
          eraseAll()
          setConfirming(false)
          setMessage('Everything on this device was erased.')
        }} onBlur={() => setConfirming(false)}
          className={`press h-12 w-full border font-semibold ${confirming ? 'border-danger bg-danger text-black' : 'border-edge text-danger'}`}>
          {confirming ? `Tap again to erase all ${count.toLocaleString('en-GB')} entries` : 'Erase everything'}
        </button>
      </div>
    </Sheet>
  )
}
