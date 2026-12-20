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
