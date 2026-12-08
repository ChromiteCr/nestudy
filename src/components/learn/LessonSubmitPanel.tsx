import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Check, Loader2, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CloudMark } from '@/components/ui/cloud-mark'
import { Mono } from '@/components/ui/mono'
import { TextArea } from '@/components/ui/text-field'
import { ApiError, NetworkError, type AttachmentBrief } from '@/lib/api'
import { deleteSubmissionFile, uploadSubmissionFile } from '@/lib/api/files'
import { modelingApi } from '@/lib/api/modeling'
import type { Lesson } from '@/lib/content'
import { SubmitAttachments, type PendingFile } from './SubmitAttachments'

/** 只传了附件、什么都没写时的正文。如实说一句，别编一段看起来像他写的话 */
const FILES_ONLY = '见附件'

/**
 * 交文件的那种作业（S17c，从 nes modeling 搬来）。
 *
 * **不是每次作业都是一次完整的建模。** 第 1 周让学生看一眼赛题、写下自己的想法，交的就该是他写的那一页。
 * 键是 `(人, 课次)`，再交是覆盖——旧站工作台那条路写的也是这个键，所以界面上要说「再交覆盖」，
 * 否则一个先在旧站交过的人会以为这里是「补充附件」。
 *
 * 只给登录了、看得到课程的人摆出来；调用方负责判断
 */
export function LessonSubmitPanel({ lesson }: { lesson: Lesson }) {
  const [note, setNote] = useState('')
  const [uploaded, setUploaded] = useState<AttachmentBrief[]>([])
  const [pending, setPending] = useState<PendingFile[]>([])
  const [submittedAt, setSubmittedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [justDone, setJustDone] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const r = await modelingApi.myLessonSubmission(lesson.id)
      setUploaded(r.submission?.files ?? [])
      setSubmittedAt(r.submission?.submittedAt ?? null)
      // 交过就把说明填回去，让他看得见上次写了什么，而不是对着一个空框重写
      if (r.submission && r.submission.body !== FILES_ONLY) setNote(r.submission.body)
    } catch {
      /* 读不到就当没交过，真去交的时候会再报一次 */
    }
  }, [lesson.id])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!justDone) return
    const timer = window.setTimeout(() => setJustDone(false), 2400)
    return () => window.clearTimeout(timer)
  }, [justDone])

  const nothing = pending.length === 0 && uploaded.length === 0 && !note.trim()

  /**
   * 串行传，而且**正文交成功之后不因为附件失败而回滚**：
   * 一张 15MB 的照片在校园网上超时，不该把他刚写的说明一起扔掉
   */
  const sendPending = async (): Promise<number> => {
    const queue = pending.filter((p) => p.state !== 'done')
    if (queue.length === 0) return 0
    const done: AttachmentBrief[] = []
    const failed: PendingFile[] = []
    for (const item of queue) {
      setPending((list) => list.map((p) => (p === item ? { ...p, state: 'sending' } : p)))
      try {
        done.push(await uploadSubmissionFile(lesson.id, item.file))
      } catch (error) {
        failed.push({ ...item, state: 'error', error: error instanceof ApiError ? error.message : '没传上去' })
      }
    }
    setUploaded((list) => [...list, ...done])
    setPending(failed)
    if (failed.length > 0) toast.error(`已提交，${failed.length} 个附件没传上`)
    return failed.length
  }

  const submit = async () => {
    if (nothing || busy) return
    setBusy(true)
    try {
      await modelingApi.submitLesson(lesson.id, {
        title: lesson.title,
        // 把题面一起带上：老师翻开这一份时要看得见当时布置的是什么
        topicText: lesson.assignment?.text ?? '',
        // 正文不能为空（服务器要求至少一个字）。只传了文件就如实说一句
        body: note.trim() || FILES_ONLY,
      })
      if ((await sendPending()) === 0) {
        setJustDone(true)
        toast.success('已提交')
      }
      void refresh()
    } catch (error) {
      if (error instanceof NetworkError) toast.error('连不上服务器')
      else if (error instanceof ApiError) toast.error(error.message)
      else toast.error('提交失败')
    } finally {
      setBusy(false)
    }
  }

  const removeUploaded = async (file: AttachmentBrief) => {
    try {
      await deleteSubmissionFile(lesson.id, file.id)
      setUploaded((list) => list.filter((f) => f.id !== file.id))
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '删除失败')
    }
  }

  return (
    <div className="mt-1 flex flex-col gap-3 rounded-lg border border-dashed p-3">
      <Mono className="text-muted-foreground">{submittedAt ? `已交 ${stamp(submittedAt)}，再交覆盖` : '提交'}</Mono>

      <TextArea label="说明（可留空）" rows={3} value={note} maxLength={4000} onChange={(e) => setNote(e.target.value)} />

      <SubmitAttachments
        uploaded={uploaded}
        pending={pending}
        disabled={busy}
        onAdd={(files) => setPending((list) => [...list, ...files.map((file): PendingFile => ({ file, state: 'waiting' }))])}
        onRemovePending={(i) => setPending((list) => list.filter((_, at) => at !== i))}
        onDelete={(f) => void removeUploaded(f)}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" className="gap-1.5" disabled={nothing || busy} onClick={() => void submit()}>
          {busy ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : justDone ? (
            <Check className="size-3.5" />
          ) : (
            <Send className="size-3.5" />
          )}
          {submittedAt ? '重新提交' : '提交'}
        </Button>
        <CloudMark>交上去的说明和附件存在服务器上，老师看得到。</CloudMark>
      </div>
    </div>
  )
}

function stamp(at: number): string {
  const d = new Date(at)
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
