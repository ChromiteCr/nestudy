import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react'
import { useBuildStore } from '@/stores/buildStore'
import { useSyncStore } from '@/stores/syncStore'

const BUTTON =
  'flex size-6 cursor-pointer items-center justify-center rounded-md border bg-background text-muted-foreground shadow-sm hover:text-foreground disabled:pointer-events-none disabled:opacity-40'

/**
 * 编辑器和预览栏之间的一对箭头，仿 Overleaf（M6c1），放在两栏之间那条缝的正中：
 * → 把光标所在的那一行显示到 PDF 上；← 把 PDF 上正看着的地方显示到代码里。
 * ← 和 Overleaf 一样从 PDF 可见区域的顶上往下一英寸出发；要准，双击 PDF 上的那一处
 */
export function SyncControls({ canForward }: { canForward: boolean }) {
  const hasPdf = useBuildStore((s) => !!s.view?.pdf)
  const setTab = useBuildStore((s) => s.setTab)
  const busy = useSyncStore((s) => s.busy)
  const toPdf = useSyncStore((s) => s.toPdf)
  const toCode = useSyncStore((s) => s.toCode)

  const run = async (action: () => Promise<string | null>) => {
    // 预览栏看的是问题或日志时先切回 PDF：要显示到 PDF 上，或者要从 PDF 当前的位置出发
    setTab('pdf')
    const message = await action()
    if (message) toast.warning(message)
  }

  return (
    <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col gap-1">
      <button
        type="button"
        className={BUTTON}
        title="把光标所在的位置显示到 PDF"
        aria-label="把光标所在的位置显示到 PDF"
        disabled={!hasPdf || !canForward || busy}
        onClick={() => void run(toPdf)}
      >
        {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <ArrowRight className="size-3.5" />}
      </button>
      <button
        type="button"
        className={BUTTON}
        title="把 PDF 上正看着的位置显示到代码（双击 PDF 更准）"
        aria-label="把 PDF 上正看着的位置显示到代码"
        disabled={!hasPdf || busy}
        onClick={() => void run(() => toCode())}
      >
        <ArrowLeft className="size-3.5" />
      </button>
    </div>
  )
}
