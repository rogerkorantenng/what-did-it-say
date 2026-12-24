// What brings the key words back. Shown only once evidence/help/result.json exists; nothing here is written by hand.
const found = import.meta.glob('../../evidence/help/result.json', { eager: true, import: 'default' });
export function mountHelp() {
  const data = Object.values(found)[0];
  if (!data) for (const b of document.querySelectorAll('[data-to=help]')) b.remove();
}
