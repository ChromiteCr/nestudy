import { useState } from 'react'
import { LayoutDashboard } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Mono } from '@/components/ui/mono'
import { WidgetFrame } from '@/components/board/WidgetFrame'
import { SOURCE_LABEL } from '@/lib/widgets/sources'
import { useBoardStore } from '@/stores/boardStore'
import { useChatStore } from '@/stores/chatStore'
import { cn } from '@/lib/utils'
import type { Message, Proposal, ProposedWidget } from '@/types'

/**
 * 小组件提案卡。
 *
 * **卡上直接拿真实数据跑一遍**——小组件的好坏看描述看不出来，看一眼画出来的样子才知道。
 * 预览和确认之后跑的是同一个沙箱，所以预览本身也没有额外权限。
 */
export function WidgetProposalCard({
  message,
  proposal,
  CardShell,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: 'widget' }>
  CardShell: React.ComponentType<{
    icon: React.ReactNode
    title: string
    status: Proposal['status']
    resultNote?: string
    children: React.ReactNode
    onConfirm?: () => void
    onDismiss: () => void
    confirmLabel?: string
  }>
}) {
  const confirmProposal = useChatStore((s) => s.confirmProposal)
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const existing = useBoardStore((s) => s.widgets)
  const [widgets, setWidgets] = useState<ProposedWidget[]>(proposal.widgets)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const editable = proposal.status === 'pending'

  return (
    <CardShell
      icon={<LayoutDashboard className="size-4 text-muted-foreground" />}
      title={`小组件提案 ${widgets.length}`}
      status={proposal.status}
      resultNote={proposal.resultNote}
      onConfirm={() => void confirmProposal(message.id, { ...proposal, widgets })}
      onDismiss={() => void dismissProposal(message.id)}
      confirmLabel="放上看板"
    >
      <div className="flex flex-col gap-2">
        {widgets.map((w, i) => {
          const target = w.widgetId ? existing.find((x) => x.id === w.widgetId) : undefined
          const usable = w.errors.length === 0
          return (
            <div key={i} className="flex items-start gap-2 rounded-lg border bg-background/50 p-2">
              {editable && (
                <Checkbox
                  className="mt-1.5"
                  checked={w.include && usable}
                  disabled={!usable}
                  onCheckedChange={(v) =>
                    setWidgets((prev) => prev.map((x, idx) => (idx === i ? { ...x, include: v === true } : x)))
                  }
                />
              )}
              <div className={cn('flex min-w-0 flex-1 flex-col gap-1', (!w.include || !usable) && 'opacity-60')}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{w.title}</span>
                  {target && <Badge variant="outline">改「{target.title}」</Badge>}
                </div>
                {w.summary && <p className="text-2xs text-muted-foreground">{w.summary}</p>}
                <Mono className="text-muted-foreground">
                  {w.sources.length ? `读：${w.sources.map((s) => SOURCE_LABEL[s]).join(' · ')}` : '不读任何数据'}
                </Mono>

                {w.errors.map((e, ei) => (
                  <p key={ei} className="text-sm text-destructive">
                    {e}
                  </p>
                ))}
                {w.warnings.map((warning, wi) => (
                  <p key={wi} className="text-sm text-muted-foreground">
                    提醒：{warning}
                  </p>
                ))}

                {usable && (
                  <div className="mt-1 h-44 overflow-hidden rounded-lg border bg-card">
                    <WidgetFrame
                      version={`${message.id}:${i}`}
                      code={w.code}
                      sources={w.sources}
                      title={`${w.title} 预览`}
                      initialState={target?.state}
                    />
                  </div>
                )}

                <button
                  type="button"
                  className="self-start text-sm text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => setOpenIndex(openIndex === i ? null : i)}
                >
                  {openIndex === i ? '收起代码' : '看代码'}
                </button>
                {openIndex === i && (
                  <pre className="max-h-72 overflow-auto rounded-sm border bg-muted/40 p-2 text-2xs whitespace-pre-wrap">
                    {w.code}
                  </pre>
                )}
                {target && (w.include || !editable) && (target.notes?.length ?? 0) > 0 && (
                  <p className="text-sm text-muted-foreground">确认后这个小组件上的 {target.notes?.length} 条批注会清掉。</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </CardShell>
  )
}
