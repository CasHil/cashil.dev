interface MarkedProps {
  text: string;
  plain?: boolean;
}

const MARKER = /\*\*(.+?)\*\*/g;

/** Removes the `**marker**` syntax and keeps the words. */
export function stripMarkers(text: string) {
  return text.replace(MARKER, "$1");
}

/**
 * Renders copy that may contain `**words**`. The phrase between the stars is
 * the one fact a reader should take away (DESIGN.md, "Mark what matters").
 * It has no visual treatment yet: the brand is being redone, and the new one
 * decides how it looks.
 */
export default function Marked({ text }: MarkedProps) {
  return <>{stripMarkers(text)}</>;
}
