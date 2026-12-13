import { useReducedMotion } from 'framer-motion'
import RotatingText from './RotatingText.jsx'

const audiences = ['Вокалистов', 'Клавишников', 'Гитаристов', 'Вашей команды']

export default function HeroBand() {
  const reducedMotion = useReducedMotion()

  return (
    <section className="live-intro" aria-labelledby="home-title">
      <video
        className="live-intro-video"
        src="/wsora-202612132110.webm"
        autoPlay={reducedMotion === false}
        muted
        loop
        playsInline
        aria-hidden="true"
      />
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
