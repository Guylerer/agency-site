"use client";
import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  open: boolean;
  onClose: () => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export default function ReelModal({ open, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);

  /* Auto-play when opened, pause + reset when closed */
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (open) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else {
      v.pause();
      v.currentTime = 0;
    }
  }, [open]);

  /* Close on Escape */
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onClose]);

  /* Prevent body scroll while modal is open */
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="reel-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          onClick={onClose}                       /* click backdrop → close */
          style={{
            position: "fixed", inset: 0, zIndex: 900,
            background: "rgba(10,10,12,0.96)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "clamp(16px,4vw,60px)",
          }}
        >
          {/* Video wrapper — stops click bubbling so clicking video itself doesn't close */}
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 30 }}
            animate={{ scale: 1,    opacity: 1, y: 0  }}
            exit={{    scale: 0.94, opacity: 0, y: 20 }}
            transition={{ duration: 0.55, ease: EASE }}
            onClick={e => e.stopPropagation()}
            style={{
              position: "relative",
              width: "100%", maxWidth: 1100,
              aspectRatio: "16/9",
              borderRadius: "clamp(6px,1vw,14px)",
              overflow: "hidden",
              background: "#000",
              boxShadow: "0 40px 120px rgba(0,0,0,0.7)",
            }}
          >
            <video
              ref={videoRef}
              src="/reel.mp4"
              controls
              playsInline
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </motion.div>

          {/* Close button */}
          <motion.button
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 0.2, duration: 0.35 }}
            onClick={onClose}
            style={{
              position: "fixed", top: "clamp(16px,3vw,32px)", right: "clamp(16px,3vw,32px)",
              display: "inline-flex", alignItems: "center", gap: 8,
              padding: "10px 22px", borderRadius: 100,
              border: "1px solid rgba(255,255,255,0.18)",
              background: "transparent",
              color: "rgba(255,255,255,0.6)",
              fontFamily: "var(--font-space)", fontWeight: 500,
              fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase",
            }}
          >
            Close ×
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
