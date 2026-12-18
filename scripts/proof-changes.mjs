export function changesManifest(groups, variantOf) {
  return groups.map(([page, [lead]]) => ({
    page,
    variant: variantOf(lead.file),
    before: lead.isNew ? null : `crops/before-${lead.file}`,
    after: lead.isNew ? `full/${lead.file}` : `crops/after-${lead.file}`,
  }));
}
