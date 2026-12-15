import { SessionState } from "../model/session";
import { PARENT_LABELS, PARENT_RELATION_LABELS, ParentKey, normalizeParents } from "../model/parents";
import { boundHtml, paintBoundForm, wireBoundForm } from "./bound-form";

const PREFIX = "par";
const { chipRow } = boundHtml(PREFIX);

function headerHtml(key: ParentKey): string {
  const field = (path: string, label: string, type: string) =>
    `<div class="form-group"><label class="form-label">${label}
      <input type="${type}" class="form-input" data-${PREFIX}="${key}.${path}" autocomplete="off" /></label></div>`;
  return `<div class="q-parent" data-parent="${key}">
      <div class="q-parent-title">${PARENT_LABELS[key]}: osnovni podatki</div>
      ${chipRow("pick", `${key}.relation`, "Razmerje do preiskovanca", PARENT_RELATION_LABELS, "q-grid4")}
      <div class="demo-grid">
        ${field("name", "Ime", "text")}${field("surname", "Priimek", "text")}${field("birthDate", "Datum rojstva", "date")}${field("code", "Šifra", "text")}
      </div>
    </div>`;
}

/**
 * The basic-data header of a parent's questionnaire form (plan P13), as on
 * the paper forms. It edits the shared parents record, so the data entered
 * above one questionnaire head the parent's other forms too. Fields are bound
 * by attribute to ParentsData (bound-form.ts, prefix "par").
 */
export class ParentHeader {
  private key: ParentKey | null = null;

  /** `changed` runs after an edit, for the host's own titles and for its sibling parts. */
  constructor(private host: HTMLElement, private session: SessionState, changed: () => void) {
    wireBoundForm(host, {
      prefix: PREFIX,
      ready: () => this.session.hasSession(),
      record: () => this.session.getParents(),
      changed: () => {
        const d = this.session.getParents();
        Object.assign(d, normalizeParents(d));
        this.session.touch();
        this.paint();
        changed();
      },
    });
  }

  /** Show the header of one parent, or none. */
  show(key: ParentKey | null): void {
    if (key !== this.key) {
      this.key = key;
      this.host.innerHTML = key ? headerHtml(key) : "";
    }
    this.paint();
  }

  paint(): void {
    if (this.key && this.session.hasSession()) paintBoundForm(this.host, PREFIX, this.session.getParents(), {});
  }
}

/** True for the respondents whose form carries a parent's header. */
export function isParentKey(r: string): r is ParentKey {
  return r === "parent1" || r === "parent2";
}
