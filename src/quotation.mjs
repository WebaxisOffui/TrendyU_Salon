// Catalog values come from a single D1 read and use whole Sri Lankan rupees.
export function quotation(packages, extras, selection) {
  const pack = packages.find(item => item.id === selection.packageId);
  if (!pack) throw new RangeError('Choose a bridal package.');
  const lines = [{ name: pack.name, quantity: 1, unitPrice: pack.bride }];
  for (const [key, name] of [['bridesmaid', 'Bridesmaids'], ['flower_girl', 'Flower girls']]) {
    const count = selection[key];
    if (!Number.isSafeInteger(count) || count < 0 || count > 999) throw new RangeError('Use a whole quantity between 0 and 999.');
    if (count) lines.push({ name, quantity: count, unitPrice: pack[key] });
  }
  if (!Array.isArray(selection.extras)) throw new RangeError('Choose valid extras.');
  for (const id of new Set(selection.extras)) {
    const extra = extras.find(item => item.id === id && item.published);
    if (!extra) throw new RangeError('This extra is unavailable.');
    lines.push({ name: extra.name, quantity: 1, unitPrice: extra.price });
  }
  return { lines, total: lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0) };
}
