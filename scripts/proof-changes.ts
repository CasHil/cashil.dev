interface View {
  file: string;
  isNew: boolean;
}

interface ManifestEntry {
  page: string;
  variant: string;
  before: string | null;
  after: string;
}

export function changesManifest(groups: [string, [View, ...View[]]][], variantOf: (file: string) => string): ManifestEntry[] {
  return groups.map(([page, [lead]]) => ({
    page,
    variant: variantOf(lead.file),
    before: lead.isNew ? null : `crops/before-${lead.file}`,
    after: lead.isNew ? `full/${lead.file}` : `crops/after-${lead.file}`,
  }));
}

export interface Span {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function cropBox(changed: Span, size: { width: number; height: number }, pad: { x: number; y: number }): Box {
  const x = Math.max(0, changed.x0 - pad.x);
  const y = Math.max(0, changed.y0 - pad.y);
  const w = Math.min(size.width, changed.x1 + pad.x + 1) - x;
  const h = Math.min(size.height, changed.y1 + pad.y + 1, y + w) - y;
  return { x, y, w, h };
}
