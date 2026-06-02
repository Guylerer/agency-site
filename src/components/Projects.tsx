"use client";

import { motion, useInView } from "framer-motion";
import { useRef, useState } from "react";

const projects = [
  {
    title: "מגדל משרדים — תל אביב",
    category: "מסחרי",
    desc: "חיפוי חזית מלא באלומיניום קומפוזיט, 18 קומות",
    color: "from-zinc-800 to-zinc-900",
    accent: "#b8942e",
  },
  {
    title: "בניין מגורים — הרצליה",
    category: "מגורים",
    desc: "חיפוי אלומיניום בגוון אפור פחם, 8 קומות",
    color: "from-slate-700 to-slate-900",
    accent: "#c0c0c0",
  },
  {
    title: "מרכז קניות — רעננה",
    category: "מסחרי",
    desc: "חיפוי נירוסטה ואלומיניום מראה לחזית ראשית",
    color: "from-neutral-700 to-neutral-900",
    accent: "#b8942e",
  },
  {
    title: "בית פרטי — כפר שמריהו",
    category: "פרטי",
    desc: "חיפוי וילון מאלומיניום עם גימורים מיוחדים",
    color: "from-stone-700 to-stone-900",
    accent: "#c0c0c0",
  },
  {
    title: "בניין תעשייה — פתח תקווה",
    category: "תעשייתי",
    desc: "שיפוץ חזית קיימת, החלפת אסבסט לחיפוי מתכת",
    color: "from-zinc-700 to-zinc-900",
    accent: "#b8942e",
  },
  {
    title: "מלון בוטיק — ירושלים",
    category: "מסחרי",
    desc: "חיפוי אבן מלאכותית וחיפוי אלומיניום משולב",
    color: "from-amber-900 to-stone-900",
    accent: "#d4a93a",
  },
];

const categories = ["הכל", "מסחרי", "מגורים", "פרטי", "תעשייתי"];

export default function Projects() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const [active, setActive] = useState("הכל");

  const filtered =
    active === "הכל"
      ? projects
      : projects.filter((p) => p.category === active);

  return (
    <section
      id="projects"
      ref={ref}
      className="py-28 px-6"
      style={{ background: "var(--surface)" }}
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-3 mb-4"
          >
            <span className="h-px w-8" style={{ background: "var(--gold)" }} />
            <span
              className="text-xs font-medium tracking-[0.25em] uppercase"
              style={{ color: "var(--gold)" }}
            >
              העבודות שלנו
            </span>
            <span className="h-px w-8" style={{ background: "var(--gold)" }} />
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="text-3xl md:text-5xl font-bold mb-10"
            style={{ color: "var(--silver-light)" }}
          >
            פרויקטים נבחרים
          </motion.h2>

          {/* Filter tabs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex flex-wrap justify-center gap-2"
          >
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActive(cat)}
                className="px-4 py-1.5 text-sm rounded transition-all duration-300"
                style={{
                  background:
                    active === cat ? "var(--gold)" : "var(--surface2)",
                  color: active === cat ? "#000" : "var(--text-muted)",
                  border: `1px solid ${active === cat ? "var(--gold)" : "var(--border)"}`,
                  fontWeight: active === cat ? "600" : "400",
                }}
              >
                {cat}
              </button>
            ))}
          </motion.div>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((project, i) => (
            <motion.div
              key={project.title}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.5, delay: i * 0.07 }}
              whileHover={{ y: -4 }}
              className="group relative overflow-hidden rounded cursor-default"
              style={{ border: "1px solid var(--border)" }}
            >
              {/* Placeholder visual */}
              <div
                className={`bg-gradient-to-br ${project.color} h-52 relative overflow-hidden`}
              >
                {/* Animated panel pattern */}
                <div className="absolute inset-0 grid grid-cols-4 grid-rows-3 gap-px opacity-30">
                  {[...Array(12)].map((_, j) => (
                    <div
                      key={j}
                      className="transition-all duration-500 group-hover:opacity-60"
                      style={{
                        background: `linear-gradient(135deg, rgba(255,255,255,${0.03 + (j % 3) * 0.02}) 0%, transparent 100%)`,
                      }}
                    />
                  ))}
                </div>

                {/* Category badge */}
                <div
                  className="absolute top-4 right-4 px-2.5 py-1 text-xs font-semibold rounded"
                  style={{
                    background: "rgba(0,0,0,0.6)",
                    color: project.accent,
                    border: `1px solid ${project.accent}40`,
                    backdropFilter: "blur(8px)",
                  }}
                >
                  {project.category}
                </div>

                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                  <span
                    className="text-sm font-medium px-4 py-2 rounded border"
                    style={{
                      color: "var(--silver-light)",
                      borderColor: "rgba(255,255,255,0.2)",
                      background: "rgba(0,0,0,0.5)",
                    }}
                  >
                    פרטי הפרויקט
                  </span>
                </div>
              </div>

              {/* Info */}
              <div className="p-5" style={{ background: "var(--surface2)" }}>
                <h3
                  className="font-semibold mb-1"
                  style={{ color: "var(--silver-light)" }}
                >
                  {project.title}
                </h3>
                <p
                  className="text-sm"
                  style={{ color: "var(--text-muted)" }}
                >
                  {project.desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
