"use client";
import { useRef, useState } from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";
import { WordReveal, ScrollLine, CharReveal } from "./TextReveal";

const EASE = [0.16, 1, 0.3, 1] as const;

const SERVICES = [
  {
    n: "01", title: "Aluminum Facade Cladding",
    detail: "Complete aluminum facade systems — composite ACM panels, solid extruded profiles, custom-engineered solutions. Lightweight, corrosion-resistant, any RAL colour or anodized finish.",
    tags: ["ACM Panels", "Solid Aluminum", "Anodized", "Custom Colours"],
  },
  {
    n: "02", title: "Metal Rainscreen Systems",
    detail: "Ventilated rainscreen systems create a breathing cavity — eliminating moisture ingress, reducing thermal bridging, extending building lifespan. Steel, stainless, zinc, copper and weathering steel.",
    tags: ["Steel", "Zinc", "Copper", "Stainless", "Corten"],
  },
  {
    n: "03", title: "Facade Renovation",
    detail: "Aging facades safely removed and replaced with modern metal cladding. We handle structural assessment, permits and installation — delivering a building that looks brand new.",
    tags: ["Asbestos Removal", "Structural Survey", "Permitting"],
  },
  {
    n: "04", title: "Design & Consulting",
    detail: "Material selection, technical detailing, thermal performance, Israeli building code compliance and cost estimation. We work alongside architects, engineers and developers.",
    tags: ["Material Selection", "Code Compliance", "Cost Planning", "Detailing"],
  },
  {
    n: "05", title: "Custom Metalwork",
    detail: "Bespoke fabricated elements — soffits, copings, entrance canopies, column cladding, decorative screens. Any gauge, any profile, any finish.",
    tags: ["CNC Fabrication", "Powder Coat", "Mirror Finish", "Perforated"],
  },
];

/* ── Word reveal ─────────────────────────────────────────────────────── */
function RevealWord({ children, delay = 0, dim = false }: {
  children: React.ReactNode; delay?: number; dim?: boolean;
}) {
  const ref    = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-10%" });
  return (
    <span ref={ref} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom" }}>
      <motion.span
        style={{ display: "inline-block", color: dim ? "rgba(13,13,18,0.22)" : "var(--fg)" }}
        initial={{ y: "110%", opacity: 0 }}
        animate={inView ? { y: "0%", opacity: 1 } : {}}
        transition={{ duration: 1, delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export default function Services() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="services" style={{
      background: "var(--bg2)",
      padding: "clamp(80px,12vw,160px) clamp(16px,3.5vw,52px)",
    }}>
      <div style={{ maxWidth: 1700, margin: "0 auto" }}>

        {/* ── Section header ─────────────────────────────────────────── */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 32, marginBottom: "clamp(48px,6vw,80px)" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
              <span style={{ width: 22, height: 1, background: "rgba(13,11,20,0.28)", display: "block" }} />
              <CharReveal text="WHAT WE DO" delay={0.1} style={{ fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 10, letterSpacing: "0.38em", textTransform: "uppercase", color: "rgba(13,11,20,0.38)" }} />
            </div>
            <div style={{ fontFamily: "var(--font-space)", fontWeight: 700, lineHeight: 0.9, letterSpacing: "-0.03em", fontSize: "clamp(52px,9vw,140px)" }}>
              <WordReveal text="Our" delay={0} stagger={0.1} fontSize="inherit" />
              <WordReveal text="Services" delay={0.12} stagger={0.1} fontSize="inherit" />
            </div>
          </div>

          {/* Lusion-style "don't chase trends" note */}
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10%" }}
            transition={{ duration: 0.8, ease: EASE }}
            style={{
              fontFamily: "var(--font-space)", fontWeight: 300, fontSize: 13,
              color: "rgba(13,13,18,0.4)", maxWidth: 240, lineHeight: 1.8,
            }}
          >
            Every project starts with a site visit and detailed specification — no guesswork, no shortcuts.
          </motion.p>
        </div>

        {/* ── Accordion list ─────────────────────────────────────────── */}
        <div style={{ borderTop: "1px solid var(--line)" }}>
          {SERVICES.map((s, i) => {
            const isOpen = open === i;
            return (
              <div key={s.n} style={{ borderBottom: "1px solid var(--line)" }}>
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  style={{
                    width: "100%", display: "flex", alignItems: "center",
                    gap: "clamp(16px,3vw,44px)",
                    padding: "clamp(20px,3vw,34px) 0",
                    background: "transparent",
                  }}
                >
                  <span style={{
                    fontFamily: "var(--font-space)", fontWeight: 700, fontSize: 10,
                    letterSpacing: "0.2em",
                    color: isOpen ? "rgba(13,13,18,0.55)" : "rgba(13,13,18,0.18)",
                    width: 28, flexShrink: 0, transition: "color 0.3s",
                  }}>
                    {s.n}
                  </span>
                  <span style={{
                    flex: 1, fontFamily: "var(--font-space)", fontWeight: 600,
                    fontSize: "clamp(18px,2.8vw,36px)", letterSpacing: "-0.015em", textAlign: "left",
                    color: isOpen ? "var(--fg)" : "rgba(13,13,18,0.5)", transition: "color 0.3s",
                  }}>
                    {s.title}
                  </span>
                  <motion.span
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={{ duration: 0.3 }}
                    style={{
                      width: 36, height: 36, borderRadius: "50%",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      border: `1px solid ${isOpen ? "rgba(13,13,18,0.35)" : "rgba(13,13,18,0.15)"}`,
                      color: isOpen ? "var(--fg)" : "rgba(13,13,18,0.3)",
                      fontSize: 20, flexShrink: 0,
                      transition: "border-color 0.3s, color 0.3s",
                    }}
                  >
                    +
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.44, ease: EASE }}
                      style={{ overflow: "hidden" }}
                    >
                      <div style={{
                        paddingLeft: "clamp(32px,5vw,72px)",
                        paddingBottom: "clamp(24px,4vw,48px)",
                        paddingRight: 16,
                      }}>
                        <p style={{
                          fontFamily: "var(--font-space)", fontWeight: 300,
                          fontSize: "clamp(14px,1.4vw,17px)",
                          color: "rgba(13,13,18,0.55)", lineHeight: 1.88,
                          maxWidth: 600, marginBottom: 22,
                        }}>
                          {s.detail}
                        </p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                          {s.tags.map(t => (
                            <span key={t} style={{
                              fontFamily: "var(--font-space)", fontWeight: 500, fontSize: 9,
                              letterSpacing: "0.18em", textTransform: "uppercase",
                              color: "rgba(13,13,18,0.45)", padding: "7px 14px",
                              border: "1px solid rgba(13,13,18,0.12)",
                            }}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* ── Lusion-style closing row ───────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10%" }}
          transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
          style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            flexWrap: "wrap", gap: 24, marginTop: "clamp(40px,5vw,72px)",
          }}
        >
          <p style={{
            fontFamily: "var(--font-space)", fontWeight: 300, fontSize: "clamp(13px,1.2vw,16px)",
            color: "rgba(13,13,18,0.38)", maxWidth: 380, lineHeight: 1.85,
          }}>
            We don&apos;t subcontract. Every project is delivered by our own
            trained crews — the same team from survey to sign-off.
          </p>
          <a href="#contact" style={{
            display: "inline-flex", alignItems: "center", gap: 10,
            padding: "14px 30px", borderRadius: 100,
            background: "var(--fg)", color: "var(--white)",
            fontFamily: "var(--font-space)", fontWeight: 600,
            fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase",
            textDecoration: "none",
          }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--blue)", display: "inline-block" }} />
            Start a Project
          </a>
        </motion.div>
      </div>
    </section>
  );
}
