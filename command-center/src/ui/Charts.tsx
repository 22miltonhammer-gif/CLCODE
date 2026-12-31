import { useState, type MouseEvent } from 'react'

export type Point = { label: string; value: number }
type Props = { points: Point[]; color: string; format: (v: number) => string; name: string; height?: number }

const W = 366
const describe = ({ name, points, format }: Props) =>
  `${name}. ${points.map((p) => `${p.label}: ${format(p.value)}`).join('; ')}`

/** Tapping picks a point; tapping it again goes back to the latest. */
function usePick(n: number, centers: (i: number) => number) {
  const [picked, setPicked] = useState<number | null>(null)
  const i = picked !== null && picked < n ? picked : n - 1
  const onClick = (e: MouseEvent<SVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * W
    let best = 0
    for (let k = 1; k < n; k++) if (Math.abs(centers(k) - x) < Math.abs(centers(best) - x)) best = k
    setPicked(best === picked || best === n - 1 ? null : best)
  }
  return { i, onClick }
}

const Readout = ({ p, format }: { p: Point; format: Props['format'] }) => (
  <div className="flex items-baseline justify-between px-3">
    <span className="text-[20px] font-semibold leading-6">{format(p.value)}</span>
    <span className="text-[13px] text-mute">{p.label}</span>
  </div>
)

export function Line(props: Props) {
  const { points, color, format, height = 84 } = props
  const values = points.map((p) => p.value)
  const min = Math.min(...values), max = Math.max(...values)
  const span = max - min || 1
  const x = (i: number) => (points.length === 1 ? W - 8 : 8 + (i / (points.length - 1)) * (W - 16))
  const y = (v: number) => (max === min ? height / 2 : 10 + (1 - (v - min) / span) * (height - 20))
  const { i, onClick } = usePick(points.length, x)
  return (
    <div className="pb-3">
      <Readout p={points[i]} format={format} />
      <svg viewBox={`0 0 ${W} ${height}`} className="mt-1 block w-full px-3" onClick={onClick} role="img" aria-label={describe(props)}>
        <path d={`M0 ${height - .5}H${W}`} stroke="#1a1a1a" />
        <path d={`M${x(i)} 0V${height}`} stroke="#333840" />
        <polyline points={points.map((p, k) => `${x(k)},${y(p.value)}`).join(' ')} fill="none" stroke={color}
          strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(i)} cy={y(points[i].value)} r="5" fill={color} stroke="#000" strokeWidth="2" />
      </svg>
    </div>
  )
}

export function Bars(props: Props & { max?: number }) {
  const { points, color, format, height = 48 } = props
  const top = Math.max(props.max ?? 0, ...points.map((p) => p.value)) || 1
  const slot = W / points.length
  const w = Math.min(24, slot - 6)
  const x = (i: number) => slot * (i + 0.5)
  const { i, onClick } = usePick(points.length, x)
  return (
    <div className="pb-3">
      <Readout p={points[i]} format={format} />
      <svg viewBox={`0 0 ${W} ${height}`} className="mt-1 block w-full px-3" onClick={onClick} role="img" aria-label={describe(props)}>
        <rect width={W} height={height} fill="transparent" />
        {points.map((p, k) => {
          const h = Math.max(p.value ? 3 : 0, (p.value / top) * (height - 2))
          return (
            <g key={p.label}>
              <rect x={x(k) - w / 2} y={height - h} width={w} height={h} fill={color} opacity={k === i ? 1 : 0.45} />
              <rect x={x(k) - w / 2} y={height - 1} width={w} height="1" fill="#333840" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
