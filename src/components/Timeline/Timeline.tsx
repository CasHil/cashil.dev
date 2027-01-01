import type { ReactNode } from "react";
import type { Entry } from "../../i18n/career";
import { sheet, sheetRows } from "../common/links";
import TimelineItem from "./TimelineItem";

interface TimelineProps {
  data: Entry[];
  lead?: "title" | "subtitle";
  children?: ReactNode;
}

export default function Timeline({ data, lead = "title", children }: TimelineProps) {
  if (!data || data.length === 0) return null;

  return (
    <div className={sheet}>
      <div className={sheetRows}>
        {data.map((item) => (
          <TimelineItem key={item.id} data={item} lead={lead} />
        ))}
        {children}
      </div>
    </div>
  );
}
