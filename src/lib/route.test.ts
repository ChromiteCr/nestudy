import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAT_ROUTE, formatRoute, parseRoute, type Route } from './route'

/**
 * 地址 ↔ 视图。发出去的链接一旦发出去就收不回来，所以这里钉的是**链接的样子**：
 * 同一页只有一种写法、旧链接还认、认不出来的不会是一片空白。
 */

test('每一页都能写成地址再读回来，而且只有一种写法', () => {
  const routes: Route[] = [
    CHAT_ROUTE,
    { view: 'canvas' },
    { view: 'board' },
    { view: 'skills' },
    { view: 'settings', section: null },
    { view: 'settings', section: 'data' },
    { view: 'settings', section: 'admin' },
    // 插件 id 里有要编码的字符
    { view: 'plugin', id: 'time plan/β' },
    { view: 'spaces' },
    { view: 'modeling', page: { kind: 'home' } },
    { view: 'modeling', page: { kind: 'course', id: 'himcm-2026' } },
    { view: 'modeling', page: { kind: 'lesson', id: 'w12a' } },
    { view: 'modeling', page: { kind: 'guide', id: 'immc-registration' } },
    { view: 'modeling', page: { kind: 'tutorial', series: 'latex', part: null } },
    { view: 'modeling', page: { kind: 'tutorial', series: 'latex', part: 'math' } },
    { view: 'modeling', page: { kind: 'teams' } },
    { view: 'modeling', page: { kind: 'teacher' } },
    { view: 'papers', paperId: null },
    { view: 'papers', paperId: 'a1b2c3' },
  ]
  for (const route of routes) {
    const href = formatRoute(route)
    assert.deepEqual(parseRoute(href), route, href)
  }
  assert.equal(formatRoute(CHAT_ROUTE), '/')
  // 多余的斜杠不另算一页
  assert.deepEqual(parseRoute('/settings/data/'), { view: 'settings', section: 'data' })
})

test('nes modeling 发出去的旧链接，任何路径上带着都落到 modeling 空间对应的那一页', () => {
  const guide: Route = { view: 'modeling', page: { kind: 'guide', id: 'immc-registration' } }
  assert.deepEqual(parseRoute('/', '?guide=immc-registration'), guide)
  assert.deepEqual(parseRoute('/board', 'guide=immc-registration'), guide)
  assert.deepEqual(parseRoute('/', '?tutorial=latex&part=math'), {
    view: 'modeling',
    page: { kind: 'tutorial', series: 'latex', part: 'math' },
  })
  assert.deepEqual(parseRoute('/', '?tutorial=latex'), {
    view: 'modeling',
    page: { kind: 'tutorial', series: 'latex', part: null },
  })
  // 落地之后地址栏换成新的写法
  assert.equal(formatRoute(guide), '/modeling/guides/immc-registration')
  // 空参数当没有
  assert.deepEqual(parseRoute('/canvas', '?guide=%20'), { view: 'canvas' })
})

test('分享和加入链接只认像 token 的那一段', () => {
  const token = 'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MGFi'
  assert.deepEqual(parseRoute(`/s/${token}`), { view: 'share', token })
  assert.deepEqual(parseRoute(`/j/${token}`), { view: 'join', token })
  assert.equal(formatRoute({ view: 'share', token }), `/s/${token}`)
  for (const bad of ['/s/short', `/s/${token}/extra`, '/j/has%20space1234567890', '/s']) {
    assert.deepEqual(parseRoute(bad), CHAT_ROUTE, bad)
  }
})

test('认不出来的地址回对话，断了半截的编码也不会抛', () => {
  for (const unknown of ['/nope', '/canvas/extra', '/modeling/lesson', '/modeling/whatever', '/%E4%B8', '/plugin']) {
    assert.deepEqual(parseRoute(unknown), CHAT_ROUTE, unknown)
  }
  // 不认识的设置分类仍落在设置页，只是不指定分类
  assert.deepEqual(parseRoute('/settings/old-name'), { view: 'settings', section: null })
})
