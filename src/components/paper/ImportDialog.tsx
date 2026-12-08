import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { FileArchive, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Mono } from '@/components/ui/mono'
import { ApiError, type PaperEngine, type PaperLimits } from '@/lib/api'
import { paperApi } from '@/lib/api/papers'
import { planImport, prepareImport, type PreparedImport, type SkippedEntry } from '@/lib/paper/import'
import { formatSize, freeTierLimits, planUpload } from '@/lib/paper/limits'
import { readZip, type ZipEntry } from '@/lib/paper/zip-read'
import { cn } from '@/lib/utils'
import { usePaperStore, type PaperSource } from '@/stores/paperStore'

/** 论文列表还没拉到上限时用：和服务端默认值一致，真正的闸在服务端 */
const FALLBACK_LIMITS: PaperLimits = {
  papersPerTeam: 2,
  filesPerPaper: 25,
  bytesPerPaper: 200 * 1024 * 1024,
  bytesPerFile: 20 * 1024 * 1024,
}

type Stage =
  | { name: 'pick' }
  | { name: 'reading' }
  | { name: 'review' }
  | { name: 'uploading'; done: number; total: number }
  | { name: 'partial'; paperId: string; failed: { path: string; message: string }[] }

/**
 * 从 Overleaf 导入：选 zip → 预览（导哪些、改成什么名、替换了几处引用、主文件和引擎）→ 建一篇新论文、一个个传上去。
 *
 * 在浏览器里解包，不把整包传给服务端：整包上传要放宽 Caddy 的请求体上限，而那台 Caddy 和别的站共用。
 * 一个个文件走平时的上传接口，服务端照旧逐个校验。
 *
 * 新论文从哪来（S17d）：用掉自己那篇免费名额，或者一个兑换码。免费的总共只有 500KB，挑文件时就按它筛
 */
export function ImportDialog({
  source,
  onClose,
  onImported,
}: {
  /** null 是对话框关着 */
  source: PaperSource | null
  onClose: () => void
  onImported: (paperId: string) => void
}) {
  const importPaper = usePaperStore((s) => s.importPaper)
  const listLimits = usePaperStore((s) => s.limits) ?? FALLBACK_LIMITS
  const limits = source?.kind === 'free' ? freeTierLimits(listLimits) : listLimits
  const input = useRef<HTMLInputElement>(null)
  const [stage, setStage] = useState<Stage>({ name: 'pick' })
  const [entries, setEntries] = useState<ZipEntry[]>([])
  const [skipped, setSkipped] = useState<SkippedEntry[]>([])
  const [prepared, setPrepared] = useState<PreparedImport | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [title, setTitle] = useState('')
  const [engine, setEngine] = useState<PaperEngine>('pdflatex')
  const [mainPath, setMainPath] = useState<string | null>(null)
  const [showSkipped, setShowSkipped] = useState(false)

  const reset = () => {
    setStage({ name: 'pick' })
    setEntries([])
    setSkipped([])
    setPrepared(null)
    setChosen(new Set())
    setTitle('')
    setMainPath(null)
    setShowSkipped(false)
  }

  const close = () => {
    if (stage.name === 'uploading') return
    reset()
    onClose()
  }

  const read = async (file: File) => {
    setStage({ name: 'reading' })
    try {
      const zipEntries = await readZip(file)
      const plan = planImport(zipEntries, limits)
      const byName = new Map(zipEntries.map((e) => [e.name, e]))
      // 文本都不大，预览时就读进来：要解码、要改引用、要猜主文件。图等真正上传时再读
      const raw = new Map<string, Uint8Array>()
      for (const item of plan.items) {
        const entry = byName.get(item.source)
        if (item.kind === 'text' && entry) raw.set(item.source, await entry.read(limits.bytesPerFile))
      }
      const ready = prepareImport(plan, raw)
      setEntries(zipEntries)
      setSkipped(plan.skipped)
      setPrepared(ready)
      setChosen(new Set(ready.items.map((i) => i.source)))
      setTitle(file.name.replace(/\.zip$/i, '').trim().slice(0, 120) || '导入的论文')
      setEngine(ready.engine)
      setMainPath(ready.mainPath)
      setStage({ name: 'review' })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '读不出这个 zip')
      setStage({ name: 'pick' })
    }
  }

  const selected = prepared ? prepared.items.filter((i) => chosen.has(i.source)) : []
  const room = planUpload([], selected.map((i) => ({ path: i.path, size: i.bytes })), limits)
  const texFiles = selected.filter((i) => i.path.endsWith('.tex'))
  const leftovers = selected.flatMap((i) => i.leftovers.map((name) => `${i.path} 里：${name}`))
  const totalBytes = selected.reduce((sum, i) => sum + i.bytes, 0)
  const canImport =
    stage.name === 'review' && !!source && selected.length > 0 && room.rejected.length === 0 && title.trim().length > 0

  const run = async () => {
    if (!prepared || !source || !canImport) return
    const byName = new Map(entries.map((e) => [e.name, e]))
    const files = selected.map((item) => ({
      path: item.path,
      load: async (): Promise<Blob> => {
        if (item.kind === 'text') return new Blob([prepared.texts.get(item.source) ?? ''])
        const entry = byName.get(item.source)
        if (!entry) throw new Error('zip 里找不到这个文件了')
        return new Blob([(await entry.read(limits.bytesPerFile)) as BlobPart])
      },
    }))
    const main = mainPath && texFiles.some((f) => f.path === mainPath) ? mainPath : null
    setStage({ name: 'uploading', done: 0, total: files.length })
    try {
      const result = await importPaper(source, { title: title.trim(), engine, mainPath: main, files }, (done, total) =>
        setStage({ name: 'uploading', done, total }),
      )
      // 导完先编译一次：哪里和平台不兼容，打开论文就在问题清单里看得到
      void paperApi.compile(result.paperId).catch(() => {})
      if (result.failed.length === 0) {
        toast.success('导入好了')
        reset()
        onImported(result.paperId)
        return
      }
      setStage({ name: 'partial', paperId: result.paperId, failed: result.failed })
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '没导入成')
      setStage({ name: 'review' })
    }
  }

  const toggle = (source: string, on: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev)
      if (on) next.add(source)
      else next.delete(source)
      return next
    })

  return (
    <Dialog open={source !== null} onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>从 Overleaf 导入</DialogTitle>
          <DialogDescription>
            在 Overleaf 里点 Menu → Download → Source，把下载的 zip 选进来。
            {source?.kind === 'code'
              ? '导入会用兑换码新建一篇全权限论文，这个码就用掉了。'
              : `导入会新建你的免费论文（每人同时一篇），总共不超过 ${formatSize(limits.bytesPerPaper)}：图多的项目多半放不下，可以只导文字部分，或者用兑换码开一篇全权限论文。`}
          </DialogDescription>
        </DialogHeader>

        {(stage.name === 'pick' || stage.name === 'reading') && (
          <button
            type="button"
            disabled={stage.name === 'reading'}
            onClick={() => input.current?.click()}
            className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-sm text-muted-foreground hover:bg-accent/40"
          >
            {stage.name === 'reading' ? <LoaderCircle className="size-5 animate-spin" /> : <FileArchive className="size-5" />}
            {stage.name === 'reading' ? '正在读 zip…' : '选一个 zip 文件'}
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept=".zip,application/zip"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void read(file)
          }}
        />

        {stage.name === 'review' && prepared && (
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                标题
                <input
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-8 rounded-md border bg-background px-2 text-sm text-foreground"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                主文件
                <select
                  value={mainPath ?? ''}
                  onChange={(e) => setMainPath(e.target.value || null)}
                  className="h-8 rounded-md border bg-background px-2 font-mono text-xs text-foreground"
                >
                  <option value="">（导入后再选）</option>
                  {texFiles.map((f) => (
                    <option key={f.path} value={f.path}>
                      {f.path}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                引擎
                <select
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as PaperEngine)}
                  className="h-8 rounded-md border bg-background px-2 font-mono text-xs text-foreground"
                >
                  <option value="xelatex">XeLaTeX</option>
                  <option value="pdflatex">pdfLaTeX</option>
                </select>
              </label>
            </div>

            {prepared.renamed > 0 && (
              <Note>
                {prepared.renamed} 个文件的名字平台不收（中文、空格），改成了英文名；.tex 里 {prepared.replaced}{' '}
                处引用已经跟着换好。
              </Note>
            )}
            {leftovers.length > 0 && (
              <Note warn>
                这些地方可能还在用旧文件名（宏里拼出来的路径换不了），导入后编译不过就去看一眼：
                <ul className="mt-1 font-mono">
                  {leftovers.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </Note>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <Mono className={cn(room.rejected.length > 0 ? 'text-destructive' : 'text-muted-foreground')}>
                导入 {selected.length}/{limits.filesPerPaper} 个文件 · {formatSize(totalBytes)}/{formatSize(limits.bytesPerPaper)}
              </Mono>
              {room.rejected.length > 0 && (
                <span className="text-destructive">{room.rejected[0]!.reason}，取消勾选一些用不上的</span>
              )}
            </div>

            <ul className="max-h-72 divide-y overflow-y-auto rounded-md border">
              {prepared.items.map((item) => {
                const notes = [
                  item.original !== item.path && `原名 ${item.original}`,
                  item.replaced > 0 && `换了 ${item.replaced} 处引用`,
                  item.note,
                ].filter(Boolean)
                return (
                  <li key={item.source} className="flex items-center gap-2 px-2 py-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={chosen.has(item.source)}
                      onChange={(e) => toggle(item.source, e.target.checked)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono">{item.path}</div>
                      {notes.length > 0 && <div className="truncate text-muted-foreground">{notes.join(' · ')}</div>}
                    </div>
                    <Mono className="shrink-0 text-muted-foreground">{formatSize(item.bytes)}</Mono>
                  </li>
                )
              })}
            </ul>

            {skipped.length > 0 && (
              <div className="text-xs">
                <button
                  type="button"
                  className="text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => setShowSkipped(!showSkipped)}
                >
                  {skipped.length} 个文件不导{showSkipped ? '（收起）' : '，看看是哪些'}
                </button>
                {showSkipped && (
                  <ul className="mt-1 max-h-40 overflow-y-auto rounded-md border px-2 py-1">
                    {skipped.map((s) => (
                      <li key={s.source} className="flex gap-2 py-0.5">
                        <span className="min-w-0 flex-1 truncate font-mono">{s.source}</span>
                        <span className="shrink-0 text-muted-foreground">{s.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {stage.name === 'uploading' && (
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex items-center gap-2">
              <LoaderCircle className="size-4 animate-spin" />
              正在上传 {stage.done}/{stage.total}，别关这个窗口
            </div>
            <div className="h-1.5 overflow-hidden rounded bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${stage.total ? (stage.done / stage.total) * 100 : 0}%` }}
              />
            </div>
          </div>
        )}

        {stage.name === 'partial' && (
          <div className="flex flex-col gap-2 text-sm">
            <p>论文建好了，但有 {stage.failed.length} 个文件没传上去。可以打开论文补传，或者删掉重新导入。</p>
            <ul className="max-h-48 overflow-y-auto rounded-md border px-2 py-1 text-xs">
              {stage.failed.map((f) => (
                <li key={f.path} className="py-0.5">
                  <span className="font-mono">{f.path}</span>
                  <span className="text-muted-foreground">：{f.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          {stage.name === 'partial' ? (
            <Button
              onClick={() => {
                const paperId = stage.paperId
                reset()
                onImported(paperId)
              }}
            >
              打开论文
            </Button>
          ) : (
            <>
              <Button variant="ghost" disabled={stage.name === 'uploading'} onClick={close}>
                取消
              </Button>
              {stage.name === 'review' && (
                <Button disabled={!canImport} onClick={() => void run()}>
                  导入
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Note({ children, warn }: { children: React.ReactNode; warn?: boolean }) {
  return (
    <div className={cn('flex gap-2 rounded-md border px-3 py-2 text-xs', warn ? 'border-amber-500/40 bg-amber-500/10' : 'bg-muted/40')}>
      {warn && <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" />}
      <div className="min-w-0">{children}</div>
    </div>
  )
}
