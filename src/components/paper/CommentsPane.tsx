import { useMemo, useState } from 'react'
import { Check, LoaderCircle, MessageSquareQuote, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { ScrollArea } from '@/components/ui/scroll-area'
import { TextArea } from '@/components/ui/text-field'
import type { CommentView } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAccountStore } from '@/stores/accountStore'
import { useCommentStore } from '@/stores/commentStore'
import { usePaperStore } from '@/stores/paperStore'

/**
 * 批注栏（M6f）：**整篇论文**的批注都在这里，按文件分堆，不只是当前打开的那个文件——
 * 一条批注最要紧的时刻是别人打开论文的时候，那时他多半不在被批的那个文件里。
 *
 * 点一条就切到那个文件、滚过去、闪一下。默认只看没解决的：解决过的还在，但不该一直占着地方。
 * 谁都写得了，包括只读的老师（这是这个功能的出发点）；删只能删自己的，老师可以删任何一条。
 */
export function CommentsPane() {
  const comments = useCommentStore((s) => s.comments)
  const draft = useCommentStore((s) => s.draft)
  const loading = useCommentStore((s) => s.loading)
  const error = useCommentStore((s) => s.error)
  const [onlyOpen, setOnlyOpen] = useState(true)

  const openCount = comments.filter((c) => c.resolvedAt === null).length
  const shown = onlyOpen ? comments.filter((c) => c.resolvedAt === null) : comments
  const groups = useMemo(() => {
    const map = new Map<string, CommentView[]>()
    for (const comment of shown) {
      const list = map.get(comment.path) ?? []
      list.push(comment)
      map.set(comment.path, list)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [shown])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-2 py-1 text-xs">
        <span className="text-muted-foreground">
          {openCount > 0 ? `${openCount} 条没解决` : comments.length > 0 ? '都解决了' : '还没有批注'}
        </span>
        <div className="flex-1" />
        {comments.length > openCount && (
          <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setOnlyOpen(!onlyOpen)}>
            {onlyOpen ? '看全部' : '只看没解决的'}
          </Button>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 p-2">
          {draft && <Composer />}
          {error && <p className="px-1 text-xs text-destructive">{error}</p>}
          {!draft && comments.length === 0 && !loading && (
            <p className="px-1 py-6 text-center text-xs text-muted-foreground">
              在编辑器里选中一段，点浮出来的批注按钮，写下给一起写的人看的意见。
              <br />
              被批的那段删光了，批注也跟着没。
            </p>
          )}
          {groups.map(([path, list]) => (
            <div key={path} className="space-y-1.5">
              <Mono className="px-1 text-[11px] text-muted-foreground">{path}</Mono>
              {list.map((comment) => (
                <Thread key={comment.id} comment={comment} />
              ))}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}

/** 选好了一段、正在写内容的那一条 */
function Composer() {
  const draft = useCommentStore((s) => s.draft)!
  const add = useCommentStore((s) => s.add)
  const cancel = useCommentStore((s) => s.cancelDraft)
  const busy = useCommentStore((s) => s.busy)
  // 没提交的字在 store 里（M6h）：切到 PDF 再切回来还在
  const body = useCommentStore((s) => s.draftBody)
  const setBody = useCommentStore((s) => s.setDraftBody)

  const submit = async () => {
    const text = body.trim()
    if (!text) return
    const problem = await add({ ...draft, body: text })
    if (problem) toast.error(problem)
    else setBody('')
  }

  return (
    <div className="rounded-lg border bg-card p-2 shadow-xs">
      <div className="flex items-center gap-1.5 text-xs">
        <MessageSquareQuote className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="font-medium">写批注</span>
        <Mono className="min-w-0 flex-1 truncate text-muted-foreground">{draft.path}</Mono>
      </div>
      <Quote text={draft.quote} />
      <TextArea
        label="批注内容"
        value={body}
        rows={3}
        autoFocus
        onChange={(event) => setBody(event.target.value)}
        wrapClassName="mt-2"
      />
      <div className="mt-2 flex gap-2">
        <Button size="sm" disabled={!body.trim() || busy === 'new'} onClick={() => void submit()}>
          {busy === 'new' && <LoaderCircle className="size-3.5 animate-spin" />}
          批注
        </Button>
        <Button size="sm" variant="outline" onClick={cancel}>
          取消
        </Button>
      </div>
    </div>
  )
}

function Thread({ comment }: { comment: CommentView }) {
  const me = useAccountStore((s) => s.me)
  const focused = useCommentStore((s) => s.focused)
  const focus = useCommentStore((s) => s.focus)
  const busy = useCommentStore((s) => s.busy)
  const setResolved = useCommentStore((s) => s.setResolved)
  const remove = useCommentStore((s) => s.remove)
  const reply = useCommentStore((s) => s.reply)
  const draft = useCommentStore((s) => s.replies[comment.id])
  const setReply = useCommentStore((s) => s.setReply)
  const replying = draft !== undefined
  const text = draft ?? ''

  const done = comment.resolvedAt !== null
  const canDelete = (!!comment.authorId && comment.authorId === me?.id) || me?.role === 'teacher'

  const select = () => {
    const paper = usePaperStore.getState()
    // 在别的文件里：先切过去，编辑器挂上、同步完之后自己会滚到那一段
    if (paper.selectedFileId !== comment.fileId) paper.select(comment.fileId)
    focus(comment.id)
  }

  const send = async () => {
    const body = text.trim()
    if (!body) return
    const problem = await reply(comment.id, body)
    if (problem) toast.error(problem)
    else setReply(comment.id, null)
  }

  return (
    <div
      className={cn(
        'rounded-lg border bg-card p-2 text-sm shadow-xs',
        focused === comment.id && 'ring-2 ring-amber-400/70',
        done && 'opacity-70',
      )}
    >
      <button type="button" onClick={select} className="block w-full text-left">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="shrink-0 font-medium">{comment.author}</span>
          <span className="shrink-0 text-muted-foreground">{when(comment.createdAt)}</span>
          <div className="flex-1" />
          {done && (
            <Badge variant="outline" className="shrink-0 gap-1 text-muted-foreground">
              <Check className="size-3" />
              已解决
            </Badge>
          )}
        </div>
        <Quote text={comment.quote} />
        <p className="mt-1.5 break-words whitespace-pre-wrap">{comment.body}</p>
      </button>

      {comment.replies.length > 0 && (
        <div className="mt-1.5 space-y-1 border-l-2 pl-2">
          {comment.replies.map((item) => (
            <div key={item.id} className="text-xs">
              <span className="font-medium">{item.author}</span>
              <span className="ml-1.5 text-muted-foreground">{when(item.createdAt)}</span>
              <p className="break-words whitespace-pre-wrap">{item.body}</p>
            </div>
          ))}
        </div>
      )}

      {replying ? (
        <div className="mt-2">
          <TextArea label="回复" value={text} rows={2} autoFocus onChange={(event) => setReply(comment.id, event.target.value)} />
          <div className="mt-1.5 flex gap-2">
            <Button size="sm" disabled={!text.trim() || busy === comment.id} onClick={() => void send()}>
              {busy === comment.id && <LoaderCircle className="size-3.5 animate-spin" />}
              回复
            </Button>
            <Button size="sm" variant="outline" onClick={() => setReply(comment.id, null)}>
              取消
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setReply(comment.id, '')}>
            回复
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 gap-1 text-xs"
            disabled={busy === comment.id}
            onClick={() => void setResolved(comment.id, !done)}
          >
            {done ? <Undo2 className="size-3" /> : <Check className="size-3" />}
            {done ? '撤回' : '解决'}
          </Button>
          {canDelete && (
            <Button
              size="sm"
              variant="ghost"
              className="h-6 gap-1 text-xs text-muted-foreground hover:text-destructive"
              disabled={busy === comment.id}
              onClick={() => void remove(comment.id).then((problem) => problem && toast.error(problem))}
            >
              <Trash2 className="size-3" />
              删除
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** 批的是哪一段。存的是建批注那一刻的原文，正文后来改了这里也不变——它是为了让人认出批的是哪儿 */
function Quote({ text }: { text: string }) {
  return (
    <p className="mt-1 line-clamp-3 border-l-2 border-amber-400/70 pl-2 font-mono text-[11.5px] break-words whitespace-pre-wrap text-muted-foreground">
      {text}
    </p>
  )
}

function when(at: number): string {
  const d = new Date(at)
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  return sameDay
    ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}
