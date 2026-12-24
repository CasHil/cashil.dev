import type { Property } from "csstype";

declare module "react" {
  interface CSSProperties {
    "--count"?: Property.Order;
    "--at"?: Property.Order;
    "--start"?: Property.AnimationDelay;
    "--lasts"?: Property.AnimationDuration;
    "--until"?: Property.StrokeDashoffset;
    "--lit"?: Property.Fill;
  }
}
