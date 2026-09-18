import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ProposedEventRow } from '@/components/chat/ProposedEventRow'
import { applyProposal } from '@/lib/capabilities'
import type { ProposedGrowthEvent } from '@/types'

export interface EventsRequest {
  id: number
  widgetTitle: string
  events: ProposedGrowthEvent[]
}

/**
 * 小组件提议往库里加事项时弹的确认框。
 *
 * 小组件自己写不了库——这一步和聊天里的提案卡是同一条路（同一套解析、同一个 applyProposal），
 * 只是卡片换了个地方出现。标题里写明是哪个小组件提的，学生才知道这是谁要求的。
 */
export function EventsConfirmDialog({ request, onClose }: { request: EventsRequest; onClose: () => void }) {
  const [events, setEvents] = useState<ProposedGrowthEvent[]>(request.events)
  const [saving, setSaving] = useState(false)

  const confirm = async () => {
    setSaving(true)
    try {
      toast.success(await applyProposal({ kind: 'events', events, status: 'pending' }))
      onClose()
    } catch (error) {
      toast.error(`没能保存：${error instanceof Error ? error.message : error}`)
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-6 text-left">「{request.widgetTitle}」想记下这些</DialogTitle>
        </DialogHeader>
        <div className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
          {events.map((event, i) => (
            <ProposedEventRow
              key={i}
              event={event}
              editable={!saving}
              onChange={(patch) => setEvents((prev) => prev.map((e, idx) => (idx === i ? { ...e, ...patch } : e)))}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <Button size="sm" disabled={saving || !events.some((e) => e.include)} onClick={() => void confirm()}>
            记下来
          </Button>
          <Button size="sm" variant="outline" disabled={saving} onClick={onClose}>
            不用
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
