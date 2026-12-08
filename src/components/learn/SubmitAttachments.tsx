import { useRef } from 'react'
import { AlertCircle, Check, Loader2, Paperclip, X } from 'lucide-react'
import { Mono } from '@/components/ui/mono'
import type { AttachmentBrief } from '@/lib/api'
import { formatBytes } from '@/lib/api/files'
import { cn } from '@/lib/utils'

/**
 * 挑文件对话框里默认筛什么。跟服务端 files.ts 的白名单是同一份，改一边要改另一边。
 *
 * **图片排在最前面**：`accept` 的顺序在手机上决定「拍照」有多容易被系统提上来，
 * 而「形式不限」那类作业里，最常见的交法就是拍一张手写稿
 */
export const ACCEPT =
  '.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf,.docx,.pptx,.xlsx,.xlsm,.xls,.md,.markdown,.html,.htm,.csv,.tsv,.txt'

/** 排队等着传的一个文件。`error` 有值就是这一个失败了，别的可能已经传上去了 */
export interface PendingFile {
  file: File
  state: 'waiting' | 'sending' | 'done' | 'error'
  error?: string
}

/**
 * 作业附件那一条（S17c，从 nes modeling 搬来）。
 *
 * **挑好的文件不马上传**，跟着「提交」一起走：附件挂在作业上，没有那份作业就没有可挂的地方。
 * 所以顺序是正文先、附件后，这个组件只负责把队列显示清楚。
 *
 * 传失败的那一个单独标红并留着，**不牵连已经传上去的**
 */
export function SubmitAttachments({
  uploaded,
  pending,
  disabled,
  onAdd,
  onRemovePending,
  onDelete,
}: {
  uploaded: AttachmentBrief[]
  pending: PendingFile[]
  disabled: boolean
  onAdd: (files: File[]) => void
  onRemovePending: (index: number) => void
  onDelete: (file: AttachmentBrief) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="press flex items-center gap-1 rounded border px-2 py-1 text-xs disabled:opacity-50"
      >
        <Paperclip className="size-3" />
        附件
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        accept={ACCEPT}
        onChange={(e) => {
          onAdd([...(e.target.files ?? [])])
          // 清空，否则同一个文件删掉之后再选一次不会触发 change
          e.target.value = ''
        }}
      />

      {uploaded.map((f) => (
        <span key={f.id} className="flex max-w-56 items-center gap-1 rounded border bg-muted/40 px-2 py-1 text-xs">
          <Check className="size-3 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate">{f.fileName}</span>
          <Mono className="shrink-0 text-muted-foreground">{formatBytes(f.bytes)}</Mono>
          <button
            type="button"
            className="press shrink-0 text-muted-foreground hover:text-destructive"
            title="删除"
            disabled={disabled}
            onClick={() => onDelete(f)}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}

      {pending.map((p, i) => (
        <span
          key={`${p.file.name}-${i}`}
          className={cn(
            'flex max-w-56 items-center gap-1 rounded border border-dashed px-2 py-1 text-xs',
            p.state === 'error' && 'border-destructive/50 text-destructive',
          )}
          title={p.error}
        >
          {p.state === 'sending' ? (
            <Loader2 className="size-3 shrink-0 animate-spin" />
          ) : p.state === 'error' ? (
            <AlertCircle className="size-3 shrink-0" />
          ) : (
            <Paperclip className="size-3 shrink-0 text-muted-foreground" />
          )}
          <span className="min-w-0 truncate">{p.file.name}</span>
          <Mono className="shrink-0 text-muted-foreground">{formatBytes(p.file.size)}</Mono>
          {p.state !== 'sending' && (
            <button
              type="button"
              className="press shrink-0 text-muted-foreground hover:text-destructive"
              title="不传了"
              onClick={() => onRemovePending(i)}
            >
              <X className="size-3" />
            </button>
          )}
        </span>
      ))}
    </div>
  )
}
