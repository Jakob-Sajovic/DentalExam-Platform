/**
 * The tap-a-tooth chart shared by the per-tooth findings, the KEP chart and
 * BEWE: 16 columns per jaw row in two halves of 8 (they stack at phone width,
 * each half headed by its quadrant), the quadrant cross, and one button per
 * tooth with its number and a marks line the controller fills in.
 */

import { chartJaws, ChartJaw, Dentition } from "../model/dentition";
import { halfQuadrant, jawBreakClass, quadrantLabelsHtml } from "./quadrant-cross";

/** Chart markup for the dentition; `empty` is the hint shown when there are no teeth (infant). */
export function toothGridHtml(d: Dentition, empty: string): string {
  // Each half is headed by its own quadrant (1–4, primary 5–8) when the halves stack
  const half = (jaw: ChartJaw, from: number) =>
    `<div class="find-half" data-q="${halfQuadrant(jaw.slots.slice(from, from + 8))}">${jaw.slots.slice(from, from + 8).map((t) =>
      t === null ? `<span class="find-tooth find-empty"></span>` : `<button type="button" class="find-tooth" data-tooth="${t}"><span class="find-num">${t}</span><span class="find-marks"></span></button>`
    ).join("")}</div>`;
  const jaws = chartJaws(d);
  return jaws.length
    ? `<div class="q-cross q-halves">${jaws.map((j, i) => `<div class="find-jaw ${jawBreakClass(jaws, i)}"><div class="root-caries-jaw-label">${j.label}</div><div class="find-row">${half(j, 0)}${half(j, 8)}</div></div>`).join("")}${quadrantLabelsHtml(d)}</div>`
    : `<p class="form-hint">${empty}</p>`;
}
