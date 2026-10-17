/** The `<script>` tag customers paste into their site. */
export function embedSnippet(origin: string, key: string) {
  return `<script src="${origin}/widget.js" data-kb="${key}" defer></script>`;
}
