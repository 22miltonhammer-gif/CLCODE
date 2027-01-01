import type { Muscle } from './types'

/** Half of each figure, for a middle line at x = 50. The other half is its mirror image. */
const FRONT: [Muscle, string][] = [
  ['chest', 'M51 41 L65 39 Q71 45 69 54 Q61 61 51 57Z'],
  ['delts', 'M67 37 Q78 37 79.5 51 L73.5 56 Q72.5 46 67 40Z'],
  ['biceps', 'M73.5 58 L80 53 Q84 63 82 75 L76 77 Q71.5 67 73.5 58Z'],
  ['forearms', 'M76 79.5 L82.5 77.5 Q87 89 86.5 103 L81.5 104 Q76 92 76 79.5Z'],
  ['abs', 'M51 59.5 L59.5 61.5 L60 90 Q57 99 51 102Z'],
  ['obliques', 'M61.5 61 L69 57 Q67.5 72 67.5 80 L69.5 95 L62 91Z'],
  ['quads', 'M52 107 L62 97 L70 99 Q75 119 69 145 L58.5 147 Q52 128 52 107Z'],
  ['calves', 'M59 160 L68.5 158 Q71.5 173 65.5 193 L60.5 193 Q56.5 175 59 160Z'],
]
const BACK: [Muscle, string][] = [
  ['upper', 'M51 29 L57 34 L66 37.5 L67 50 L51 67Z'],
  ['rear', 'M68 37 Q78 37 79.5 51 L74 55.5 Q72 47 69 45Z'],
  ['lats', 'M68 52 L72 57 Q70 73 63 82 L52.5 73 L52.5 68.5Z'],
  ['lower', 'M51 74.5 L61.5 83.5 L62.5 95 L51 98Z'],
  ['triceps', 'M73.5 58 L80 53 Q84 63 82 75 L76 77 Q71.5 67 73.5 58Z'],
  ['forearms', 'M76 79.5 L82.5 77.5 Q87 89 86.5 103 L81.5 104 Q76 92 76 79.5Z'],
  ['glutes', 'M51 100.5 L63 97 Q72 105 70.5 119 Q61 126 51 121.5Z'],
  ['hams', 'M52 125 Q61 129 70.5 122.5 Q72 136 68 151 L58 151 Q52 139 52 125Z'],
  ['calves', 'M57.5 156 L68.5 156 Q73 171 66 192 L60.5 192 Q54.5 173 57.5 156Z'],
]
/** Neck, hands, knees and feet, which hold no muscle group. */
const REST = 'M51 25 L55 25 L55.5 31 L62 36 L51 39Z M82 106 L87.5 105 Q90 113 86 118 Q81 116 82 106Z M59.5 149 L68.5 147 L68.5 156 L59.5 157.5Z M60 195 L66 195 L69.5 203 Q64 206 59 203Z'
const HEAT = ['#3a3a3c', '#7a3a18', '#c24a0a', '#ff7a33']

export type Shade = { level: 0 | 1 | 2 | 3; label: string }
export const Swatch = ({ level }: { level: number }) => <i className="inline-block size-3 rounded-[3px]" style={{ background: HEAT[level] }} />

function Figure({ name, parts, shade, onPick }: { name: string; parts: [Muscle, string][]; shade: (m: Muscle) => Shade; onPick?: (m: Muscle) => void }) {
  const half = (
    <>
      <path d={REST} fill="#2c2c2e" />
      {parts.map(([m, d]) => (
        <path key={m} d={d} fill={HEAT[shade(m).level]} stroke="#1c1c1e" strokeWidth="0.8" strokeLinejoin="round" onClick={onPick && (() => onPick(m))} />
      ))}
    </>
  )
  return (
    <figure className="min-w-0 flex-1">
      {/* The list next to the map gives the same numbers to screen readers. */}
      <svg viewBox="8 2 84 206" className={`block w-full ${onPick ? 'cursor-pointer' : ''}`} aria-hidden>
        <ellipse cx="50" cy="14.5" rx="8.5" ry="10.5" fill="#2c2c2e" />
        {half}
        <g transform="translate(100 0) scale(-1 1)">{half}</g>
      </svg>
      <figcaption className="pt-1 text-center text-[13px] text-mute">{name}</figcaption>
    </figure>
  )
}
export function BodyMap(props: { shade: (m: Muscle) => Shade; onPick?: (m: Muscle) => void }) {
  return <div className="flex gap-3"><Figure name="Front" parts={FRONT} {...props} /><Figure name="Back" parts={BACK} {...props} /></div>
}
