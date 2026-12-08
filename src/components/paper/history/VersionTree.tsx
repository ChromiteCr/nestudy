import { useMemo, type ReactNode } from 'react'
import { RotateCcw, Tag } from 'lucide-react'
import type { SnapshotView } from '@/lib/api'
import { clockLabel, layoutTree, versionTitle, whoLabel } from '@/lib/paper/history'
import { cn } from '@/lib/utils'

const DAY_ROW = 30
const VERSION_ROW = 56
const TRUNK_X = 14
const LANE_START = 28
const LANE_GAP = 10

/**
 * 历史模式右栏：版本树，仿 GitHub 的提交历史。一条竖线串起所有版本，按北京时间每天一个日期节点；
 * 命名版本实心带标签，自动保存空心，「恢复到 X」从旁边一条支线连回 X。
 *
 * 行高固定：支线按行号就能画，不用等渲染完再量每一行多高
 */
export function VersionTree({
  versions,
  selectedId,
  now,
  onSelect,
  menu,
}: {
  versions: SnapshotView[]
  selectedId: string | null
  now: number
  onSelect: (id: string) => void
  menu: (version: SnapshotView) => ReactNode
}) {
  const layout = useMemo(() => layoutTree(versions, now), [versions, now])
  if (layout.rows.length === 0) return null

  const tops: number[] = []
  let height = 0
  for (const row of layout.rows) {
    tops.push(height)
    height += row.type === 'day' ? DAY_ROW : VERSION_ROW
  }
  const rail = LANE_START + layout.lanes * LANE_GAP + 6
  const middle = (index: number) => tops[index]! + (layout.rows[index]!.type === 'day' ? DAY_ROW : VERSION_ROW) / 2

  return (
    <div className="relative" style={{ height }}>
      <svg className="pointer-events-none absolute top-0 left-0" width={rail} height={height} aria-hidden>
        <line
          x1={TRUNK_X}
          x2={TRUNK_X}
          y1={middle(0)}
          y2={middle(layout.rows.length - 1)}
          strokeWidth={2}
          className="stroke-border"
        />
        {layout.links.map((link) => {
          const x = LANE_START + link.lane * LANE_GAP
          const y1 = middle(link.from)
          // 目标版本已经被清掉（或者被「只看命名的」筛掉了）：画一截虚线断头
          const y2 = link.to === null ? y1 + VERSION_ROW * 0.7 : middle(link.to)
          const d =
            link.to === null
              ? `M ${TRUNK_X} ${y1} Q ${x} ${y1} ${x} ${y1 + 8} L ${x} ${y2}`
              : `M ${TRUNK_X} ${y1} Q ${x} ${y1} ${x} ${y1 + 8} L ${x} ${y2 - 8} Q ${x} ${y2} ${TRUNK_X} ${y2}`
          return (
            <path
              key={`${link.from}-${link.lane}`}
              d={d}
              fill="none"
              strokeWidth={1.5}
              strokeDasharray={link.to === null ? '3 3' : undefined}
              className="stroke-sky-500"
            />
          )
        })}
        {layout.rows.map((row, index) => {
          const y = middle(index)
          if (row.type === 'day') {
            return (
              <rect
                key={row.key}
                x={TRUNK_X - 3.5}
                y={y - 3.5}
                width={7}
                height={7}
                transform={`rotate(45 ${TRUNK_X} ${y})`}
                className="fill-muted-foreground"
              />
            )
          }
          const v = row.version
          const strong = v.kind === 'manual' || v.kind === 'restore'
          return (
            <g key={row.key}>
              {v.id === selectedId && <circle cx={TRUNK_X} cy={y} r={9} strokeWidth={1} className="fill-primary/15 stroke-primary" />}
              <circle
                cx={TRUNK_X}
                cy={y}
                r={strong ? 5 : 4}
                strokeWidth={strong ? 2 : 1.5}
                strokeDasharray={v.kind === 'before_restore' ? '2 1.5' : undefined}
                className={
                  v.kind === 'manual'
                    ? 'fill-primary stroke-background'
                    : v.kind === 'restore'
                      ? 'fill-sky-500 stroke-background'
                      : 'fill-background stroke-muted-foreground'
                }
              />
            </g>
          )
        })}
      </svg>

      {layout.rows.map((row, index) =>
        row.type === 'day' ? (
          <div
            key={row.key}
            className="absolute inset-x-0 flex items-center text-xs font-medium text-muted-foreground"
            style={{ top: tops[index], height: DAY_ROW, paddingLeft: rail }}
          >
            {row.label}
          </div>
        ) : (
          <div
            key={row.key}
            className={cn(
              'absolute inset-x-0 flex items-center',
              row.version.id === selectedId ? 'bg-accent' : 'hover:bg-accent/50',
            )}
            style={{ top: tops[index], height: VERSION_ROW }}
          >
            <VersionRow version={row.version} rail={rail} onSelect={onSelect} />
            <div className="shrink-0 pr-1">{menu(row.version)}</div>
          </div>
        ),
      )}
    </div>
  )
}

function VersionRow({ version, rail, onSelect }: { version: SnapshotView; rail: number; onSelect: (id: string) => void }) {
  const who = whoLabel(version)
  return (
    <button
      type="button"
      onClick={() => onSelect(version.id)}
      className="flex h-full min-w-0 flex-1 flex-col justify-center gap-0.5 pr-1 text-left"
      style={{ paddingLeft: rail }}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-sm">
        <span className={cn('truncate', version.kind === 'manual' && 'font-medium')}>{versionTitle(version)}</span>
        {version.kind === 'manual' && <Tag className="size-3 shrink-0 text-primary" aria-label="命名版本" />}
        {version.kind === 'restore' && <RotateCcw className="size-3 shrink-0 text-sky-500" aria-label="恢复" />}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <span className="shrink-0 font-mono">{clockLabel(version.createdAt)}</span>
        {who && <span className="truncate">{who}</span>}
        {(version.added > 0 || version.removed > 0) && (
          <span className="shrink-0 font-mono">
            <span className="text-emerald-600 dark:text-emerald-400">+{version.added}</span>{' '}
            <span className="text-red-600 dark:text-red-400">−{version.removed}</span>
          </span>
        )}
      </span>
    </button>
  )
}
