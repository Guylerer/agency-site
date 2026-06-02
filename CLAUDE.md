# דרור לרר — Agency Site

## Project Location
**`C:\Projects\agency-site`**

## What This Is
A Next.js website for **Dror Lerer Cladding & Consulting** (דרור לרר חיפוי ויעוץ) — a facade cladding company in Israel specialising in aluminum & metal facade systems. Heavily inspired by **lusion.co** in layout, animations, and interactions.

## Dev Server
```
cd C:\Projects\agency-site
npm run dev   →   http://localhost:3000
```

## Stack
- Next.js 16 (App Router, TypeScript)
- Tailwind CSS v4 + inline styles
- Framer Motion (scroll-driven springs, pathLength drawing)
- GSAP + ScrollTrigger
- React Three Fiber / Three.js / Drei / Postprocessing
- Lenis smooth scroll (1.6s duration)
- Fonts: Space Grotesk (--font-space) + Heebo (--font-heebo, Hebrew)

## Color Palette (src/app/globals.css)
- --bg:    #EDE9F6  (purple-lavender page background)
- --bg2:   #E5DFF5  (alternate section bg)
- --fg:    #0D0B14  (near-black text)
- --blue:  #7B3FF2  (accent purple — stripe, dots, CTAs)
- --white: #ffffff  (hero text, button text)
- --dark:  #0a0810  (hero section background)
- --line:  rgba(60,20,120,0.09)  (borders/dividers)

## Page Order (src/app/page.tsx)
1. ScrollStripe  — fixed purple S-curve that draws itself as you scroll
2. Nav           — Logo | tagline | [−] [Get a Quote •] [MENU ···]
3. Hero          — "Aluminum & Metal Facades." + 3D panel box + SCROLL TO EXPLORE
4. About         — "Built on Precision & Craft." word reveal + stats + Play Reel
5. VideoReveal   — scroll-driven video: grows 50%→92vw, stays big when scrolled past
6. Services      — accordion (5 services)
7. Work          — filterable 3-col photo grid with discipline tags
8. Contact       — giant headline + contact cards + form
9. Footer        — email rows + nav links + social

## All Components (src/components/)
- BuildingScene.tsx  — Three.js: 6×5 floating aluminum panels, mouse-reactive tilt, purple lighting
- ScrollStripe.tsx   — Fixed SVG S-curve; pathLength 0→1 driven by scrollYProgress; invisible on hero
- VideoReveal.tsx    — Video grows from 50%→92% on scroll, stays big, shrinks on scroll back up
- ReelModal.tsx      — Full-screen video modal; auto-plays reel.mp4; close with Escape or X
- TextReveal.tsx     — Shared animation components: WordReveal, ScrollLine, CharReveal, ParallaxText
- Nav.tsx            — Collapsible tagline (− button) + full-screen dark MENU overlay
- Hero.tsx           — Slide-in words with skewY + contained 3D box + rotating + signs
- About.tsx          — HeadlineReveal (3D rotateX flip per word) + description + stats + reel button
- Services.tsx       — Accordion with 5 services, uses WordReveal + CharReveal from TextReveal
- Work.tsx           — Photo grid, category filter pills, discipline tags, hover reveal
- Contact.tsx        — WordReveal headline + contact info cards + form
- Footer.tsx         — Email address rows + nav + social + copyright
- SmoothScroll.tsx   — Lenis wrapper hooked into GSAP ticker
- CustomCursor.tsx   — Purple dot + lagging ring cursor

## Public Assets
- public/reel.mp4                  — 11.8 MB project reel video
- public/projects/*.jpg            — 14 real project photos (building, drone, interior, soffit)

## Animation Details
- Stripe: pathLength 0→1, starts drawing at scrollYProgress 0.12, fades in at 0.20
- WordReveal: rotateX 55°→0° + y 105%→0% + scale 0.9→1, stagger 0.13s per word, once:false
- CharReveal: per-character opacity+y stagger, 0.028s per char
- Hero text: slides up with skewY:4→0 on page load (not scroll-triggered)
- 3D panels: each floats on a sin wave (independent phase), whole group tilts to mouse (lerp 0.05)
- Camera: lerp 0.07, range ±3.5x horizontal / ±2.2x vertical, slow circular orbit
- Video: scale [0→0.28 scroll] = [0.50→0.92], holds at 0.92 until scrolled back above

## Business Placeholders (needs real data)
- Phone:     050-000-0000         → Contact.tsx line ~70
- Email:     dror@example.com     → Contact.tsx line ~75
- WhatsApp:  wa.me/972500000000   → Contact.tsx line ~60
- Emails:    info@dror-lerer.co.il / projects@dror-lerer.co.il → Footer.tsx

## Unused Legacy Files (can delete)
- src/components/Projects.tsx
- src/components/Reveal.tsx
- src/components/SplitReveal.tsx
