import { useState } from 'react'
import { FileText, Image as ImageIcon, LoaderCircle } from 'lucide-react'
import type { ChangeStatus, FileChange } from '@/lib/paper/history'
import { cn } from '@/lib/utils'

const MARKS: Record<Exclude<ChangeStatus, 'unchanged'>, { label: string; title: string; className: string }> = {
  added: { label: '新', title: '新加的', className: 'text-emerald-600 dark:text-emerald-400' },
  modified: { label: '改', title: '改过', className: 'text-amber-600 dark:text-amber-400' },
  deleted: { label: '删', title: '删掉了', className: 'text-red-600 dark:text-red-400' },
  renamed: { label: '名', title: '改了名', className: 'text-sky-600 dark:text-sky-400' },
}

/**
 * 历史模式左栏：选中的版本里有哪些文件，和对比对象相比哪些新加、改过、删掉、改了名。
 * 删掉的文件也列着、划线，点开能看删掉之前的内容：只列「还在的」，删了什么就看不出来了
 */
export function HistoryFileTree({
  changes,
  selectedPath,
  onSelect,
  loading,
}: {
  changes: FileChange[]
  selectedPath: string | null
  onSelect: (path: string) => void
  loading: boolean
}) {
  const [onlyChanged, setOnlyChanged] = useState(false)
  const changedCount = changes.filter((c) => c.status !== 'unchanged').length
  const shown = onlyChanged ? changes.filter((c) => c.status !== 'unchanged') : changes

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-2 py-1.5 text-xs">
        <span className="font-medium">这个版本的文件</span>
        <div className="flex-1" />
        <label className="flex cursor-pointer items-center gap-1 text-muted-foreground">
          <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />
          只看改动 {changedCount}
        </label>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-1">
        {loading ? (
          <li className="flex items-center gap-1.5 p-2 text-xs text-muted-foreground">
            <LoaderCircle className="size-3 animate-spin" />
            载入中…
          </li>
        ) : shown.length === 0 ? (
          <li className="p-2 text-xs text-muted-foreground">{onlyChanged ? '没有改动' : '没有文件'}</li>
        ) : (
          shown.map((change) => {
            const mark = change.status === 'unchanged' ? null : MARKS[change.status]
            const slash = change.path.lastIndexOf('/')
            return (
              <li key={change.path}>
                <button
                  type="button"
                  onClick={() => onSelect(change.path)}
                  title={change.oldPath ? `原来叫 ${change.oldPath}` : undefined}
                  className={cn(
                    'flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left',
                    change.path === selectedPath ? 'bg-accent' : 'hover:bg-accent/50',
                  )}
                >
                  {change.kind === 'asset' ? (
                    <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate font-mono text-xs',
                      change.status === 'deleted' && 'text-muted-foreground line-through',
                      change.status === 'unchanged' && 'text-muted-foreground',
                    )}
                  >
                    <span className="text-muted-foreground">{change.path.slice(0, slash + 1)}</span>
                    {change.path.slice(slash + 1)}
                  </span>
                  {mark && (
                    <span title={mark.title} className={cn('shrink-0 font-mono text-[11px] font-medium', mark.className)}>
                      {mark.label}
                    </span>
                  )}
                </button>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}
