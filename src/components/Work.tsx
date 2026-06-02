"use client";
import { useRef, useState } from "react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { CharReveal, WordReveal } from "./TextReveal";
import Image from "next/image";

const EASE = [0.16, 1, 0.3, 1] as const;

const PROJECTS = [
  {
    title: "Copper Panel Facade",
    cat: "Commercial",
    tags: ["Copper", "ACM", "Cladding"],
    desc: "Custom copper-finish ACM panel system with precision shadow-gap joints.",
    img: "/projects/proj-1.jpeg",
  },
  {
    title: "Netanya Stadium",
    cat: "Commercial",
    tags: ["Aluminum", "Large Scale"],
    desc: "Full exterior envelope of Netanya Stadium — aluminum & glass curtain wall.",
    img: "/projects/proj-2.jpeg",
  },
  {
    title: "Stadium Facade Detail",
    cat: "Commercial",
    tags: ["Aluminum", "ACM"],
    desc: "Orange & silver aluminum panel system wrapping the stadium upper tier.",
    img: "/projects/proj-3.jpeg",
  },
  {
    title: "Geometric Mesh Facade",
    cat: "Custom Metalwork",
    tags: ["Custom", "Aluminum", "Geometric"],
    desc: "Bespoke triangulated aluminum mesh facade system for educational campus.",
    img: "/projects/proj-4.jpeg",
  },
  {
    title: "Curved Corporate Tower",
    cat: "Commercial",
    tags: ["Curtain Wall", "Aluminum"],
    desc: "Curved aluminum panel rainscreen with integrated glass curtain wall bands.",
    img: "/projects/proj-5.jpeg",
  },
  {
    title: "Atrium 2 — Office Complex",
    cat: "Commercial",
    tags: ["ACM", "Louvres", "Glass"],
    desc: "Checkered ACM facade with vertical aluminum louvre screen — Petah Tikva.",
    img: "/projects/proj-6.jpeg",
  },
  {
    title: "Atrium Interior Louvres",
    cat: "Custom Metalwork",
    tags: ["Louvres", "Custom", "Interior"],
    desc: "Floor-to-ceiling aluminum louvre system lining the central atrium.",
    img: "/projects/proj-7.jpeg",
  },
  {
    title: "Residential High-Rise",
    cat: "Residential",
    tags: ["ACM", "Balcony", "Aluminum"],
    desc: "White ACM cladding and aluminum balcony fascias on 30-storey tower.",
    img: "/projects/proj-8.jpeg",
  },
  {
    title: "Glass Curtain Wall Lobby",
    cat: "Commercial",
    tags: ["Curtain Wall", "Glass", "Interior"],
    desc: "Full-height structural glass curtain wall with aluminum mullion system.",
    img: "/projects/proj-9.jpeg",
  },
];

const CATS = ["All", "Commercial", "Residential", "Custom Metalwork"];

function ProjectCard({ p, i }: { p: typeof PROJECTS[0]; i: number }) {
  const [hov, setHov] = useState(false);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20, scale: 0.96 }}
      transition={{ duration: 0.5, delay: i * 0.06, ease: EASE }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        position: "relative",
        aspectRatio: "4/5",
        overflow: "hidden",
        borderRadius: 6,
        cursor: "pointer",
        // Glow border on hover via box-shadow
        boxShadow: hov
          ? "0 0 0 2px #7B3FF2, 0 12px 48px rgba(123,63,242,0.35), 0 4px 16px rgba(0,0,0,0.3)"
          : "0 0 0 1px rgba(123,63,242,0.10), 0 2px 12px rgba(0,0,0,0.12)",
        transition: "box-shadow 0.4s ease",
      }}
    >
      {/* Image */}
      <motion.div
        animate={{ scale: hov ? 1.08 : 1 }}
        transition={{ duration: 0.7, ease: EASE }}
        style={{ position: "absolute", inset: 0 }}
      >
        <Image
          src={p.img}
          alt={p.title}
          fill
          sizes="(max-width:768px) 100vw, 33vw"
          style={{ objectFit: "cover" }}
        />
      </motion.div>

      {/* Base dark gradient — always present */}
      <div style={{
        position: "absolute", inset: 0,
        background: "linear-gradient(to top, rgba(5,3,14,0.82) 0%, rgba(5,3,14,0.15) 50%, transparent 100%)",
        zIndex: 1,
      }} />

      {/* Vibrant purple hover overlay */}
      <motion.div
        animate={{
          opacity: hov ? 1 : 0,
        }}
        transition={{ duration: 0.38 }}
        style={{
          position: "absolute", inset: 0, zIndex: 2,
          background: "linear-gradient(135deg, rgba(123,63,242,0.55) 0%, rgba(80,20,180,0.38) 50%, transparent 100%)",
          mixBlendMode: "multiply",
        }}
      />

      {/* Bright top-corner accent on hover */}
      <motion.div
        animate={{ opacity: hov ? 1 : 0, scale: hov ? 1 : 0.6 }}
        transition={{ duration: 0.45, ease: EASE }}
        style={{
          position: "absolute", top: -40, right: -40, zIndex: 2,
          width: 130, height: 130,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(180,130,255,0.55) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      {/* Tags — top left */}
      <div style={{
        position: "absolute", top: 14, left: 14,
        display: "flex", flexWrap: "wrap", gap: 5, zIndex: 4,
      }}>
        {p.tags.map(t => (
          <motion.span
            key={t}
            animate={{
              background: hov ? "rgba(123,63,242,0.75)" : "rgba(0,0,0,0.45)",
              borderColor: hov ? "rgba(180,130,255,0.6)" : "rgba(255,255,255,0.12)",
            }}
            transition={{ duration: 0.3 }}
            style={{
              fontFamily: "var(--font-space)", fontWeight: 600, fontSize: 8,
              letterSpacing: "0.22em", textTransform: "uppercase",
              padding: "4px 10px", color: "rgba(255,255,255,0.9)",
              border: "1px solid",
              backdropFilter: "blur(8px)",
              borderRadius: 3,
            }}
          >
            {t}
          </motion.span>
        ))}
      </div>

      {/* Project number */}
      <div style={{
        position: "absolute", top: 14, right: 14, zIndex: 4,
        fontFamily: "var(--font-space)", fontWeight: 700, fontSize: 11,
        color: "rgba(255,255,255,0.22)", letterSpacing: "0.05em",
      }}>
        {String(i + 1).padStart(2, "0")}
      </div>

      {/* Bottom info */}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "0 18px 18px", zIndex: 4 }}>
        {/* Title — always visible */}
        <div style={{
          fontFamily: "var(--font-space)", fontWeight: 700,
          fontSize: "clamp(13px, 1.4vw, 17px)", color: "var(--white)",
          letterSpacing: "-0.01em", marginBottom: 6, lineHeight: 1.2,
        }}>
          {p.title}
        </div>

        {/* Description — slides up on hover */}
        <motion.div
          animate={{ opacity: hov ? 1 : 0, y: hov ? 0 : 10, height: hov ? "auto" : 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          style={{ overflow: "hidden" }}
        >
          <div style={{
            fontFamily: "var(--font-space)", fontWeight: 300,
            fontSize: 12, color: "rgba(220,200,255,0.8)",
            lineHeight: 1.5,
          }}>
            {p.desc}
          </div>
        </motion.div>

        {/* View project arrow */}
        <motion.div
          animate={{ opacity: hov ? 1 : 0, x: hov ? 0 : -8 }}
          transition={{ duration: 0.3, delay: hov ? 0.08 : 0 }}
          style={{
            marginTop: 10,
            fontFamily: "var(--font-space)", fontWeight: 600,
            fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase",
            color: "#b48cff",
          }}
        >
          View Project →
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function Work() {
  const [cat, setCat] = useState("All");
  const sectionRef  = useRef(null);
  const footerRef   = useRef(null);
  const footerInView = useInView(footerRef, { once: true, margin: "-10%" });
  const inView = useInView(sectionRef, { once: true, margin: "-5%" });

  const filtered = cat === "All" ? PROJECTS : PROJECTS.filter(p => p.cat === cat);

  return (
    <section id="work" ref={sectionRef} style={{
      background: "var(--bg)",
      padding: "clamp(80px,12vw,160px) clamp(16px,3.5vw,52px)",
    }}>
      <div style={{ maxWidth: 1700, margin: "0 auto" }}>

        {/* Header */}
        <div style={{
          display: "flex", flexWrap: "wrap",
          alignItems: "flex-end", justifyContent: "space-between",
          gap: 32, marginBottom: "clamp(48px,6vw,80px)",
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
              <span style={{ width: 22, height: 1, background: "rgba(13,11,20,0.28)", display: "block" }} />
              <CharReveal text="OUR WORK" delay={0.1} style={{
                fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 10,
                letterSpacing: "0.38em", textTransform: "uppercase", color: "rgba(13,11,20,0.38)",
              }} />
            </div>
            <div style={{
              fontFamily: "var(--font-space)", fontWeight: 700,
              lineHeight: 0.9, letterSpacing: "-0.03em",
              fontSize: "clamp(52px,9vw,140px)",
            }}>
              <WordReveal text="Real" delay={0} stagger={0.1} fontSize="inherit" />
              <WordReveal text="Projects." delay={0.12} stagger={0.1} fontSize="inherit" />
            </div>
          </div>

          {/* Filter pills */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {CATS.map(c => (
              <button key={c} onClick={() => setCat(c)} style={{
                fontFamily: "var(--font-space)", fontWeight: 600, fontSize: 9,
                letterSpacing: "0.2em", textTransform: "uppercase",
                padding: "10px 20px", borderRadius: 100,
                background: cat === c ? "var(--fg)" : "transparent",
                color: cat === c ? "var(--white)" : "rgba(13,13,18,0.4)",
                border: `1px solid ${cat === c ? "var(--fg)" : "rgba(13,13,18,0.15)"}`,
                transition: "all 0.25s", cursor: "pointer",
              }}>
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Strict 3-col boxy grid */}
        <motion.div
          layout
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "clamp(8px,1vw,14px)",
          }}
        >
          <AnimatePresence mode="popLayout">
            {filtered.map((p, i) => (
              <ProjectCard key={p.title} p={p} i={i} />
            ))}
          </AnimatePresence>
        </motion.div>

        {/* Closing row */}
        <motion.div
          ref={footerRef}
          initial={{ opacity: 0, y: 20 }}
          animate={footerInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.3, ease: EASE }}
          style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            flexWrap: "wrap", gap: 20,
            marginTop: "clamp(32px,4vw,56px)",
            paddingTop: "clamp(24px,3vw,40px)",
            borderTop: "1px solid var(--line)",
          }}
        >
          <p style={{
            fontFamily: "var(--font-space)", fontWeight: 300, fontSize: 12,
            color: "rgba(13,13,18,0.32)", letterSpacing: "0.05em",
          }}>
            All photos are real projects completed by דרור לרר חיפוי ויעוץ
          </p>
          <a href="#contact" style={{
            fontFamily: "var(--font-space)", fontWeight: 600, fontSize: 10,
            letterSpacing: "0.2em", textTransform: "uppercase",
            color: "rgba(13,13,18,0.5)", textDecoration: "none",
            transition: "color 0.25s",
          }}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = "var(--fg)")}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = "rgba(13,13,18,0.5)")}
          >
            Start Your Project →
          </a>
        </motion.div>
      </div>
    </section>
  );
}
