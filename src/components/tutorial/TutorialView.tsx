import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, Link2 } from 'lucide-react'
import type { Components } from 'react-markdown'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/ui/math-markdown'
import { Mono } from '@/components/ui/mono'
import { formatRoute } from '@/lib/route'
import type { TutorialPart, TutorialSeries } from '@/lib/tutorial/types'
import { cn } from '@/lib/utils'
import { Exercise } from './Exercise'
import { LazyPlayground as Playground } from './LazyPlayground'

/**
 * 一套教程的阅读页：左边部分目录，中间正文（练习框、习题嵌在里面）。
 * 每部分一条可分享链接；没登录时正文照看，在线编译要登录。
 *
 * S17b 从 nes modeling 搬来，去掉了右边的「提问」面板：那是 modeling 的 AI，不并进学栖
 */
export function TutorialView({
  series,
  partId,
  onSelectPart,
  onBack,
  signedIn,
}: {
  series: TutorialSeries
  partId: string | null
  onSelectPart: (partId: string) => void
  onBack: () => void
  signedIn: boolean
}) {
  const part = series.parts.find((p) => p.id === partId) ?? series.parts[0]!
  const index = series.parts.indexOf(part)
  const prev = series.parts[index - 1]
  const next = series.parts[index + 1]
  const [copied, setCopied] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  // 换部分：回到顶上
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [part.id])

  useEffect(() => {
    const before = document.title
    document.title = `${part.title} · ${series.title}`
    return () => {
      document.title = before
    }
  }, [part.title, series.title])

  const copyLink = async () => {
    const link =
      window.location.origin + formatRoute({ view: 'modeling', page: { kind: 'tutorial', series: series.id, part: part.id } })
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('复制这个链接发给别人', link)
    }
  }

  const scrollTo = (anchor: string) => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {/* 部分目录：宽屏常驻左侧 */}
      <nav className="hidden w-60 shrink-0 flex-col gap-0.5 overflow-y-auto border-r px-2 py-4 lg:flex">
        <p className="px-2 pb-2 text-sm font-semibold">{series.title}</p>
        {series.parts.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPart(p.id)}
            className={cn(
              'press rounded-md px-2 py-1.5 text-left text-sm',
              p.id === part.id ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground hover:bg-accent/50',
            )}
          >
            <Mono className="mr-1.5 text-xs">{p.part}</Mono>
            {p.title}
          </button>
        ))}
      </nav>

      <div ref={scroller} className="min-w-0 flex-1 overflow-y-auto">
        <article className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" className="-ml-2 gap-1.5" onClick={onBack}>
              <ArrowLeft className="size-4" />
              返回
            </Button>
            {/* 窄屏：部分目录换成下拉框 */}
            <select
              className="rounded-md border bg-background px-2 py-1 text-sm lg:hidden"
              value={part.id}
              onChange={(e) => onSelectPart(e.target.value)}
            >
              {series.parts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.part}. {p.title}
                </option>
              ))}
            </select>
            <div className="flex-1" />
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void copyLink()}>
              {copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
              {copied ? '已复制' : '复制链接'}
            </Button>
          </div>

          <header className="flex flex-col gap-1.5">
            <Mono className="text-muted-foreground">
              {series.title} · 第 {part.part} 部分（共 {series.parts.length} 部分）
            </Mono>
            <h1 className="text-2xl font-semibold">{part.title}</h1>
            <p className="text-muted-foreground">{part.summary}</p>
            <Mono className="text-xs text-muted-foreground">
              适合：{part.readers.join('、')} · 更新于 {part.updatedAt}
            </Mono>
          </header>

          {part.headings.length > 2 && (
            <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm">
              <p className="mb-1 font-medium">本页目录</p>
              <ol className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
                {part.headings.map((h, i) => (
                  <li key={h.anchor}>
                    <button type="button" className="text-left text-primary hover:underline" onClick={() => scrollTo(h.anchor)}>
                      {i + 1}. {h.title}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {!signedIn && (
            <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
              练习框可以直接看代码。登录之后点「编译」就能在线看到效果，习题也能自动判定。
            </p>
          )}

          <PartBody part={part} signedIn={signedIn} />

          <div className="mt-4 flex items-center justify-between gap-2 border-t pt-4">
            {prev ? (
              <Button variant="ghost" className="gap-1.5" onClick={() => onSelectPart(prev.id)}>
                <ChevronLeft className="size-4" />
                {prev.title}
              </Button>
            ) : (
              <span />
            )}
            {next && (
              <Button variant="ghost" className="gap-1.5" onClick={() => onSelectPart(next.id)}>
                {next.title}
                <ChevronRight className="size-4" />
              </Button>
            )}
          </div>
        </article>
      </div>
    </div>
  )
}

/** 正文：Markdown 段落、练习框、习题按顺序排开 */
function PartBody({ part, signedIn }: { part: TutorialPart; signedIn: boolean }) {
  // 二级标题挂上锚点：按标题文字找到它在 headings 里的位置
  const components = useMemo<Components>(
    () => ({
      h2: ({ children }) => {
        const text = textOf(children)
        const found = part.headings.find((h) => h.title.replace(/[`*]/g, '') === text)
        return (
          <h2 id={found?.anchor} className="scroll-mt-4">
            {children}
          </h2>
        )
      },
      pre: ({ children }) => <CopyablePre>{children}</CopyablePre>,
    }),
    [part.headings],
  )

  let exercise = 0
  return (
    <div className="flex flex-col">
      {part.blocks.map((block, i) => {
        if (block.kind === 'markdown') {
          return (
            <Markdown key={i} className="text-[15px]" components={components}>
              {block.text}
            </Markdown>
          )
        }
        if (block.kind === 'latex') {
          return <Playground key={`${part.id}-l${block.index}`} code={block.code} canCompile={signedIn} />
        }
        exercise++
        return <Exercise key={`${part.id}-e${block.index}`} exercise={block.exercise} number={exercise} canCompile={signedIn} />
      })}
    </div>
  )
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node && typeof node === 'object' && 'props' in node) return textOf((node.props as { children?: ReactNode }).children)
  return ''
}

/** 只展示的代码块（text、bibtex）：右上角一个复制按钮 */
function CopyablePre({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false)
  const ref = useRef<HTMLPreElement>(null)
  return (
    <div className="relative">
      <pre ref={ref}>{children}</pre>
      <button
        type="button"
        className="press absolute right-2 top-2 flex items-center gap-1 rounded border bg-background/80 px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
        onClick={() => {
          void navigator.clipboard
            .writeText(ref.current?.innerText ?? '')
            .then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            })
            .catch(() => {})
        }}
      >
        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
        {copied ? '已复制' : '复制'}
      </button>
    </div>
  )
}
