"use client";
import { useRef } from "react";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";

/**
 * Video panel anchored to the LEFT.
 * As you scroll it unfolds toward the bottom-right — grows in width
 * and height from the top-left corner, while a slight CCW tilt
 * straightens out. Mimics the Lusion expanding-card reveal.
 */
export default function VideoReveal() {
  const ref = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const sp  = { stiffness: 55, damping: 20, mass: 1 };
  const spF = { stiffness: 70, damping: 22, mass: 0.8 };

  /* Grows from ~45% wide to ~88% wide (left-anchored via marginRight) */
  const rawMR     = useTransform(scrollYProgress, [0, 0.35, 1], [580, 40, 40]);
  /* Slight CCW tilt that flattens to 0 */
  const rawRotate = useTransform(scrollYProgress, [0, 0.35, 1], [-4, 0, 0]);
  /* Vertical scale: starts compressed, expands down */
  const rawScaleY = useTransform(scrollYProgress, [0, 0.35, 1], [0.72, 1, 1]);
  /* Border radius loosens as it opens */
  const rawRadius = useTransform(scrollYProgress, [0, 0.35, 1], [28, 10, 10]);
  const marginRight = useSpring(rawMR,     sp);
  const rotate      = useSpring(rawRotate, spF);
  const scaleY      = useSpring(rawScaleY, sp);
  const radius      = useSpring(rawRadius, sp);

  /* Label fades out as video opens */
  const labelOp = useTransform(scrollYProgress, [0.02, 0.30], [1, 0]);

  return (
    <section style={{
      background: "var(--bg)",
      padding: "clamp(48px,7vw,100px) 0",
      overflow: "hidden",
    }}>
      {/* Label — left-aligned */}
      <motion.div style={{
        opacity: labelOp,
        padding: "0 clamp(16px,3.5vw,52px)",
        marginBottom: 28,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 22, height: 1, background: "rgba(13,11,20,0.28)", display: "block" }} />
          <span style={{
            fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 10,
            letterSpacing: "0.38em", textTransform: "uppercase",
            color: "rgba(13,11,20,0.38)",
          }}>Project Reel</span>
        </div>
      </motion.div>

      {/* Video panel — left edge fixed, right edge expands outward */}
      <motion.div
        ref={ref}
        style={{
          marginLeft: "clamp(16px,3.5vw,52px)",  /* stays left-anchored */
          marginRight,                             /* shrinks to open right */
          borderRadius: radius,
          overflow: "hidden",
          position: "relative",
          aspectRatio: "16/9",
          scaleY,
          transformOrigin: "top left",   /* unfolds from top-left corner */
          rotate,
          boxShadow: "0 24px 80px rgba(0,0,0,0.22)",
        }}
      >
        <motion.div style={{ position: "absolute", inset: 0 }}>
          <video
            src="/reel.mp4"
            autoPlay loop muted playsInline
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        </motion.div>

        {/* Vignette overlay */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse at center, transparent 40%, rgba(7,5,15,0.28) 100%)",
        }} />
      </motion.div>
    </section>
  );
}
