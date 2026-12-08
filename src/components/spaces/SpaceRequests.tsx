import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { ApiError, type SpacePolicy, type SpaceRequestView } from '@/lib/api'
import { modelingApi } from '@/lib/api/modeling'

/**
 * 报名申请（S17c）：空间设成「在校申请加入」时，学生点「申请加入」之后落在这里，等老师批。
 * 老师和管理员都能批（接口认的是老师或管理员）。
 *
 * 加入方式不是「在校申请」的时候，没有待批的就整块不显示：老师用不上的东西不占他的屏幕。
 * 管理员刚从「在校申请」改成别的方式时，改之前排着的那几条仍然列出来，批完为止
 */
export function SpaceRequests({
  spaceId,
  policy,
  onAccepted,
}: {
  spaceId: string
  policy: SpacePolicy | undefined
  /** 有人被批进来了：老师页签拿它重拉名单，新成员当场出现在作业表和加队员的候选里 */
  onAccepted?: () => void
}) {
  const [requests, setRequests] = useState<SpaceRequestView[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setRequests((await modelingApi.spaceRequests(spaceId)).requests)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : '读不到申请')
    }
  }, [spaceId])

  useEffect(() => {
    void load()
  }, [load])

  const decide = async (request: SpaceRequestView, action: 'accept' | 'decline') => {
    setBusy(request.id)
    try {
      await modelingApi.decideSpaceRequest(spaceId, request.id, action)
      toast.success(action === 'accept' ? `已让 ${request.name ?? request.email} 进来` : '已拒绝')
      if (action === 'accept') onAccepted?.()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : '没处理成')
    } finally {
      setBusy(null)
      // 成功失败都重拉：失败多半是另一位老师刚批过，刷新一下就对上了
      void load()
    }
  }

  const applyMode = policy === 'school_apply'
  if (!applyMode && !error && (requests === null || requests.length === 0)) return null

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-medium">报名申请</h2>
        <Mono className="text-muted-foreground">
          {applyMode ? '现在是「在校申请加入」：学生申请之后由老师批' : '加入方式改过了，这些是改之前排着的'}
        </Mono>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {requests && requests.length === 0 && <Mono className="text-muted-foreground">没有待批的申请</Mono>}
      {requests && requests.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border bg-card">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <span className="font-medium">{r.name ?? '没填姓名'}</span>
              <Mono className="text-muted-foreground">{[r.grade, r.className].filter(Boolean).join(' · ') || '年级班级没填'}</Mono>
              <Mono className="text-muted-foreground">{r.email}</Mono>
              <div className="flex-1" />
              <Button size="sm" disabled={busy !== null} onClick={() => void decide(r, 'accept')}>
                同意
              </Button>
              <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void decide(r, 'decline')}>
                拒绝
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
