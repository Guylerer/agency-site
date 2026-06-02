import type { Metadata } from "next";
import { Space_Grotesk, Heebo } from "next/font/google";
import "./globals.css";
import SmoothScroll from "@/components/SmoothScroll";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-space",
  display: "swap",
});
const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  weight: ["300", "400", "700", "800"],
  variable: "--font-heebo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "דרור לרר — Facade Cladding & Consulting",
  description: "Expert aluminum and metal facade cladding. Israel's premier exterior cladding contractor.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${heebo.variable}`}>
      <body>
<SmoothScroll>
          {children}
        </SmoothScroll>
      </body>
    </html>
  );
}
