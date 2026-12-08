import { useRef, useState } from 'react'
import { FilePlus, FileText, Image as ImageIcon, Pencil, Star, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PaperFileView, PaperLimits } from '@/lib/api'
import { UPLOAD_ACCEPT } from '@/lib/paper/exts'
import { formatSize, paperUsage } from '@/lib/paper/limits'
import { cn } from '@/lib/utils'

/**
 * 论文的文件树。
 *
 * 上传的目标目录是「当前选中的文件所在的目录」：选中 figures/a.png 再上传，新图片就进 figures/。
 * 这比让学生每次手填目录少一步，也比一律丢进根目录更接近他想要的结果。
 *
 * 删除要点两次：删掉的文件对全队都没了，而这个按钮就在文件名旁边。
 * 删除在工具栏上一直看得见，选中那一行的操作按钮也一直显示：原来它们只在鼠标悬停时浮出来，
 * 触屏上等于没有，用的人也找不到。
 */
export function FileTree({
  files,
  selectedId,
  mainPath,
  readOnly,
  limits,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  onUpload,
  onSetMain,
}: {
  files: PaperFileView[]
  selectedId: string | null
  mainPath: string
  readOnly: boolean
  limits: PaperLimits | null
  onSelect: (fileId: string) => void
  onCreate: (path: string) => Promise<void>
  onRename: (fileId: string, path: string) => Promise<void>
  onDelete: (fileId: string) => Promise<void>
  onUpload: (files: File[], folder: string) => Promise<void>
  onSetMain: (path: string) => Promise<void>
}) {
  const [creating, setCreating] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; path: string } | null>(null)
  const [armed, setArmed] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path))
  const selected = files.find((f) => f.id === selectedId)
  const folder = selected?.path.includes('/') ? selected.path.slice(0, selected.path.lastIndexOf('/') + 1) : ''
  const usage = paperUsage(files)
  const full = limits !== null && usage.count >= limits.filesPerPaper
  const fullHint = full ? `已满 ${limits?.filesPerPaper} 个文件，删掉一个才能再加` : undefined
  const deletable = selected && selected.path !== mainPath ? selected : null

  /** 第一次点只是「上膛」，3 秒内再点一次才真删 */
  const armDelete = (id: string) => {
    if (armed !== id) {
      setArmed(id)
      setTimeout(() => setArmed((a) => (a === id ? null : a)), 3000)
      return
    }
    setArmed(null)
    void onDelete(id)
  }

  return (
    // 放在文件栏的上半截（M6h）：高度由外面分，这里要能被压扁、列表在里面滚
    <div className="flex min-h-0 flex-1 flex-col">
      {!readOnly && (
        <div className="flex shrink-0 items-center gap-0.5 border-b p-1.5">
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5 px-2"
            disabled={full}
            title={fullHint}
            onClick={() => setCreating(folder)}
          >
            <FilePlus className="size-3.5" />
            新建
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5 px-2"
            disabled={full}
            title={fullHint}
            onClick={() => input.current?.click()}
          >
            <Upload className="size-3.5" />
            上传
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={cn('gap-1.5 px-2', deletable && armed === deletable.id && 'text-destructive')}
            disabled={!deletable}
            title={!selected ? '先选一个文件' : !deletable ? '主文件不能删' : undefined}
            onClick={() => deletable && armDelete(deletable.id)}
          >
            <Trash2 className="size-3.5" />
            {deletable && armed === deletable.id ? '再点删除' : '删除'}
          </Button>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept={UPLOAD_ACCEPT}
            onChange={(e) => {
              const picked = [...(e.target.files ?? [])]
              e.target.value = ''
              if (picked.length) void onUpload(picked, folder)
            }}
          />
        </div>
      )}

      {creating !== null && (
        <form
          className="border-b p-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            const path = creating.trim()
            if (!path) return
            void onCreate(path).then(() => setCreating(null))
          }}
        >
          <input
            autoFocus
            value={creating}
            placeholder="sections/intro.tex"
            onChange={(e) => setCreating(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setCreating(null)}
            onBlur={() => !creating.trim() && setCreating(null)}
            className="h-7 w-full rounded border bg-background px-2 font-mono text-xs"
          />
        </form>
      )}

      <ul className="min-h-0 flex-1 overflow-y-auto p-1">
        {sorted.map((f) => {
          const slash = f.path.lastIndexOf('/')
          const dir = slash >= 0 ? f.path.slice(0, slash + 1) : ''
          const base = f.path.slice(slash + 1)
          const isMain = f.path === mainPath

          if (renaming?.id === f.id) {
            return (
              <li key={f.id}>
                <form
                  className="p-0.5"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const path = renaming.path.trim()
                    if (!path || path === f.path) return setRenaming(null)
                    void onRename(f.id, path).then(() => setRenaming(null))
                  }}
                >
                  <input
                    autoFocus
                    value={renaming.path}
                    onChange={(e) => setRenaming({ id: f.id, path: e.target.value })}
                    onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)}
                    onBlur={() => setRenaming(null)}
                    className="h-7 w-full rounded border bg-background px-2 font-mono text-xs"
                  />
                </form>
              </li>
            )
          }

          return (
            <li key={f.id}>
              <div
                className={cn(
                  'group flex items-center gap-1 rounded px-1.5 py-1 text-sm',
                  f.id === selectedId ? 'bg-accent' : 'hover:bg-accent/50',
                )}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  onClick={() => onSelect(f.id)}
                >
                  {f.kind === 'asset' ? (
                    <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="min-w-0 truncate font-mono text-xs">
                    <span className="text-muted-foreground">{dir}</span>
                    {base}
                  </span>
                  {isMain && <Star className="size-3 shrink-0 fill-current text-amber-500" aria-label="主文件" />}
                </button>

                {!readOnly && (
                  <span
                    className={cn(
                      'flex shrink-0 items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100',
                      f.id === selectedId && 'opacity-100',
                    )}
                  >
                    {f.kind === 'text' && f.path.endsWith('.tex') && !isMain && (
                      <IconButton title="设为主文件" onClick={() => void onSetMain(f.path)}>
                        <Star className="size-3" />
                      </IconButton>
                    )}
                    <IconButton title="改名" onClick={() => setRenaming({ id: f.id, path: f.path })}>
                      <Pencil className="size-3" />
                    </IconButton>
                    {!isMain && (
                      <IconButton
                        title={armed === f.id ? '再点一次删除' : '删除'}
                        className={armed === f.id ? 'text-destructive' : undefined}
                        onClick={() => armDelete(f.id)}
                      >
                        <Trash2 className="size-3" />
                      </IconButton>
                    )}
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {limits && (
        <div
          className={cn(
            'shrink-0 border-t px-2 py-1.5 font-mono text-[11px] text-muted-foreground',
            full && 'text-destructive',
          )}
        >
          {usage.count}/{limits.filesPerPaper} 个文件 · {formatSize(usage.bytes)}/{formatSize(limits.bytesPerPaper)}
        </div>
      )}
    </div>
  )
}

function IconButton({
  title,
  className,
  onClick,
  children,
}: {
  title: string
  className?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cn('press rounded p-1 text-muted-foreground hover:text-foreground', className)}
    >
      {children}
    </button>
  )
}
