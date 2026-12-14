"use client"

import { useEffect, useRef, useState } from "react"
import { Chip, Link } from "@heroui/react"
import { Warp } from "@paper-design/shaders-react"
import { AudioLines, ChevronRight, ListMusic, Monitor, Music } from "lucide-react"

const features = [
  {
    title: "LiveChords", href: "#Chords", description: "Песни и аккорды", icon: Music,
    shader: {
      proportion: 0.3, softness: 0.8, distortion: 0.15, swirl: 0.6,
      swirlIterations: 8, shape: "checks" as const, shapeScale: 0.08,
      colors: ["#123ba1", "#5086ff", "#214ddc", "#8cbaff"],
    },
  },
  {
    title: "LiveSetMusic", status: "Beta", href: "#SetMusic", description: "Планирование прославления", icon: ListMusic,
    shader: {
      proportion: 0.4, softness: 1.2, distortion: 0.2, swirl: 0.9,
      swirlIterations: 12, shape: "stripes" as const, shapeScale: 0.12,
      colors: ["#a43704", "#ff913c", "#ef5e0d", "#ffc37c"],
    },
  },
  {
    title: "LiveTracks", status: "В разработке", href: "#Tracks", description: "Многодорожечное воспроизведение", icon: AudioLines,
    shader: {
      proportion: 0.35, softness: 0.9, distortion: 0.18, swirl: 0.7,
      swirlIterations: 10, shape: "checks" as const, shapeScale: 0.1,
      colors: ["#036560", "#48dac0", "#029587", "#83ffe1"],
    },
  },
  {
    title: "LiveStage", status: "В разработке", href: "#Stage", description: "Презентация и Библия", icon: Monitor,
    shader: {
      proportion: 0.45, softness: 1.1, distortion: 0.22, swirl: 0.8,
      swirlIterations: 15, shape: "stripes" as const, shapeScale: 0.09,
      colors: ["#5724a5", "#bc96ff", "#833be0", "#d9acff"],
    },
  },
]

export default function FeaturesCards() {
  const grid = useRef<HTMLDivElement>(null)
  const [speed, setSpeed] = useState<number | null>(null)

  useEffect(() => {
    const element = grid.current
    if (!element || !document.createElement("canvas").getContext("webgl2")) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let visible = false
    const update = () => setSpeed(visible && !motion.matches ? 0.8 : 0)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    observer.observe(element)
    motion.addEventListener("change", update)
    return () => {
      observer.disconnect()
      motion.removeEventListener("change", update)
    }
  }, [])

  return (
    <div ref={grid} className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {features.map(({ title, status, description, href, icon: Icon, shader }) => (
        <Link key={href} href={href} className="group relative isolate overflow-hidden rounded-2xl sm:rounded-3xl">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0"
            style={{ background: `linear-gradient(135deg, ${shader.colors.join(",")})` }}>
            {speed !== null && (
              <Warp {...shader} scale={1} rotation={0} speed={speed} maxPixelCount={240000}
                style={{ height: "100%", width: "100%" }} />
            )}
          </span>
          <span className="relative flex h-full w-full flex-col items-start rounded-[inherit] border border-white/15 bg-black/75 p-3 text-left text-white transition-colors group-hover:bg-black/70 sm:p-6">
            <Icon aria-hidden="true" className="mb-3 size-7 sm:mb-6 sm:size-10" />
            <strong className="text-base font-bold tracking-tight sm:text-2xl">{title}</strong>
            <span className="mt-2 grow text-xs leading-snug text-gray-100 sm:text-base">{description}</span>
            {status && (
              <Chip size="sm" variant="flat"
                classNames={{
                  base: "absolute right-2 top-2 h-5 bg-white/15 text-white sm:right-5 sm:top-6 sm:h-6",
                  content: "px-1 text-[10px] font-semibold sm:text-xs",
                }}>
                {status}
              </Chip>
            )}
            <span className="mt-4 flex items-center gap-1 text-xs font-bold sm:mt-8 sm:text-sm">
              Подробнее <ChevronRight aria-hidden="true" size={16} />
            </span>
          </span>
        </Link>
      ))}
    </div>
  )
}
