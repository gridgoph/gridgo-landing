type Box = Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'>;

/** Whether two boxes share any area, however thin. Touching edges do not count. */
export function overlaps(a: Box, b: Box): boolean {
  return a.top < b.bottom && a.bottom > b.top && a.left < b.right && a.right > b.left;
}

/**
 * Report whether `element` is over `area`, and whether its middle line is, now
 * and whenever that can change.
 * It measures both elements each time, so it holds at any window height, zoom,
 * text size or scroll position. ResizeObserver covers late fonts and content
 * that moves the page without a scroll. `measure` is for changes only the
 * caller sees, such as an animated transform.
 */
export function watchOverlap(element: HTMLElement, area: HTMLElement, report: (over: boolean, middle: boolean) => void) {
  const measure = () => {
    const { top, right, bottom, left } = element.getBoundingClientRect();
    const box = area.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    report(overlaps({ top, right, bottom, left }, box), overlaps({ top: middle, right, bottom: middle, left }, box));
  };
  const targets = [window, window.visualViewport];
  for (const target of targets) {
    target?.addEventListener('scroll', measure, { passive: true });
    target?.addEventListener('resize', measure);
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  // An inline element has no size to observe, so watch the box around it.
  for (const node of [area, document.body, element.parentElement]) if (node) observer?.observe(node);
  measure();
  return {
    measure,
    stop() {
      for (const target of targets) {
        target?.removeEventListener('scroll', measure);
        target?.removeEventListener('resize', measure);
      }
      observer?.disconnect();
    },
  };
}
