// A textarea as tall as its text: `use:autogrow={value}`.
export function autogrow(node: HTMLTextAreaElement, _value: string) {
  const fit = () => {
    node.style.height = 'auto'
    node.style.height = `${node.scrollHeight + 2}px`
  }
  fit()
  return { update: () => requestAnimationFrame(fit) }
}
