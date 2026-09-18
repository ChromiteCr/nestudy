import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { MessageSquareQuote, Plus, Sparkles, SquarePen, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Mono } from '@/components/ui/mono'
import { parseEventsArgs } from '@/lib/capabilities/core/proposals'
import { TEMPLATES } from '@/lib/widgets/templates'
import { revisionPrompt } from '@/lib/widgets/revise'
import { useBoardStore } from '@/stores/boardStore'
import { useChatStore } from '@/stores/chatStore'
import { cn } from '@/lib/utils'
import type { BoardWidget } from '@/types'
import { BoardGrid } from './BoardGrid'
import { BoardNameDialog } from './BoardNameDialog'
import { EventsConfirmDialog, type EventsRequest } from './EventsConfirmDialog'
import { NoteDialog, type PendingPick } from './NoteDialog'
import { TemplatePicker } from './TemplatePicker'
import { WidgetDetailsDialog } from './WidgetDetailsDialog'

const NEW_WIDGET_PROMPT = '我想在看板上加一个小组件'

export function BoardView({ onOpenChat }: { onOpenChat: () => void }) {
  const boards = useBoardStore((s) => s.boards)
  const widgets = useBoardStore((s) => s.widgets)
  const activeBoardId = useBoardStore((s) => s.activeBoardId)
  const loaded = useBoardStore((s) => s.loaded)
  const ensureBoard = useBoardStore((s) => s.ensureBoard)
  const setPendingPrompt = useChatStore((s) => s.setPendingPrompt)

  const [annotating, setAnnotating] = useState(false)
  const [details, setDetails] = useState<BoardWidget | null>(null)
  const [pick, setPick] = useState<PendingPick | null>(null)
  const [request, setRequest] = useState<EventsRequest | null>(null)
  const [renaming, setRenaming] = useState<'new' | 'rename' | null>(null)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 640px)').matches)

  // 等库读完再决定要不要建默认看板：load 是异步的，抢在它前面会凭空多出一块空看板
  useEffect(() => {
    if (loaded) void ensureBoard()
  }, [loaded, ensureBoard])

  useEffect(() => {
    const query = window.matchMedia('(max-width: 640px)')
    const update = () => setNarrow(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const board = boards.find((b) => b.id === activeBoardId) ?? boards[0] ?? null
  const onBoard = widgets.filter((w) => w.boardId === board?.id)
  const hasNotes = onBoard.some((w) => (w.notes?.length ?? 0) > 0)

  const toChat = (prompt: string) => {
    setPendingPrompt(prompt)
    onOpenChat()
  }

  const revise = (widget: BoardWidget) => {
    setDetails(null)
    toChat(revisionPrompt(widget))
  }

  // 小组件提议记事项：用和聊天里一模一样的解析，再弹确认框
  const propose = (widget: BoardWidget, raw: unknown[]) => {
    if (request) return
    const events = parseEventsArgs(JSON.stringify({ events: raw }))
    if (!events.length) {
      toast.error(`「${widget.title}」提议的事项格式不对，没有记下`)
      return
    }
    setRequest({ id: Date.now(), widgetTitle: widget.title, events })
  }

  const addTemplate = async (id: string, name: string) => {
    const count = await useBoardStore.getState().addTemplate(id)
    if (count > 0) toast.success(`放上了「${name}」的 ${count} 个小组件`)
    else toast.error('看板已经放满了')
  }

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {boards.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => useBoardStore.getState().setActive(b.id)}
              className={cn(
                'rounded-sm px-2 py-1 text-sm transition-colors',
                b.id === board?.id ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {b.name}
            </button>
          ))}
          <button
            type="button"
            aria-label="新建看板"
            onClick={() => setRenaming('new')}
            className="rounded-sm p-1 text-muted-foreground hover:text-foreground"
          >
            <Plus className="size-4" />
          </button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {onBoard.length > 0 && (
            <Button
              size="sm"
              variant={annotating ? 'default' : 'outline'}
              className="h-7 gap-1.5"
              onClick={() => setAnnotating((on) => !on)}
            >
              <MessageSquareQuote className="size-3.5" />
              {annotating ? '批注中' : '批注'}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" className="h-7 gap-1.5">
                <Plus className="size-3.5" />
                加小组件
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => toChat(NEW_WIDGET_PROMPT)}>
                <Sparkles className="size-4" />
                让学栖做一个
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {TEMPLATES.map((t) => (
                <DropdownMenuItem key={t.id} onSelect={() => void addTemplate(t.id, t.name)}>
                  {t.name}
                  <Mono className="ml-auto text-muted-foreground">{t.widgets.length}</Mono>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {board && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost" className="h-7 px-1.5" aria-label="看板菜单">
                  <SquarePen className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setRenaming('rename')}>重命名</DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => void useBoardStore.getState().removeBoard(board.id)}
                >
                  <Trash2 className="size-4" />
                  删掉这块看板
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      {annotating && (
        <div className="shrink-0 border-b bg-muted/40 px-4 py-1.5 text-sm text-muted-foreground">
          点小组件里的任何一处，写下想怎么改；攒好了从小组件菜单里「按批注改」交给学栖。
          {hasNotes && ' 已经有批注了。'}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {onBoard.length === 0 ? (
          <TemplatePicker onOpenChat={() => toChat(NEW_WIDGET_PROMPT)} />
        ) : (
          <BoardGrid
            widgets={onBoard}
            annotating={annotating}
            narrow={narrow}
            onOpenDetails={setDetails}
            onRevise={revise}
            onPropose={propose}
            onPicked={(widget, picked) =>
              setPick({ widgetId: widget.id, widgetTitle: widget.title, ...picked })
            }
          />
        )}
      </div>

      {details && (
        <WidgetDetailsDialog
          widget={widgets.find((w) => w.id === details.id) ?? details}
          onClose={() => setDetails(null)}
          onRevise={revise}
        />
      )}
      {pick && <NoteDialog pick={pick} onClose={() => setPick(null)} />}
      {request && (
        <EventsConfirmDialog key={request.id} request={request} onClose={() => setRequest(null)} />
      )}
      {renaming && board && (
        <BoardNameDialog
          title={renaming === 'new' ? '新建看板' : '重命名看板'}
          initial={renaming === 'new' ? '' : board.name}
          onSubmit={(name) =>
            renaming === 'new'
              ? void useBoardStore.getState().createBoard(name)
              : void useBoardStore.getState().renameBoard(board.id, name)
          }
          onClose={() => setRenaming(null)}
        />
      )}
    </main>
  )
}
