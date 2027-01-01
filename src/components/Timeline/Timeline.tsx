import type { ReactNode } from "react";
import type { Entry } from "../../i18n/career";
import { rows } from "../common/links";
import TimelineItem from "./TimelineItem";

interface TimelineProps {
  data: Entry[];
  lead?: "title" | "subtitle";
  children?: ReactNode;
}

export default function Timeline({ data, lead = "title", children }: TimelineProps) {
  if (!data || data.length === 0) return null;

  return (
    <div className={rows}>
      {data.map((item) => (
        <TimelineItem key={item.id} data={item} lead={lead} />
      ))}
      {children}
    </div>
  );
}
