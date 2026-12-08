/**
 * 论文编辑器在本机留的文档缓存（S17d）。
 *
 * 每个打开过的文本文件，y-indexeddb 都在本机存一份（数据库名就是协同文档名 `paper:<论文>:file:<文件>`）：
 * 断网、刷新、浏览器崩溃时还没同步出去的字不丢。这份缓存跟着账号走，**退出登录时清掉**——
 * 换一个人在这台电脑上登录，不该在服务器同步到之前先看见上一个人那份。
 *
 * 不 import 任何东西、只有这几行：账号的 store 在首屏的包里，要调这里，不能顺带把论文那一大块拉进首屏
 */

const KEY = 'nestudy-paper-docs'
const PREFIX = 'paper:'
/** 记这么多就够：一个人打开过的文件到不了这个数，再多说明这份名单本身出了问题 */
const MAX = 2000

function remembered(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((n): n is string => typeof n === 'string' && n.startsWith(PREFIX)) : []
  } catch {
    return []
  }
}

/** 编辑器打开一个文件时记一笔：有的浏览器列不出本机有哪些数据库，靠这份名单找回来 */
export function rememberPaperDoc(name: string): void {
  try {
    const list = remembered()
    if (list.includes(name)) return
    list.push(name)
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)))
  } catch {
    /* 存不进 localStorage（隐私模式、满了）：退出时还有 indexedDB.databases() 那一路 */
  }
}

/** 退出登录：删掉本机所有论文文档的缓存。删不掉的（被别的标签页占着）不等它，下次退出再删 */
export async function forgetPaperDocs(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const names = new Set(remembered())
  try {
    for (const db of (await indexedDB.databases?.()) ?? []) {
      if (db.name?.startsWith(PREFIX)) names.add(db.name)
    }
  } catch {
    /* 列不出来就只删名单上的 */
  }
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* 同上 */
  }
  await Promise.all(
    [...names].map(
      (name) =>
        new Promise<void>((resolve) => {
          const request = indexedDB.deleteDatabase(name)
          request.onsuccess = () => resolve()
          request.onerror = () => resolve()
          request.onblocked = () => resolve()
        }),
    ),
  )
}
