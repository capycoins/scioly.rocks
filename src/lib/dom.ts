export type ChildNodeInput = Node | string | number | false | null | undefined;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | number | ((ev: Event) => void) | undefined> = {},
  children: ChildNodeInput[] = []
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (k === "className") {
      node.className = String(v);
    } else if (k === "value" && "value" in node) {
      (node as HTMLInputElement).value = String(v);
    } else if (k === "checked" && "checked" in node) {
      (node as HTMLInputElement).checked = Boolean(v);
    } else if (k === "selected" && "selected" in node) {
      (node as HTMLOptionElement).selected = Boolean(v);
    } else if (v === true) {
      node.setAttribute(k, "");
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function formatCapyCoins(cents: number): string {
  return (cents / 100).toFixed(2);
}
