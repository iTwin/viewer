/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/
import { useSyncExternalStore } from "react";

import {
  getPropertyLanguage, getTooltipLanguage, propertyLanguages,
  setPropertyLanguage, setTooltipLanguage, subscribeToPropertyLanguage,
} from "../services/propertyLanguage";

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
const options = propertyLanguages.map((code) => ({
  code,
  name: code === "ns" ? "Northern Sotho" : languageNames.of(code) ?? code,
})).sort((a, b) => a.name.localeCompare(b.name));

export function PropertyLanguageSelector() {
  const language = useSyncExternalStore(subscribeToPropertyLanguage, getPropertyLanguage, getPropertyLanguage);
  const tooltip = useSyncExternalStore(subscribeToPropertyLanguage, getTooltipLanguage, getTooltipLanguage);
  const selector = (id: string, label: string, value: string, onChange: (value: string) => void) => (
    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
      <label htmlFor={id} style={{ flex: "0 0 125px" }}>{label}</label>
      <select id={id} style={{ flex: 1, minWidth: 0 }} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="original">Original (iModel)</option>
        {options.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
      </select>
    </div>
  );
  return (
    <div style={{ padding: "8px", display: "flex", flexDirection: "column", gap: "4px" }}>
      {selector("property-language", "Property language", language, setPropertyLanguage)}
      {selector("tooltip-language", "Tooltip language", tooltip, setTooltipLanguage)}
    </div>
  );
}
