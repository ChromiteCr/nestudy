import { useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { previewIsEmpty, type RestorePreview } from '@/lib/paper/history'
import { cn } from '@/lib/utils'

/**
 * 恢复之前说清楚会动哪些文件。删掉的文件单独标红：那是恢复里唯一「看起来会丢东西」的一步，
 * 虽然恢复前会先存一版、随时能再恢复回来
 */
export function RestoreDialog({
  open,
  onOpenChange,
  title,
  only,
  preview,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  only: string | null
  preview: RestorePreview | null
  onConfirm: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const empty = preview ? previewIsEmpty(preview) : false

  const confirm = async () => {
    setBusy(true)
    try {
      await onConfirm()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{only ? `把 ${only} 恢复到「${title}」` : `把整篇论文恢复到「${title}」`}</DialogTitle>
          <DialogDescription>恢复之前会自动存一个版本，恢复错了可以再恢复回来。正在编辑的人会直接看到变化。</DialogDescription>
        </DialogHeader>

        {!preview ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-3.5 animate-spin" />
            正在和现在的论文比较…
          </p>
        ) : empty && preview.skipped.length === 0 ? (
          <p className="text-sm text-muted-foreground">和现在的论文一模一样，不用恢复。</p>
        ) : (
          <div className="flex flex-col gap-3">
            <Section title="文字改回去" items={preview.changed} />
            <Section title="重建（那之后删掉的）" items={preview.created} />
            <Section title="删掉（那之后新加的）" items={preview.deleted} tone="danger" />
            <Section title="名字改回去" items={preview.renamed.map((r) => `${r.from} → ${r.to}`)} />
            <Section title="设置" items={preview.settings} />
            <Section title="恢复不了" items={preview.skipped} tone="muted" hint="历史里的图超过上限时，最旧的会被放掉" />
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button disabled={!preview || empty || busy} onClick={() => void confirm()}>
            {busy && <LoaderCircle className="size-3.5 animate-spin" />}
            恢复
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Section({ title, items, tone, hint }: { title: string; items: string[]; tone?: 'danger' | 'muted'; hint?: string }) {
  if (items.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <div className={cn('text-xs font-medium', tone === 'danger' && 'text-destructive', tone === 'muted' && 'text-muted-foreground')}>
        {title}（{items.length}）{hint && <span className="font-normal text-muted-foreground"> · {hint}</span>}
      </div>
      <ul className="max-h-32 overflow-y-auto rounded border bg-muted/30 px-2 py-1 font-mono text-xs">
        {items.map((item) => (
          <li key={item} className="truncate">
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}
