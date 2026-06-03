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
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      {/* ── Header ─────────────────────────────────────────────────── */}
      <motion.header
        initial={{ y: -70, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
        style={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 500,
          height: 68,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 clamp(20px,4vw,56px)",
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(18px)",
          borderBottom: "1px solid var(--line)",
        }}
      >
        {/* Logo */}
        <a href="#hero" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            fontFamily: "var(--font-heebo)", fontWeight: 800,
            fontSize: 16, color: "var(--fg)", letterSpacing: "-0.01em",
          }} dir="rtl">
            דרור לרר
          </div>
          <span style={{
            width: 1, height: 18, background: "var(--line)", display: "block",
          }} />
          <span style={{
            fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 10,
            letterSpacing: "0.22em", textTransform: "uppercase", color: "var(--fg-dim)",
          }}>
            Cladding &amp; Consulting
          </span>
        </a>

        {/* Centre nav links — desktop */}
        <nav style={{ display: "flex", gap: "clamp(20px,3vw,40px)" }}>
          {LINKS.map(l => (
            <a key={l.href} href={l.href} style={{
              fontFamily: "var(--font-space)", fontWeight: 500, fontSize: 11,
              letterSpacing: "0.18em", textTransform: "uppercase",
              color: "var(--fg-dim)", textDecoration: "none",
              transition: "color 0.2s",
            }}
              onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = "var(--fg)")}
              onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = "var(--fg-dim)")}
            >
              {l.label}
            </a>
          ))}
        </nav>

        {/* Right — CTA + menu */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <a href="#contact" style={{
            display: "inline-flex", alignItems: "center",
            padding: "9px 22px",
            background: "var(--fg)", color: "var(--white)",
            fontFamily: "var(--font-space)", fontWeight: 600,
            fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
            textDecoration: "none",
            transition: "background 0.2s",
          }}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "var(--accent)")}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "var(--fg)")}
          >
            Get a Quote
          </a>
          <button onClick={() => setMenuOpen(true)} style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            padding: "9px 18px",
            border: "1px solid var(--border)", background: "transparent",
            color: "var(--fg-dim)",
            fontFamily: "var(--font-space)", fontWeight: 500,
            fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
            transition: "color 0.2s, border-color 0.2s",
          }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "var(--fg)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,17,0.3)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "var(--fg-dim)"; (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; }}
          >
            Menu
          </button>
        </div>
      </motion.header>

      {/* ── Full-screen menu overlay ────────────────────────────────── */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            style={{
              position: "fixed", inset: 0, zIndex: 600,
              background: "var(--bg-dark)",
              display: "flex", flexDirection: "column",
              padding: "0 clamp(20px,4vw,56px)",
            }}
          >
            {/* Top row */}
            <div style={{
              height: 68,
              display: "flex", alignItems: "center", justifyContent: "space-between",
              borderBottom: "1px solid rgba(255,255,255,0.07)",
            }}>
              <div style={{
                fontFamily: "var(--font-heebo)", fontWeight: 800,
                fontSize: 16, color: "var(--white)",
              }} dir="rtl">
                דרור לרר
              </div>
              <button onClick={() => setMenuOpen(false)} style={{
                padding: "9px 18px",
                border: "1px solid rgba(255,255,255,0.15)",
                background: "transparent",
                color: "rgba(255,255,255,0.5)",
                fontFamily: "var(--font-space)", fontWeight: 500,
                fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
              }}>
                Close
              </button>
            </div>

            {/* Giant nav links */}
            <nav style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              {LINKS.map((l, i) => (
                <motion.a
                  key={l.href} href={l.href}
                  onClick={() => setMenuOpen(false)}
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 + 0.05, ease: EASE, duration: 0.55 }}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    fontFamily: "var(--font-space)", fontWeight: 700,
                    fontSize: "clamp(44px,9vw,120px)",
                    letterSpacing: "-0.03em", lineHeight: 1,
                    color: "var(--white)", textDecoration: "none",
                    padding: "clamp(12px,2vh,22px) 0",
                    borderBottom: "1px solid rgba(255,255,255,0.07)",
                    transition: "color 0.2s",
                  }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = "var(--accent)")}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = "var(--white)")}
                >
                  {l.label}
                  <span style={{ fontSize: "0.35em", fontWeight: 400, color: "rgba(255,255,255,0.25)", letterSpacing: "0.2em" }}>0{i + 1}</span>
                </motion.a>
              ))}
            </nav>

            {/* Bottom */}
            <div style={{
              padding: "clamp(16px,2.5vh,28px) 0",
              borderTop: "1px solid rgba(255,255,255,0.07)",
              display: "flex", justifyContent: "space-between", alignItems: "center",
            }}>
              <span style={{
                fontFamily: "var(--font-space)", fontSize: 10,
                color: "rgba(255,255,255,0.25)", letterSpacing: "0.24em", textTransform: "uppercase",
              }}>
                Israel · Nationwide
              </span>
              <a href="#contact" onClick={() => setMenuOpen(false)} style={{
                fontFamily: "var(--font-space)", fontWeight: 600, fontSize: 10,
                letterSpacing: "0.2em", textTransform: "uppercase",
                color: "var(--accent)", textDecoration: "none",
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
