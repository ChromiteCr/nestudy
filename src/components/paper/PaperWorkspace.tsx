import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
// 文件栏的「结构」「符号」用 KaTeX 画公式。样式跟着编辑器这一块走，不进首屏的包
import 'katex/dist/katex.min.css'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Ban,
  BookmarkPlus,
  Cloud,
  CloudCheck,
  CloudOff,
  CloudUpload,
  Download,
  Eye,
  FileCog,
  History,
  LoaderCircle,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Share2,
  SquarePen,
  Trash2,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Mono } from '@/components/ui/mono'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ApiError, type PaperEngine, type PaperFileView } from '@/lib/api'
import { downloadSubmissionFile, paperAssetUrl, paperExportUrl, readSubmissionImage } from '@/lib/api/files'
import { accessLossNotice, capabilitiesOf, ROLE_LABEL, type AccessCheck } from '@/lib/paper/access'
import { isCompileShortcut, liveLabel, pollDelay } from '@/lib/paper/build'
import {
  defaultPaneWidth,
  MIN_EDITOR,
  PANE,
  PANE_WIDTH_KEY,
  readWidth,
  TREE,
  TREE_WIDTH_KEY,
  writeWidth,
} from '@/lib/paper/layout'
import { formatSize, planUpload } from '@/lib/paper/limits'
import { cn } from '@/lib/utils'
import { useAccountStore } from '@/stores/accountStore'
import { useBuildStore } from '@/stores/buildStore'
import { useCommentStore } from '@/stores/commentStore'
import { usePaperStore } from '@/stores/paperStore'
import { usePresenceStore, type Peer } from '@/stores/presenceStore'
import { BuildPane } from './BuildPane'
import { FileTree } from './FileTree'
import { HistoryView } from './history/HistoryView'
import { SaveVersionDialog } from './history/SaveVersionDialog'
import { MembersDialog } from './MembersDialog'
import { PaperEditor, type CollabState } from './PaperEditor'
import { PaperSidebar } from './PaperSidebar'
import { ResizeHandle } from './ResizeHandle'
import { SyncControls } from './SyncControls'

/**
 * 打开的一篇论文：文件栏 + 编辑器 + 预览栏（S17d，从 nes modeling 搬来）。文件栏里是文件树，下面还有论文结构和数学符号（PaperSidebar）。
 *
 * 文件树不走协同：别人新建、删掉文件，这边不会被推送。所以每 15 秒拉一次、切回窗口时再拉一次。
 * 正文才是实时的，而正文走的是编辑器自己的那条连接。
 *
 * 编译：点按钮或按 Ctrl/⌘+S。只读成员和审阅的老师也能编：审稿要看最新的 PDF。
 *
 * 历史：顶栏切到「历史」换掉文件树、编辑器和预览栏；「存版本」在两种模式下都能点——
 * 课上的规矩是每天收工前存一个，不该要先进历史才找得到。
 *
 * 哪个按钮给谁，一律看 capabilitiesOf（lib/paper/access.ts），不在这里按身份各自判断。
 * nes modeling 这里还有论文 AI（选区上的按钮、预览栏的「AI」一栏），学栖不带。
 *
 * 顶栏只留图标，「编译」除外：按钮加到十来个之后，带字的顶栏在笔记本上要折成两行，把编辑器往下挤。
 * 说明都放进悬停提示和读屏念的名字里；编译是这一页最常按的，留着字，一眼找得到
 */
export function PaperWorkspace({ onLeave }: { onLeave: () => void }) {
  const detail = usePaperStore((s) => s.detail)
  const selectedFileId = usePaperStore((s) => s.selectedFileId)
  const select = usePaperStore((s) => s.select)
  const refreshDetail = usePaperStore((s) => s.refreshDetail)
  const updatePaper = usePaperStore((s) => s.updatePaper)
  const deletePaper = usePaperStore((s) => s.deletePaper)
  const createFile = usePaperStore((s) => s.createFile)
  const renameFile = usePaperStore((s) => s.renameFile)
  const deleteFile = usePaperStore((s) => s.deleteFile)
  const uploadFiles = usePaperStore((s) => s.uploadFiles)
  const limits = usePaperStore((s) => s.limits)
  const blame = usePaperStore((s) => s.blame)
  const toggleBlame = usePaperStore((s) => s.toggleBlame)
  const me = useAccountStore((s) => s.me)
  const attachBuild = useBuildStore((s) => s.attach)
  const detachBuild = useBuildStore((s) => s.detach)
  const refreshBuild = useBuildStore((s) => s.refresh)
  const compile = useBuildStore((s) => s.compile)
  const buildView = useBuildStore((s) => s.view)
  const requesting = useBuildStore((s) => s.requesting)
  const paneOpen = useBuildStore((s) => s.paneOpen)
  const setPane = useBuildStore((s) => s.setPane)
  const attachComments = useCommentStore((s) => s.attach)
  const detachComments = useCommentStore((s) => s.detach)
  const paperId = detail?.paper.id ?? null

  const [collab, setCollab] = useState<CollabState | null>(null)
  /** 编译前要看此刻「还有几处没送到」，不是上一次渲染时的 */
  const collabRef = useRef<CollabState | null>(null)
  const [title, setTitle] = useState(detail?.paper.title ?? '')
  const [confirming, setConfirming] = useState<string | null>(null)
  const [mode, setMode] = useState<'edit' | 'history'>('edit')
  const [saving, setSaving] = useState(false)
  const [sharing, setSharing] = useState(false)
  // 两条缝拖出来的宽度（M6c1），记在本机
  const layoutRef = useRef<HTMLDivElement>(null)
  const [treeWidth, setTreeWidth] = useState(() => readWidth(TREE_WIDTH_KEY, TREE.fallback))
  const [paneWidth, setPaneWidth] = useState(() => readWidth(PANE_WIDTH_KEY, defaultPaneWidth(window.innerWidth)))
  /** 文件栏、编辑器、预览栏一共有多宽：拖缝时算上限，给编辑器留够地方 */
  const room = () => layoutRef.current?.clientWidth ?? window.innerWidth
  /** 已经为哪个文件的「连接被收回」核实过：编辑器被收回后还会报几次状态，只核实一次 */
  const revokedFile = useRef<string | null>(null)

  useEffect(() => {
    setTitle(detail?.paper.title ?? '')
  }, [detail?.paper.title])

  useEffect(() => {
    const refresh = () =>
      void refreshDetail().catch((error: unknown) => {
        // 网络抖一下不吭声，下一轮再拉。确实打不开了（论文被删、人被移出、账号停用）才提示并关掉
        if (!(error instanceof ApiError)) return
        const notice = accessLossNotice({ ok: false, status: error.status })
        if (!notice.close) return
        toast.error(notice.message)
        onLeave()
      })
    const timer = setInterval(refresh, 15_000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [refreshDetail, onLeave])

  useEffect(() => {
    if (!paperId) return
    attachBuild(paperId)
    return () => detachBuild()
  }, [paperId, attachBuild, detachBuild])

  // 批注：整篇论文一份，和现在开着哪个文件无关。在服务器上，靠轮询看别人新写的。
  // 凭分享链接看的人服务端不给批注，不去取
  const canComment = detail ? capabilitiesOf(detail.paper).comment : false
  useEffect(() => {
    if (!paperId || !canComment) return
    void attachComments(paperId)
    return () => detachComments()
  }, [paperId, canComment, attachComments, detachComments])

  // 编译状态：有在进行的每秒拉一次，平时 10 秒一次——队友点的编译，这边也要看得到新 PDF
  const buildDelay = pollDelay(buildView)
  useEffect(() => {
    if (!paperId) return
    const refresh = () => void refreshBuild().catch(() => {})
    const timer = setInterval(refresh, buildDelay)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [paperId, buildDelay, refreshBuild])

  const startCompile = useCallback(async () => {
    // 先等本机的改动送到协同服务，最多 1.5 秒：服务端编译前会让协同把挂起的编辑存进库，
    // 可还在路上的字存不进去，刚打完就按 Ctrl+S 的人会以为最后一句没生效
    const { detail: current, selectedFileId: fileId } = usePaperStore.getState()
    const editing = current?.files.find((f) => f.id === fileId)?.kind === 'text'
    const deadline = Date.now() + 1500
    while (editing && Date.now() < deadline) {
      const state = collabRef.current
      if (!state || state.status !== 'connected' || state.unsynced === 0) break
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    try {
      await compile()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '没能开始编译')
    }
  }, [compile])

  const canCompile = detail ? capabilitiesOf(detail.paper).compile : false
  useEffect(() => {
    if (!paperId || !canCompile) return
    const onKey = (e: KeyboardEvent) => {
      if (!isCompileShortcut(e)) return
      // 浏览器默认是「网页另存为」，在这里没有意义；按住不放只算一次
      e.preventDefault()
      if (!e.repeat) void startCompile()
    }
    // 挂在捕获阶段：光标在编辑器里时也要生效，不让编辑器先处理
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [paperId, canCompile, startCompile])

  if (!detail || !me) return null
  const { paper, files, tierLimits } = detail
  const caps = capabilitiesOf(paper)
  const readOnly = !caps.edit
  const selected = files.find((f) => f.id === selectedFileId) ?? null
  const teamNote = paper.teamName ? `${paper.teamName} · ` : ''

  // 编辑器报告连接被服务端收回：协同那边不知道为什么，立刻拉一次详情核实，按结果提示、决定关不关
  const onCollabState = (state: CollabState) => {
    collabRef.current = state
    setCollab(state)
    if (state.status !== 'revoked') {
      revokedFile.current = null
      return
    }
    if (!selected || revokedFile.current === selected.id) return
    revokedFile.current = selected.id
    const fileId = selected.id
    void refreshDetail()
      .then((): AccessCheck => {
        const fresh = usePaperStore.getState().detail
        return {
          ok: true,
          fileExists: fresh?.files.some((f) => f.id === fileId) ?? false,
          // 被降成只读（或者老师退出了队伍）后还能读：详情里的身份变了，编辑器随之按只读重新打开
          writable: fresh ? capabilitiesOf(fresh.paper).edit : false,
        }
      })
      .catch((error: unknown): AccessCheck => ({ ok: false, status: error instanceof ApiError ? error.status : null }))
      .then((check) => {
        const notice = accessLossNotice(check)
        toast.error(notice.message)
        if (notice.close) onLeave()
      })
  }

  const act = async (action: () => Promise<unknown>, done?: string) => {
    try {
      await action()
      if (done) toast.success(done)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '没成功')
    }
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center gap-1 border-b px-3 py-2">
        <BarButton label="回到论文首页" onClick={onLeave}>
          <ArrowLeft />
        </BarButton>
        {/* 队名不单占一块，放进标题的悬停提示里 */}
        {readOnly ? (
          <span className="min-w-0 truncate px-2 font-medium" title={`${teamNote}${paper.title}`}>
            {paper.title}
          </span>
        ) : (
          <input
            value={title}
            maxLength={120}
            aria-label="论文标题"
            title={`${teamNote}点这里改标题`}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              const next = title.trim()
              if (next && next !== paper.title) void act(() => updatePaper({ title: next }))
              else setTitle(paper.title)
            }}
            className="h-8 min-w-0 rounded-md border border-transparent bg-transparent px-2 font-medium hover:border-border focus:border-border"
          />
        )}
        {readOnly && (
          <Hint
            label={
              caps.compile
                ? `${ROLE_LABEL[paper.role]}：能看、能编译、能写批注，改不了正文`
                : `${ROLE_LABEL[paper.role]}：只能看正文和 PDF`
            }
          >
            <span role="img" aria-label="只读" className="flex size-8 items-center justify-center text-muted-foreground">
              <Eye className="size-4" />
            </span>
          </Hint>
        )}
        {paper.tier === 'free' && (
          <Hint
            label={`免费论文：单次编译限 ${tierLimits.compileSeconds ?? 5} 秒${limits ? `，总共 ${formatSize(limits.bytesPerPaper)}` : ''}，只有主人一个人写。用兑换码开的全权限论文不受这几条限制`}
          >
            <span className="rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground">免费</span>
          </Hint>
        )}
        <div className="flex-1" />
        <CollabBadge state={mode === 'edit' && selected?.kind === 'text' ? collab : null} />
        {mode === 'edit' && selected?.kind === 'text' && (
          <BarButton
            label="谁写的"
            hint={blame ? '收起「谁写的」' : '谁写的：每一行标出是谁写的（只认得出这个功能上线之后写的字）'}
            active={blame}
            aria-pressed={blame}
            onClick={toggleBlame}
          >
            <Users />
          </BarButton>
        )}
        {caps.saveVersions && (
          <BarButton label="存一个命名版本" onClick={() => setSaving(true)}>
            <BookmarkPlus />
          </BarButton>
        )}
        {caps.history && (
          <BarButton
            label={mode === 'history' ? '返回编辑' : '历史版本'}
            active={mode === 'history'}
            onClick={() => setMode(mode === 'history' ? 'edit' : 'history')}
          >
            {mode === 'history' ? <SquarePen /> : <History />}
          </BarButton>
        )}
        {caps.history && (
          <BarButton
            label="下载整篇论文（zip）"
            onClick={() =>
              void downloadSubmissionFile(paperExportUrl(paper.id), `${paper.title}.zip`).catch(() => toast.error('下载失败'))
            }
          >
            <Download />
          </BarButton>
        )}
        {(caps.seeMembers || caps.share) && (
          <BarButton label={caps.manageMembers || caps.share ? '成员与分享' : '成员'} onClick={() => setSharing(true)}>
            <Share2 />
          </BarButton>
        )}
        {caps.compile && (
          <Button
            size="sm"
            variant="outline"
            className="mx-1 gap-1.5"
            title="编译（Ctrl+S / ⌘S）"
            disabled={requesting}
            onClick={() => void startCompile()}
          >
            {requesting || buildView?.live ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <Play className="size-3.5" />
            )}
            {buildView?.live ? liveLabel(buildView.live) : '编译'}
          </Button>
        )}
        {mode === 'edit' && (
          <BarButton label={paneOpen ? '收起预览' : '打开预览'} onClick={() => setPane(!paneOpen)}>
            {paneOpen ? <PanelRightClose /> : <PanelRightOpen />}
          </BarButton>
        )}
        {caps.edit && (
          <EngineMenu engine={paper.engine} onChange={(engine) => void act(() => updatePaper({ engine }))} />
        )}
        {caps.deletePaper && (
          <BarButton label="删除论文" onClick={() => setConfirming(confirming === null ? '' : null)}>
            <Trash2 />
          </BarButton>
        )}
      </header>

      {confirming !== null && (
        <form
          className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-destructive/5 px-3 py-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault()
            void act(async () => {
              await deletePaper(paper.id, confirming)
              onLeave()
            }, '已删除')
          }}
        >
          <span>整篇论文都会删掉，所有人都打不开了，历史版本也一起没了。输入标题确认：</span>
          <input
            autoFocus
            value={confirming}
            placeholder={paper.title}
            onChange={(e) => setConfirming(e.target.value)}
            className="h-7 rounded border bg-background px-2 text-xs"
          />
          <Button size="sm" variant="destructive" disabled={confirming !== paper.title}>
            删除
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(null)}>
            取消
          </Button>
        </form>
      )}

      {mode === 'history' ? (
        <HistoryView
          paper={paper}
          readOnly={!caps.saveVersions}
          onRestored={() => {
            void refreshDetail().catch(() => {})
            setMode('edit')
          }}
        />
      ) : (
      <div ref={layoutRef} className="flex min-h-0 flex-1">
        {/* 文件栏（M6h 起下面还有「结构」「符号」两块） */}
        <aside className="shrink-0 overflow-hidden" style={{ width: treeWidth }}>
          <PaperSidebar
            files={
              <FileTree
                files={files}
                selectedId={selectedFileId}
                mainPath={paper.mainPath}
                readOnly={readOnly}
                limits={limits}
                onSelect={select}
                onCreate={(path) => act(() => createFile(path))}
                onRename={(fileId, path) => act(() => renameFile(fileId, path))}
                onDelete={(fileId) => act(() => deleteFile(fileId))}
                onSetMain={(path) => act(() => updatePaper({ mainPath: path }), '已设为主文件')}
                onUpload={async (picked, folder) => {
                  const items = picked.map((file) => ({ path: folder + file.name, size: file.size, file }))
                  // 放不下的在本机就拦住，不白传；服务端对每个文件还会再拦一次
                  const { accepted, rejected } = limits
                    ? planUpload(files, items, limits)
                    : { accepted: items, rejected: [] }
                  for (const r of rejected) toast.error(`${r.item.path}：${r.reason}`)
                  if (accepted.length === 0) return
                  const failed = await uploadFiles(accepted)
                  if (failed.length === 0) toast.success(`已上传 ${accepted.length} 个`)
                  for (const f of failed) toast.error(`${f.path}：${f.message}`)
                }}
              />
            }
          />
        </aside>
        <ResizeHandle
          label="文件栏宽度"
          size={treeWidth}
          grow={1}
          min={() => TREE.min}
          max={() => Math.min(TREE.max, room() - (paneOpen ? paneWidth : 0) - MIN_EDITOR)}
          onResize={setTreeWidth}
          onCommit={(width) => writeWidth(TREE_WIDTH_KEY, width)}
          onReset={() => {
            setTreeWidth(TREE.fallback)
            writeWidth(TREE_WIDTH_KEY, TREE.fallback)
          }}
        />

        <section className="min-w-0 flex-1 overflow-hidden">
          {selected?.kind === 'text' && (
            <PaperEditor
              key={selected.id}
              paperId={paper.id}
              fileId={selected.id}
              path={selected.path}
              readOnly={readOnly}
              canComment={caps.comment}
              // 没填姓名的显示邮箱 @ 前面那截：这个名字会出现在别人的光标和在线名单上，
              // 把整个邮箱播给所有人（老师的也在内）没必要
              user={{ id: me.id, name: me.name ?? me.email.split('@')[0] ?? me.email }}
              onState={onCollabState}
            />
          )}
          {selected?.kind === 'asset' && <AssetPreview paperId={paper.id} file={selected} />}
          {!selected && (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">选一个文件</div>
          )}
        </section>

        {paneOpen && (
          <>
            <ResizeHandle
              label="预览栏宽度"
              size={paneWidth}
              grow={-1}
              min={() => PANE.min}
              max={() => room() - treeWidth - MIN_EDITOR}
              onResize={setPaneWidth}
              onCommit={(width) => writeWidth(PANE_WIDTH_KEY, width)}
              onReset={() => {
                const width = defaultPaneWidth(window.innerWidth)
                setPaneWidth(width)
                writeWidth(PANE_WIDTH_KEY, width)
              }}
            >
              {/* 代码和 PDF 之间跳转要编译时记下的定位信息，凭分享链接看的人服务端不给 */}
              {caps.compile && <SyncControls canForward={selected?.kind === 'text'} />}
            </ResizeHandle>
            <BuildPane paperId={paper.id} title={paper.title} files={files} width={paneWidth} caps={caps} />
          </>
        )}
      </div>
      )}

      <SaveVersionDialog paperId={paper.id} open={saving} onOpenChange={setSaving} />
      <MembersDialog paper={paper} open={sharing} onOpenChange={setSharing} onLeft={onLeave} />
    </main>
  )
}

/**
 * 顶栏上的图标按钮（M6g）：只有图标，说明在悬停提示里，读屏念 aria-label。
 * active 是开着的开关（谁写的、历史），和平时的样子分开。开关用 aria-pressed 报状态时名字要固定，
 * 随状态变的话放在 hint（只进悬停提示）
 */
function BarButton({
  label,
  hint,
  active = false,
  className,
  children,
  ...props
}: ComponentProps<typeof Button> & { label: string; hint?: string; active?: boolean }) {
  return (
    <Hint label={hint ?? label}>
      <Button
        size="icon"
        variant={active ? 'secondary' : 'ghost'}
        className={cn('size-8 [&_svg]:size-4', className)}
        aria-label={label}
        {...props}
      >
        {children}
      </Button>
    </Hint>
  )
}

function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

const ENGINES: { value: PaperEngine; label: string }[] = [
  { value: 'xelatex', label: 'XeLaTeX' },
  { value: 'pdflatex', label: 'pdfLaTeX' },
]

/** 编译引擎（M6g 从下拉框换成图标菜单）：现在用的是哪个，悬停就看得到 */
function EngineMenu({ engine, onChange }: { engine: PaperEngine; onChange: (engine: PaperEngine) => void }) {
  const current = ENGINES.find((e) => e.value === engine)?.label ?? engine
  return (
    <DropdownMenu>
      <Hint label={`编译引擎：${current}`}>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="size-8 [&_svg]:size-4" aria-label={`编译引擎：${current}`}>
            <FileCog />
          </Button>
        </DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs text-muted-foreground">编译引擎</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={engine}
          onValueChange={(value) => {
            if (value !== engine) onChange(value as PaperEngine)
          }}
        >
          {ENGINES.map((e) => (
            <DropdownMenuRadioItem key={e.value} value={e.value} className="font-mono text-xs">
              {e.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** 连接状态（M6g 起只剩图标）：颜色和原来那个圆点一样，话在悬停提示里 */
function CollabBadge({ state }: { state: CollabState | null }) {
  if (!state) return null
  const [label, Icon, tone] =
    state.status === 'revoked'
      ? (['已断开，不能编辑', Ban, 'text-destructive'] as const)
      : state.status === 'disconnected'
        ? (['离线，改动存在本机', CloudOff, 'text-destructive'] as const)
        : state.status === 'connecting'
          ? (['连接中', Cloud, 'animate-pulse text-amber-500'] as const)
          : state.unsynced > 0
            ? (['同步中', CloudUpload, 'text-amber-500'] as const)
            : (['已同步', CloudCheck, 'text-emerald-600 dark:text-emerald-500'] as const)
  return (
    <span className="flex items-center gap-0.5">
      <Hint label={label}>
        <span role="status" aria-label={label} className={cn('flex size-8 items-center justify-center', tone)}>
          <Icon className="size-4" />
        </span>
      </Hint>
      <PeerList />
    </span>
  )
}

/** 头像上的那个字：中文名取第一个字，英文名取首字母大写 */
function initialOf(name: string): string {
  const first = Array.from(name.trim())[0] ?? '?'
  return first.toUpperCase()
}

function Avatar({ peer, className }: { peer: Peer; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-background text-[11px] font-medium text-white',
        className,
      )}
      style={{ backgroundColor: peer.color }}
    >
      {initialOf(peer.name)}
    </span>
  )
}

/**
 * 谁和你开着同一个文件（M6f）。颜色和他光标上的一样；点名字跳到他光标那一行。
 * M6g 起顶栏上只画头像（最多三个，多的叠成「+N」），名字在弹出的名单里
 *
 * 只有同一个文件里的人：每个文件一份协同文档、一份 awareness，队友在别的文件里，这儿看不到他
 */
function PeerList() {
  const peers = usePresenceStore((s) => s.peers)
  const jumpTo = usePresenceStore((s) => s.jumpTo)
  if (peers.length === 0) return null
  const label = `${peers.length} 人也开着这个文件：${peers.map((p) => p.name).join('、')}`
  return (
    <Popover>
      <Hint label={label}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className="flex h-8 items-center rounded-md px-1 hover:bg-accent"
          >
            <span className="flex -space-x-1.5">
              {peers.slice(0, 3).map((peer) => (
                <Avatar key={peer.clientId} peer={peer} />
              ))}
              {peers.length > 3 && (
                <span className="flex size-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] text-muted-foreground">
                  +{peers.length - 3}
                </span>
              )}
            </span>
          </button>
        </PopoverTrigger>
      </Hint>
      <PopoverContent align="end" className="w-60 p-1.5">
        <p className="px-1.5 pb-1 text-xs text-muted-foreground">正开着这个文件</p>
        {peers.map((peer) => (
          <button
            key={peer.clientId}
            type="button"
            onClick={() => jumpTo(peer.clientId)}
            className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 hover:bg-accent"
          >
            <Avatar peer={peer} className="size-5 border-0 text-[10px]" />
            <span className="min-w-0 flex-1 truncate text-left text-sm">{peer.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">看他在哪儿</span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  )
}

function AssetPreview({ paperId, file }: { paperId: string; file: PaperFileView }) {
  const ext = file.path.split('.').pop()?.toLowerCase() ?? ''
  const isImage = ext === 'png' || ext === 'jpg' || ext === 'jpeg'
  const [src, setSrc] = useState<string | null>(null)
  const name = file.path.split('/').pop() ?? file.path

  useEffect(() => {
    if (!isImage) return
    let url: string | null = null
    let cancelled = false
    readSubmissionImage(paperAssetUrl(paperId, file.id), ext === 'jpeg' ? 'jpg' : ext)
      .then((u) => {
        if (cancelled) URL.revokeObjectURL(u)
        else setSrc((url = u))
      })
      .catch(() => setSrc(null))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
      setSrc(null)
    }
  }, [paperId, file.id, ext, isImage])

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 overflow-auto p-6">
      {src && <img src={src} alt={name} className="max-h-[70vh] max-w-full rounded border" />}
      <Mono className="text-muted-foreground">{file.path}</Mono>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={() => void downloadSubmissionFile(paperAssetUrl(paperId, file.id), name).catch(() => toast.error('下载失败'))}
      >
        <Download className="size-3.5" />
        下载
      </Button>
    </div>
  )
}
