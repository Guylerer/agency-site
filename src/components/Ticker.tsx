const ITEMS = [
  "Aluminum Facades", "Metal Cladding", "Exterior Rainscreens",
  "15+ Years Experience", "Commercial Projects", "Residential Cladding",
  "Industrial Buildings", "Free Consultation", "דרור לרר חיפוי ויעוץ",
  "Precision Installation",
];

export default function Ticker() {
  const doubled = [...ITEMS, ...ITEMS];
  return (
    <div style={{
      overflow: "hidden", background: "var(--bg3)",
      padding: "16px 0",
      borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)",
    }}>
      <div className="ticker" style={{ display: "flex", whiteSpace: "nowrap", width: "max-content" }}>
        {doubled.map((item, i) => (
          <span key={i} style={{ display: "inline-flex", alignItems: "center" }}>
            <span style={{
              fontFamily: "var(--font-space)", fontWeight: 400, fontSize: 10,
              letterSpacing: "0.28em", textTransform: "uppercase",
              color: "rgba(13,13,18,0.35)", padding: "0 32px",
            }}>
              {item}
            </span>
            <span style={{ color: "rgba(13,13,18,0.12)", fontSize: 7 }}>◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
