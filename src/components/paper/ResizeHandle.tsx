import { useRef, type PointerEvent, type ReactNode } from 'react'
import { clampWidth } from '@/lib/paper/layout'
import { cn } from '@/lib/utils'

/**
 * 两栏之间能拖的缝（M6c1）。看得见的是一像素的线，两边各多出 4 像素好抓；
 * 键盘也能调（方向键，按住 Shift 一次多调些），双击恢复默认。
 * M6h 起也能横着放（axis="y"），调文件栏里「符号」那一块的高度。
 *
 * 拖的时候抓住指针（setPointerCapture）：鼠标划过 PDF 的画布、编辑器时，事件照样送到这里，不会被它们吃掉
 */
export function ResizeHandle({
  label,
  size,
  axis = 'x',
  grow,
  min,
  max,
  onResize,
  onCommit,
  onReset,
  children,
}: {
  label: string
  /** 被调的那一栏现在多宽（axis 为 y 时是多高） */
  size: number
  /** x：竖着的缝，左右拖；y：横着的缝，上下拖 */
  axis?: 'x' | 'y'
  /** 往右（往下）拖变大为 1，变小为 -1 */
  grow: 1 | -1
  /** 上下限在按下的那一刻才算：窗口、另一栏的宽度都可能变过 */
  min: () => number
  max: () => number
  onResize: (width: number) => void
  /** 松手（或键盘调完）时调一次：记到本机 */
  onCommit: (width: number) => void
  onReset: () => void
  children?: ReactNode
}) {
  const drag = useRef<{ at: number; start: number; min: number; max: number; last: number } | null>(null)
  const across = axis === 'x'
  const cursor = across ? 'col-resize' : 'row-resize'
  const at = (e: PointerEvent<HTMLDivElement>) => (across ? e.clientX : e.clientY)

  const finish = (e: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current) return
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    delete e.currentTarget.dataset.dragging
    document.body.style.removeProperty('cursor')
    document.body.style.removeProperty('user-select')
    onCommit(current.last)
  }

  return (
    <div
      role="separator"
      aria-orientation={across ? 'vertical' : 'horizontal'}
      aria-label={label}
      aria-valuenow={Math.round(size)}
      tabIndex={0}
      title={`${label}：拖动调整，双击恢复默认`}
      className={cn(
        'relative z-10 shrink-0 touch-none bg-border outline-none before:absolute hover:bg-primary/40 focus-visible:bg-primary data-[dragging]:bg-primary',
        across
          ? 'w-px cursor-col-resize before:inset-y-0 before:-inset-x-1'
          : 'h-px cursor-row-resize before:inset-x-0 before:-inset-y-1',
      )}
      onPointerDown={(e) => {
        // 缝上的按钮（定位箭头）照常点，不开始拖
        if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        const low = min()
        const high = max()
        const start = clampWidth(size, low, high)
        drag.current = { at: at(e), start, min: low, max: high, last: start }
        e.currentTarget.dataset.dragging = ''
        // 拖出缝之外时光标也保持箭头的样子，页面上的字也别被选中一大片
        document.body.style.cursor = cursor
        document.body.style.userSelect = 'none'
      }}
      onPointerMove={(e) => {
        const current = drag.current
        if (!current) return
        const next = clampWidth(current.start + grow * (at(e) - current.at), current.min, current.max)
        if (next === current.last) return
        current.last = next
        onResize(next)
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest('button')) onReset()
      }}
      onKeyDown={(e) => {
        const [less, more] = across ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
        if (e.key !== less && e.key !== more) return
        e.preventDefault()
        const step = (e.shiftKey ? 96 : 24) * (e.key === more ? 1 : -1) * grow
        const next = clampWidth(size + step, min(), max())
        onResize(next)
        onCommit(next)
      }}
    >
      {children}
    </div>
  )
}
