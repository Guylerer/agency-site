"use client";
import { motion } from "framer-motion";

interface SplitRevealProps {
  text: string;
  inView: boolean;
  delay?: number;
  /** "chars" | "words" */
  by?: "chars" | "words";
  className?: string;
  style?: React.CSSProperties;
  stagger?: number;
  duration?: number;
  ease?: number[];
}

export default function SplitReveal({
  text,
  inView,
  delay = 0,
  by = "chars",
  className = "",
  style = {},
  stagger = 0.028,
  duration = 0.75,
  ease = [0.16, 1, 0.3, 1],
}: SplitRevealProps) {
  const tokens = by === "chars"
    ? text.split("").map((c, i) => ({ char: c === " " ? " " : c, key: i }))
    : text.split(" ").map((w, i) => ({ char: w, key: i }));

  return (
    <span className={className} style={{ display: "inline", ...style }} aria-label={text}>
      {tokens.map(({ char, key }, i) => (
        <span
          key={key}
          style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom" }}
        >
          <motion.span
            style={{ display: "inline-block" }}
            initial={{ y: "110%", opacity: 0, rotateX: 12 }}
            animate={inView
              ? { y: "0%", opacity: 1, rotateX: 0 }
              : { y: "110%", opacity: 0, rotateX: 12 }
            }
            transition={{
              duration,
              delay: delay + i * stagger,
              ease: ease as any,
            }}
          >
            {char}
          </motion.span>
          {by === "words" && char !== " " ? " " : null}
        </span>
      ))}
    </span>
  );
}
