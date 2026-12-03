export function releasesFor(product, kit, firmware) {
  return product.demos.filter(d => kit.demos.includes(d.id) && (d.firmware || d.id) === firmware);
}
export function firmwareChoices(product, kit) {
  const seen = new Set();
  return product.demos.filter(d => {
    const key = d.firmware || d.id;
    if (!kit.demos.includes(d.id) || seen.has(key)) return false;
    seen.add(key); return true;
  }).map(d => ({id: d.firmware || d.id, name: d.name}));
}
export function initialSelection(catalog, query) {
  const product = catalog.products.find(p => p.id === query.get('product')) || catalog.products[0];
  const kit = product.kits.find(k => k.id === query.get('kit'));
  if (!kit) return null;
  const demo = product.demos.find(d => d.id === query.get('demo') && kit.demos.includes(d.id)) || null;
  return {product, kit, demo};
}
export function assertChip(chip, expected) {
  if (chip !== expected) throw new Error(`Connected chip is ${chip || 'unknown'}, but this firmware requires ${expected}. No flash was erased or written.`);
}
