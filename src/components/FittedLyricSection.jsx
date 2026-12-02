import { useLayoutEffect, useRef } from 'react'

export default function FittedLyricSection({ fontSize, children, ...props }) {
  const sectionRef = useRef(null)

  useLayoutEffect(() => {
    const section = sectionRef.current
    let disposed = false
    function fit() {
      if (disposed || !section.clientWidth) return
      const style = getComputedStyle(section)
      const available = section.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      if (available <= 0) return
      const lines = [...section.querySelectorAll('.lyric-line')]
      lines.forEach(line => { line.style.fontSize = `${fontSize}px` })
      let widest = available
      for (const line of lines) {
        const left = line.getBoundingClientRect().left
        widest = Math.max(widest, line.scrollWidth)
        for (const item of line.querySelectorAll('span')) {
          widest = Math.max(widest, item.getBoundingClientRect().right - left)
        }
      }
      const fitted = Math.min(fontSize, fontSize * available / widest)
      lines.forEach(line => { line.style.fontSize = `${fitted}px` })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(section)
    document.fonts?.ready.then(fit)
    document.fonts?.addEventListener('loadingdone', fit)
    return () => {
      disposed = true
      observer.disconnect()
      document.fonts?.removeEventListener('loadingdone', fit)
    }
  }, [fontSize, children])

  return <section {...props} ref={sectionRef}>{children}</section>
}
