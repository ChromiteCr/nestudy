import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { TextField } from '@/components/ui/text-field'
import { Mono } from '@/components/ui/mono'
import { CloudMark } from '@/components/ui/cloud-mark'
import { AccountProfileForm } from '@/components/account/AccountProfileForm'
import { ApiError, MODELING_SPACE, NetworkError, QUOTA_RULE, type MeView } from '@/lib/api'
import { useAccountStore } from '@/stores/accountStore'
import { useRouteStore } from '@/stores/routeStore'

/**
 * 账号那一段。**它和档案表单同在「档案」一页**，中间隔着一句话说清两者的区别：
 * 上面那些留在这台设备上，下面这个只承载身份、用量与发布。
 *
 * 合到一页是因为学生心里本来就只有一个「我是谁」，而不是「我的账号」和「我的档案」
 * 两件事；分成两栏的结果是他要在两个地方找同一件事。
 */
export function AccountSection() {
  const { me, loading, offline, blocked, load, signOut } = useAccountStore()

  useEffect(() => {
    void load()
  }, [load])

  if (loading) {
    return <p className="text-sm text-muted-foreground">正在确认登录状态…</p>
  }

  if (blocked) {
    return (
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm">这个账号被老师停用了，去找老师。本地的一切照常可用。</p>
        <Button variant="ghost" size="sm" onClick={() => void signOut()}>
          退出登录
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {me ? <SignedIn onSignOut={signOut} /> : <SignInForm />}

      {offline && !me && (
        <p className="text-sm text-muted-foreground">
          连不上服务器。本地的一切照常可用——事项、反思、画板、档案都在这台设备上。
        </p>
      )}
    </div>
  )
}

function SignedIn({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const me = useAccountStore((s) => s.me)!
  const refreshQuota = useAccountStore((s) => s.refreshQuota)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    void refreshQuota()
  }, [refreshQuota])

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-3">
        <Mono className="text-sm">{me.email}</Mono>
        <Button variant="ghost" size="sm" onClick={() => void onSignOut()}>
          退出登录
        </Button>
      </div>

      {editing ? (
        <AccountProfileForm mode="settings" onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      ) : (
        <ProfileSummary me={me} onEdit={() => setEditing(true)} />
      )}

      {/* 免费通道没开的账号用不上额度，摆一条「还剩 100%」只会让人以为能用 */}
      {me.relayAllowed !== false && <QuotaBar me={me} />}
    </div>
  )
}

/** 账号资料一览。老师名单上看到的就是这几样 */
function ProfileSummary({ me, onEdit }: { me: MeView; onEdit: () => void }) {
  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">姓名</dt>
          <dd>{me.name ?? <span className="text-muted-foreground">没填</span>}</dd>
          <dt className="text-muted-foreground">身份</dt>
          <dd>{me.role === 'teacher' ? '老师' : schoolLine(me)}</dd>
        </dl>
        <Button variant="outline" size="sm" className="shrink-0" onClick={onEdit}>
          修改
        </Button>
      </div>
      {me.relayAllowed === false && (
        <p className="text-xs text-muted-foreground">
          免费通道没给这个账号开：不在校的账号要管理员开通。自带 API Key 照常能用（设置 → 模型）。
        </p>
      )}
      <CloudMark>姓名、在校与否、年级班级存在服务器上：老师的名单上靠它认人。</CloudMark>
    </div>
  )
}

function schoolLine(me: MeView): string {
  if (me.schoolStatus === 'in_school') {
    return ['在校', me.grade, me.className].filter(Boolean).join(' · ')
  }
  if (me.schoolStatus === 'out_of_school') return '不在校'
  return '还没选'
}

/**
 * 登录：邮箱 → 验证码两步。
 *
 * **邀请码那一栏一开始不显示。** 名单里的人不需要它，先问所有人要一个多数人
 * 用不上的东西，会让「登录」看起来像「申请入会」。服务器回 `invite_required`
 * 的时候再把它露出来——那一刻要它才是有理由的。
 */
export function SignInForm() {
  const { requestCode, verify } = useAccountStore()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [invite, setInvite] = useState('')
  const [needsInvite, setNeedsInvite] = useState(false)
  /** 邮箱本身被拒的原因：一次性邮箱、收不了信的域名。写在邮箱那一栏下面，不只弹一下 */
  const [emailError, setEmailError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const send = async () => {
    setBusy(true)
    setEmailError(null)
    try {
      await requestCode(email.trim(), needsInvite ? invite.trim() : undefined)
      setStep('code')
      toast.success('验证码已发出，十分钟内有效')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'invite_required') {
        setNeedsInvite(true)
        toast.info('这个邮箱还不在名单里，填一下邀请码')
      } else if (
        error instanceof ApiError &&
        (error.code === 'email_disposable' || error.code === 'email_undeliverable')
      ) {
        setEmailError(error.message)
      } else if (error instanceof NetworkError) {
        toast.error('连不上服务器')
      } else {
        toast.error(error instanceof Error ? error.message : '没能发出验证码')
      }
    } finally {
      setBusy(false)
    }
  }

  const confirm = async () => {
    setBusy(true)
    try {
      await verify(email.trim(), code.trim())
      toast.success('登录成功')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '验证失败')
    } finally {
      setBusy(false)
    }
  }

  if (step === 'code') {
    return (
      <div className="space-y-3">
        <TextField
          label="验证码"
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          className="font-mono tracking-widest"
          hint={
            <>
              发到了 <Mono>{email.trim()}</Mono>，十分钟内有效。
            </>
          }
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && code.trim()) void confirm()
          }}
        />
        <div className="flex gap-2">
          <Button onClick={() => void confirm()} disabled={busy || !code.trim()}>
            登录
          </Button>
          <Button variant="ghost" onClick={() => setStep('email')} disabled={busy}>
            换个邮箱
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <TextField
        label="邮箱"
        type="email"
        autoComplete="email"
        value={email}
        hint={emailError && <span className="text-destructive">{emailError}</span>}
        onChange={(e) => {
          setEmail(e.target.value)
          setEmailError(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && email.trim()) void send()
        }}
      />

      {needsInvite && (
        <TextField
          label="邀请码"
          value={invite}
          hint="从组织者那里拿。只在第一次登录时要，之后只输邮箱"
          onChange={(e) => setInvite(e.target.value)}
        />
      )}

      <Button onClick={() => void send()} disabled={busy || !email.trim()}>
        发送验证码
      </Button>
    </div>
  )
}

/**
 * 本周还剩多少。
 *
 * **给比例不给那个七位数。** 「还剩 1,847,203 / 2,000,000」等于没说——
 * 没有人对 token 有直觉，而一个看不懂的额度和没有额度是一回事。
 *
 * 倍数一定要说清楚（`QuotaRule`）：一个 0.1 倍的人只看到「额度很少」会以为产品坏了，
 * 看到规则才知道那是设定。
 */
function QuotaBar({ me }: { me: MeView }) {
  const quota = me.quota
  const ratio = quota.limitTokens > 0 ? Math.min(1, quota.usedTokens / quota.limitTokens) : 1
  const left = Math.max(0, 1 - ratio)
  const tight = left <= 0.1

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <Label>本周还剩</Label>
        <Mono className={tight ? 'text-destructive' : 'text-muted-foreground'}>
          {Math.round(left * 100)}%
        </Mono>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-[width] ${tight ? 'bg-destructive/70' : 'bg-foreground/40'}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        周一零点恢复。按实际用量计——一次技能运行要跑好几轮，比单问一句花得多。
      </p>
      <QuotaRule me={me} />
    </div>
  )
}

/**
 * 额度倍数是怎么来的（M7a）。规则改了之后几乎每个人都不是 1 倍，原来那句「你的额度倍数是 X」
 * 会出现在所有人的设置页上、又不说为什么，所以换成把规则写出来，再说他落在哪一档。
 *
 * 在校、但不在 modeling 里的人给一个直达报名的按钮：0.1 和 0.5 之间只隔一次报名
 */
function QuotaRule({ me }: { me: MeView }) {
  const navigate = useRouteStore((s) => s.navigate)
  const multiplier = me.quota.multiplier
  // 老服务器：还没有按空间算的规则，倍数不是 1 才值得说
  if (me.spaces === undefined) {
    return multiplier === 1 ? null : <p className="text-xs text-muted-foreground">你的额度倍数是 {multiplier}。</p>
  }
  const inModeling = me.spaces.includes(MODELING_SPACE)
  const rule = inModeling ? QUOTA_RULE.modeling : QUOTA_RULE.other
  return (
    <p className="text-xs text-muted-foreground">
      免费额度现在按空间算：在 modeling 空间里的账号是原来的 {QUOTA_RULE.modeling} 倍，其余是 {QUOTA_RULE.other} 倍。
      {multiplier !== rule ? (
        `你的倍数单独设成了 ${multiplier}，不按这条算。`
      ) : inModeling ? (
        '你在 modeling 里。'
      ) : me.schoolStatus === 'in_school' ? (
        <>
          你还不在 modeling 里，
          <button
            type="button"
            className="underline underline-offset-2 hover:text-foreground"
            onClick={() => navigate({ view: 'modeling', page: { kind: 'home' } })}
          >
            去报名
          </button>
          。
        </>
      ) : (
        '你不在 modeling 里。'
      )}
    </p>
  )
}
