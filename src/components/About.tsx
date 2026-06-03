"use client";
import { useRef, useEffect, useState } from "react";
import { motion, useInView } from "framer-motion";
import ReelModal from "./ReelModal";

const EASE = [0.16, 1, 0.3, 1] as const;

function FadeUp({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-8%" });
  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.65, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function Counter({ end, suffix = "" }: { end: number; suffix?: string }) {
  const [n, setN] = useState(0);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView) return;
    let v = 0;
    const id = setInterval(() => {
      v = Math.min(v + end / 60, end);
      setN(Math.round(v));
      if (v >= end) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [inView, end]);
  return <span ref={ref}>{n}{suffix}</span>;
}

const STATS = [
  { n: 15,  s: "+", label: "Years of Experience" },
  { n: 200, s: "+", label: "Projects Completed"  },
  { n: 50,  s: "+", label: "Happy Clients"        },
  { n: 100, s: "%", label: "Quality Guaranteed"   },
];

export default function About() {
  const [reelOpen, setReelOpen] = useState(false);

  return (
    <section id="about" style={{
      background: "var(--bg)",
      padding: "clamp(80px,10vw,140px) clamp(24px,4vw,56px)",
      overflow: "hidden",
    }}>
      <div style={{ maxWidth: 1400, margin: "0 auto" }}>

        {/* ── Two-column ─────────────────────────────────────────────── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "clamp(40px,6vw,100px)",
          alignItems: "end",
          marginBottom: "clamp(60px,8vw,100px)",
        }}>

          {/* LEFT */}
          <div>
            <FadeUp delay={0}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
                <span style={{ width: 24, height: 1, background: "var(--accent)", display: "block" }} />
                <span style={{
                  fontFamily: "var(--font-space)", fontWeight: 600, fontSize: 9,
                  letterSpacing: "0.32em", textTransform: "uppercase", color: "var(--fg-dim)",
                }}>Who We Are</span>
              </div>
            </FadeUp>

            <FadeUp delay={0.1}>
              <p style={{
                fontFamily: "var(--font-space)", fontWeight: 300,
                fontSize: "clamp(15px,1.5vw,19px)",
                color: "var(--fg-dim)", lineHeight: 1.85,
                margin: "0 0 18px",
              }}>
                We combine 15+ years of engineering know-how with hands-on
                installation expertise — delivering aluminum rainscreens, steel
                cladding and bespoke metal systems that define Israel&apos;s
                residential and commercial skyline.
              </p>
            </FadeUp>

            <FadeUp delay={0.18}>
              <p style={{
                fontFamily: "var(--font-space)", fontWeight: 300,
                fontSize: "clamp(13px,1.2vw,15px)",
                color: "var(--fg-dimmer)", lineHeight: 1.9, marginBottom: 40,
              }}>
                Working directly with architects, developers and building owners —
                from material selection through to final sign-off.
              </p>
            </FadeUp>

            <FadeUp delay={0.26}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <a href="#services" style={{
                  display: "inline-flex", alignItems: "center",
                  padding: "13px 28px",
                  background: "var(--fg)", color: "var(--white)",
                  fontFamily: "var(--font-space)", fontWeight: 600,
                  fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
                  textDecoration: "none",
                  transition: "background 0.2s",
                }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "var(--accent)")}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "var(--fg)")}
                >
                  Our Services
                </a>
                <button onClick={() => setReelOpen(true)} style={{
                  display: "inline-flex", alignItems: "center", gap: 10,
                  padding: "13px 28px",
                  border: "1px solid var(--border)", background: "transparent",
                  color: "var(--fg-dim)",
                  fontFamily: "var(--font-space)", fontWeight: 600,
                  fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
                  cursor: "pointer",
                  transition: "color 0.2s, border-color 0.2s",
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "var(--fg)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,17,0.3)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "var(--fg-dim)"; (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"; }}
                >
                  <span style={{
                    width: 26, height: 26,
                    background: "var(--fg)", color: "var(--white)",
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    fontSize: 9, paddingLeft: 1, flexShrink: 0,
                  }}>&#9654;</span>
                  Play Reel
                </button>
              </div>
            </FadeUp>
          </div>

          {/* RIGHT — headline */}
          <FadeUp delay={0.08}>
            <div style={{
              fontFamily: "var(--font-space)", fontWeight: 700,
              lineHeight: 0.9, letterSpacing: "-0.04em",
              fontSize: "clamp(52px,8vw,130px)",
              textAlign: "right",
            }}>
              <div>Built on</div>
              <div>Precision</div>
              <div style={{ color: "var(--fg-dimmer)" }}>&amp; Craft.</div>
            </div>
          </FadeUp>
        </div>

        {/* ── Stats strip ───────────────────────────────────────────── */}
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(4,1fr)",
          borderTop: "1px solid var(--line)",
        }}>
          {STATS.map((s, i) => (
            <FadeUp key={s.label} delay={i * 0.08}>
              <div style={{
                padding: "clamp(28px,4vw,48px) clamp(12px,2vw,24px)",
                borderRight: i < 3 ? "1px solid var(--line)" : "none",
              }}>
                <div style={{
                  fontFamily: "var(--font-space)", fontWeight: 700,
                  lineHeight: 1, fontSize: "clamp(40px,5.5vw,72px)",
                  color: "var(--fg)", marginBottom: 10, letterSpacing: "-0.03em",
                }}>
                  <Counter end={s.n} suffix={s.s} />
                </div>
                <div style={{
                  fontFamily: "var(--font-space)", fontWeight: 500, fontSize: 9,
                  letterSpacing: "0.24em", textTransform: "uppercase",
                  color: "var(--fg-dimmer)",
                }}>
                  {s.label}
                </div>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>

      <ReelModal open={reelOpen} onClose={() => setReelOpen(false)} />
    </section>
  );
}
