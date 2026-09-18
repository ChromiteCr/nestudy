import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Mono } from '@/components/ui/mono'
import { SOURCE_LABEL } from '@/lib/widgets/sources'
import { useBoardStore } from '@/stores/boardStore'
import type { BoardWidget } from '@/types'

/** 详情：它读什么、代码长什么样、你留了哪些批注。看代码这件事必须随时能做 */
export function WidgetDetailsDialog({
  widget,
  onClose,
  onRevise,
}: {
  widget: BoardWidget
  onClose: () => void
  onRevise: (widget: BoardWidget) => void
}) {
  const removeNote = useBoardStore((s) => s.removeNote)
  const notes = widget.notes ?? []

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-2xl">
        <DialogHeader className="shrink-0">
          <DialogTitle className="pr-6 text-left">{widget.title}</DialogTitle>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          <p className="text-sm text-muted-foreground">
            读：{widget.sources.length ? widget.sources.map((s) => SOURCE_LABEL[s]).join(' · ') : '不读任何数据'}
            <br />
            它跑在隔离的沙箱里：<strong className="font-medium text-foreground">连不上网</strong>
            ，也改不了任何记录——要改记录会先弹确认框。
          </p>

          {notes.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">我的批注（{notes.length}）</span>
                <Button size="sm" className="h-7" onClick={() => onRevise(widget)}>
                  交给学栖改
                </Button>
              </div>
              {notes.map((note) => (
                <div key={note.id} className="flex items-start gap-2 rounded-lg border p-2">
                  <div className="min-w-0 flex-1">
                    <Mono className="break-all text-muted-foreground">{note.target}</Mono>
                    {note.excerpt && <p className="text-sm text-muted-foreground">「{note.excerpt}」</p>}
                    <p className="text-sm">{note.text}</p>
                  </div>
                  <Button variant="ghost" size="sm" className="h-7" onClick={() => void removeNote(widget.id, note.id)}>
                    删
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">代码</span>
            <pre className="max-h-72 overflow-auto rounded-sm border bg-muted/40 p-2 text-2xs whitespace-pre-wrap">
              {widget.code}
            </pre>
          </div>

          {widget.revisions && widget.revisions.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">改动记录</span>
              {widget.revisions
                .slice()
                .reverse()
                .map((r, i) => (
                  <p key={i} className="text-sm text-muted-foreground">
                    <Mono>{new Date(r.at).toISOString().slice(0, 10)}</Mono> {r.summary}
                  </p>
                ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
