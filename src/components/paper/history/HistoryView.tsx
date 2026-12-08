import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { BookmarkPlus, Download, Ellipsis, LoaderCircle, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError, type PaperView, type RestoreSummary, type SnapshotView } from '@/lib/api'
import { downloadSubmissionFile, snapshotExportUrl } from '@/lib/api/files'
import { compareFiles, previewRestore, versionTitle, type RestorePreview } from '@/lib/paper/history'
import { formatSize } from '@/lib/paper/limits'
import { cn } from '@/lib/utils'
import { previousOf, useHistoryStore } from '@/stores/historyStore'
import { ChangeView, type CompareBase } from './ChangeView'
import { HistoryFileTree } from './HistoryFileTree'
import { RestoreDialog } from './RestoreDialog'
import { SaveVersionDialog, VersionNameDialog } from './SaveVersionDialog'
import { VersionTree } from './VersionTree'

function summaryText(summary: RestoreSummary): string {
  const parts = [
    summary.applied.length > 0 && `改回 ${summary.applied.length} 个文件的文字`,
    summary.created.length > 0 && `重建 ${summary.created.length} 个`,
    summary.deleted.length > 0 && `删掉 ${summary.deleted.length} 个`,
    summary.renamed.length > 0 && `改回 ${summary.renamed.length} 个文件名`,
  ].filter(Boolean)
  return parts.length > 0 ? `已恢复：${parts.join('，')}` : '和那个版本一模一样，没有要改的'
}

/**
 * 论文的历史模式，仿 Overleaf：左边是选中版本的文件树，中间是文件内容、改动标在正文里，右边是版本树。
 *
 * 老师（只读）能翻历史、下载任何一个版本的 zip；存版本、恢复、改名、删版本只给能改这篇论文的人。
 * 恢复成功后回到编辑：文件树和编辑器要按恢复后的样子重新打开
 */
export function HistoryView({
  paper,
  readOnly,
  onRestored,
}: {
  paper: PaperView
  readOnly: boolean
  onRestored: () => void
}) {
  const open = useHistoryStore((s) => s.open)
  const close = useHistoryStore((s) => s.close)
  const list = useHistoryStore((s) => s.list)
  const loading = useHistoryStore((s) => s.loading)
  const error = useHistoryStore((s) => s.error)
  const loadError = useHistoryStore((s) => s.loadError)
  const retry = useHistoryStore((s) => s.retry)
  const filter = useHistoryStore((s) => s.filter)
  const setFilter = useHistoryStore((s) => s.setFilter)
  const selectedId = useHistoryStore((s) => s.selectedId)
  const select = useHistoryStore((s) => s.select)
  const compare = useHistoryStore((s) => s.compare)
  const setCompare = useHistoryStore((s) => s.setCompare)
  const details = useHistoryStore((s) => s.details)
  const current = useHistoryStore((s) => s.current)
  const loadCurrent = useHistoryStore((s) => s.loadCurrent)
  const selectedPath = useHistoryStore((s) => s.selectedPath)
  const selectPath = useHistoryStore((s) => s.selectPath)
  const rename = useHistoryStore((s) => s.rename)
  const remove = useHistoryStore((s) => s.remove)
  const restore = useHistoryStore((s) => s.restore)

  const [saving, setSaving] = useState(false)
  const [renaming, setRenaming] = useState<SnapshotView | null>(null)
  const [deleting, setDeleting] = useState<SnapshotView | null>(null)
  const [restoring, setRestoring] = useState<{ version: SnapshotView; only: string | null } | null>(null)
  const [preview, setPreview] = useState<RestorePreview | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    void open(paper.id)
    return () => close()
  }, [paper.id, open, close])

  // 「今天」「昨天」跨过零点要变过来：一分钟对一次表就够
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const versions = useMemo(() => {
    const all = list?.snapshots ?? []
    return filter === 'named' ? all.filter((v) => v.kind === 'manual') : all
  }, [list, filter])
  const selected = list?.snapshots.find((v) => v.id === selectedId) ?? null
  const target = selectedId ? details[selectedId] : undefined
  const previousId = previousOf(list, selectedId)
  const baseFiles = compare === 'current' ? (current?.files ?? null) : previousId ? (details[previousId]?.files ?? null) : null
  const baseReady = compare === 'current' ? current !== null : !previousId || details[previousId] !== undefined
  const changes = useMemo(
    () => (target && baseReady ? compareFiles(baseFiles, target.files) : []),
    [target, baseReady, baseFiles],
  )
  const base: CompareBase =
    compare === 'current' ? { kind: 'current' } : previousId ? { kind: 'snapshot', snapshotId: previousId } : null

  // 换了版本、换了对比对象之后，选中的文件不在了：默认看第一个有改动的，没有改动就看主文件
  useEffect(() => {
    if (!target || changes.length === 0) return
    if (selectedPath && changes.some((c) => c.path === selectedPath)) return
    const pick =
      changes.find((c) => c.status !== 'unchanged') ?? changes.find((c) => c.path === target.mainPath) ?? changes[0]
    if (pick) selectPath(pick.path)
  }, [target, changes, selectedPath, selectPath])
  const change = changes.find((c) => c.path === selectedPath) ?? null

  // 读不出来时 select 记下 loadError，中间一栏显示出错和重试：不另弹提示
  const choose = (id: string) => void select(id).catch(() => {})

  const startRestore = async (version: SnapshotView, only: string | null) => {
    setPreview(null)
    setRestoring({ version, only })
    try {
      if (!useHistoryStore.getState().details[version.id]) await select(version.id)
      // 预览要和「此刻」的论文比：打开历史之后，队友可能又改过
      const fresh = await loadCurrent()
      const detail = useHistoryStore.getState().details[version.id]
      if (fresh && detail) {
        setPreview(previewRestore(fresh, detail, only))
      } else {
        toast.error('这个版本读不出来')
        setRestoring(null)
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : '和现在的论文比较不出来')
      setRestoring(null)
    }
  }

  const confirmRestore = async () => {
    if (!restoring) return
    try {
      const summary = await restore(restoring.version.id, restoring.only)
      toast.success(summaryText(summary))
      for (const skipped of summary.skipped) toast.warning(`${skipped.path}：${skipped.reason}`)
      setRestoring(null)
      onRestored()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : '没恢复成')
    }
  }

  const menu = (version: SnapshotView) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-xs" variant="ghost" title="更多" aria-label="更多">
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!readOnly && (
          <DropdownMenuItem onSelect={() => setRenaming(version)}>
            <Pencil />
            {version.kind === 'manual' ? '改名' : '起个名字（一直留着）'}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() =>
            void downloadSubmissionFile(
              snapshotExportUrl(paper.id, version.id),
              `${paper.title}-${versionTitle(version)}.zip`,
            ).catch(() => toast.error('下载失败'))
          }
        >
          <Download />
          下载这个版本（zip）
        </DropdownMenuItem>
        {!readOnly && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void startRestore(version, null)}>
              <RotateCcw />
              整篇恢复到这个版本
            </DropdownMenuItem>
          </>
        )}
        {!readOnly && version.kind === 'manual' && (
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(version)}>
            <Trash2 />
            删除这个版本
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  if (loading && !list) {
    return (
      <Centered>
        <LoaderCircle className="size-4 animate-spin" />
      </Centered>
    )
  }
  if (error && !list) {
    return (
      <Centered className="flex-col gap-3">
        <span className="text-destructive">{error}</span>
        <Button size="sm" variant="outline" onClick={() => void retry()}>
          重试
        </Button>
      </Centered>
    )
  }

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="w-60 shrink-0 border-r">
        <HistoryFileTree
          changes={changes}
          selectedPath={selectedPath}
          onSelect={selectPath}
          loading={!!selectedId && !loadError && (!target || !baseReady)}
        />
      </aside>

      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {loadError ? (
          <Centered className="flex-col gap-3">
            <span className="text-destructive">{loadError}</span>
            <Button size="sm" variant="outline" onClick={() => void retry()}>
              重试
            </Button>
          </Centered>
        ) : selected && target ? (
          <ChangeView
            paperId={paper.id}
            version={selected}
            change={change}
            base={base}
            compare={compare}
            onCompare={(mode) => void setCompare(mode).catch(() => {})}
            canRestore={!readOnly}
            onRestoreFile={(path) => void startRestore(selected, path)}
          />
        ) : list && list.snapshots.length === 0 ? (
          <Centered>
            {readOnly ? '还没有版本。' : '还没有版本。点「存版本」存第一个；有改动时，每小时也会自动存一个。'}
          </Centered>
        ) : selectedId ? (
          <Centered>
            <LoaderCircle className="size-4 animate-spin" />
          </Centered>
        ) : (
          <Centered>在右边选一个版本</Centered>
        )}
      </section>

      <aside className="flex w-80 shrink-0 flex-col border-l">
        <div className="flex shrink-0 items-center gap-2 border-b px-2 py-1">
          <Tabs value={filter} onValueChange={(value) => setFilter(value as 'all' | 'named')}>
            <TabsList variant="line">
              <TabsTrigger value="all">全部</TabsTrigger>
              <TabsTrigger value="named">命名的</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex-1" />
          {!readOnly && (
            <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => setSaving(true)}>
              <BookmarkPlus className="size-3.5" />
              存版本
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          {versions.length > 0 ? (
            <VersionTree versions={versions} selectedId={selectedId} now={now} onSelect={choose} menu={menu} />
          ) : (
            <p className="p-4 text-sm text-muted-foreground">{filter === 'named' ? '还没有命名版本' : '还没有版本'}</p>
          )}
        </div>
        {list && list.historyAssetBytes > 0 && (
          <div
            className="shrink-0 border-t px-2 py-1.5 font-mono text-[11px] text-muted-foreground"
            title="删掉、换掉了，但历史版本还引用着的图。超过上限时从最旧的放掉"
          >
            历史里的图 {formatSize(list.historyAssetBytes)}/{formatSize(list.historyAssetLimit)}
          </div>
        )}
      </aside>

      <SaveVersionDialog paperId={paper.id} open={saving} onOpenChange={setSaving} />
      <VersionNameDialog
        open={renaming !== null}
        onOpenChange={(next) => {
          if (!next) setRenaming(null)
        }}
        title={renaming?.kind === 'manual' ? '给版本改名' : '给这个版本起个名字'}
        description={renaming?.kind === 'manual' ? undefined : '起了名字的版本会一直留着，不会被自动清掉。'}
        initial={renaming?.kind === 'manual' ? (renaming.name ?? '') : ''}
        submitLabel="保存"
        onSubmit={async (name) => {
          if (renaming) await rename(renaming.id, name)
        }}
      />
      <Dialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next) setDeleting(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除版本「{deleting ? versionTitle(deleting) : ''}」？</DialogTitle>
            <DialogDescription>删掉的只是这个历史版本，论文现在的内容不受影响。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const doomed = deleting
                if (!doomed) return
                void remove(doomed.id).then(
                  () => {
                    toast.success('已删除')
                    setDeleting(null)
                  },
                  (err: unknown) => toast.error(err instanceof ApiError ? err.message : '没删成'),
                )
              }}
            >
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <RestoreDialog
        open={restoring !== null}
        onOpenChange={(next) => {
          if (!next) setRestoring(null)
        }}
        title={restoring ? versionTitle(restoring.version) : ''}
        only={restoring?.only ?? null}
        preview={preview}
        onConfirm={confirmRestore}
      />
    </div>
  )
}

function Centered({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn('flex min-h-0 flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground', className)}
    >
      {children}
    </div>
  )
}
