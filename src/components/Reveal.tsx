"use client";
/**
 * Lusion-style text reveal:
 * Each word sits inside overflow:hidden, slides up + slight rotateX.
 * Triggered by inView or animate prop.
 */
import { motion } from "framer-motion";

const EASE = [0.16, 1, 0.3, 1] as const;

interface RevealProps {
  children: string;
  inView: boolean;
  delay?: number;
  stagger?: number;
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
  /** "words" (default) | "chars" */
  by?: "words" | "chars";
}

export function Reveal({
  children,
  inView,
  delay = 0,
  stagger = 0.055,
  duration = 1.0,
  style = {},
  by = "words",
}: RevealProps) {
  const tokens =
    by === "chars"
      ? children.split("").map((c, i) => ({ t: c === " " ? " " : c, i }))
      : children
          .split(" ")
          .map((w, i) => ({ t: w, i }));

  return (
    <span style={{ display: "inline", ...style }} aria-label={children}>
      {tokens.map(({ t, i }) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            overflow: "hidden",
            verticalAlign: "bottom",
            /* Slight margin between words */
            marginRight: by === "words" ? "0.22em" : "0",
          }}
        >
          <motion.span
            style={{ display: "inline-block", transformOrigin: "bottom center" }}
            initial={{ y: "105%", opacity: 0, rotateX: 8 }}
            animate={
              inView
                ? { y: "0%", opacity: 1, rotateX: 0 }
                : { y: "105%", opacity: 0, rotateX: 8 }
            }
            transition={{
              duration,
              delay: delay + i * stagger,
              ease: EASE,
            }}
          >
            {t}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Single line – whole block slides up, no split */
export function RevealBlock({
  children,
  inView,
  delay = 0,
  duration = 1.05,
  style = {},
}: {
  children: React.ReactNode;
  inView: boolean;
  delay?: number;
  duration?: number;
  style?: React.CSSProperties;
}) {
  return (
    <span style={{ display: "block", overflow: "hidden" }}>
      <motion.span
        style={{ display: "block", ...style }}
        initial={{ y: "106%", opacity: 0, rotateX: 6 }}
        animate={inView ? { y: "0%", opacity: 1, rotateX: 0 } : {}}
        transition={{ duration, delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}
