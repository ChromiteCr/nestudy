import { Cloud } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * 「这一块存在服务器上」（S17a）。
 *
 * 合并之后学栖有了两类数据：个人记录只在本机，账号与合作要用的在服务器。
 * 只在设置页写一段说明不够——人是在具体那一块上做决定的，标记得挂在那一块旁边
 */
export function CloudMark({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('flex items-start gap-1.5 text-xs text-muted-foreground', className)}>
      <Cloud className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  )
}
