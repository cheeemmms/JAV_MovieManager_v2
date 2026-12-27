import { useState } from "react"
import { motion } from "framer-motion"

interface MoviePlotSectionProps {
  fanartUrl: string
  plot: string
}

export function MoviePlotSection({ fanartUrl, plot }: MoviePlotSectionProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showFanart = Boolean(fanartUrl) && failedUrl !== fanartUrl

  if (!showFanart && !plot) return null

  return (
    <section className="snap-start min-h-screen flex flex-col items-center justify-center bg-background px-4 md:px-6">
      {showFanart && (
        <motion.img
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.5 }}
          src={fanartUrl}
          alt=""
          onError={() => setFailedUrl(fanartUrl)}
          className="max-w-4xl w-full rounded-[var(--radius)] shadow-2xl"
        />
      )}

      {plot && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="mt-8 max-w-2xl w-full"
        >
          <div className="rounded-[var(--radius)] bg-card/70 backdrop-blur-2xl backdrop-saturate-[1.5] border border-border/50 p-5 md:p-8 shadow-lg">
            <h3 className="text-eyebrow mb-3">剧情简介</h3>
            <p className="text-sm leading-relaxed text-foreground/85">{plot}</p>
          </div>
        </motion.div>
      )}
    </section>
  )
}
