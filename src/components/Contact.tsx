"use client";
import { useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { WordReveal, CharReveal } from "./TextReveal";

const EASE = [0.16, 1, 0.3, 1] as const;

const INFO = [
  {
    label: "Phone",
    value: "054-660-3607",
    sub: "Available Sun – Thu, 08:00 – 18:00",
    href: "tel:+972546603607",
  },
  {
    label: "Email",
    value: "dror@tamlerer.com",
    sub: "We respond within one business day",
    href: "mailto:dror@tamlerer.com",
  },
  {
    label: "WhatsApp",
    value: "Send a Message",
    sub: "Fastest way to reach us",
    href: "https://wa.me/972546603607",
  },
  {
    label: "Service Area",
    value: "Israel",
    sub: "Nationwide — residential & commercial",
    href: null,
  },
];

function InfoCard({ item, index }: { item: typeof INFO[0]; index: number }) {
  const ref    = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-8%" });
  const [hov, setHov] = useState(false);

  const inner = (
    <motion.div
      ref={ref}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, delay: index * 0.1, ease: EASE }}
      style={{
        padding: "clamp(24px,3vw,36px) clamp(20px,2.5vw,32px)",
        border: `1px solid ${hov ? "rgba(123,63,242,0.35)" : "rgba(13,11,20,0.10)"}`,
        borderRadius: 6,
        background: hov ? "rgba(123,63,242,0.03)" : "transparent",
        transition: "border-color 0.35s, background 0.35s",
        cursor: item.href ? "pointer" : "default",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 28,
        minHeight: 148,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Accent top-left corner line on hover */}
      <motion.div
        animate={{ scaleX: hov ? 1 : 0 }}
        transition={{ duration: 0.4, ease: EASE }}
        style={{
          position: "absolute", top: 0, left: 0,
          width: "40%", height: 1,
          background: "var(--blue)",
          transformOrigin: "left",
        }}
      />

      {/* Label */}
      <span style={{
        fontFamily: "var(--font-space)", fontWeight: 400,
        fontSize: 9, letterSpacing: "0.34em", textTransform: "uppercase",
        color: "rgba(13,11,20,0.35)",
      }}>
        {item.label}
      </span>

      {/* Bottom block */}
      <div>
        <div style={{
          fontFamily: "var(--font-space)", fontWeight: 600,
          fontSize: "clamp(14px,1.4vw,18px)", color: "var(--fg)",
          letterSpacing: "-0.01em", marginBottom: 8,
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          {item.value}
          {item.href && (
            <motion.span
              animate={{ x: hov ? 4 : 0, opacity: hov ? 1 : 0.4 }}
              transition={{ duration: 0.3 }}
              style={{ fontSize: 16, color: "var(--blue)" }}
            >
              →
            </motion.span>
          )}
        </div>
        <div style={{
          fontFamily: "var(--font-space)", fontWeight: 300,
          fontSize: 11, color: "rgba(13,11,20,0.38)", letterSpacing: "0.02em",
        }}>
          {item.sub}
        </div>
      </div>
    </motion.div>
  );

  return item.href ? (
    <a href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined}
      rel="noopener noreferrer" style={{ textDecoration: "none", display: "block" }}>
      {inner}
    </a>
  ) : inner;
}

export default function Contact() {
  const [form, setForm]       = useState({ name: "", phone: "", email: "", type: "", message: "" });
  const [focused, setFocused] = useState<string | null>(null);
  const [sent, setSent]       = useState(false);
  const formRef = useRef(null);
  const formInView = useInView(formRef, { once: true, margin: "-8%" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    setForm({ name: "", phone: "", email: "", type: "", message: "" });
    setTimeout(() => setSent(false), 5000);
  };

  const fieldStyle = (k: string): React.CSSProperties => ({
    width: "100%",
    padding: "15px 0",
    fontSize: 13,
    background: "transparent",
    border: "none",
    borderBottom: `1px solid ${focused === k ? "var(--fg)" : "rgba(13,11,20,0.15)"}`,
    color: "var(--fg)",
    outline: "none",
    fontFamily: "var(--font-space)",
    fontWeight: 300,
    letterSpacing: "0.01em",
    transition: "border-color 0.3s",
    borderRadius: 0,
  });

  return (
    <section id="contact" style={{
      background: "var(--bg2)",
      padding: "clamp(80px,12vw,160px) clamp(16px,3.5vw,52px)",
    }}>
      <div style={{ maxWidth: 1700, margin: "0 auto" }}>

        {/* Eyebrow */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <span style={{ width: 22, height: 1, background: "rgba(13,11,20,0.28)", display: "block" }} />
          <CharReveal text="GET IN TOUCH" delay={0.1} style={{
            fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 10,
            letterSpacing: "0.38em", textTransform: "uppercase", color: "rgba(13,11,20,0.38)",
          }} />
        </div>

        {/* Giant headline */}
        <div style={{
          fontFamily: "var(--font-space)", fontWeight: 700,
          lineHeight: 0.9, letterSpacing: "-0.03em",
          fontSize: "clamp(52px,10vw,150px)",
          marginBottom: "clamp(64px,10vw,120px)",
        }}>
          <WordReveal text="Let's Build"  delay={0}    stagger={0.1} fontSize="inherit" />
          <WordReveal text="Something"    delay={0.16} stagger={0.1} fontSize="inherit" />
          <WordReveal text="Together."    delay={0.30} stagger={0.1} fontSize="inherit" color="rgba(13,11,20,0.20)" />
        </div>

        {/* Two columns */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "clamp(32px,5vw,80px)",
          alignItems: "start",
        }}>

          {/* Left — info cards */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {INFO.map((item, i) => (
              <InfoCard key={item.label} item={item} index={i} />
            ))}
          </div>

          {/* Right — form */}
          <motion.form
            ref={formRef}
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 32 }}
            animate={formInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.2, ease: EASE }}
            style={{ display: "flex", flexDirection: "column", gap: 0 }}
          >
            {/* Form headline */}
            <div style={{
              fontFamily: "var(--font-space)", fontWeight: 700,
              fontSize: "clamp(18px,2vw,26px)", letterSpacing: "-0.02em",
              color: "var(--fg)", marginBottom: "clamp(32px,4vw,48px)",
            }}>
              Start a Conversation
            </div>

            {/* Underline fields */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 32px" }}>
              {[
                { k: "name",  l: "Full Name",  ph: "Your name",    t: "text" },
                { k: "phone", l: "Phone",      ph: "054-000-0000", t: "tel"  },
              ].map(({ k, l, ph, t }) => (
                <div key={k} style={{ marginBottom: 32 }}>
                  <label style={{
                    fontFamily: "var(--font-space)", fontWeight: 400,
                    fontSize: 8, letterSpacing: "0.32em", textTransform: "uppercase",
                    color: focused === k ? "var(--fg)" : "rgba(13,11,20,0.35)",
                    display: "block", marginBottom: 6, transition: "color 0.3s",
                  }}>
                    {l}
                  </label>
                  <input required type={t} placeholder={ph}
                    value={(form as any)[k]}
                    onChange={e => setForm({ ...form, [k]: e.target.value })}
                    onFocus={() => setFocused(k)} onBlur={() => setFocused(null)}
                    style={fieldStyle(k)}
                  />
                </div>
              ))}
            </div>

            {[
              { k: "email",   l: "Email Address",  ph: "your@email.com",                t: "email"   },
              { k: "type",    l: "Project Type",    ph: "",                              t: "select"  },
              { k: "message", l: "Project Details", ph: "Building type, location, size…", t: "textarea" },
            ].map(({ k, l, ph, t }) => (
              <div key={k} style={{ marginBottom: 32 }}>
                <label style={{
                  fontFamily: "var(--font-space)", fontWeight: 400,
                  fontSize: 8, letterSpacing: "0.32em", textTransform: "uppercase",
                  color: focused === k ? "var(--fg)" : "rgba(13,11,20,0.35)",
                  display: "block", marginBottom: 6, transition: "color 0.3s",
                }}>
                  {l}
                </label>
                {t === "select" ? (
                  <select required value={form.type}
                    onChange={e => setForm({ ...form, type: e.target.value })}
                    onFocus={() => setFocused(k)} onBlur={() => setFocused(null)}
                    style={{ ...fieldStyle(k), appearance: "none" as const }}>
                    <option value="" disabled>Select type…</option>
                    {["Residential", "Commercial / Office", "Industrial", "Hospitality", "Private Villa", "Facade Renovation", "Consultation"].map(o => <option key={o}>{o}</option>)}
                  </select>
                ) : t === "textarea" ? (
                  <textarea required rows={4} placeholder={ph}
                    value={form.message}
                    onChange={e => setForm({ ...form, message: e.target.value })}
                    onFocus={() => setFocused(k)} onBlur={() => setFocused(null)}
                    style={{ ...fieldStyle(k), resize: "none" as const }}
                  />
                ) : (
                  <input type={t} placeholder={ph}
                    value={(form as any)[k]}
                    onChange={e => setForm({ ...form, [k]: e.target.value })}
                    onFocus={() => setFocused(k)} onBlur={() => setFocused(null)}
                    style={fieldStyle(k)}
                  />
                )}
              </div>
            ))}

            {/* Submit */}
            <motion.button
              type="submit"
              whileHover={{ backgroundColor: sent ? "#1aab57" : "var(--blue)" }}
              transition={{ duration: 0.3 }}
              style={{
                marginTop: 8,
                padding: "18px 32px",
                fontFamily: "var(--font-space)", fontWeight: 700,
                fontSize: 10, letterSpacing: "0.28em", textTransform: "uppercase",
                background: sent ? "#1aab57" : "var(--fg)",
                color: "var(--white)",
                border: "none", borderRadius: 0,
                cursor: "pointer", transition: "background 0.4s",
                alignSelf: "flex-start",
                minWidth: 200,
              }}
            >
              {sent ? "Sent — We'll Be In Touch" : "Send Message"}
            </motion.button>
          </motion.form>
        </div>
      </div>
    </section>
  );
}
