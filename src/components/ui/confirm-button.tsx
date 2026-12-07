import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

/**
 * 点两下才生效的按钮：第一下换成「确定…？」，几秒内再点一下才做。
 *
 * 给名单和管理页上那几样**一点就影响别人**的操作用（停用、驳回、作废学校码）。
 * 不弹对话框：一张表里每一行都可能要确认，对话框一层层弹出来太重；
 * 而不确认的话，手滑一下就把一个学生关在门外了
 */
export function ConfirmButton({
  children,
  confirmLabel,
  onConfirm,
  disabled,
  variant = 'ghost',
  className,
}: {
  children: React.ReactNode
  /** 第二下之前显示的字。写清会发生什么，不只是「确定？」 */
  confirmLabel: string
  onConfirm: () => void
  disabled?: boolean
  variant?: 'ghost' | 'outline'
  className?: string
}) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(timer)
  }, [armed])

  return (
    <Button
      size="sm"
      variant={armed ? 'destructive' : variant}
      className={className}
      disabled={disabled}
      onClick={() => {
        if (!armed) {
          setArmed(true)
          return
        }
        setArmed(false)
        onConfirm()
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  )
}
