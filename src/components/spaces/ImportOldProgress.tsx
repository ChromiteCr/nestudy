import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { mergeProgress, modelingProgressOf } from '@/lib/db/bundle'
import { listProgress } from '@/lib/db/progress'
import { useLearnStore } from '@/stores/learnStore'

/** 旧站的备份可能带着附件，几十 MB 是常事；再大就多半选错了文件 */
const MAX_BYTES = 200 * 1024 * 1024

const WHERE = '在 modeling.nestudy.cn 的「设置 → 数据」里点「导出 JSON」，再把那个文件选进来。'

/**
 * 从旧版带进度（S17b）：选 nes modeling 导出的那个文件，只取课程进度，和这台设备上的合在一起。
 *
 * **合，不是覆盖**（`mergeProgress`）：每节课取更靠后的状态，这台设备上已经学到哪里不会倒回去。
 * 对话、作业草稿、附件都不碰：那些在旧站上用的是另一套 AI，带过来也接不上
 */
export function ImportOldProgress() {
  const input = useRef<HTMLInputElement>(null)
  const replaceAll = useLearnStore((s) => s.replaceAll)
  const [busy, setBusy] = useState(false)

  const take = async (file: File) => {
    if (file.size > MAX_BYTES) {
      toast.error(`这个文件太大了，不像旧站的备份。${WHERE}`)
      return
    }
    setBusy(true)
    try {
      let raw: unknown
      try {
        raw = JSON.parse(await file.text())
      } catch {
        toast.error(`读不懂这个文件。${WHERE}`)
        return
      }
      const incoming = modelingProgressOf(raw)
      if (incoming === null) {
        toast.error(`这不是 nes modeling 导出的文件。${WHERE}`)
        return
      }
      if (incoming.length === 0) {
        toast.info('这份备份里没有课程进度。')
        return
      }
      await replaceAll(mergeProgress(await listProgress(), incoming))
      toast.success(`带过来了 ${incoming.length} 节课的进度`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '没带过来')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5 text-muted-foreground"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload className="size-3.5" />
            从旧版带进度
          </Button>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{WHERE}</TooltipContent>
      </Tooltip>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // 清掉，同一个文件再选一次也会触发
          event.target.value = ''
          if (file) void take(file)
        }}
      />
    </>
  )
}
