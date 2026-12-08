/**
 * A form whose fields are bound by attribute to a path in one data record
 * (first used by Stomatološka anamneza, plan P3; shared since P4). With the
 * prefix "dh" the attributes are:
 * - `data-dh`        an input, textarea or select;
 * - `data-dh-yn`     a Da / Ne pair (a second tap clears the answer);
 * - `data-dh-tog`    an on / off chip;
 * - `data-dh-pick`   one of several chips (a second tap clears; `data-num` makes the value a number);
 * - `data-dh-cycle`  a three-state cell: empty → da → ne → empty (`data-name` is its caption);
 * - `data-dh-show`   a block shown only while its named condition holds.
 * The controller keeps what is its own: normalising the record, answers that
 * live in other records, and buttons without a path.
 */

type Bag = Record<string, unknown>;

export const getPath = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((x, k) => (x as Bag | undefined)?.[k], o);

export function setPath(o: unknown, path: string, v: unknown): void {
  const keys = path.split(".");
  const last = keys.pop() as string;
  (keys.reduce<unknown>((x, k) => (x as Bag)[k], o) as Bag)[last] = v;
}

export type BoundKind = "field" | "yn" | "tog" | "pick" | "cycle";

/** The HTML pieces of a bound form, for one attribute prefix. */
export function boundHtml(prefix: string) {
  const a = `data-${prefix}`;
  const opts = (labels: Record<string, string>, empty = true) =>
    (empty ? `<option value="">—</option>` : "") + Object.entries(labels).map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
  const yn = (path: string, text: string) => `<div class="anam-yn-row"><span class="anam-yn-label">${text}</span>
    <button type="button" class="fdi-option-btn" ${a}-yn="${path}" data-val="1">Da</button>
    <button type="button" class="fdi-option-btn" ${a}-yn="${path}" data-val="0">Ne</button></div>`;
  const textIn = (path: string, placeholder: string, aria: string) =>
    `<input type="text" class="form-input" ${a}="${path}" placeholder="${placeholder}" aria-label="${aria}" autocomplete="off" />`;
  const numIn = (path: string, attrs: string, aria: string) =>
    `<input type="number" class="form-input" ${a}="${path}" ${attrs} inputmode="decimal" aria-label="${aria}" />`;
  const numGroup = (path: string, text: string, attrs: string, mark = "") =>
    `<div class="form-group"><label class="form-label">${text}${mark}
      <input type="number" class="form-input" ${a}="${path}" ${attrs} inputmode="decimal" /></label></div>`;
  const textGroup = (path: string, text: string, rows: number, mark = "", hint = "") =>
    `<div class="form-group"><label class="form-label">${text}${mark}${hint ? ` <span class="form-hint">${hint}</span>` : ""}
      <textarea class="form-input" ${a}="${path}" rows="${rows}"></textarea></label></div>`;
  const select = (path: string, labels: Record<string, string>, aria: string, empty: string | false = "—") =>
    `<select class="form-input" ${a}="${path}" aria-label="${aria}">${empty === false ? "" : `<option value="">${empty}</option>`}${opts(labels, false)}</select>`;
  /** A labelled line of chips: one choice (`pick`) or any number (`tog`). */
  const chipRow = (kind: "pick" | "tog", path: string, text: string, labels: Record<string, string>, cls = "", numeric = false) =>
    `<div class="dh-chip-row"><span class="form-label">${text}</span>
      <div class="anam-chips ${cls}">${Object.entries(labels)
        .map(([v, l]) =>
          kind === "pick"
            ? `<button type="button" class="fdi-option-btn" ${a}-pick="${path}" data-val="${v}"${numeric ? " data-num" : ""}>${l}</button>`
            : `<button type="button" class="fdi-option-btn" ${a}-tog="${path}.${v}">${l}</button>`
        )
        .join("")}</div></div>`;
  const tog = (path: string, text: string) => `<button type="button" class="fdi-option-btn" ${a}-tog="${path}">${text}</button>`;
  const cycle = (path: string, name: string) => `<button type="button" class="fdi-option-btn" ${a}-cycle="${path}" data-name="${name}"></button>`;
  const show = (key: string, inner: string, cls = "anam-yn-detail") => `<div class="${cls}" ${a}-show="${key}">${inner}</div>`;
  return { opts, yn, textIn, numIn, numGroup, textGroup, select, chipRow, tog, cycle, show };
}

export interface BoundFormOptions {
  prefix: string;
  /** False while there is nothing to edit (no session) */
  ready: () => boolean;
  record: () => object;
  /** After the record changed: normalise, mark the session, redraw */
  changed: () => void;
  /** After a bound button set its value (cross-field rules) */
  afterClick?: (kind: BoundKind, path: string, value: unknown) => void;
  /** A button without a bound path; return true when it changed the record */
  otherClick?: (button: HTMLButtonElement) => boolean;
  /** A field without a bound path; return true when it was handled */
  otherField?: (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => boolean;
}

export function wireBoundForm(panel: HTMLElement, o: BoundFormOptions): void {
  const a = `data-${o.prefix}`;
  const onField = (e: Event) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (!o.ready()) return;
    const path = el.getAttribute(a);
    if (!path) {
      o.otherField?.(el);
      return;
    }
    let v: unknown = el.value;
    if ((el as HTMLInputElement).type === "number") {
      const n = parseFloat(el.value.replace(",", "."));
      v = Number.isFinite(n) ? n : null;
    } else if (el.tagName === "SELECT") v = el.value || null;
    setPath(o.record(), path, v);
    o.changed();
  };
  panel.addEventListener("input", onField);
  panel.addEventListener("change", onField);

  panel.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
    if (!b || !o.ready()) return;
    const d = o.record();
    const at = (kind: string) => b.getAttribute(`${a}-${kind}`);
    let kind: BoundKind;
    let path: string | null;
    let value: unknown;
    if ((path = at("yn"))) {
      kind = "yn";
      const val = b.dataset.val === "1";
      value = getPath(d, path) === val ? null : val;
    } else if ((path = at("tog"))) {
      kind = "tog";
      value = getPath(d, path) !== true;
    } else if ((path = at("pick"))) {
      kind = "pick";
      const val: unknown = b.hasAttribute("data-num") ? Number(b.dataset.val) : b.dataset.val;
      value = getPath(d, path) === val ? null : val;
    } else if ((path = at("cycle"))) {
      kind = "cycle";
      const cur = getPath(d, path);
      value = cur === null || cur === undefined ? true : cur === true ? false : null;
    } else {
      if (o.otherClick?.(b)) o.changed();
      return;
    }
    setPath(d, path, value);
    o.afterClick?.(kind, path, value);
    o.changed();
  });
}

/** Redraw every bound element from the record; `show` names the conditions of the `-show` blocks. */
export function paintBoundForm(panel: HTMLElement, prefix: string, d: object, show: Record<string, boolean>): void {
  const a = `data-${prefix}`;
  const each = (kind: string, fn: (el: HTMLElement, path: string) => void) =>
    panel.querySelectorAll<HTMLElement>(`[${a}${kind ? `-${kind}` : ""}]`).forEach((el) => fn(el, el.getAttribute(`${a}${kind ? `-${kind}` : ""}`) as string));
  // Fields follow the record, except the one being typed in
  each("", (el, path) => {
    if (document.activeElement === el) return;
    const v = getPath(d, path);
    (el as HTMLInputElement).value = v === null || v === undefined ? "" : String(v);
  });
  each("yn", (b, path) => b.classList.toggle("selected", getPath(d, path) === (b.dataset.val === "1")));
  each("tog", (b, path) => b.classList.toggle("selected", getPath(d, path) === true));
  each("pick", (b, path) => {
    const v = getPath(d, path);
    b.classList.toggle("selected", v !== null && v !== undefined && String(v) === b.dataset.val);
  });
  each("cycle", (b, path) => {
    const v = getPath(d, path);
    b.textContent = `${b.dataset.name}: ${v === true ? "da" : v === false ? "ne" : "—"}`;
    b.classList.toggle("selected", v === true);
    b.classList.toggle("dh-no", v === false);
  });
  each("show", (el, key) => {
    el.style.display = show[key] ? "" : "none";
  });
}
