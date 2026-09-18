// 随手记：字只存在这个小组件里；想正式记下再点「记成事项」，会弹确认
const current = () => ({
  items: Array.isArray(widget.state && widget.state.items) ? widget.state.items : [],
  draft: (widget.state && widget.state.draft) || '',
})

function view() {
  const { items, draft } = current()
  const list = items.length
    ? '<ul class="stack" style="list-style:none;padding:0">' +
      items
        .map(
          (it, i) =>
            '<li class="spread"><label class="row" style="flex-wrap:nowrap">' +
            '<input type="checkbox" data-action="toggle" data-index="' + i + '"' + (it.done ? ' checked' : '') + '>' +
            '<span' + (it.done ? ' class="muted" style="text-decoration:line-through"' : '') + '>' + widget.escape(it.text) + '</span></label>' +
            '<span class="row" style="flex-wrap:nowrap"><button data-action="promote" data-index="' + i + '">记成事项</button>' +
            '<button data-action="remove" data-index="' + i + '">删</button></span></li>',
        )
        .join('') +
      '</ul>'
    : '<p class="empty">这里的字只存在这个小组件里。想正式记下，点「记成事项」。</p>'
  widget.render(
    '<div class="stack">' +
      '<div class="row" style="flex-wrap:nowrap"><input data-action="draft" placeholder="随手记一句…" style="flex:1" value="' +
      widget.escape(draft) + '"><button class="primary" data-action="add">记下</button></div>' +
      list +
      '</div>',
  )
}

widget.onData(view)
widget.onAction(({ action, value, checked, data }) => {
  const next = current()
  const items = next.items.slice()
  const i = Number(data.index)
  if (action === 'draft') {
    widget.setState({ items, draft: value })
    return
  }
  if (action === 'promote' && items[i]) {
    widget.proposeEvents([{ kind: 'short', category: 'task', title: items[i].text, startDate: widget.today() }])
    return
  }
  if (action === 'add' && next.draft.trim()) {
    items.push({ text: next.draft.trim(), done: false })
    widget.setState({ items, draft: '' })
  } else if (action === 'toggle' && items[i]) {
    items[i] = { text: items[i].text, done: checked === true }
    widget.setState({ items, draft: next.draft })
  } else if (action === 'remove' && items[i]) {
    items.splice(i, 1)
    widget.setState({ items, draft: next.draft })
  }
  view()
})
