"use client";
import { useScroll, useSpring, useTransform, motion } from "framer-motion";

/**
 * Scroll-driven purple stripe.
 * Starts drawing immediately on first scroll, travels around
 * the entire screen in a wide looping figure-of-eight.
 */
export default function ScrollStripe() {
  const { scrollYProgress } = useScroll();

  /* ── Draw: starts on first scroll pixel, fully drawn by 85% ────────── */
  const rawDraw  = useTransform(scrollYProgress, [0.0,  0.85], [0, 1]);
  const draw     = useSpring(rawDraw,  { stiffness: 55, damping: 16, mass: 0.8 });
  const rawDraw2 = useTransform(scrollYProgress, [0.04, 0.90], [0, 1]);
  const draw2    = useSpring(rawDraw2, { stiffness: 32, damping: 11, mass: 1.2 });

  /* ── Fade: appears on very first scroll ────────────────────────────── */
  const rawOp  = useTransform(scrollYProgress, [0.0, 0.06, 0.90, 1.0], [0, 1, 1, 0]);
  const opacity = useSpring(rawOp, { stiffness: 70, damping: 20 });

  /* ── Dynamic drift across the screen as you scroll ─────────────────── */
  const rawY   = useTransform(scrollYProgress, [0, 0.4, 1], [0, -180, -380]);
  const rawX   = useTransform(scrollYProgress, [0, 0.3, 0.7, 1], [0, 40, -30, 20]);
  const rawRot = useTransform(scrollYProgress, [0, 0.5, 1], [-8, 6, 14]);
  const y   = useSpring(rawY,   { stiffness: 50, damping: 18 });
  const x   = useSpring(rawX,   { stiffness: 42, damping: 16 });
  const rot = useSpring(rawRot, { stiffness: 32, damping: 13 });

  /*
   * Wide looping path that enters from bottom-left, sweeps across
   * the top, curls down the right side, loops under, and comes back.
   * Designed in a 1440 × 1600 viewBox so it extends well outside
   * the viewport — the overflow:hidden clip gives it the "entering
   * from off-screen" character.
   */
  const PATH = `
    M -120 1400
    C  -80 1100  120 900   280 680
    C  440  460  500 240   700  80
    C  900  -80 1200  -60 1420  80
    C 1580  200 1560  520 1380  720
    C 1200  920  860  960  620 1100
    C  380 1240  160 1360  -80 1260
    C -280 1160 -200  900  -60  780
    C  100  660  380  600  620  540
    C  860  480 1100  460 1280  560
    C 1460  660 1480  880 1320 1000
  `;

  return (
    <motion.div
      aria-hidden="true"
      style={{
        position: "fixed",
        left: 0, top: 0,
        width: "100vw", height: "100vh",
        zIndex: 2,
        pointerEvents: "none",
        overflow: "hidden",
        mixBlendMode: "multiply",
        opacity,
      }}
    >
      <motion.svg
        style={{
          position: "absolute",
          left: "-8vw", top: "-10vh",
          width: "116vw", height: "148vh",
          x, y, rotate: rot,
          transformOrigin: "15% 40%",
          overflow: "visible",
        }}
        viewBox="0 0 1440 1600"
        fill="none"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {/* Echo — lags behind, offset */}
        <motion.path
          d={PATH}
          stroke="var(--blue)"
          strokeWidth={46}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          style={{ pathLength: draw2, translateX: 18, translateY: 14, opacity: 0.28 }}
        />
        {/* Primary */}
        <motion.path
          d={PATH}
          stroke="var(--blue)"
          strokeWidth={50}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          style={{ pathLength: draw }}
        />
      </motion.svg>
    </motion.div>
  );
}
