/**
 * 编辑页三栏的宽度：文件栏 | 编辑器 | 预览栏。两条缝能拖（M6c1），拖出来的宽度记在本机：
 * 屏幕大小因人而异，一个人调好了就一直是那样。
 */

export const TREE = { min: 160, max: 480, fallback: 256 }
export const PANE = { min: 320 }
/** 编辑器至少留这么宽：再窄，一行放不下几个字 */
export const MIN_EDITOR = 320

export const TREE_WIDTH_KEY = 'nes-modeling-tree-width'
export const PANE_WIDTH_KEY = 'nes-modeling-pane-width'

/** 夹在 [min, max] 里；max 比 min 还小（窗口太窄）时以 min 为准 */
export function clampWidth(value: number, min: number, max: number): number {
  return Math.round(Math.min(Math.max(value, min), Math.max(min, max)))
}

/** 预览栏默认宽度：和原来写死的 clamp(22rem, 42vw, 52rem) 一样，没拖过的人看到的不变 */
export function defaultPaneWidth(viewport: number): number {
  return clampWidth(viewport * 0.42, 352, 832)
}

export function readWidth(key: string, fallback: number): number {
  try {
    const value = Number(localStorage.getItem(key))
    return Number.isFinite(value) && value > 0 ? value : fallback
  } catch {
    return fallback
  }
}

export function writeWidth(key: string, width: number): void {
  try {
    localStorage.setItem(key, String(Math.round(width)))
  } catch {
    /* 隐私模式之类存不了：这次照样能拖，只是下次回到默认宽度 */
  }
}

/** 文件栏里「结构」「符号」两块折没折（M6h），也记在本机 */
export const OUTLINE_OPEN_KEY = 'nes-modeling-outline-open'
export const SYMBOLS_OPEN_KEY = 'nes-modeling-symbols-open'
/** 符号那一块拖出来的高度；没拖过是 0，按文件栏高度的三成算 */
export const SYMBOLS_HEIGHT_KEY = 'nes-modeling-symbols-height'
export const SYMBOLS = { min: 96, share: 0.3 }
/** 结构那一块至少留这么高：再矮就看不了几条 */
export const MIN_OUTLINE = 120

export function readFlag(key: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : value === '1'
  } catch {
    return fallback
  }
}

export function writeFlag(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0')
  } catch {
    /* 存不了就算了：这次照样能折，下次回到默认 */
  }
}
