import { Slider } from '@heroui/react'
import { useEffect, useState } from 'react'

export default function VolumeSlider({ value, onChange }) {
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) return
    const stop = () => setDragging(false)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
    }
  }, [dragging])

  return <div className="song-volume-wrap" onPointerDownCapture={() => setDragging(true)}>
    <Slider className="song-volume" classNames={{ thumb: 'song-volume-thumb' }} aria-label="Громкость" size="sm"
      minValue={0} maxValue={100} step={1} value={value} onChange={onChange}
      getValueText={current => `${current}%`} />
    {dragging && <span className="song-volume-value" aria-hidden="true">{value}%</span>}
  </div>
}
