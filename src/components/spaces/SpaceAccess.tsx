import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmButton } from '@/components/ui/confirm-button'
import { TextField } from '@/components/ui/text-field'
import { SignInForm } from '@/components/settings/AccountPanel'
import { QUOTA_RULE, type MeView, type SpaceView } from '@/lib/api'
import { isStaff } from '@/stores/accountStore'
import { useSpaceStore } from '@/stores/spaceStore'

/**
 * 一个空间的门口（S17b）：没登录就地登录，没加入就按加入方式给一个按钮，等批的可以撤回。
 *
 * 加入方式由服务器说了算（管理员能改），这里只照着画；按钮点下去服务器还会再判一次，
 * 判不过回的那句话（只收在校、邀请码不对、试太多次）原样弹出来。
 */

const JOIN_LABEL: Record<SpaceView['policy'], string> = {
  school: '报名',
  anyone: '加入',
  school_apply: '申请加入',
  code: '加入',
}

/** 加入之后多了什么。额度那半句只对 modeling 说：额度规则只看它 */
function gain(space: SpaceView): string {
  return space.id === 'modeling'
    ? `加入之后能看课程，免费额度按 ${QUOTA_RULE.modeling} 倍算（不在 modeling 里是 ${QUOTA_RULE.other} 倍）。`
    : '加入之后能看这个空间里的内容。'
}

export function SpaceAccess({
  me,
  space,
  loadError,
  onRetry,
  onEditProfile,
}: {
  me: MeView | null
  /** undefined：还没读到（或者没登录） */
  space: SpaceView | undefined
  loadError: string | null
  onRetry: () => void
  onEditProfile: () => void
}) {
  if (!me) {
    return (
      <Panel>
        <p>登录之后报名，就能看课程。指南和教程不用登录也能看。</p>
        <SignInForm />
      </Panel>
    )
  }
  if (!space) {
    if (loadError) {
      return (
        <Panel>
          <p className="text-muted-foreground">读不到空间的信息：{loadError}</p>
          <Button size="sm" variant="outline" className="self-start" onClick={onRetry}>
            再试一次
          </Button>
        </Panel>
      )
    }
    return <p className="text-sm text-muted-foreground">正在读取空间…</p>
  }
  if (space.status === 'coming_soon') return <Panel>这个空间即将上线，现在还进不去。</Panel>
  if (space.status === 'closed') return <Panel>这个空间已经关闭了。</Panel>
  if (space.member) return null
  if (space.pending) return <Pending space={space} />

  const staff = isStaff(me)
  const schoolOnly = space.policy === 'school' || space.policy === 'school_apply'
  if (!staff && schoolOnly && me.schoolStatus !== 'in_school') {
    return (
      <Panel>
        <p>这个空间只收在校的账号。在资料里选「在校」、输入老师发的学校码之后就能报名。</p>
        <Button size="sm" variant="outline" className="self-start" onClick={onEditProfile}>
          去改资料
        </Button>
      </Panel>
    )
  }
  return <Join space={space} staff={staff} />
}

function Join({ space, staff }: { space: SpaceView; staff: boolean }) {
  const join = useSpaceStore((s) => s.join)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  // 老师和管理员不受加入方式限制（服务器那边也是这么判的）：不让他们申请、也不问他们要码
  const policy = staff ? 'anyone' : space.policy
  const needsCode = policy === 'code'

  const submit = async () => {
    setBusy(true)
    try {
      const next = await join(space.id, needsCode ? code.trim() : undefined)
      if (next.member) toast.success(`已加入 ${space.name}`)
      else if (next.pending) toast.success('已申请，老师批了就能进')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '没加入成功')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel>
      <p>
        {staff
          ? '老师和管理员不受加入方式限制，课程现在就能看。'
          : policy === 'school_apply'
            ? '在校的同学申请之后，由老师批准。'
            : policy === 'code'
              ? '凭老师发的邀请码加入。'
              : policy === 'school'
                ? '在校的同学点「报名」就能加入。'
                : '谁都能加入。'}
        {gain(space)}
      </p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        {needsCode && (
          <TextField
            label="邀请码"
            size="sm"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="off"
            maxLength={64}
            wrapClassName="w-48"
          />
        )}
        <Button type="submit" size="sm" disabled={busy || (needsCode && !code.trim())}>
          {JOIN_LABEL[policy]}
        </Button>
      </form>
    </Panel>
  )
}

function Pending({ space }: { space: SpaceView }) {
  const leave = useSpaceStore((s) => s.leave)
  return (
    <Panel>
      <p>已申请，老师批了就能看课程。</p>
      <ConfirmButton
        variant="outline"
        className="self-start"
        confirmLabel="确定撤回申请？"
        onConfirm={() => {
          leave(space.id).then(
            () => toast.success('已撤回'),
            (error: unknown) => toast.error(error instanceof Error ? error.message : '没撤回成功'),
          )
        }}
      >
        撤回申请
      </ConfirmButton>
    </Panel>
  )
}

/** 已加入的人退出。额度跟着变，所以要点两下 */
export function LeaveSpace({ space }: { space: SpaceView }) {
  const leave = useSpaceStore((s) => s.leave)
  return (
    <ConfirmButton
      confirmLabel={space.id === 'modeling' ? `确定退出？额度回到 ${QUOTA_RULE.other} 倍` : '确定退出？'}
      onConfirm={() => {
        leave(space.id).then(
          () => toast.success(`已退出 ${space.name}`),
          (error: unknown) => toast.error(error instanceof Error ? error.message : '没退出成功'),
        )
      }}
    >
      退出
    </ConfirmButton>
  )
}

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-sm">{children}</div>
}
