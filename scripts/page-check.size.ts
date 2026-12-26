const toTenth = (px: number): number => Math.round(px * 10) / 10;

export const reaches = (px: number, minimum: number): boolean => toTenth(px) >= minimum;
