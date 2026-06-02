"use client";
import { useRef, useEffect, useState } from "react";
import { motion, useInView } from "framer-motion";
import ReelModal from "./ReelModal";
import { ScrollLine, CharReveal } from "./TextReveal";

const EASE = [0.16, 1, 0.3, 1] as const;

function SlideLine({ children, delay = 0, from = "bottom" }: {
  children: React.ReactNode; delay?: number; from?: "bottom" | "left" | "right";
}) {
  const ref    = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-8%" });
  const initial =
    from === "left"  ? { x: -50, opacity: 0 } :
    from === "right" ? { x:  50, opacity: 0 } :
                       { y:  36, opacity: 0 };
  return (
    <motion.div ref={ref}
      initial={initial}
      animate={inView ? { x: 0, y: 0, opacity: 1 } : {}}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function Counter({ end, suffix = "" }: { end: number; suffix?: string }) {
  const [n, setN] = useState(0);
  const ref       = useRef(null);
  const inView    = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView) return;
    let v = 0;
    const id = setInterval(() => {
      v = Math.min(v + end / 80, end);
      setN(Math.round(v));
      if (v >= end) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [inView, end]);
  return <span ref={ref}>{n}{suffix}</span>;
}

/* ── Headline — per-word rotateX flip ─────────────────────────────────── */
const LINES = [
  { words: ["Built", "on"], dim: false },
  { words: ["Precision"],   dim: false },
  { words: ["& Craft."],    dim: true  },
];

function HeadlineReveal() {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: false, margin: "-5%" });
  let wordIndex = 0;
  return (
    <div ref={ref} style={{
      fontFamily: "var(--font-space)", fontWeight: 700,
      lineHeight: 0.9, letterSpacing: "-0.03em",
      fontSize: "clamp(52px,9vw,148px)",
      perspective: "1000px",
      textAlign: "right",
    }}>
      {LINES.map((line, li) => (
        <div key={li} style={{ display: "block", overflow: "hidden" }}>
          {line.words.map((word, wi) => {
            const idx = wordIndex++;
            return (
              <span key={wi} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", marginRight: "0.20em" }}>
                <motion.span
                  style={{
                    display: "inline-block",
                    color: line.dim ? "rgba(13,11,20,0.2)" : "var(--fg)",
                    transformOrigin: "bottom left",
                  }}
                  initial={{ y: "105%", rotateX: 55, opacity: 0, scale: 0.9 }}
                  animate={inView
                    ? { y: "0%", rotateX: 0, opacity: 1, scale: 1 }
                    : { y: "105%", rotateX: 55, opacity: 0, scale: 0.9 }
                  }
                  transition={{ duration: 0.9, delay: idx * 0.13, ease: EASE }}
                >
                  {word}
                </motion.span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

const STATS = [
  { n: 15,  s: "+", label: "Years of\nExperience" },
  { n: 200, s: "+", label: "Projects\nCompleted"  },
  { n: 50,  s: "+", label: "Happy\nClients"       },
  { n: 100, s: "%", label: "Quality\nGuaranteed"  },
];

export default function About() {
  const [reelOpen, setReelOpen] = useState(false);

  return (
    <section id="about" style={{
      background: "var(--bg)",
      padding: "clamp(80px,12vw,160px) clamp(16px,3.5vw,52px)",
      overflow: "hidden",
    }}>
      <div style={{ maxWidth: 1700, margin: "0 auto" }}>

        {/* ── Two-column: description LEFT, headline RIGHT ───────────── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "clamp(32px,5vw,80px)",
          alignItems: "end",
          marginBottom: "clamp(64px,10vw,130px)",
        }}>

          {/* LEFT — eyebrow + body copy + CTAs */}
          <div>
            <ScrollLine delay={0} from="left">
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
                <span style={{ width: 22, height: 1, background: "rgba(13,11,20,0.28)", display: "block" }} />
                <CharReveal text="WHO WE ARE" delay={0.1} style={{
                  fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 10,
                  letterSpacing: "0.38em", textTransform: "uppercase", color: "rgba(13,11,20,0.38)",
                }} />
              </div>
            </ScrollLine>

            <SlideLine delay={0.1} from="left">
              <p style={{
                fontFamily: "var(--font-space)", fontWeight: 300,
                fontSize: "clamp(15px,1.5vw,20px)",
                color: "rgba(13,11,20,0.65)", lineHeight: 1.85, margin: "0 0 20px",
              }}>
                We combine 15+ years of engineering know-how with hands-on installation
                expertise — delivering aluminum rainscreens, steel cladding and bespoke
                metal systems that define Israel&apos;s residential and commercial skyline.
              </p>
            </SlideLine>

            <SlideLine delay={0.18} from="left">
              <p style={{
                fontFamily: "var(--font-space)", fontWeight: 300,
                fontSize: "clamp(13px,1.2vw,16px)",
                color: "rgba(13,11,20,0.38)", lineHeight: 1.9, marginBottom: 40,
              }}>
                Working directly with architects, developers and building owners —
                from material selection through to final sign-off.
              </p>
            </SlideLine>

            <SlideLine delay={0.28} from="left">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <a href="#services" style={{
                  display: "inline-flex", alignItems: "center", gap: 10,
                  padding: "14px 30px", borderRadius: 100,
                  border: "1px solid rgba(13,11,20,0.2)", background: "transparent",
                  fontFamily: "var(--font-space)", fontWeight: 600,
                  fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
                  color: "var(--fg)", textDecoration: "none", transition: "background 0.3s, color 0.3s",
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--fg)"; (e.currentTarget as HTMLElement).style.color = "var(--white)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--fg)"; }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--fg)", display: "inline-block" }} />
                  Our Services
                </a>
                <button onClick={() => setReelOpen(true)} style={{
                  display: "inline-flex", alignItems: "center", gap: 12,
                  padding: "14px 30px", borderRadius: 100,
                  border: "1px solid rgba(13,11,20,0.2)", background: "transparent",
                  fontFamily: "var(--font-space)", fontWeight: 600,
                  fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
                  color: "var(--fg)", cursor: "pointer", transition: "background 0.3s, color 0.3s",
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--fg)"; (e.currentTarget as HTMLElement).style.color = "var(--white)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--fg)"; }}
                >
                  <span style={{
                    width: 28, height: 28, borderRadius: "50%",
                    background: "var(--fg)", color: "var(--white)",
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    fontSize: 10, paddingLeft: 2, flexShrink: 0,
                  }}>▶</span>
                  Play Reel
                </button>
              </div>
            </SlideLine>
          </div>

          {/* RIGHT — big headline */}
          <SlideLine delay={0} from="right">
            <HeadlineReveal />
          </SlideLine>
        </div>

        {/* ── Stats strip ───────────────────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", borderTop: "1px solid var(--line)" }}>
          {STATS.map((s, i) => (
            <SlideLine key={s.label} delay={i * 0.1} from="bottom">
              <div style={{
                padding: "clamp(28px,4vw,52px) clamp(12px,2vw,28px)",
                borderRight: i < 3 ? "1px solid var(--line)" : "none",
              }}>
                <div style={{
                  fontFamily: "var(--font-space)", fontWeight: 700,
                  lineHeight: 1, fontSize: "clamp(44px,6vw,80px)",
                  color: "var(--fg)", marginBottom: 12,
                }}>
                  <Counter end={s.n} suffix={s.s} />
                </div>
                <div style={{
                  fontFamily: "var(--font-space)", fontWeight: 400,
                  fontSize: "clamp(9px,0.85vw,11px)", letterSpacing: "0.16em",
                  textTransform: "uppercase", color: "rgba(13,11,20,0.38)",
                  lineHeight: 1.7, whiteSpace: "pre-line",
                }}>
                  {s.label}
                </div>
              </div>
            </SlideLine>
          ))}
        </div>
      </div>

      <ReelModal open={reelOpen} onClose={() => setReelOpen(false)} />
    </section>
  );
}
