import { useEffect, useState } from 'react'
import { Code2, GripHorizontal, MessageSquareQuote, MoreHorizontal, Pause, Play, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Mono } from '@/components/ui/mono'
import { crashedLastTime } from '@/lib/widgets/crash-guard'
import { SOURCE_LABEL } from '@/lib/widgets/sources'
import { useBoardStore } from '@/stores/boardStore'
import { cn } from '@/lib/utils'
import type { BoardWidget, WidgetPauseReason } from '@/types'
import { WidgetFrame, type FrameStatus } from './WidgetFrame'

const PAUSE_TEXT: Record<WidgetPauseReason, { title: string; detail: string; action: string }> = {
  user: { title: '已暂停', detail: '你把它停下了。', action: '继续' },
  imported: {
    title: '从备份导入的，还没跑过',
    detail: '这段代码没在这台机器上确认过。先看一眼代码，再决定要不要开。',
    action: '看过了，启用',
  },
  crashed: { title: '上次没能跑起来', detail: '上一次打开时它没画出第一屏就中断了，所以这次先不自动跑。', action: '再试一次' },
  stalled: { title: '卡住了，已停下', detail: '它超过五秒没有响应，被停掉了。界面没有因此卡住。', action: '再试一次' },
  navigated: {
    title: '它想把页面带走，已停下',
    detail: '这个小组件试图跳转到别的地址。已经切断，请看一眼代码。',
    action: '还是要跑',
  },
}

interface WidgetCardProps {
  widget: BoardWidget
  annotating: boolean
  dragging: boolean
  onDragHandle: (event: React.PointerEvent) => void
  onResizeHandle: (event: React.PointerEvent) => void
  onOpenDetails: (widget: BoardWidget) => void
  onRevise: (widget: BoardWidget) => void
  onPropose: (widget: BoardWidget, events: unknown[]) => void
  onPicked: (widget: BoardWidget, pick: { target: string; excerpt: string }) => void
  style?: React.CSSProperties
}

export function WidgetCard({
  widget,
  annotating,
  dragging,
  onDragHandle,
  onResizeHandle,
  onOpenDetails,
  onRevise,
  onPropose,
  onPicked,
  style,
}: WidgetCardProps) {
  const setPaused = useBoardStore((s) => s.setPaused)
  const saveState = useBoardStore((s) => s.saveState)
  const removeWidget = useBoardStore((s) => s.removeWidget)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<FrameStatus | 'loading'>('loading')
  const [error, setError] = useState<string | null>(null)
  const notes = widget.notes?.length ?? 0

  // 上次那一下把标签页带崩了：先别自动跑
  useEffect(() => {
    if (!widget.paused && crashedLastTime(widget.id)) void setPaused(widget.id, 'crashed')
  }, [widget.id, widget.paused, setPaused])

  const onStatus = (next: FrameStatus, message?: string) => {
    setStatus(next)
    if (next === 'error') setError(message ?? '出错了')
    if (next === 'stalled') void setPaused(widget.id, 'stalled')
    if (next === 'navigated') void setPaused(widget.id, 'navigated')
  }

  const retry = () => {
    setError(null)
    setStatus('loading')
    setAttempt((n) => n + 1)
    void setPaused(widget.id, undefined)
  }

  const paused = widget.paused ? PAUSE_TEXT[widget.paused] : null

  return (
    <div
      style={style}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-xs',
        dragging && 'pointer-events-none opacity-90 shadow-lg',
      )}
    >
      <div
        onPointerDown={onDragHandle}
        className="flex shrink-0 cursor-grab touch-none items-center gap-2 border-b px-2 py-1.5 active:cursor-grabbing"
      >
        <GripHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
        <Mono className="truncate">{widget.title}</Mono>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {notes > 0 && (
            <button
              type="button"
              onClick={() => onOpenDetails(widget)}
              className="flex items-center gap-1 rounded-sm px-1 text-muted-foreground hover:text-foreground"
            >
              <MessageSquareQuote className="size-3.5" />
              <Mono>{notes}</Mono>
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="小组件菜单"
                className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              >
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onOpenDetails(widget)}>
                <Code2 className="size-4" />
                详情与代码
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onRevise(widget)}>
                <MessageSquareQuote className="size-4" />
                {notes > 0 ? `按 ${notes} 条批注改` : '让学栖改改它'}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => (widget.paused ? retry() : void setPaused(widget.id, 'user'))}
              >
                {widget.paused ? <Play className="size-4" /> : <Pause className="size-4" />}
                {widget.paused ? '继续运行' : '暂停'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => void removeWidget(widget.id)}>
                <Trash2 className="size-4" />
                删掉
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        {paused ? (
          <div className="flex size-full flex-col items-start justify-center gap-1 p-4">
            <span className="text-sm font-medium">{paused.title}</span>
            <p className="text-sm text-muted-foreground">{paused.detail}</p>
            <div className="mt-1 flex gap-2">
              <Button size="sm" className="h-7" onClick={retry}>
                {paused.action}
              </Button>
              <Button size="sm" variant="outline" className="h-7" onClick={() => onOpenDetails(widget)}>
                看代码
              </Button>
            </div>
          </div>
        ) : (
          <>
            <WidgetFrame
              version={`${widget.id}:${widget.rev}:${attempt}`}
              guardId={widget.id}
              code={widget.code}
              sources={widget.sources}
              title={widget.title}
              initialState={widget.state}
              annotating={annotating}
              onStatus={onStatus}
              onState={(state) => void saveState(widget.id, state)}
              onPropose={(events) => onPropose(widget, events)}
              onPicked={(pick) => onPicked(widget, pick)}
            />
            {status === 'unsupported' && (
              <div className="absolute inset-0 flex items-center justify-center bg-card p-4 text-center text-sm text-muted-foreground">
                这个浏览器没法安全地跑小组件，所以没有跑。
              </div>
            )}
            {error && (
              <div className="absolute inset-x-0 bottom-0 flex items-start gap-2 border-t bg-destructive/10 px-2 py-1 text-sm text-destructive">
                <span className="min-w-0 flex-1 break-words">{error}</span>
                <button type="button" className="shrink-0" onClick={() => setError(null)}>
                  ×
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t px-2 py-1">
        <Mono className="truncate text-muted-foreground">
          {widget.sources.length ? `读 ${widget.sources.map((s) => SOURCE_LABEL[s]).join('·')}` : '不读数据'}
        </Mono>
        <div
          onPointerDown={onResizeHandle}
          aria-label="调整大小"
          className="ml-auto size-3.5 shrink-0 cursor-nwse-resize touch-none rounded-sm border-r-2 border-b-2 border-muted-foreground/40"
        />
      </div>
    </div>
  )
}
