import type { Moment } from "./drawing";

export const at = ({ start, lasts }: Moment) => ({ "--start": `${start}s`, "--lasts": `${lasts}s` });
