import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { FileArchive, FileText, LoaderCircle, Plus, Ticket, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { ApiError, type PaperView } from '@/lib/api'
import { capabilitiesOf, ROLE_LABEL } from '@/lib/paper/access'
import { FREE_TOTAL_BYTES, formatSize } from '@/lib/paper/limits'
import { PAPER_PRESETS, type PaperPreset } from '@/lib/paper/presets'
import type { Route } from '@/lib/route'
import { cn } from '@/lib/utils'
import { usePaperStore, type PaperSource } from '@/stores/paperStore'
import { ImportDialog } from './ImportDialog'

type Navigate = (route: Route, options?: { replace?: boolean }) => void

/** 兑换码的样子：8 位，去掉了容易认错的 0、O、1、I、L。别的样子先不发给服务器，省一次猜错的次数 */
const CODE_SHAPE = /^[A-HJKMNP-Z2-9]{8}$/
const normalizeCode = (raw: string) => raw.replace(/[\s-]/g, '').toUpperCase()

/**
 * 论文首页（S17d）。nes modeling 的论文列表按队伍分组；M7b 起论文不必挂队伍，这里改成按「我是谁」分：
 * 我的（我是主人）、一起写的（编辑、只读成员）、分享给我的（凭链接看的）、老师审阅的。
 *
 * 建论文有两条路：每人一篇免费论文（单次编译 5 秒、总共 500KB、一个人写），或者用老师发的兑换码开一篇全权限论文
 * （编译沿用 100 秒、最多 4 人）。免费名额用掉了就直接说，不让人填完标题才被拒
 */
export function PaperHome({ navigate }: { navigate: Navigate }) {
  const papers = usePaperStore((s) => s.papers)
  const loaded = usePaperStore((s) => s.loaded)
  const load = usePaperStore((s) => s.load)
  const createPaper = usePaperStore((s) => s.createPaper)
  const deletePaper = usePaperStore((s) => s.deletePaper)
  const [importing, setImporting] = useState<PaperSource | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    load()
      .then(() => setError(null))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : '论文列表读不出来'))
  }, [load])

  // 首页一出来就在后台把编辑器那一块下着：点开一篇论文时多半已经下好了。
  // 这里下载失败不吭声：真打开论文时会再要一次，那时由外面那层说清楚、给「重新加载」
  useEffect(() => {
    void import('./PaperWorkspace').catch(() => {})
  }, [])

  const openPaper = (paperId: string) => navigate({ view: 'papers', paperId })
  const freeOne = papers.find((p) => p.role === 'owner' && p.tier === 'free') ?? null

  const groups: { title: string; hint?: string; list: PaperView[] }[] = [
    { title: '我的论文', list: papers.filter((p) => p.role === 'owner') },
    { title: '一起写的', list: papers.filter((p) => p.role === 'editor' || p.role === 'viewer') },
    {
      title: '分享给我的',
      hint: '凭只读链接打开过的。主人关掉或换了链接，就从这里消失。',
      list: papers.filter((p) => p.role === 'link'),
    },
    {
      title: '审阅',
      hint: '建模论文（mathModeling、AxiomMathModeling）老师都能看、能编译、能批注，不能改。',
      list: papers.filter((p) => p.role === 'teacher'),
    },
  ]

  return (
    <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">论文</h1>
          <p className="text-sm text-muted-foreground">
            LaTeX 论文：在线编辑、编译成 PDF、多人一起写、留批注、存版本。存在服务器上，换台电脑登录还在。
          </p>
        </header>

        <NewPaper
          freeOne={freeOne}
          loaded={loaded}
          onCreate={async (source, title, preset) => {
            try {
              const id = await createPaper(source, title, preset)
              openPaper(id)
              return true
            } catch (err) {
              toast.error(err instanceof ApiError ? err.message : '没建成')
              return false
            }
          }}
          onImport={setImporting}
          onOpenFree={() => freeOne && openPaper(freeOne.id)}
        />

        {!loaded ? (
          error ? (
            <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm">
              <p className="text-muted-foreground">{error}</p>
              <Button size="sm" variant="outline" className="self-start" onClick={() => void load().catch(() => {})}>
                再试一次
              </Button>
            </div>
          ) : (
            <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
          )
        ) : papers.length === 0 ? (
          <p className="text-sm text-muted-foreground">还没有论文。上面建一篇免费论文就能开始写。</p>
        ) : (
          groups
            .filter((g) => g.list.length > 0)
            .map((group) => (
              <section key={group.title} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <h2 className="font-medium">{group.title}</h2>
                  {group.hint && <span className="text-xs text-muted-foreground">{group.hint}</span>}
                </div>
                {group.list.map((paper) => (
                  <PaperRow
                    key={paper.id}
                    paper={paper}
                    onOpen={() => openPaper(paper.id)}
                    onDelete={async (typed) => {
                      try {
                        await deletePaper(paper.id, typed)
                        toast.success('已删除')
                        return true
                      } catch (err) {
                        toast.error(err instanceof ApiError ? err.message : '没删成')
                        return false
                      }
                    }}
                  />
                ))}
              </section>
            ))
        )}
      </div>

      <ImportDialog
        source={importing}
        onClose={() => setImporting(null)}
        onImported={(paperId) => {
          setImporting(null)
          openPaper(paperId)
        }}
      />
    </main>
  )
}

function PaperRow({
  paper,
  onOpen,
  onDelete,
}: {
  paper: PaperView
  onOpen: () => void
  onDelete: (typed: string) => Promise<boolean>
}) {
  const [deleting, setDeleting] = useState<string | null>(null)
  const caps = capabilitiesOf(paper)
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center">
        <button
          type="button"
          onClick={onOpen}
          className="press flex min-w-0 flex-1 items-center gap-2 p-3 text-left hover:bg-accent/40"
        >
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate font-medium">{paper.title}</span>
          {paper.tier === 'free' && <Badge variant="outline">免费</Badge>}
          {paper.role !== 'owner' && paper.role !== 'teacher' && <Badge variant="outline">{ROLE_LABEL[paper.role]}</Badge>}
          {paper.teamName && <span className="shrink-0 truncate text-xs text-muted-foreground">{paper.teamName}</span>}
          <div className="flex-1" />
          <Mono className="shrink-0 text-muted-foreground">{stamp(paper.updatedAt)}</Mono>
        </button>
        {caps.deletePaper && (
          <Button
            size="icon"
            variant="ghost"
            className="mx-1.5 size-8 shrink-0"
            title="删除论文"
            aria-label="删除论文"
            onClick={() => setDeleting(deleting === null ? '' : null)}
          >
            <Trash2 className="size-3.5" />
          </Button>
        )}
      </div>

      {deleting !== null && (
        <form
          className="flex flex-wrap items-center gap-2 border-t bg-destructive/5 px-3 py-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault()
            void onDelete(deleting).then((ok) => ok && setDeleting(null))
          }}
        >
          <span>整篇论文都会删掉，所有人都打不开了。输入标题确认：</span>
          <input
            autoFocus
            value={deleting}
            placeholder={paper.title}
            onChange={(e) => setDeleting(e.target.value)}
            className="h-7 min-w-0 flex-1 rounded border bg-background px-2 text-xs"
          />
          <Button size="sm" variant="destructive" disabled={deleting !== paper.title}>
            删除
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setDeleting(null)}>
            取消
          </Button>
        </form>
      )}
    </div>
  )
}

/**
 * 新建：先选从哪来（免费 / 兑换码），再选预设、填标题。
 * 免费名额用掉了，「免费」那一格直接说已经有了哪一篇，给一个「打开它」
 */
function NewPaper({
  freeOne,
  loaded,
  onCreate,
  onImport,
  onOpenFree,
}: {
  freeOne: PaperView | null
  loaded: boolean
  onCreate: (source: PaperSource, title: string, preset: PaperPreset) => Promise<boolean>
  onImport: (source: PaperSource) => void
  onOpenFree: () => void
}) {
  const [kind, setKind] = useState<PaperSource['kind']>('free')
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [preset, setPreset] = useState<PaperPreset>('basic')
  const [busy, setBusy] = useState(false)
  const hint = PAPER_PRESETS.find((p) => p.id === preset)?.hint
  const normalized = normalizeCode(code)
  const codeReady = CODE_SHAPE.test(normalized)
  const source: PaperSource | null =
    kind === 'free' ? (freeOne || !loaded ? null : { kind: 'free' }) : codeReady ? { kind: 'code', code: normalized } : null

  const submit = async () => {
    if (!source || !title.trim() || busy) return
    setBusy(true)
    const ok = await onCreate(source, title.trim(), preset)
    setBusy(false)
    if (ok) {
      setTitle('')
      setCode('')
    }
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-dashed p-4"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div role="radiogroup" aria-label="新论文从哪来" className="flex flex-wrap gap-1.5">
        <Choice active={kind === 'free'} onClick={() => setKind('free')}>
          <Plus className="size-3.5" />
          免费论文
        </Choice>
        <Choice active={kind === 'code'} onClick={() => setKind('code')}>
          <Ticket className="size-3.5" />
          用兑换码
        </Choice>
      </div>

      {kind === 'free' ? (
        freeOne ? (
          <p className="text-sm text-muted-foreground">
            你已经有一篇免费论文了：
            <button type="button" className="mx-0.5 font-medium text-foreground underline underline-offset-2" onClick={onOpenFree}>
              {freeOne.title}
            </button>
            。每人同时只能有一篇，删掉它才能再建；要和别人一起写、编大论文，用老师发的兑换码开一篇全权限论文。
          </p>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            每人同时一篇：单次编译限 5 秒（排队不算），文件总共不超过 {formatSize(FREE_TOTAL_BYTES)}，只有你一个人写，可以发只读链接给别人看。
          </p>
        )
      ) : (
        <div className="flex flex-col gap-1.5">
          <input
            value={code}
            maxLength={16}
            placeholder="8 位兑换码"
            aria-label="兑换码"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setCode(e.target.value)}
            className="h-8 w-44 rounded-md border bg-background px-2 font-mono text-sm tracking-wider uppercase"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            一码开一篇全权限论文：编译不受 5 秒限制，最多 4 人一起写（含你），可以加成员、发加入链接。码用一次就作废。
            {code && !codeReady && ' 兑换码是 8 位字母和数字。'}
          </p>
        </div>
      )}

      {(kind === 'code' || !freeOne) && (
        <>
          <div role="radiogroup" aria-label="预设" className="flex flex-wrap items-center gap-1.5">
            <Mono className="mr-1 text-muted-foreground">预设</Mono>
            {PAPER_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={p.id === preset}
                onClick={() => setPreset(p.id)}
                className={cn(
                  'press h-7 rounded-full border px-3 text-xs transition-colors',
                  p.id === preset
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={title}
              maxLength={120}
              placeholder="新论文标题"
              aria-label="新论文标题"
              onChange={(e) => setTitle(e.target.value)}
              className="h-8 min-w-40 flex-1 rounded-md border bg-background px-2 text-sm"
            />
            <Button size="sm" variant="outline" className="gap-1.5" disabled={!source || !title.trim() || busy}>
              {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              新建
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="gap-1.5"
              title="把 Overleaf 下载的源码 zip 导成一篇新论文"
              disabled={!source}
              onClick={() => source && onImport(source)}
            >
              <FileArchive className="size-3.5" />
              从 Overleaf 导入
            </Button>
          </div>
        </>
      )}
    </form>
  )
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'press flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors',
        active ? 'border-primary bg-primary/10 text-foreground' : 'bg-background text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

function stamp(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
