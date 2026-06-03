"use client";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";

const HeroVideo = dynamic(() => import("./HeroVideo"), {
  ssr: false,
  loading: () => <div style={{ position: "absolute", inset: 0, background: "#111" }} />,
});

const EASE = [0.16, 1, 0.3, 1] as const;

function Word({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom" }}>
      <motion.span
        style={{ display: "inline-block" }}
        initial={{ y: "105%" }}
        animate={{ y: "0%" }}
        transition={{ duration: 0.9, delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export default function Hero() {
  return (
    <section
      id="hero"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        height: "100svh",
        overflow: "hidden",
        paddingTop: 68,
      }}
    >
      {/* ── Left — bright, white, bold ───────────────────────────── */}
      <div style={{
        background: "var(--bg)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        padding: "clamp(40px,6vw,80px) clamp(24px,4vw,56px)",
        position: "relative",
        zIndex: 2,
      }}>

        {/* Eyebrow */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2, ease: EASE }}
          style={{
            display: "flex", alignItems: "center", gap: 10,
            marginBottom: "clamp(28px,4vw,48px)",
          }}
        >
          <span style={{ width: 28, height: 1, background: "var(--accent)", display: "block" }} />
          <span style={{
            fontFamily: "var(--font-space)", fontWeight: 600, fontSize: 9,
            letterSpacing: "0.32em", textTransform: "uppercase",
            color: "var(--fg-dim)",
          }}>
            Facade Cladding Specialists · Israel
          </span>
        </motion.div>

        {/* Main headline */}
        <h1 style={{
          fontFamily: "var(--font-space)", fontWeight: 700,
          lineHeight: 0.92, letterSpacing: "-0.04em",
          fontSize: "clamp(52px,7.5vw,114px)",
          color: "var(--fg)", margin: "0 0 clamp(24px,3.5vw,40px)",
        }}>
          <div><Word delay={0.35}>Precision</Word></div>
          <div><Word delay={0.48}>Metal</Word></div>
          <div>
            <Word delay={0.61}>
              <span style={{ color: "var(--fg-dimmer)" }}>Facades.</span>
            </Word>
          </div>
        </h1>

        {/* Description */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.9, ease: EASE }}
          style={{
            fontFamily: "var(--font-space)", fontWeight: 300,
            fontSize: "clamp(13px,1.2vw,16px)", color: "var(--fg-dim)",
            lineHeight: 1.8, maxWidth: 400,
            marginBottom: "clamp(32px,4vw,48px)",
          }}
        >
          15+ years delivering aluminum, steel, zinc &amp; copper
          facade systems — residential, commercial &amp; industrial
          across Israel.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 1.05, ease: EASE }}
          style={{ display: "flex", gap: 12, flexWrap: "wrap" }}
        >
          <a href="#contact" style={{
            display: "inline-flex", alignItems: "center",
            padding: "14px 32px",
            background: "var(--fg)", color: "var(--white)",
            fontFamily: "var(--font-space)", fontWeight: 600,
            fontSize: 10, letterSpacing: "0.22em", textTransform: "uppercase",
            textDecoration: "none",
            transition: "background 0.2s",
          }}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "var(--accent)")}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "var(--fg)")}
          >
            Get a Quote
          </a>
          <a href="#work" style={{
            display: "inline-flex", alignItems: "center",
            padding: "14px 32px",
            border: "1px solid var(--border)", background: "transparent",
            color: "var(--fg-dim)",
            fontFamily: "var(--font-space)", fontWeight: 500,
            fontSize: 10, letterSpacing: "0.22em", textTransform: "uppercase",
            textDecoration: "none",
            transition: "color 0.2s, border-color 0.2s",
          }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "var(--fg)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,17,0.3)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "var(--fg-dim)"; (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; }}
          >
            View Work
          </a>
        </motion.div>

        {/* Bottom stat strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 1.3 }}
          style={{
            display: "flex", gap: "clamp(20px,3vw,40px)",
            marginTop: "clamp(40px,5vw,64px)",
            paddingTop: "clamp(20px,2.5vw,28px)",
            borderTop: "1px solid var(--line)",
          }}
        >
          {[
            { n: "15+", l: "Years" },
            { n: "200+", l: "Projects" },
            { n: "50+", l: "Clients" },
          ].map(s => (
            <div key={s.l}>
              <div style={{
                fontFamily: "var(--font-space)", fontWeight: 700,
                fontSize: "clamp(20px,2.5vw,32px)", letterSpacing: "-0.02em",
                color: "var(--fg)", lineHeight: 1,
              }}>{s.n}</div>
              <div style={{
                fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 9,
                letterSpacing: "0.24em", textTransform: "uppercase",
                color: "var(--fg-dimmer)", marginTop: 5,
              }}>{s.l}</div>
            </div>
          ))}
        </motion.div>
      </div>

      {/* ── Right — video ───────────────────────────────────────────── */}
      <div style={{ position: "relative", overflow: "hidden" }}>
        <HeroVideo />
        {/* Thin left border / shadow that separates left from right */}
        <div style={{
          position: "absolute", top: 0, left: 0, bottom: 0, width: 1,
          background: "rgba(17,17,17,0.08)", zIndex: 2,
        }} />
      </div>
    </section>
  );
}
