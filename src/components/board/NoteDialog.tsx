import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { TextArea } from '@/components/ui/text-field'
import { Mono } from '@/components/ui/mono'
import { MAX_NOTES, useBoardStore } from '@/stores/boardStore'

export interface PendingPick {
  widgetId: string
  widgetTitle: string
  target: string
  excerpt: string
}

/** 批注：点中小组件里的一处，写下想怎么改。攒够了一起交给学栖 */
export function NoteDialog({ pick, onClose }: { pick: PendingPick; onClose: () => void }) {
  const addNote = useBoardStore((s) => s.addNote)
  const [text, setText] = useState('')

  const save = async () => {
    if (!text.trim()) return
    const ok = await addNote(pick.widgetId, { target: pick.target, excerpt: pick.excerpt, text: text.trim() })
    if (!ok) toast.error(`批注最多 ${MAX_NOTES} 条，先把已有的交给学栖改吧`)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-6 text-left">给「{pick.widgetTitle}」留一条批注</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <div className="rounded-lg border bg-muted/40 p-2">
            <Mono className="text-muted-foreground">{pick.target}</Mono>
            {pick.excerpt && <p className="mt-1 text-sm">「{pick.excerpt}」</p>}
          </div>
          <TextArea
            label="这里想怎么改"
            rows={3}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            hint="比如：这一行太挤了，日期换到下面去"
          />
        </div>
        <div className="flex gap-2">
          <Button size="sm" disabled={!text.trim()} onClick={() => void save()}>
            记下批注
          </Button>
          <Button size="sm" variant="outline" onClick={onClose}>
            取消
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
