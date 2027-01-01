import { tick } from '../lib/haptics'

export type Message = { id: number; text: string; undo: () => void }
export const Toast = ({ toast, onDone }: { toast: Message; onDone: () => void }) => (
  <div className="rise flex h-12 items-center justify-between rounded-[16px] border border-fill bg-line pl-4 shadow-[0_8px_24px_rgba(0,0,0,.5)]">
    <span className="min-w-0 truncate text-[14px]">{toast.text}</span>
    <button onClick={() => { tick(); toast.undo(); onDone() }} className="press h-11 shrink-0 px-4 text-[15px] font-bold text-hot-text">Undo</button>
  </div>
)
