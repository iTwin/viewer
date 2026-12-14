/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/
import type { PropertyRecord } from "@itwin/appui-abstract";

import { propertyTooltipKey } from "../services/propertyLanguage";

export function PropertyTranslationTooltip({ property }: { property: PropertyRecord }) {
  const data: unknown = property.extendedData?.[propertyTooltipKey];
  if (typeof data !== "object" || data === null || !("label" in data) || typeof data.label !== "string")
    {return null;}
  const value = "value" in data && typeof data.value === "string" ? data.value : "";
  return <span hidden data-viewer-tooltip-label={data.label} data-viewer-tooltip-value={value} />;
}

const originalTitles = new WeakMap<HTMLElement, { original: string | null; applied: string }>();

export function showPropertyTooltip(target: EventTarget | null): void {
  if (!(target instanceof HTMLElement))
    {return;}
  const cell = target.closest(".components-property-record-label, .components-property-record-value");
  const row = cell?.parentElement;
  if (!cell || !row?.matches(".components-property-record--horizontal, .components-property-record--vertical"))
    {return;}
  const marker = row.querySelector<HTMLElement>("[data-viewer-tooltip-label]");
  if (!marker)
    {return;}
  const title = cell.classList.contains("components-property-record-label")
    ? marker.dataset.viewerTooltipLabel
    : marker.dataset.viewerTooltipValue;
  if (title === undefined)
    {return;}
  // App UI's label renderer hardcodes its title; override only the hovered property cell.
  const currentTitle = target.getAttribute("title");
  const previous = originalTitles.get(target);
  const original = previous?.applied === currentTitle ? previous.original : currentTitle;
  originalTitles.set(target, { original, applied: title });
  target.setAttribute("title", title);
}

export function restorePropertyTooltip(target: EventTarget | null): void {
  if (!(target instanceof HTMLElement))
    {return;}
  const title = originalTitles.get(target);
  if (!title)
    {return;}
  if (target.getAttribute("title") === title.applied) {
    if (title.original === null)
      {target.removeAttribute("title");}
    else
      {target.setAttribute("title", title.original);}
  }
  originalTitles.delete(target);
}
