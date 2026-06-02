"use client";

export default function HeroVideo() {
  return (
    <>
      <video
        src="/hero.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        style={{
          position: "absolute", inset: 0,
          width: "100%", height: "100%",
          objectFit: "cover",
          objectPosition: "center",
        }}
      />

      {/* Cinematic vignette — darkens edges so headline stays readable */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: [
          "radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(6,4,16,0.58) 100%)",
          "linear-gradient(to top,    rgba(6,4,16,0.50) 0%, transparent 30%)",
          "linear-gradient(to bottom, rgba(6,4,16,0.30) 0%, transparent 18%)",
        ].join(", "),
      }} />
    </>
  );
}
