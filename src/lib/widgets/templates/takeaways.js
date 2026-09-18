// 我写下的原话：只引反思里「下次会怎么做」那一句，一字不改
widget.onData((data) => {
  const said = (data.artifacts || [])
    .filter((a) => a.takeaway && a.takeaway.trim())
    .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
    .slice(0, 5)
  if (!said.length) {
    widget.render('<p class="empty">还没有写下过「下次会怎么做」。</p>')
    return
  }
  widget.render(
    '<div class="stack">' +
      said
        .map((a) => {
          const at = new Date(a.updatedAt || a.createdAt)
          return (
            '<figure style="margin:0"><blockquote class="quote" style="margin:0">' + widget.escape(a.takeaway.trim()) + '</blockquote>' +
            '<figcaption class="mono muted" style="margin-top:2px">' + widget.escape(a.title) + ' · ' + at.getFullYear() + '-' +
            String(at.getMonth() + 1).padStart(2, '0') + '</figcaption></figure>'
          )
        })
        .join('') +
      '</div>',
  )
})
