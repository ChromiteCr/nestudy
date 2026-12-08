import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ApiError } from '@/lib/api'
import { useHistoryStore } from '@/stores/historyStore'

/** 输一个版本名。存版本、给版本改名共用 */
export function VersionNameDialog({
  open,
  onOpenChange,
  title,
  description,
  initial = '',
  submitLabel,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  initial?: string
  submitLabel: string
  onSubmit: (name: string) => Promise<void>
}) {
  const [name, setName] = useState(initial)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) setName(initial)
  }, [open, initial])

  const submit = async () => {
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    try {
      await onSubmit(trimmed)
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '没成功')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <input
            autoFocus
            value={name}
            maxLength={60}
            placeholder="D3 结束，模型部分完成"
            onChange={(e) => setName(e.target.value)}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
          />
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button disabled={!name.trim() || busy} onClick={() => void submit()}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 存一个命名版本。课上的规矩是「每天收工前打一个命名版本，写清楚进度」，占位文字就照那个写法。
 * 编辑模式的顶栏和历史模式里都能点
 */
export function SaveVersionDialog({
  paperId,
  open,
  onOpenChange,
}: {
  paperId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const saveVersion = useHistoryStore((s) => s.saveVersion)
  return (
    <VersionNameDialog
      open={open}
      onOpenChange={onOpenChange}
      title="存一个版本"
      description="命名版本会一直留着。写清楚进度，以后翻历史一眼找得到。"
      submitLabel="存版本"
      onSubmit={async (name) => {
        await saveVersion(paperId, name)
        toast.success(`已存为版本「${name}」`)
      }}
    />
  )
}
