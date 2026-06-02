"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";

const HeroVideo = dynamic(() => import("./HeroVideo"), {
  ssr: false,
  loading: () => <div style={{ position: "absolute", inset: 0, background: "var(--dark)" }} />,
});

const EASE = [0.16, 1, 0.3, 1] as const;

function SlideWord({ children, delay = 0, dim = false }: {
  children: React.ReactNode; delay?: number; dim?: boolean;
}) {
  return (
    <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", lineHeight: 1.0 }}>
      <motion.span
        style={{ display: "inline-block", color: dim ? "rgba(255,255,255,0.32)" : "#ffffff" }}
        initial={{ y: "108%", skewY: 5 }}
        animate={{ y: "0%", skewY: 0 }}
        transition={{ duration: 1.1, delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export default function Hero() {
  const textRef    = useRef<HTMLDivElement>(null);
  const smoothPos  = useRef({ x: 0, y: 0 });
  const targetPos  = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      // Parallax target: subtle opposite-direction drift (depth feel)
      targetPos.current.x = (e.clientX / window.innerWidth  - 0.5) * -18;
      targetPos.current.y = (e.clientY / window.innerHeight - 0.5) * -10;
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    let raf: number;
    const tick = () => {
      smoothPos.current.x += (targetPos.current.x - smoothPos.current.x) * 0.06;
      smoothPos.current.y += (targetPos.current.y - smoothPos.current.y) * 0.06;
      if (textRef.current) {
        textRef.current.style.transform = `translate(${smoothPos.current.x}px, ${smoothPos.current.y}px)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
    };
  }, []);

  return (
    <section
      id="hero"
      style={{
        position: "relative",
        height: "100svh",
        overflow: "hidden",
        background: "var(--dark)",
      }}
    >
      {/* ── Full-bleed video ─────────────────────────────────────────── */}
      <HeroVideo />

      {/* ── Eyebrow — top right ──────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 1.2, ease: EASE }}
        style={{
          position: "absolute", top: "clamp(80px,9vh,110px)", right: "clamp(16px,3.5vw,52px)",
          textAlign: "right", zIndex: 10, pointerEvents: "none",
        }}
      >
        <span style={{
          display: "block",
          fontFamily: "var(--font-space)", fontWeight: 400,
          fontSize: 9, letterSpacing: "0.38em", textTransform: "uppercase",
          color: "rgba(255,255,255,0.30)", marginBottom: 8,
        }}>
          Facade Cladding Specialists · Israel
        </span>
        <span style={{
          display: "block",
          fontFamily: "var(--font-space)", fontWeight: 300,
          fontSize: "clamp(11px,1vw,13px)", color: "rgba(255,255,255,0.20)",
          lineHeight: 1.6,
        }}>
          15+ years · Residential · Commercial · Industrial
        </span>
      </motion.div>

      {/* ── Main headline — lives on the video ───────────────────────── */}
      {/* Outer wrapper drives the mouse-parallax via rAF ref */}
      <div
        ref={textRef}
        style={{
          position: "absolute",
          bottom: "clamp(90px,12vh,140px)",
          left: "clamp(16px,3.5vw,52px)",
          zIndex: 10,
          willChange: "transform",
        }}
      >
        {/* Inner wrapper drives the continuous float via Framer */}
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        >
          <h1 style={{
            fontFamily: "var(--font-space)", fontWeight: 700,
            lineHeight: 0.92, letterSpacing: "-0.03em",
            fontSize: "clamp(44px,8vw,118px)",
            margin: 0,
          }}>
            <div>
              <SlideWord delay={0.4}>Aluminum</SlideWord>
              {" "}
              <SlideWord delay={0.52} dim>&amp;</SlideWord>
            </div>
            <div>
              <SlideWord delay={0.66}>Metal</SlideWord>
            </div>
            <div>
              <SlideWord delay={0.80} dim>Facades.</SlideWord>
            </div>
          </h1>

          {/* Thin rule that draws itself under the headline */}
          <motion.div
            initial={{ scaleX: 0, originX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.2, delay: 1.5, ease: EASE }}
            style={{
              height: 1,
              background: "rgba(255,255,255,0.18)",
              marginTop: 22,
              width: "clamp(180px,22vw,320px)",
            }}
          />

          {/* Sub-label under the rule */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 1.9, ease: EASE }}
            style={{
              fontFamily: "var(--font-space)", fontWeight: 300,
              fontSize: "clamp(11px,1vw,14px)", color: "rgba(255,255,255,0.30)",
              letterSpacing: "0.04em", marginTop: 14, lineHeight: 1.6,
            }}
          >
            Aluminum · Steel · Zinc · Copper
          </motion.p>
        </motion.div>
      </div>

      {/* ── SCROLL TO EXPLORE bar ───────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.2, duration: 1 }}
        style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "clamp(12px,2vh,18px) clamp(16px,3.5vw,52px)",
          borderTop: "1px solid rgba(255,255,255,0.07)",
          zIndex: 10,
        }}
      >
        {(["a", "b", "c", "d", "e"] as const).map(k =>
          k === "c" ? (
            <span key={k} style={{
              fontFamily: "var(--font-space)", fontWeight: 400,
              fontSize: 9, letterSpacing: "0.4em", textTransform: "uppercase",
              color: "rgba(255,255,255,0.28)",
            }}>
              Scroll to Explore
            </span>
          ) : (
            <motion.span
              key={k}
              animate={{ rotate: 360 }}
              transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
              style={{ color: "rgba(255,255,255,0.18)", fontSize: 14, display: "inline-block" }}
            >
              +
            </motion.span>
          )
        )}
      </motion.div>
    </section>
  );
}
