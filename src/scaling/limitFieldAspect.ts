/**
 * Limits the shape of the game field: its long side is at most `maxAspect` times its short
 * side, centered in the window, and the page background fills the rest. Yandex Games asks
 * for at most 2:1 on a desktop (`IPlatform.getMaxAspect()`). `null`: the field fills the
 * window. An SDK can also join after the first frame.
 */
export function limitFieldAspect(maxAspect: number | null): void {
  const root = document.documentElement;
  root.classList.toggle('field-limited', !!maxAspect);
  if (maxAspect) root.style.setProperty('--field-max-aspect', String(maxAspect));
  else root.style.removeProperty('--field-max-aspect');
  // Phaser measures its parent on resize, including when a late SDK changes the field.
  if (document.querySelector('#game canvas')) window.dispatchEvent(new Event('resize'));
}
