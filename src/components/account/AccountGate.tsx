import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { useAccountStore, type GateKind } from '@/stores/accountStore'
import { AccountProfileForm } from './AccountProfileForm'

/**
 * 登录之后、进应用之前的那一道（S17a）：账号被暂停了，或者资料没填全。
 *
 * **挡在整个应用前面，关不掉**，出口只有「退出登录」。退出之后本地那些照常能用——
 * 档案、事项、画板从来不经过服务器，挡的只是「以这个账号的身份」用下去。
 *
 * 资料门挡在这里而不是放进设置页，理由是老师那张名单：不填的话，他看到的是一列邮箱前缀，
 * 对不上人。设置页里一栏「建议填一下」，真实的填写率会是零。
 *
 * 挡不挡、挡哪一种由 accountStore 的 `gateOf` 判。
 */

export function AccountGate({ kind }: { kind: GateKind }) {
  return (
    <main className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-5 py-10 sm:items-center">
      <div className="flex w-full max-w-sm flex-col gap-5">
        {kind === 'suspended' ? <Suspended /> : <ProfileSetup />}
        <SignOutRow />
      </div>
    </main>
  )
}

function ProfileSetup() {
  const me = useAccountStore((s) => s.me)!
  // 存量账号多半只缺年级：说「补一下」，别让他以为账号被重置了
  const onlyTopUp = !!me.name && !(me.profileMissing ?? []).includes('name')
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold">{onlyTopUp ? '补一下资料' : '先说一下你是谁'}</h1>
        <p className="text-sm text-muted-foreground">
          {onlyTopUp
            ? '账号资料多了在校与否和年级两项，填好就进去。之后可在 设置 → 档案 里改。'
            : '老师的名单上只有邮箱，认不出人。之后可在 设置 → 档案 里改。'}
        </p>
      </div>
      <AccountProfileForm mode="gate" />
    </>
  )
}

function Suspended() {
  const me = useAccountStore((s) => s.me)!
  return (
    <div className="flex flex-col gap-3">
      <ShieldAlert className="size-6 text-amber-600" />
      <h1 className="text-2xl font-semibold">账号已暂停</h1>
      <p className="text-sm">
        {me.suspendedReason === 'name'
          ? `填的姓名「${me.name ?? ''}」没通过检查，账号先暂停，等管理员看过再定。`
          : '管理员暂停了这个账号。'}
      </p>
      <p className="text-sm text-muted-foreground">
        有疑问去找老师或管理员。这台设备上的数据都还在：退出登录之后，档案、事项、画板照常能用。
      </p>
    </div>
  )
}

/** 拿错账号登进来的人，这一页不该是个死胡同 */
function SignOutRow() {
  const me = useAccountStore((s) => s.me)
  const signOut = useAccountStore((s) => s.signOut)
  return (
    <div className="flex items-center gap-2 border-t pt-4">
      <Mono className="min-w-0 flex-1 truncate text-muted-foreground">{me?.email}</Mono>
      <Button variant="ghost" size="sm" onClick={() => void signOut()}>
        退出登录
      </Button>
    </div>
  )
}
