import Nav          from "@/components/Nav";
import ScrollStripe  from "@/components/ScrollStripe";
import Hero          from "@/components/Hero";
import About         from "@/components/About";
import VideoReveal   from "@/components/VideoReveal";
import Work          from "@/components/Work";
import Contact       from "@/components/Contact";
import Footer        from "@/components/Footer";

export default function Home() {
  return (
    <>
      <ScrollStripe />
      <Nav />
      <Hero />
      <About />
      <VideoReveal />
      <Work />
      <Contact />
      <Footer />
    </>
  );
}
