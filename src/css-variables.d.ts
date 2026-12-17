import type { Property } from "csstype";

declare module "react" {
  interface CSSProperties {
    "--count"?: Property.Order;
    "--at"?: Property.Order;
  }
}
