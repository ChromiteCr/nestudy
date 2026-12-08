import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, Eye, FileText, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/ui/math-markdown'
import { Mono } from '@/components/ui/mono'
import { ApiError, type AttachmentBrief } from '@/lib/api'
import {
  downloadSubmissionFile,
  fileUrl,
  formatBytes,
  IMAGE_PREVIEW_MAX_BYTES,
  PREVIEW_MAX_BYTES,
  readSubmissionFileText,
  readSubmissionImage,
} from '@/lib/api/files'

/**
 * 老师这一侧的附件列表（S17c，从 nes modeling 搬来）。
 *
 * 站内看得了的只有 **md 和图片**：md 卡在 512KB（再大会把标签页卡死），图片卡在 8MB。
 * 其余格式一律只给下载——docx 在浏览器里渲染不出来，给一个点了是乱码的预览按钮等于骗人。
 * 预览走的是**同一个下载 URL**，取回来自己读，不另开一条预览路由
 */
export function SubmissionFiles({ files, lessonId, userId }: { files: AttachmentBrief[]; lessonId: string; userId: string }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ file: AttachmentBrief; text?: string; imageUrl?: string } | null>(null)
  // objectURL 不撤掉就一直占着内存，翻十个学生就是十张原图。离开这一页时也要撤
  const imageUrl = useRef<string | null>(null)

  useEffect(
    () => () => {
      if (imageUrl.current) URL.revokeObjectURL(imageUrl.current)
    },
    [],
  )

  if (files.length === 0) return null

  const close = () => {
    if (imageUrl.current) URL.revokeObjectURL(imageUrl.current)
    imageUrl.current = null
    setPreview(null)
  }

  const run = async (file: AttachmentBrief, action: () => Promise<void>) => {
    setBusy(file.id)
    try {
      await action()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '打不开')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="mt-6 flex flex-col gap-2">
      <Mono className="text-muted-foreground">附件 {files.length}</Mono>
      <ul className="flex flex-col gap-1.5">
        {files.map((f) => {
          const url = fileUrl(lessonId, f.id, userId)
          const cap = f.image ? IMAGE_PREVIEW_MAX_BYTES : PREVIEW_MAX_BYTES
          const canPreview = f.previewable && f.bytes <= cap
          return (
            <li key={f.id} className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2">
              <FileText className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-sm">{f.fileName}</span>
              <Mono className="shrink-0 text-muted-foreground">{formatBytes(f.bytes)}</Mono>
              {busy === f.id && <Loader2 className="size-3.5 animate-spin" />}
              {canPreview && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1.5"
                  disabled={busy !== null}
                  onClick={() =>
                    void run(f, async () => {
                      close()
                      if (f.image) {
                        const objectUrl = await readSubmissionImage(url, f.ext)
                        imageUrl.current = objectUrl
                        setPreview({ file: f, imageUrl: objectUrl })
                      } else {
                        setPreview({ file: f, text: await readSubmissionFileText(url) })
                      }
                    })
                  }
                >
                  <Eye className="size-3.5" />
                  预览
                </Button>
              )}
              {f.previewable && f.bytes > cap && <Mono className="text-muted-foreground">太大，先下载再看</Mono>}
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={busy !== null}
                onClick={() => void run(f, () => downloadSubmissionFile(url, f.fileName))}
              >
                <Download className="size-3.5" />
                下载
              </Button>
            </li>
          )
        })}
      </ul>

      {preview && (
        <div className="mt-2 rounded-xl border">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <Mono className="min-w-0 flex-1 truncate">{preview.file.fileName}</Mono>
            <button type="button" className="press text-muted-foreground" title="关掉预览" onClick={close}>
              <X className="size-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto px-4 py-3">
            {preview.imageUrl ? (
              <img src={preview.imageUrl} alt={preview.file.fileName} className="mx-auto max-h-[70vh] rounded" />
            ) : (
              <Markdown>{preview.text ?? ''}</Markdown>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
