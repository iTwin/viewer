/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/
export const propertyLanguages = (
  "af am ar ast az ba be bg bn br bs ca ceb cs cy da de el en es et fa ff fi fr fy ga gd gl gu ha he hi hr ht hu hy id ig ilo is it ja jv ka kk km kn ko lb lg ln lo lt lv mg mk ml mn mr ms my ne nl no ns oc or pa pl ps pt ro ru sd si sk sl so sq sr ss su sv sw ta th tl tn tr uk ur uz vi wo xh yi yo zh zu"
).split(" ");
export const propertyTooltipKey = "desktopViewerTranslationTooltip";

let language = "original";
let tooltipLanguage = "en";
const listeners = new Set<() => void>();

export function getPropertyLanguage(): string {
  return language;
}

export function setPropertyLanguage(next: string): void {
  setLanguage(next, language, (value) => { language = value; });
}

export function getTooltipLanguage(): string {
  return tooltipLanguage;
}

export function setTooltipLanguage(next: string): void {
  setLanguage(next, tooltipLanguage, (value) => { tooltipLanguage = value; });
}

function setLanguage(next: string, current: string, update: (value: string) => void): void {
  if (next !== "original" && !propertyLanguages.includes(next))
    {throw new Error(`Unsupported property language: ${next}`);}
  if (next === current)
    {return;}
  update(next);
  listeners.forEach((listener) => listener());
}

export function subscribeToPropertyLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
