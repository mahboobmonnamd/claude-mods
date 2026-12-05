// Web results carry citations, and browser results carry element references and coordinates that later calls depend on.
// A summary loses both, so they are never rewritten.
const UNTOUCHED = /^(WebSearch|WebFetch)$|^mcp__.*(search|fetch|scrape|crawl|browse|chrome|playwright|puppeteer|computer)/i

/** Whether Trim Output may rewrite a tool's result. */
export function matchesOutputTool(tool: string, configured: string): boolean {
  if (UNTOUCHED.test(tool)) return false
  return configured
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
    .some(p => (p.endsWith('*') ? tool.startsWith(p.slice(0, -1)) : tool === p))
}
