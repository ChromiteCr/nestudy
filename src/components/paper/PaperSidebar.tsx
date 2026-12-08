import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import {
  MIN_OUTLINE,
  OUTLINE_OPEN_KEY,
  readFlag,
  readWidth,
  SYMBOLS,
  SYMBOLS_HEIGHT_KEY,
  SYMBOLS_OPEN_KEY,
  writeFlag,
  writeWidth,
} from '@/lib/paper/layout'
import { cn } from '@/lib/utils'
import { OutlinePanel } from './OutlinePanel'
import { ResizeHandle } from './ResizeHandle'
import { SymbolPanel } from './SymbolPanel'

/** 两个标题栏加起来多高 */
const HEADERS = 64

/**
 * 编辑页左边的文件栏。M6h 起从上到下分三块：文件、结构、符号。
 *
 * 高度怎么分：
 * - 文件按内容高，最多占三成，文件多了在里面滚：一篇论文十来个文件，不该占掉半栏空白；
 * - 符号默认占三成，和结构之间那条缝能上下拖，拖出来的高度记在本机；
 * - 结构占剩下的地方，这一块最长，也最常用。
 * 本机预览时按文件四成、符号四成半分过，笔记本上结构只剩三四行，才改成现在这样。
 *
 * 结构、符号都能折起来，折没折记在本机。折起来的只剩标题栏，地方让给结构；结构也折了，就让给文件。
 */
export function PaperSidebar({ files }: { files: ReactNode }) {
  const [outline, setOutline] = useFlag(OUTLINE_OPEN_KEY, true)
  const [symbols, setSymbols] = useFlag(SYMBOLS_OPEN_KEY, true)
  const box = useRef<HTMLDivElement>(null)
  const filesBox = useRef<HTMLDivElement>(null)
  // 0 是没拖过：按这一栏的高度取三成。默认值不存：换一块屏幕，三成还是三成
  const [height, setHeight] = useState(() => readWidth(SYMBOLS_HEIGHT_KEY, 0))

  useLayoutEffect(() => {
    if (height > 0 || !box.current) return
    setHeight(Math.round(box.current.clientHeight * SYMBOLS.share))
  }, [height])

  const room = () => box.current?.clientHeight ?? 600
  const symbolsStyle: CSSProperties | undefined = symbols && height > 0 ? { height } : undefined

  return (
    <div ref={box} className="flex h-full min-h-0 flex-col">
      <div ref={filesBox} className={cn('flex min-h-24 flex-col', outline ? 'max-h-[30%] flex-initial' : 'flex-1')}>
        {files}
      </div>
      <Section
        title="结构"
        open={outline}
        onToggle={() => setOutline(!outline)}
        className={cn('border-t', outline ? 'min-h-24 flex-1' : 'shrink-0')}
      >
        <OutlinePanel />
      </Section>
      {symbols ? (
        <ResizeHandle
          label="符号栏高度"
          axis="y"
          size={height}
          grow={-1}
          min={() => SYMBOLS.min}
          max={() => room() - (filesBox.current?.offsetHeight ?? 0) - (outline ? MIN_OUTLINE : 0) - HEADERS}
          onResize={setHeight}
          onCommit={(next) => writeWidth(SYMBOLS_HEIGHT_KEY, next)}
          onReset={() => {
            writeWidth(SYMBOLS_HEIGHT_KEY, 0)
            setHeight(Math.round(room() * SYMBOLS.share))
          }}
        />
      ) : (
        <div className="h-px shrink-0 bg-border" />
      )}
      <Section
        title="符号"
        open={symbols}
        onToggle={() => setSymbols(!symbols)}
        className={symbols ? 'min-h-24 flex-initial' : 'shrink-0'}
        style={symbolsStyle}
      >
        <SymbolPanel />
      </Section>
    </div>
  )
}

function useFlag(key: string, fallback: boolean): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => readFlag(key, fallback))
  return [
    on,
    (next) => {
      setOn(next)
      writeFlag(key, next)
    },
  ]
}

/** 一块能折起来的：标题栏常在，内容折起来就不渲染（结构那一块卸了就不再去读文件） */
function Section({
  title,
  open,
  onToggle,
  className,
  style,
  children,
}: {
  title: string
  open: boolean
  onToggle: () => void
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  return (
    <section className={cn('flex min-h-0 flex-col', className)} style={style}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex h-8 w-full shrink-0 items-center gap-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronRight className={cn('size-3.5 transition-transform', open && 'rotate-90')} />
        {title}
      </button>
      {open && <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>}
    </section>
  )
}
