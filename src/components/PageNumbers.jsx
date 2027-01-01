import { useEffect, useState } from 'react'
import { Button } from '@heroui/react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import '../styles/page-numbers.css'

// Keep the first three and last two destinations. Only the active page
// needs an extra position when it falls inside the omitted range.
function visiblePages(page, end) {
  const numbers = [1, 2, 3, page, end - 1, end].filter(n => n > 0 && n <= end)
  return [...new Set(numbers)].sort((a, b) => a - b).flatMap((n, i, all) =>
    n > all[i - 1] + 1 ? [null, n] : [n])
}

export default function PageNumbers({ label, page, total, hasNext, loadTotal, disabled, onChange, hrefFor }) {
  const [found, setFound] = useState(null)
  const measured = found && found.source === loadTotal ? found.total : null
  const needsCount = !!loadTotal && !total && hasNext && measured == null
  useEffect(() => {
    if (!needsCount) return
    const controller = new AbortController()
    loadTotal(controller.signal).then(
      value => { if (!controller.signal.aborted) setFound({ source: loadTotal, total: value }) },
      () => { /* Keep confirmed destinations and arrows available. */ },
    )
    return () => controller.abort()
  }, [needsCount, loadTotal])

  const end = hasNext === false && !disabled ? page : total || measured
  const next = end >= page ? page < end : !!hasNext
  if (page === 1 && !next) return null
  const pages = visiblePages(page, end >= page ? end : page + Number(next))

  function button(target, title, child, inactive, active = false) {
    const action = hrefFor && !inactive && !disabled && !active
      ? { as: Link, to: hrefFor(target) }
      : { type: 'button', onPress: () => { if (!active) onChange?.(target) } }
    return <Button key={title} {...action} isIconOnly size="sm" radius="sm"
      variant={active ? 'solid' : 'light'} color={active ? 'primary' : 'default'}
      aria-label={title} aria-current={active ? 'page' : undefined}
      isDisabled={disabled || inactive}>
      {child}
    </Button>
  }

  return <nav className="page-numbers" aria-label={label}>
    {button(page - 1, 'Предыдущая страница', <ChevronLeft size={17} />, page === 1)}
    {pages.map((n, i) => n === null
      ? <span key={'gap-' + i} aria-hidden="true">…</span>
      : button(n, 'Страница ' + n, n, false, n === page))}
    {button(page + 1, 'Следующая страница', <ChevronRight size={17} />, !next)}
  </nav>
}
