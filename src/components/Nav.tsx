"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const EASE = [0.16, 1, 0.3, 1] as const;

const LINKS = [
  { label: "About",    href: "#about"    },
  { label: "Services", href: "#services" },
  { label: "Work",     href: "#work"     },
  { label: "Contact",  href: "#contact"  },
];

export default function Nav() {
  const [menuOpen,     setMenuOpen]     = useState(false);
  const [showTagline,  setShowTagline]  = useState(true);

  return (
    <>
      {/* ── Header bar ─────────────────────────────────────────────── */}
      <motion.header
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0,   opacity: 1 }}
        transition={{ duration: 1, ease: EASE }}
        style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 500,
          height: 70,
          display: "flex", alignItems: "center",
          padding: "0 clamp(20px,4vw,56px)",
          background: "rgba(234,234,242,0.9)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid var(--line)",
        }}
      >
        {/* Logo */}
        <a href="#hero" style={{ textDecoration: "none", flexShrink: 0 }}>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            <div style={{
              fontFamily: "var(--font-heebo)", fontWeight: 800,
              fontSize: 17, color: "var(--fg)", letterSpacing: "-0.01em",
            }} dir="rtl">
              דרור לרר
            </div>
          </motion.div>
        </a>

        {/* Centre tagline — collapses with the − button */}
        <div style={{ flex: 1, padding: "0 clamp(20px,4vw,60px)", overflow: "hidden" }}>
          <AnimatePresence>
            {showTagline && (
              <motion.p
                key="tagline"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.35, ease: EASE }}
                style={{
                  fontFamily: "var(--font-space)", fontWeight: 300,
                  fontSize: "clamp(11px,1.1vw,14px)",
                  color: "rgba(13,13,18,0.52)",
                  lineHeight: 1.55, maxWidth: 520,
                  margin: 0,
                }}
              >
                We engineer precision aluminum &amp; metal facade systems —
                residential, commercial &amp; industrial across Israel.
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Right controls */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>

          {/* − / + collapse toggle */}
          <motion.button
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
            onClick={() => setShowTagline(v => !v)}
            style={{
              width: 36, height: 36, borderRadius: "50%",
              border: "1px solid rgba(13,13,18,0.15)",
              background: "transparent",
              color: "rgba(13,13,18,0.5)", fontSize: 18, lineHeight: 1,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            {showTagline ? "−" : "+"}
          </motion.button>

          {/* CTA pill */}
          <motion.a
            href="#contact"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            style={{
              display: "inline-flex", alignItems: "center", gap: 8,
              padding: "10px 22px", borderRadius: 100,
              background: "var(--fg)", color: "var(--white)",
              fontFamily: "var(--font-space)", fontWeight: 600,
              fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase",
              textDecoration: "none",
            }}
          >
            Get a Quote
            <span style={{
              width: 7, height: 7, borderRadius: "50%",
              background: "var(--blue)", display: "inline-block", flexShrink: 0,
            }} />
          </motion.a>

          {/* Menu pill */}
          <motion.button
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
            onClick={() => setMenuOpen(true)}
            style={{
              display: "inline-flex", alignItems: "center", gap: 8,
              padding: "10px 22px", borderRadius: 100,
              border: "1px solid rgba(13,13,18,0.16)",
              background: "transparent",
              color: "rgba(13,13,18,0.55)",
              fontFamily: "var(--font-space)", fontWeight: 500,
              fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase",
            }}
          >
            Menu
            <span style={{ letterSpacing: 2, fontSize: 11 }}>···</span>
          </motion.button>
        </div>
      </motion.header>

      {/* ── Full-screen menu overlay ────────────────────────────────── */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.38, ease: EASE }}
            style={{
              position: "fixed", inset: 0, zIndex: 600,
              background: "var(--fg)",
              display: "flex", flexDirection: "column",
              padding: "clamp(20px,3vw,48px) clamp(20px,4vw,56px)",
            }}
          >
            {/* Top row */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "clamp(32px,6vh,64px)" }}>
              <div style={{
                fontFamily: "var(--font-heebo)", fontWeight: 800,
                fontSize: 17, color: "var(--white)",
              }} dir="rtl">
                דרור לרר
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 8,
                  padding: "10px 22px", borderRadius: 100,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: "transparent",
                  color: "rgba(255,255,255,0.55)",
                  fontFamily: "var(--font-space)", fontWeight: 500,
                  fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase",
                }}
              >
                Close ×
              </button>
            </div>

            {/* Giant nav links */}
            <nav style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              {LINKS.map((l, i) => (
                <motion.a
                  key={l.href} href={l.href}
                  onClick={() => setMenuOpen(false)}
                  initial={{ opacity: 0, y: 50 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 + 0.1, ease: EASE, duration: 0.65 }}
                  style={{
                    display: "block",
                    fontFamily: "var(--font-space)", fontWeight: 700,
                    fontSize: "clamp(52px,10vw,130px)",
                    letterSpacing: "-0.03em", lineHeight: 0.9,
                    color: "var(--white)", textDecoration: "none",
                    padding: "clamp(10px,1.5vh,20px) 0",
                    borderBottom: "1px solid rgba(255,255,255,0.07)",
                    transition: "color 0.25s",
                  }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = "var(--blue)")}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = "var(--white)")}
                >
                  {l.label}
                </motion.a>
              ))}
            </nav>

            {/* Menu footer */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: "clamp(20px,4vh,40px)" }}>
              <p style={{ fontFamily: "var(--font-space)", fontSize: 10, color: "rgba(255,255,255,0.28)", letterSpacing: "0.22em", textTransform: "uppercase" }}>
                Cladding &amp; Consulting
              </p>
              <a href="#contact" onClick={() => setMenuOpen(false)} style={{
                fontFamily: "var(--font-space)", fontWeight: 600, fontSize: 10,
                letterSpacing: "0.18em", textTransform: "uppercase",
                color: "var(--blue)", textDecoration: "none",
              }}>
                Get a Free Quote →
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
