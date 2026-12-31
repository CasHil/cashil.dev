import HeroSection from "./HeroSection";
import Story from "./Story";
import WorkHighlights from "./WorkHighlights";
import Highlights from "./Highlights";

export default function Intro() {
  return (
    <div className="space-y-14 lg:space-y-24">
      <HeroSection />
      <Highlights />
      <Story />
      <WorkHighlights />
    </div>
  );
}
