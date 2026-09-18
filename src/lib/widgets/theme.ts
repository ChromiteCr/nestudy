import { useEffect, useState } from 'react'
import type { WidgetTheme } from './protocol'

/** 小组件的配色变量 ← 学栖的设计令牌。强调色取学生自选的签名色 */
const TOKENS = [
  ['--bg', '--card'],
  ['--fg', '--foreground'],
  ['--muted', '--muted-foreground'],
  ['--border', '--border'],
  ['--card', '--muted'],
  ['--accent', '--signature'],
  ['--accent-fg', '--primary-foreground'],
  ['--danger', '--destructive'],
] as const

export function readTheme(): WidgetTheme {
  const root = document.documentElement
  const css = getComputedStyle(root)
  const theme: WidgetTheme = { scheme: root.classList.contains('dark') ? 'dark' : 'light' }
  for (const [to, from] of TOKENS) {
    const value = css.getPropertyValue(from).trim()
    if (value) theme[to] = value
  }
  return theme
}

/** 主题色与深浅色都挂在 <html> 的 class / style 上，盯住它们就够了 */
export function useWidgetTheme(): WidgetTheme {
  const [theme, setTheme] = useState(readTheme)
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(readTheme()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
    return () => observer.disconnect()
  }, [])
  return theme
}
