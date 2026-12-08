import { useEffect, useRef, useState } from 'react'
import { Check, Copy, LoaderCircle, Play, RotateCcw } from 'lucide-react'
import { oneDark } from '@codemirror/theme-one-dark'
import { Compartment, EditorState } from '@codemirror/state'
import { basicSetup, EditorView } from 'codemirror'
import { latex } from 'codemirror-lang-latex'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { ApiError } from '@/lib/api'
import { modelingApi } from '@/lib/api/modeling'
import type { PlaygroundResult } from '@/lib/api/types'
import { buildSource, FRAGMENT_LINE_OFFSET, isFullDocument, splitBib } from '@/lib/tutorial/harness'
import { renderPdf } from '@/lib/tutorial/render'
import { cn } from '@/lib/utils'

/**
 * 练习框：教程里的 ```latex 代码块。读者改代码、点「编译」，平台的编译沙箱当场把 PDF 回来。
 *
 * 没写 \documentclass 的片段套一份标准前言再编（lib/tutorial/harness.ts），框下面用一行字说清；
 * 编出来的 PDF 用 pdf.js 画出来、裁掉下方空白。要登录：没登录时只读，按钮换成提示。
 *
 * S17b 从 nes modeling 搬来。CodeMirror 有几百 KB，**只经 `LazyPlayground` 引用**，
 * 打开有练习框的那一部分才下载
 */

export interface CompiledView {
  result: PlaygroundResult
  /** pdf.js 取出的每页文字，习题判定用 */
  pages: string[]
}

const STATUS_TEXT: Record<PlaygroundResult['status'], string> = {
  ok: '编译成功',
  error: '编译出错',
  timeout: '编译超过 30 秒，被停下了',
  out_of_memory: '编译用的内存超过上限',
  too_large: '编出的 PDF 太大了',
  busy: '编译服务正忙，稍后再点一次',
  failed: '编译服务出了问题，再点一次',
}

export function Playground({
  code: original,
  canCompile,
  actionLabel = '编译',
  onCompiled,
}: {
  code: string
  canCompile: boolean
  actionLabel?: string
  onCompiled?: (code: string, view: CompiledView) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<PlaygroundResult | null>(null)
  const [canvases, setCanvases] = useState<HTMLCanvasElement[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [showLog, setShowLog] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pdfHost = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!host.current) return
    const theme = new Compartment()
    const isDark = () => document.documentElement.classList.contains('dark')
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: original,
        extensions: [
          basicSetup,
          latex(),
          EditorView.lineWrapping,
          theme.of(isDark() ? oneDark : []),
          EditorView.theme({
            '&': { fontSize: '13px', maxHeight: '420px' },
            '.cm-scroller': { fontFamily: 'var(--font-mono, ui-monospace, monospace)', overflow: 'auto' },
          }),
        ],
      }),
    })
    view.current = editor
    // 跟着站点的深浅色切换
    const watcher = new MutationObserver(() => editor.dispatch({ effects: theme.reconfigure(isDark() ? oneDark : []) }))
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => {
      watcher.disconnect()
      editor.destroy()
      view.current = null
    }
  }, [original])

  useEffect(() => {
    const target = pdfHost.current
    if (!target) return
    target.replaceChildren(
      ...canvases.map((c) => {
        c.style.width = '100%'
        c.style.height = 'auto'
        c.className = 'block rounded border bg-white'
        return c
      }),
    )
  }, [canvases])

  const current = () => view.current?.state.doc.toString() ?? original

  const compile = async () => {
    const code = current()
    setBusy(true)
    setError(null)
    try {
      const source = buildSource(code)
      const res = await modelingApi.compilePlayground({ main: source.main, bib: source.bib })
      setResult(res)
      let pages: string[] = []
      if (res.pdf) {
        const width = pdfHost.current?.clientWidth || 600
        const rendered = await renderPdf(res.pdf, width)
        setCanvases(rendered.pages)
        setTotalPages(rendered.total)
        pages = rendered.texts
      } else {
        setCanvases([])
        setTotalPages(0)
      }
      onCompiled?.(code, { result: res, pages })
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : '编译请求失败')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    const editor = view.current
    if (!editor) return
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: original } })
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current())
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // 浏览器不给剪贴板时不假装成功
    }
  }

  const fragment = !isFullDocument(splitBib(original).main)
  // 片段的报错行号换算回框里的行号；落在套上去的前言里的（宏包内部报错）不标行号
  const lineOf = (issue: { file: string | null; line: number | null }) => {
    if (!issue.line || (issue.file && issue.file !== 'main.tex')) return null
    const line = fragment ? issue.line - FRAGMENT_LINE_OFFSET : issue.line
    return line > 0 ? line : null
  }

  return (
    <div className="not-prose my-3 overflow-hidden rounded-lg border bg-card">
      <div ref={host} className="border-b [&_.cm-editor]:outline-none" />
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        {canCompile ? (
          <Button size="sm" className="h-7 gap-1.5" onClick={() => void compile()} disabled={busy}>
            {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            {actionLabel}
          </Button>
        ) : (
          <Mono className="text-muted-foreground">登录后可在线编译</Mono>
        )}
        <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={reset} title="回到原来的代码">
          <RotateCcw className="size-3.5" />
          还原
        </Button>
        <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={() => void copy()}>
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? '已复制' : '复制'}
        </Button>
        <div className="flex-1" />
        <Mono className="text-xs text-muted-foreground">{fragment ? '片段 · 自动套标准前言' : '完整文档'} · XeLaTeX</Mono>
      </div>

      {error && <p className="border-t px-3 py-2 text-sm text-destructive">{error}</p>}

      {result && (
        <div className="flex flex-col gap-2 border-t px-3 py-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={cn(result.status === 'ok' ? 'text-muted-foreground' : 'text-destructive')}>
              {STATUS_TEXT[result.status]}
            </span>
            {totalPages > 0 && <Mono className="text-muted-foreground">共 {totalPages} 页</Mono>}
            {result.logTail && (
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setShowLog((v) => !v)}>
                {showLog ? '收起日志' : '看日志'}
              </Button>
            )}
          </div>
          {result.issues.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {result.issues.slice(0, 6).map((issue, i) => (
                <li key={i} className="flex gap-2">
                  <span
                    className={cn('mt-1.5 size-2 shrink-0 rounded-full', issue.severity === 'error' ? 'bg-destructive' : 'bg-amber-500')}
                  />
                  <span className="min-w-0">
                    {lineOf(issue) ? <Mono className="mr-1 text-muted-foreground">第 {lineOf(issue)} 行</Mono> : null}
                    {issue.message}
                    {issue.hint && <span className="block text-muted-foreground">{issue.hint}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {showLog && (
            <pre className="max-h-60 overflow-auto rounded bg-muted p-2 text-xs whitespace-pre-wrap">{result.logTail}</pre>
          )}
        </div>
      )}
      <div ref={pdfHost} className={cn('flex flex-col gap-2 bg-muted/40 px-3', canvases.length > 0 ? 'py-3' : 'hidden')} />
      {totalPages > canvases.length && canvases.length > 0 && (
        <p className="px-3 pb-2 text-xs text-muted-foreground">只显示前 {canvases.length} 页。</p>
      )}
    </div>
  )
}
