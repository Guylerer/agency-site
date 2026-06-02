"use client";
/**
 * GSAPReveal — Lusion-exact word-clip scroll animation.
 *
 * Each word sits inside overflow:hidden, slides up + rotateX 0→0°.
 * ScrollTrigger fires when the element enters 85% down the viewport.
 * Lenis + GSAP ticker integration keeps it buttery smooth.
 */
import { useRef, useEffect, Children, isValidElement, cloneElement } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

interface Props {
  /** Plain text string to split into words */
  children: string;
  /** Extra initial delay in seconds */
  delay?: number;
  /** Seconds between each word */
  stagger?: number;
  /** Total reveal duration */
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
  /** Override scroll trigger start (default "top 88%") */
  start?: string;
}

export default function GSAPReveal({
  children,
  delay     = 0,
  stagger   = 0.055,
  duration  = 0.95,
  style     = {},
  start     = "top 88%",
}: Props) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const innerRefs    = useRef<(HTMLSpanElement | null)[]>([]);

  const words = children.split(" ");

  useEffect(() => {
    if (typeof window === "undefined" || !containerRef.current) return;
    gsap.registerPlugin(ScrollTrigger);

    const spans = innerRefs.current.filter(Boolean) as HTMLSpanElement[];

    const ctx = gsap.context(() => {
      gsap.fromTo(
        spans,
        { yPercent: 112, rotateX: 14, opacity: 0 },
        {
          yPercent: 0,
          rotateX: 0,
          opacity: 1,
          duration,
          stagger,
          delay,
          ease: "power4.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start,
            toggleActions: "play none none none",
          },
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [children, delay, duration, stagger, start]);

  return (
    <span
      ref={containerRef}
      style={{ display: "inline", perspective: "900px", ...style }}
      aria-label={children}
    >
      {words.map((word, i) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            overflow: "hidden",
            verticalAlign: "bottom",
            /* Small gap between words */
            marginRight: i < words.length - 1 ? "0.22em" : 0,
          }}
        >
          <span
            ref={(el) => { innerRefs.current[i] = el; }}
            style={{
              display: "inline-block",
              transformOrigin: "center bottom",
              willChange: "transform, opacity",
            }}
          >
            {word}
          </span>
        </span>
      ))}
    </span>
  );
}

/* ─── Block variant: reveals a full line (non-split) ─── */
export function GSAPRevealBlock({
  children,
  delay    = 0,
  duration = 1.0,
  style    = {},
  start    = "top 88%",
  tag      = "div",
}: {
  children: React.ReactNode;
  delay?:   number;
  duration?:number;
  style?:   React.CSSProperties;
  start?:   string;
  tag?:     string;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !outer.current) return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.fromTo(
        inner.current,
        { yPercent: 108, rotateX: 10, opacity: 0 },
        {
          yPercent: 0,
          rotateX: 0,
          opacity: 1,
          duration,
          delay,
          ease: "power4.out",
          scrollTrigger: {
            trigger: outer.current,
            start,
            toggleActions: "play none none none",
          },
        }
      );
    }, outer);

    return () => ctx.revert();
  }, [delay, duration, start]);

  const Tag = tag as any;
  return (
    <span style={{ display: "block", overflow: "hidden", perspective: "900px" }} ref={outer as any}>
      <span ref={inner as any} style={{ display: "block", transformOrigin: "center bottom", willChange: "transform, opacity", ...style }}>
        {children}
      </span>
    </span>
  );
}
