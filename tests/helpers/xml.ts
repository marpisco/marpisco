const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';
const BARE_AMP = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;

/** Throws when the SVG is not well formed enough for GitHub to render it. No XML dependency. */
export function assertWellFormedSvg(svg: string): void {
  const root = svg.trimStart();
  if (!root.startsWith("<svg") || !root.slice(0, root.indexOf(">")).includes(SVG_NS)) {
    throw new Error(`root is not <svg ${SVG_NS}`);
  }
  const stack: string[] = [];
  const tag = /<(\/?)([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(svg)) !== null) {
    const between = svg.slice(last, m.index);
    if (between.includes("<")) throw new Error(`stray "<" in text: ${between.slice(0, 40)}`);
    if (BARE_AMP.test(between)) throw new Error(`bare "&" in text: ${between.slice(0, 40)}`);
    last = m.index + m[0].length;
    const [, closing, name, attrs] = m as unknown as [string, string, string, string];
    if (BARE_AMP.test(attrs)) throw new Error(`bare "&" in attributes of <${name}>`);
    if (closing) {
      const open = stack.pop();
      if (open !== name) throw new Error(`unbalanced tags: expected </${open}> got </${name}>`);
    } else if (!attrs.endsWith("/")) {
      stack.push(name);
    }
  }
  const tail = svg.slice(last);
  if (tail.includes("<")) throw new Error("unterminated tag");
  if (stack.length > 0) throw new Error(`unclosed tag <${stack[stack.length - 1]}>`);
}
