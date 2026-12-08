import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError, type BuildView, type LatexIssue, type PaperFileView } from '@/lib/api'
import { buildPdfUrl, downloadSubmissionFile, formatBytes, readBuildLog } from '@/lib/api/files'
import type { PaperCapabilities } from '@/lib/paper/access'
import { addChineseSupport } from '@/lib/paper/actions'
import { fileIdForIssue, liveLabel, outcomeLabel } from '@/lib/paper/build'
import { cn } from '@/lib/utils'
import { useBuildStore } from '@/stores/buildStore'
import { useCommentStore } from '@/stores/commentStore'
import { usePaperStore } from '@/stores/paperStore'
import { CommentsPane } from './CommentsPane'
import { PdfViewer } from './PdfViewer'

/**
 * 编辑器右边的预览栏：PDF、问题清单、日志原文、批注。
 *
 * 和编辑器是兄弟而不是子组件：切文件时编辑器整个重建，PDF 不该跟着重新下载。
 * nes modeling 这里还有一栏「AI」，学栖不带论文 AI（S17d）。凭分享链接看的人只有 PDF 和问题清单：
 * 日志、批注服务端不给他
 */
export function BuildPane({
  paperId,
  title,
  files,
  width,
  caps,
}: {
  paperId: string
  title: string
  files: PaperFileView[]
  /** 宽度由左边那条缝拖出来；窗口太窄时可以比它窄，但不窄过 20rem */
  width: number
  caps: Pick<PaperCapabilities, 'edit' | 'compile' | 'comment'>
}) {
  const view = useBuildStore((s) => s.view)
  const tab = useBuildStore((s) => s.tab)
  const setTab = useBuildStore((s) => s.setTab)
  const interrupted = useBuildStore((s) => s.interrupted)
  const jumpTo = usePaperStore((s) => s.jumpTo)
  // 没解决的批注数（M6f）。标签上带个数：不点进来也知道有没有人给你留了话
  const openComments = useCommentStore((s) => s.comments.reduce((n, c) => (c.resolvedAt === null ? n + 1 : n), 0))

  const last = view?.last ?? null
  const issues = last?.issues ?? []
  // 最近一次没编成、但有更早成功的 PDF：说清楚看的是哪一份，免得以为改动没生效
  const showingOlder = !!(last && last.status !== 'ok' && view?.pdf && !view.live)
  // 汉字没排出来（M6k1）：PDF 生成了，但中文是空白。服务端已经认出来了，这里在 PDF 上方说清楚、给一键修复
  const missingCjk = issues.find((i) => i.code === 'missing_cjk')
  const [fixing, setFixing] = useState(false)
  // 停在日志、批注那一栏时没了那一栏（凭链接看的人本来就没有）：按 PDF 显示
  const shown = (tab === 'log' && !caps.compile) || (tab === 'comments' && !caps.comment) ? 'pdf' : tab
  // 免费论文单次编译有时限（S17d）：超时了说清楚是档位的限制，不是论文写错了
  const compileSeconds = usePaperStore((s) => s.detail?.tierLimits.compileSeconds ?? null)
  const timedOutOnFree = last?.status === 'timeout' && compileSeconds !== null && !view?.live

  return (
    <aside className="flex min-w-80 shrink flex-col" style={{ width }}>
      <div className="flex shrink-0 items-center gap-2 border-b px-2 py-1">
        <Tabs value={shown} onValueChange={(value) => setTab(value as typeof tab)}>
          <TabsList variant="line">
            <TabsTrigger value="pdf">PDF</TabsTrigger>
            <TabsTrigger value="issues">问题{issues.length > 0 ? ` ${issues.length}` : ''}</TabsTrigger>
            {caps.compile && <TabsTrigger value="log">日志</TabsTrigger>}
            {caps.comment && (
              <TabsTrigger value="comments">批注{openComments > 0 ? ` ${openComments}` : ''}</TabsTrigger>
            )}
          </TabsList>
        </Tabs>
        <div className="min-w-0 flex-1">
          <Status view={view} />
        </div>
        {view?.pdf && (
          <Button
            size="icon-sm"
            variant="ghost"
            title={`下载 PDF（${formatBytes(view.pdf.bytes)}）`}
            onClick={() =>
              void downloadSubmissionFile(buildPdfUrl(paperId), `${title}.pdf`).catch(() => toast.error('下载失败'))
            }
          >
            <Download />
          </Button>
        )}
      </div>

      {interrupted && <Notice>编译被中断了，多半是服务器刚更新过。再点一次编译。</Notice>}
      {showingOlder && view?.pdf && <Notice>这次没编成，下面是 {clock(view.pdf.at)} 成功的那一版。</Notice>}
      {last?.staleSource && !view?.live && <Notice>编译时协同服务没回应，最后几秒的修改可能没编进去。</Notice>}
      {timedOutOnFree && (
        <Notice>
          免费论文单次编译限 {compileSeconds} 秒（排队不算）。服务器忙的时候偶尔会超，稍后再编多半就过了；
          用兑换码开的全权限论文不受这个限制。
        </Notice>
      )}
      {missingCjk && !view?.live && (
        <Notice>
          <span>
            {missingCjk.message}。原因是文档没有加载中文宏包。
            {caps.edit ? '可以一键在导言区加上中文支持，然后重新编译。' : '需要能编辑这篇论文的人在导言区加上中文支持。'}
          </span>
          {caps.edit && (
            <Button
              size="sm"
              variant="outline"
              className="ml-2 h-6 px-2 text-xs"
              disabled={fixing}
              onClick={() => {
                setFixing(true)
                void addChineseSupport()
                  .then((r) => (r.ok ? toast.success(r.note) : toast.error(r.note)))
                  .finally(() => setFixing(false))
              }}
            >
              加上中文支持
            </Button>
          )}
        </Notice>
      )}

      <div className="relative min-h-0 flex-1">
        {/* PDF 一直挂着、只是看不见：切到别的标签再切回来，不重新下载、不丢位置 */}
        <div className={cn('absolute inset-0', shown !== 'pdf' && 'invisible')}>
          <PdfViewer key={paperId} paperId={paperId} at={view?.pdf?.at ?? null} canCompile={caps.compile} />
        </div>
        {shown === 'issues' && <IssueList issues={issues} files={files} onJump={jumpTo} built={!!last} />}
        {shown === 'log' && <LogView paperId={paperId} stamp={last?.hasLog ? last.finishedAt : null} />}
        {shown === 'comments' && <CommentsPane />}
      </div>
    </aside>
  )
}

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

function Status({ view }: { view: BuildView | null }) {
  if (view?.live) {
    return (
      <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
        <LoaderCircle className="size-3 animate-spin" />
        {liveLabel(view.live)}
      </span>
    )
  }
  const last = view?.last
  if (!last) return <span className="truncate text-xs text-muted-foreground">还没编译过</span>
  const tone = last.status === 'ok' ? 'text-muted-foreground' : 'text-destructive'
  const who = last.requestedBy ? ` · ${last.requestedBy}` : ''
  return (
    <span className={cn('block truncate text-xs', tone)} title={`${clock(last.finishedAt)}${who}`}>
      {outcomeLabel(last)} · {clock(last.finishedAt)}
      {who}
    </span>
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

function IssueList({
  issues,
  files,
  onJump,
  built,
}: {
  issues: LatexIssue[]
  files: PaperFileView[]
  onJump: (fileId: string, line: number) => void
  built: boolean
}) {
  if (issues.length === 0) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-background text-sm text-muted-foreground">
        {built ? '没有发现问题' : '编译之后，错误会列在这里'}
      </div>
    )
  }
  return (
    <ul className="absolute inset-0 divide-y overflow-auto bg-background">
      {issues.map((issue, i) => {
        const fileId = fileIdForIssue(issue, files)
        const where = issue.file ? `${issue.file}${issue.line ? `:${issue.line}` : ''}` : issue.line ? `第 ${issue.line} 行` : null
        const body = (
          <div className="flex items-start gap-2">
            <span
              className={cn('mt-1.5 size-2 shrink-0 rounded-full', issue.severity === 'error' ? 'bg-destructive' : 'bg-amber-500')}
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              {where && <div className="font-mono text-xs text-muted-foreground">{where}</div>}
              <div className="font-mono text-xs break-words">{issue.message}</div>
              {issue.hint && <div className="text-xs text-muted-foreground">{issue.hint}</div>}
            </div>
          </div>
        )
        return (
          <li key={i}>
            {fileId ? (
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-muted"
                title="跳到这一行"
                onClick={() => onJump(fileId, issue.line ?? 1)}
              >
                {body}
              </button>
            ) : (
              <div className="px-3 py-2">{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** 日志点开才拉：一份 log 可能有几 MB，大多数时候没人看 */
function LogView({ paperId, stamp }: { paperId: string; stamp: number | null }) {
  const [source, setSource] = useState<'latex' | 'latexmk'>('latex')
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (stamp === null) return
    let cancelled = false
    setText(null)
    setError(null)
    readBuildLog(paperId, source)
      .then((t) => {
        if (!cancelled) setText(t)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : '日志没取到')
      })
    return () => {
      cancelled = true
    }
  }, [paperId, source, stamp])

  return (
    <div className="absolute inset-0 flex flex-col bg-background">
      <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1">
        <Button size="xs" variant={source === 'latex' ? 'secondary' : 'ghost'} onClick={() => setSource('latex')}>
          LaTeX 日志
        </Button>
        {/* bibtex、biber 的报错不在 TeX 的 log 里，在 latexmk 的输出里 */}
        <Button size="xs" variant={source === 'latexmk' ? 'secondary' : 'ghost'} onClick={() => setSource('latexmk')}>
          latexmk 输出
        </Button>
      </div>
      {stamp === null ? (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">还没有日志</div>
      ) : error ? (
        <div className="flex flex-1 items-center justify-center text-sm text-destructive">{error}</div>
      ) : text === null ? (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">载入中…</div>
      ) : (
        <pre className="min-h-0 flex-1 overflow-auto p-3 font-mono text-[11px] leading-snug">{text}</pre>
      )}
    </div>
  )
}
