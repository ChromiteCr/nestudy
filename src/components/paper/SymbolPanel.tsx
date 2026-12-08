import { memo } from 'react'
import katex from 'katex'
import { toast } from 'sonner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SYMBOL_GROUPS, symbolHint, type MathSymbol } from '@/lib/paper/symbols'
import { cn } from '@/lib/utils'

/**
 * 文件栏里的「符号」（M6h）：点一下复制 LaTeX 代码。收什么、复制什么，见 src/lib/paper/symbols.ts。
 *
 * 按下时不抢焦点（和聊天输入框的符号面板一样 preventDefault）：光标还在编辑器里，复制完直接粘贴就落在原处。
 * 剪贴板接口要在点击的处理函数里直接调，Safari 才认这是用户的操作；被拒了退回旧的复制办法。
 */
export function SymbolPanel() {
  return (
    <div className="space-y-2 px-2 pt-1 pb-2">
      <p className="text-[11px] text-muted-foreground">点一下复制代码，贴到公式里</p>
      {SYMBOL_GROUPS.map((group) => (
        <section key={group.name} aria-label={group.name}>
          <h3 className="mb-1 text-[11px] text-muted-foreground">{group.name}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1">
            {group.items.map((item) => (
              <SymbolButton key={item.code} item={item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/** 按钮上的样子只排一次：一百多个 KaTeX，每次展开都重排会顿一下 */
const previews = new Map<string, string>()

function previewOf(item: MathSymbol): string {
  const tex = item.preview ?? item.code
  let html = previews.get(tex)
  if (html === undefined) {
    html = katex.renderToString(tex, { throwOnError: false, output: 'html', strict: 'ignore' })
    previews.set(tex, html)
  }
  return html
}

const SymbolButton = memo(function SymbolButton({ item }: { item: MathSymbol }) {
  const hint = symbolHint(item)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`复制 ${hint}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => copy(item.code)}
          className={cn(
            // 高度跟着内容：带上下限的求和、分式、矩阵比一个字母高，同一行跟着一起变高
            'press flex min-h-9 min-w-0 items-center justify-center overflow-hidden rounded-md border bg-background px-1 py-1 text-[13px] hover:bg-accent',
            '[&_.katex]:text-[1em]',
            item.wide && 'col-span-2',
          )}
        >
          <span aria-hidden className="pointer-events-none" dangerouslySetInnerHTML={{ __html: previewOf(item) }} />
        </button>
      </TooltipTrigger>
      <TooltipContent className="font-mono">{hint}</TooltipContent>
    </Tooltip>
  )
})

function copy(code: string): void {
  const done = () => toast.success(`已复制 ${code}`, { id: 'symbol-copy', duration: 1500 })
  const fallback = () => {
    if (legacyCopy(code)) done()
    else toast.error('没能复制：浏览器不让网页写剪贴板。', { id: 'symbol-copy' })
  }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done, fallback)
  else fallback()
}

/** 旧办法：临时放一个文本框、选中、execCommand。它会抢走焦点，复制完还回去 */
function legacyCopy(text: string): boolean {
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  Object.assign(area.style, { position: 'fixed', top: '-1000px', left: '0', opacity: '0' })
  document.body.append(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  area.remove()
  active?.focus({ preventScroll: true })
  return ok
}
