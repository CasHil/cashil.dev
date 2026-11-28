import { ReactNode } from "react";
import { TimelineItemData } from "../../types";
import TimelineItem from "./TimelineItem";

interface TimelineProps {
  data: TimelineItemData[];
  lead?: "title" | "subtitle";
  /** One more row after the items, laid out like them. */
  children?: ReactNode;
}

export default function Timeline({ data, lead = "title", children }: TimelineProps) {
  if (!data || data.length === 0) return null;

  return (
    <div className="border-y border-border-subtle divide-y divide-border-subtle">
      {data.map((item, idx) => (
        <TimelineItem key={`${item.title}-${item.startDate}-${idx}`} data={item} lead={lead} />
      ))}
      {children}
    </div>
  );
}
