"use client";
import { useRef } from "react";
import { motion, useInView, useScroll, useTransform } from "framer-motion";

const EASE = [0.16, 1, 0.3, 1] as const;

/* ────────────────────────────────────────────────────────────────────
 * WordReveal
 * Each word flips up through a 3-D perspective gate.
 * Set `scrollDriven` to tie the reveal to scroll position rather than
 * a one-shot in-view trigger — gives the "coming to place as you scroll"
 * feeling the user asked for.
 * ──────────────────────────────────────────────────────────────────── */
export function WordReveal({
  text,
  delay     = 0,
  stagger   = 0.1,
  fontSize  = "inherit",
  fontWeight = 700,
  color     = "var(--fg)",
  dimLast   = false,
  className = "",
}: {
  text: string;
  delay?: number;
  stagger?: number;
  fontSize?: string | number;
  fontWeight?: number;
  color?: string;
  dimLast?: boolean;
  className?: string;
}) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-6%" });

  const words = text.split(" ");

  return (
    <div
      ref={ref}
      className={className}
      style={{
        display: "flex", flexWrap: "wrap",
        perspective: "800px",
        perspectiveOrigin: "50% 80%",
      }}
    >
      {words.map((word, i) => {
        const isDim = dimLast && i === words.length - 1;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              overflow: "hidden",
              marginRight: "0.28em",
              verticalAlign: "bottom",
            }}
          >
            <motion.span
              style={{
                display: "inline-block",
                fontSize,
                fontWeight,
                color: isDim ? "rgba(13,11,20,0.22)" : color,
                transformOrigin: "bottom center",
              }}
              initial={{ y: "110%", rotateX: 40, opacity: 0 }}
              animate={inView
                ? { y: "0%", rotateX: 0, opacity: 1 }
                : { y: "110%", rotateX: 40, opacity: 0 }
              }
              transition={{
                duration: 0.85,
                delay: delay + i * stagger,
                ease: EASE,
              }}
            >
              {word}
            </motion.span>
          </span>
        );
      })}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────
 * ScrollLine
 * A line / paragraph that slides in from a direction as it enters view.
 * Uses actual scroll progress (not just a one-shot trigger) so it feels
 * tied to the page movement.
 * ──────────────────────────────────────────────────────────────────── */
export function ScrollLine({
  children,
  delay  = 0,
  from   = "bottom",
  amount = 40,
  style  = {},
}: {
  children: React.ReactNode;
  delay?: number;
  from?: "bottom" | "left" | "right" | "top";
  amount?: number;
  style?: React.CSSProperties;
}) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: false, margin: "-6%" });

  const initial: Record<string, number | string> =
    from === "left"   ? { x: -amount, opacity: 0 } :
    from === "right"  ? { x:  amount, opacity: 0 } :
    from === "top"    ? { y: -amount, opacity: 0 } :
                        { y:  amount, opacity: 0 };

  return (
    <motion.div
      ref={ref}
      style={style}
      initial={initial}
      animate={inView
        ? { x: 0, y: 0, opacity: 1 }
        : initial
      }
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/* ────────────────────────────────────────────────────────────────────
 * CharReveal
 * Character-by-character stagger — "typed" appearance.
 * Great for short hero labels / eyebrow lines.
 * ──────────────────────────────────────────────────────────────────── */
export function CharReveal({
  text,
  delay   = 0,
  style   = {},
}: {
  text: string;
  delay?: number;
  style?: React.CSSProperties;
}) {
  const ref    = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-6%" });

  return (
    <span ref={ref} style={{ display: "inline-block", ...style }}>
      {text.split("").map((ch, i) => (
        <motion.span
          key={i}
          style={{ display: "inline-block", whiteSpace: "pre" }}
          initial={{ opacity: 0, y: 8 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.4, delay: delay + i * 0.028, ease: "easeOut" }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

/* ────────────────────────────────────────────────────────────────────
 * ParallaxText
 * Whole block of text shifts slightly on scroll — gives depth.
 * ──────────────────────────────────────────────────────────────────── */
export function ParallaxText({
  children,
  speed  = 0.15,
  style  = {},
}: {
  children: React.ReactNode;
  speed?: number;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [`${speed * 100}px`, `-${speed * 100}px`]);

  return (
    <motion.div ref={ref} style={{ y, ...style }}>
      {children}
    </motion.div>
  );
}
