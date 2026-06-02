"use client";

const LINKS: [string, string][] = [
  ["About",    "#about"   ],
  ["Services", "#services"],
  ["Work",     "#work"    ],
  ["Contact",  "#contact" ],
];

const SOCIAL = [
  { label: "Instagram", href: "#" },
  { label: "LinkedIn",  href: "#" },
];

export default function Footer() {
  return (
    <footer style={{ background: "var(--bg)", borderTop: "1px solid var(--line)" }}>

      {/* ── Contact emails row (Lusion style) ─────────────────────── */}
      <div style={{
        padding: "clamp(40px,6vw,80px) clamp(16px,3.5vw,52px)",
        borderBottom: "1px solid var(--line)",
        display: "flex", flexWrap: "wrap", gap: "clamp(24px,4vw,60px)", alignItems: "flex-start",
      }}>
        <div>
          <div style={{ fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 9, letterSpacing: "0.32em", textTransform: "uppercase", color: "rgba(13,13,18,0.32)", marginBottom: 10 }}>
            General Enquiries
          </div>
          <a href="mailto:info@dror-lerer.co.il" style={{ fontFamily: "var(--font-space)", fontWeight: 300, fontSize: "clamp(14px,1.4vw,18px)", color: "var(--fg)", textDecoration: "none" }}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.opacity = "0.55")}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.opacity = "1")}
          >
            info@dror-lerer.co.il
          </a>
        </div>
        <div>
          <div style={{ fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 9, letterSpacing: "0.32em", textTransform: "uppercase", color: "rgba(13,13,18,0.32)", marginBottom: 10 }}>
            New Projects
          </div>
          <a href="mailto:projects@dror-lerer.co.il" style={{ fontFamily: "var(--font-space)", fontWeight: 300, fontSize: "clamp(14px,1.4vw,18px)", color: "var(--fg)", textDecoration: "none" }}
            onMouseEnter={e => ((e.currentTarget as HTMLElement).style.opacity = "0.55")}
            onMouseLeave={e => ((e.currentTarget as HTMLElement).style.opacity = "1")}
          >
            projects@dror-lerer.co.il
          </a>
        </div>
      </div>

      {/* ── Bottom row ─────────────────────────────────────────────── */}
      <div style={{
        padding: "clamp(20px,3vw,32px) clamp(16px,3.5vw,52px)",
        display: "flex", flexWrap: "wrap", alignItems: "center",
        justifyContent: "space-between", gap: 20,
      }}>
        {/* Logo */}
        <div dir="rtl">
          <div style={{ fontFamily: "var(--font-heebo)", fontWeight: 800, fontSize: 16, color: "var(--fg)" }}>
            דרור לרר
          </div>
          <div style={{ fontFamily: "var(--font-space)", fontWeight: 300, fontSize: 8, letterSpacing: "0.28em", textTransform: "uppercase", color: "rgba(13,13,18,0.3)", marginTop: 3 }}>
            Cladding &amp; Consulting
          </div>
        </div>

        {/* Nav links */}
        <div style={{ display: "flex", gap: 28, flexWrap: "wrap" }}>
          {LINKS.map(([l, h]) => (
            <a key={l} href={h}
              style={{ fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 9, letterSpacing: "0.24em", textTransform: "uppercase", color: "rgba(13,13,18,0.32)", textDecoration: "none", transition: "color 0.3s" }}
              onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = "var(--fg)")}
              onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = "rgba(13,13,18,0.32)")}
            >
              {l}
            </a>
          ))}
        </div>

        {/* Social + copyright */}
        <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
          {SOCIAL.map(({ label, href }) => (
            <a key={label} href={href}
              style={{ fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 9, letterSpacing: "0.24em", textTransform: "uppercase", color: "rgba(13,13,18,0.32)", textDecoration: "none", transition: "color 0.3s" }}
              onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = "var(--fg)")}
              onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = "rgba(13,13,18,0.32)")}
            >
              {label}
            </a>
          ))}
          <p style={{ fontFamily: "var(--font-space)", fontWeight: 300, fontSize: 10, color: "rgba(13,13,18,0.25)", margin: 0 }}>
            © {new Date().getFullYear()} דרור לרר חיפוי ויעוץ
          </p>
        </div>
      </div>
    </footer>
  );
}
