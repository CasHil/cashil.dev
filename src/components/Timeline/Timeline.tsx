import type { ReactNode } from "react";
import type { Entry } from "../../i18n/career";
import TimelineItem from "./TimelineItem";

interface TimelineProps {
  data: Entry[];
  lead?: "title" | "subtitle";
  children?: ReactNode;
}

export default function Timeline({ data, lead = "title", children }: TimelineProps) {
  if (!data || data.length === 0) return null;

  return (
    <div data-hairline-list className="border-y border-border-subtle divide-y divide-border-subtle">
      {data.map((item) => (
        <TimelineItem key={item.id} data={item} lead={lead} />
      ))}
      {children}
    </div>
  );
}
