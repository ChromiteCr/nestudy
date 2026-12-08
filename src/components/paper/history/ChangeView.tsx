import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ChevronDown, ChevronUp, Download, RotateCcw, TriangleAlert } from 'lucide-react'
import { Compartment, EditorState, type Range } from '@codemirror/state'
import { Decoration, EditorView, WidgetType } from '@codemirror/view'
import { oneDark } from '@codemirror/theme-one-dark'
import { basicSetup } from 'codemirror'
import { latex } from 'codemirror-lang-latex'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { ApiError, type SnapshotFileView, type SnapshotView } from '@/lib/api'
import { downloadSubmissionFile, paperAssetUrl, readSubmissionImage, snapshotAssetUrl } from '@/lib/api/files'
import { changePositions, inlineChanges, lineStarts, type InlineChanges } from '@/lib/paper/diff'
import { extOf } from '@/lib/paper/exts'
import type { FileChange } from '@/lib/paper/history'
import { formatSize } from '@/lib/paper/limits'
import { cn } from '@/lib/utils'
import { useHistoryStore } from '@/stores/historyStore'

/** 和谁比：上一个版本，或者现在的论文；第一个版本没有可比的 */
export type CompareBase = { kind: 'snapshot'; snapshotId: string } | { kind: 'current' } | null

const LABELS = {
  previous: {
    added: '这一版新加的',
    deleted: '这一版删掉了',
    modified: '这一版改过',
    renamed: '这一版改了名',
    unchanged: '这一版没改',
  },
  current: {
    added: '现在的论文里没有',
    deleted: '这个版本里没有',
    modified: '和现在不一样',
    renamed: '现在换了名字',
    unchanged: '和现在一样',
  },
} as const

/**
 * 历史模式中栏：一个文件在选中的版本里的样子，改动直接标在正文里（仿 Overleaf）：
 * 新加的字绿底，删掉的字红色划线插回原处，改过的行在左边标一条。
 *
 * 显示的永远是「选中的这个版本」的全文，和谁比由顶部决定：和上一版比，看的是这一版改了什么；
 * 和现在的论文比，看的是恢复这个版本会改回什么
 */
export function ChangeView({
  paperId,
  version,
  change,
  base,
  compare,
  onCompare,
  canRestore,
  onRestoreFile,
}: {
  paperId: string
  version: SnapshotView
  change: FileChange | null
  base: CompareBase
  compare: 'previous' | 'current'
  onCompare: (compare: 'previous' | 'current') => void
  canRestore: boolean
  onRestoreFile: (path: string) => void
}) {
  const text = useHistoryStore((s) => s.text)
  const jump = useRef<((direction: 1 | -1) => void) | null>(null)
  const [loaded, setLoaded] = useState<{ key: string; doc: string; changes: InlineChanges | null } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const beforeHash = change?.before?.hash ?? null
  const afterHash = change?.after?.hash ?? null
  const status = change?.status ?? null
  const isText = change?.kind === 'text'
  const key = `${version.id}|${change?.path ?? ''}|${beforeHash ?? ''}|${afterHash ?? ''}|${status ?? ''}`

  useEffect(() => {
    if (!isText || !status) return
    let cancelled = false
    setError(null)
    Promise.all([beforeHash ? text(beforeHash) : Promise.resolve(''), afterHash ? text(afterHash) : Promise.resolve('')])
      .then(([before, after]) => {
        if (cancelled) return
        if (status === 'deleted') setLoaded({ key, doc: before, changes: null })
        else if (status === 'unchanged' || before === after) setLoaded({ key, doc: after, changes: null })
        else setLoaded({ key, doc: after, changes: inlineChanges(before, after) })
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : '文字没取到')
      })
    return () => {
      cancelled = true
    }
  }, [key, isText, status, beforeHash, afterHash, text])

  const ready = loaded?.key === key ? loaded : null
  const hasChanges = !!ready?.changes && (ready.changes.inserted.length > 0 || ready.changes.deleted.length > 0)
  const restorable = canRestore && !!change?.after && !change.after.released

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-1.5">
        <span className="min-w-0 truncate font-mono text-xs">{change?.path ?? '选一个文件'}</span>
        {change?.oldPath && <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">原来叫 {change.oldPath}</span>}
        {change && change.status !== 'unchanged' && <Badge variant="outline">{LABELS[compare][change.status]}</Badge>}
        <div className="flex-1" />
        <select
          value={compare}
          title="和谁比"
          onChange={(e) => onCompare(e.target.value as 'previous' | 'current')}
          className="h-7 rounded-md border bg-background px-2 text-xs"
        >
          <option value="previous">对比上一版</option>
          <option value="current">对比现在的论文</option>
        </select>
        {isText && (
          <>
            <Button size="icon-sm" variant="ghost" title="上一处改动" disabled={!hasChanges} onClick={() => jump.current?.(-1)}>
              <ChevronUp />
            </Button>
            <Button size="icon-sm" variant="ghost" title="下一处改动" disabled={!hasChanges} onClick={() => jump.current?.(1)}>
              <ChevronDown />
            </Button>
          </>
        )}
        {restorable && change && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onRestoreFile(change.path)}>
            <RotateCcw className="size-3.5" />
            恢复这个文件
          </Button>
        )}
      </div>

      {!change ? (
        <Empty>在左边选一个文件</Empty>
      ) : change.kind === 'asset' ? (
        <AssetCompare paperId={paperId} version={version} change={change} base={base} compare={compare} />
      ) : error ? (
        <Empty className="text-destructive">{error}</Empty>
      ) : !ready ? (
        <Empty>载入中…</Empty>
      ) : (
        <>
          {change.status === 'deleted' && (
            <Notice>
              {compare === 'previous'
                ? '这一版删掉了这个文件，下面是删掉之前的内容。'
                : '这个版本里没有这个文件，下面是现在的内容；整篇恢复会删掉它。'}
            </Notice>
          )}
          {ready.changes?.coarse && <Notice>改动太多，这个文件整篇标成了改过。</Notice>}
          <div className="relative min-h-0 flex-1">
            <ReadonlyDoc key={key} text={ready.doc} changes={ready.changes} jump={jump} />
          </div>
        </>
      )}
    </div>
  )
}

class DeletedText extends WidgetType {
  text: string
  constructor(text: string) {
    super()
    this.text = text
  }
  eq(other: DeletedText) {
    return other.text === this.text
  }
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-history-deleted'
    span.textContent = this.text
    return span
  }
  ignoreEvent() {
    return true
  }
}

const insertedMark = Decoration.mark({ class: 'cm-history-inserted' })
const changedLine = Decoration.line({ class: 'cm-history-line' })

function decorationsFor(doc: string, changes: InlineChanges) {
  const starts = lineStarts(doc)
  const ranges: Range<Decoration>[] = []
  for (const line of changes.lines) {
    const from = starts[line - 1]
    if (from !== undefined) ranges.push(changedLine.range(from))
  }
  for (const range of changes.inserted) if (range.to > range.from) ranges.push(insertedMark.range(range.from, range.to))
  for (const gone of changes.deleted) {
    if (gone.text) ranges.push(Decoration.widget({ widget: new DeletedText(gone.text), side: -1 }).range(gone.at))
  }
  return Decoration.set(ranges, true)
}

const historyTheme = EditorView.theme({
  '&': { height: '100%', fontSize: '14px' },
  '.cm-scroller': { fontFamily: 'var(--font-mono, ui-monospace, monospace)', lineHeight: '1.6' },
  '&.cm-focused': { outline: 'none' },
  '.cm-history-inserted': { backgroundColor: 'rgba(16, 185, 129, 0.22)', borderRadius: '2px' },
  '.cm-history-deleted': {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    color: 'rgb(220, 38, 38)',
    textDecoration: 'line-through',
    whiteSpace: 'pre-wrap',
    borderRadius: '2px',
  },
  '.cm-history-line': { boxShadow: 'inset 3px 0 0 rgb(245, 158, 11)' },
})

/** 只读的 CodeMirror：沿用编辑器的 LaTeX 高亮，几十万字的文件也只渲染看得见的那一屏 */
function ReadonlyDoc({
  text,
  changes,
  jump,
}: {
  text: string
  changes: InlineChanges | null
  jump: { current: ((direction: 1 | -1) => void) | null }
}) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parent = host.current
    if (!parent) return
    const theme = new Compartment()
    const isDark = () => document.documentElement.classList.contains('dark')
    const view = new EditorView({
      parent,
      state: EditorState.create({
        doc: text,
        extensions: [
          basicSetup,
          latex({ enableLinting: false }),
          EditorView.lineWrapping,
          EditorState.readOnly.of(true),
          EditorView.editable.of(false),
          changes ? EditorView.decorations.of(decorationsFor(text, changes)) : [],
          theme.of(isDark() ? oneDark : []),
          historyTheme,
        ],
      }),
    })

    const positions = changes ? changePositions(changes) : []
    let cursor = -1
    const go = (index: number) => {
      const pos = positions[index]
      if (pos === undefined) return
      cursor = index
      view.dispatch({ effects: EditorView.scrollIntoView(pos, { y: 'center' }) })
    }
    jump.current = (direction) => {
      if (positions.length > 0) go((cursor + direction + positions.length) % positions.length)
    }
    // 打开就滚到第一处改动：一个几百行的文件只改了末尾一句，不该让人自己往下翻
    if (positions.length > 0) go(0)

    const observer = new MutationObserver(() => {
      view.dispatch({ effects: theme.reconfigure(isDark() ? oneDark : []) })
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => {
      observer.disconnect()
      jump.current = null
      view.destroy()
    }
  }, [text, changes, jump])

  return <div ref={host} className="absolute inset-0" />
}

function AssetCompare({
  paperId,
  version,
  change,
  base,
  compare,
}: {
  paperId: string
  version: SnapshotView
  change: FileChange
  base: CompareBase
  compare: 'previous' | 'current'
}) {
  const before = change.before
  let beforeUrl: string | null = null
  if (before && !before.released && base) {
    if (base.kind === 'current') beforeUrl = before.fileId ? paperAssetUrl(paperId, before.fileId) : null
    else beforeUrl = snapshotAssetUrl(paperId, base.snapshotId, before.path)
  }
  const afterUrl = change.after && !change.after.released ? snapshotAssetUrl(paperId, version.id, change.after.path) : null
  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 gap-4 overflow-auto p-4">
      <AssetPane label={compare === 'current' ? '现在的论文' : '上一版'} file={before} url={beforeUrl} />
      <AssetPane label="这个版本" file={change.after} url={afterUrl} />
    </div>
  )
}

function AssetPane({ label, file, url }: { label: string; file: SnapshotFileView | null; url: string | null }) {
  const ext = file ? extOf(file.path) : ''
  const image = ext === 'png' || ext === 'jpg' || ext === 'jpeg'
  const [src, setSrc] = useState<string | null>(null)
  const name = file?.path.split('/').pop() ?? ''

  useEffect(() => {
    if (!url || !image) return
    let objectUrl: string | null = null
    let cancelled = false
    readSubmissionImage(url, ext === 'jpeg' ? 'jpg' : ext)
      .then((u) => {
        if (cancelled) URL.revokeObjectURL(u)
        else setSrc((objectUrl = u))
      })
      .catch(() => setSrc(null))
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setSrc(null)
    }
  }, [url, image, ext])

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <Mono className="text-muted-foreground">{label}</Mono>
      {!file ? (
        <p className="text-sm text-muted-foreground">没有这个文件</p>
      ) : file.released ? (
        <p className="text-center text-sm text-muted-foreground">这张图当时没留住：历史里的图超过上限时，最旧的会被放掉</p>
      ) : image ? (
        src ? (
          <img src={src} alt={file.path} className="max-h-[65vh] max-w-full rounded border" />
        ) : (
          <p className="text-sm text-muted-foreground">载入中…</p>
        )
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          disabled={!url}
          onClick={() => url && void downloadSubmissionFile(url, name).catch(() => toast.error('下载失败'))}
        >
          <Download className="size-3.5" />
          下载 {name}（{formatSize(file.bytes)}）
        </Button>
      )}
    </div>
  )
}

function Empty({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground', className)}>
      {children}
    </div>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-start gap-1.5 border-b bg-amber-500/10 px-3 py-1.5 text-xs">
      <TriangleAlert className="mt-0.5 size-3 shrink-0 text-amber-600" />
      <span>{children}</span>
    </div>
  )
}
