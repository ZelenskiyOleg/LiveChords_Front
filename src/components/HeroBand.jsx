import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import RotatingText from './RotatingText.jsx'

const audiences = ['Вокалистов', 'Клавишников', 'Гитаристов', 'Вашей команды']

export default function HeroBand() {
  const reducedMotion = useReducedMotion()

  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (reducedMotion !== false) {
      video.pause()
      return
    }

    let active = true
    video.muted = true
    const retry = () => video.play().catch(() => {})
    video.play().catch(error => {
      if (active && error.name === 'NotAllowedError') {
        document.addEventListener('click', retry, { once: true })
      }
    })
    return () => {
      active = false
      document.removeEventListener('click', retry)
    }
  }, [reducedMotion])

  return (
    <section className="live-intro" aria-labelledby="home-title">
      <video
        className="live-intro-video"
        ref={videoRef}
        autoPlay={reducedMotion === false}
        muted
        loop
        playsInline
        aria-hidden="true"
      >
        <source src="/wsora-202612132110.webm" type='video/webm; codecs="vp9"' media="(min-width: 1024px)" />
        <source src="/wsora-202612132110.mp4" type="video/mp4" />
      </video>
      <h1 id="home-title">
        Live<span className="liveset-brand-accent">Chords</span> для <span className="sr-only">Вашей команды</span>
        <span className="live-audience" aria-hidden="true">
          <RotatingText
            texts={audiences}
            effect="slide"
            direction="up"
            highlight
            highlightColor="#50ccff"
            staggerFrom="last"
            staggerDuration={0.025}
            splitLevelClassName="live-word"
            rotationInterval={1500}
            auto={!reducedMotion}
          />
        </span>
      </h1>
      <p>LiveChords — библиотека песен и аккордов для команд прославления.</p>
    </section>
  )
}
