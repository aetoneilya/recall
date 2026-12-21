// Where an element's bottom edge is inside a scrolling box, in the box's own
// coordinates and whatever is being animated between them: offsetParent stops
// at any ancestor with a transform, so the steps are summed.
interface Boxed {
  offsetTop: number
  offsetHeight: number
  offsetParent: unknown
}

export function bottomIn(el: Boxed, box: Boxed): number {
  let y = el.offsetHeight
  for (let n: Boxed | null = el; n && n !== box; n = n.offsetParent as Boxed | null) y += n.offsetTop
  return y
}
