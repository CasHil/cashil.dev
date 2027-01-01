import HeroSection from "./HeroSection";
import WorkHighlights from "./WorkHighlights";
import Highlights from "./Highlights";

export default function Intro() {
  return (
    <div className="[&>section+section]:!mt-0">
      <HeroSection />
      <Highlights />
      <WorkHighlights />
    </div>
  );
}
