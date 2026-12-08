export interface TimelineItemData {
  title: string;
  subtitle: string;
  text?: string;
  startDate: string;
  endDate: string;
  skills?: string[];
  current?: boolean;
  /** A link under the bullets, such as the lessons from a teaching role. */
  link?: { label: string; url: string };
}
