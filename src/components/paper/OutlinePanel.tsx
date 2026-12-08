import { memo, useEffect } from 'react'
import katex from 'katex'
import { toast } from 'sonner'
import type { OutlineItem } from '@/lib/paper/outline-sync'
import type { TitlePart } from '@/lib/paper/outline'
import { cn } from '@/lib/utils'
import { useBuildStore } from '@/stores/buildStore'
import { useOutlineStore } from '@/stores/outlineStore'
import { usePaperStore } from '@/stores/paperStore'
import { useSyncStore, type SourceTarget } from '@/stores/syncStore'

/**
 * 文件栏里的「结构」（M6h）：整篇论文的章节，按 LaTeX 的规则编好号。点一条，编辑器和 PDF 都跳过去。
 *
 * 挂着的时候才去读文件（折起来这个组件就卸了）。数据和规矩在 outlineStore / outline-sync.ts。
 *
 * PDF 这一半：预览栏开着才跳，关着的不替学生打开——他收起来多半是嫌挤。
 * 预览栏停在日志、批注那几栏也照样切到 PDF：那几栏没发出去的字存在 store 里，切回去还在。
 */
export function OutlinePanel() {
  const paperId = usePaperStore((s) => s.detail?.paper.id ?? null)
  const attach = useOutlineStore((s) => s.attach)
  const view = useOutlineStore((s) => s.view)

  useEffect(() => {
    if (!paperId) return
    return attach(paperId)
  }, [paperId, attach])

  if (view.mainMissing) {
    return <Empty>主文件 {view.mainPath} 不在了：在上面的文件里把一个 .tex 设为主文件。</Empty>
  }
  if (view.loading) return <Empty>读取中…</Empty>
  if (view.items.length === 0) {
    return (
      <Empty>
        {view.failed > 0 ? '主文件没读到，等一会儿再试。' : '还没有章节标题。写上 \\section{…}，这里就会列出来。'}
      </Empty>
    )
  }
  return (
    // 鼠标一移进来就先把 SyncTeX 取下来：点第一下不用等下载
    <div onPointerEnter={() => useSyncStore.getState().preload()}>
      <ul className="py-1" aria-label="论文结构">
        {view.items.map((item) => (
          <Row key={item.id} item={item} />
        ))}
      </ul>
      {view.failed > 0 && (
        <p className="px-3 pb-2 text-[11px] text-muted-foreground">有 {view.failed} 个文件没读到，结构可能不全，稍后会再读。</p>
      )}
    </div>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-2 text-xs text-muted-foreground">{children}</p>
}

const Row = memo(function Row({ item }: { item: OutlineItem }) {
  const label = item.number ? `${item.number} ${item.title}` : item.title
  return (
    <li>
      <button
        type="button"
        title={`${label}\n${item.path}:${item.line}`}
        onClick={() => go(item)}
        className={cn(
          'flex w-full items-baseline gap-1.5 rounded-sm py-0.5 pr-2 text-left text-[13px] leading-snug hover:bg-accent',
          item.depth === 0 && 'font-medium',
        )}
        style={{ paddingLeft: `${0.75 + item.depth * 0.75}rem` }}
      >
        {item.number && (
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">{item.number}</span>
        )}
        <span className="min-w-0 truncate">
          <Title parts={item.parts} />
        </span>
      </button>
    </li>
  )
})

function go(item: OutlineItem): void {
  usePaperStore.getState().jumpTo(item.fileId, item.line, { text: item.lineText, align: 'start' })
  const build = useBuildStore.getState()
  const sync = useSyncStore.getState()
  // 预览栏关着、还没有 PDF、PDF 还在载入：只跳代码
  if (!build.paneOpen || !build.view?.pdf || !sync.pdfReady()) return
  build.setTab('pdf')
  const target: SourceTarget = {
    kind: item.bibliography === 'bibtex' ? 'bibliography' : 'range',
    path: item.path,
    from: item.pdfLine,
    to: item.endLine,
  }
  void sync.revealSource(target).then((message) => {
    if (message) toast.warning(message, { id: 'outline-pdf' })
  })
}

/** 标题里的公式用 KaTeX 排。排不出来的（学生自己定义的宏）显示原文，不出红字；按原文缓存 */
const rendered = new Map<string, string | null>()

function mathHtml(tex: string): string | null {
  const hit = rendered.get(tex)
  if (hit !== undefined) return hit
  let html: string | null = null
  try {
    html = katex.renderToString(tex, { throwOnError: true, output: 'html', strict: 'ignore' })
  } catch {
    html = null
  }
  if (rendered.size > 500) rendered.clear()
  rendered.set(tex, html)
  return html
}

function Title({ parts }: { parts: TitlePart[] }) {
  if (parts.length === 0) return <span className="text-muted-foreground">（没有标题）</span>
  return (
    <>
      {parts.map((part, i) => {
        if (!part.math) return <span key={i}>{part.text}</span>
        const html = mathHtml(part.text)
        return html === null ? (
          <span key={i} className="font-mono text-xs">{`$${part.text}$`}</span>
        ) : (
          <span key={i} dangerouslySetInnerHTML={{ __html: html }} />
        )
      })}
    </>
  )
}
