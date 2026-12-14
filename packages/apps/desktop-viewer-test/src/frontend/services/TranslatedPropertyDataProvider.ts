/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/
import type { PropertyRecord} from "@itwin/appui-abstract";
import { PropertyValueFormat, StandardTypeNames } from "@itwin/appui-abstract";
import type { PropertyCategory, PropertyData } from "@itwin/components-react";
import type { IModelConnection } from "@itwin/core-frontend";
import { IModelApp, NotifyMessageDetails, OutputMessagePriority, OutputMessageType } from "@itwin/core-frontend";
import { PresentationPropertyDataProvider } from "@itwin/presentation-components";

import { ITwinViewerApp } from "../app/ITwinViewerApp";
import { getPropertyLanguage, getTooltipLanguage, propertyLanguages, propertyTooltipKey, subscribeToPropertyLanguage } from "./propertyLanguage";

const translations = new Map<string, string>();
const batchSize = 32;
const batchCharacterLimit = 1024;
const cacheSize = 2000;

function isTextValue(record: PropertyRecord): boolean {
  const value = record.value;
  return value.valueFormat === PropertyValueFormat.Primitive
    && typeof value.value === "string"
    && value.displayValue === value.value
    && (record.property.typename === StandardTypeNames.String || record.property.typename === StandardTypeNames.Text)
    && !record.property.enum
    && !record.links
    && !/(?:^|[^a-z])(?:id|identifier|guid|uuid|code|name|url|uri|path|tag|number|mark|key|reference|serial)(?:$|[^a-z])/i.test(
      `${record.property.name.replace(/([a-z])([A-Z])/g, "$1 $2")} ${record.property.displayLabel}`
    )
    && (/^\p{L}+(?:[ ,.'\u2019-]+\p{L}+)+[.!?]?$/u.test(value.value)
      || /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]{2,}$/u.test(value.value));
}

function collectTexts(data: PropertyData): Set<string> {
  const texts = new Set<string>();
  const add = (text: string | undefined) => {
    if (text && /\p{L}/u.test(text))
      {texts.add(text);}
  };
  const collectCategory = (category: PropertyCategory) => {
    add(category.label);
    category.childCategories?.forEach(collectCategory);
  };
  const collectRecord = (record: PropertyRecord) => {
    add(record.property.displayLabel);
    if (isTextValue(record) && record.value.valueFormat === PropertyValueFormat.Primitive)
      {add(record.value.displayValue);}
    record.getChildrenRecords().forEach(collectRecord);
  };
  data.categories.forEach(collectCategory);
  Object.values(data.records).flat().forEach(collectRecord);
  return texts;
}

export async function translatePropertyData(
  data: PropertyData,
  sourceLanguage: string,
  language: string,
  tooltipLanguage: string,
  translate: (texts: string[], targetLanguage: string) => Promise<string[]>
): Promise<PropertyData> {
  const texts = collectTexts(data);

  const resolve = async (target: string): Promise<Map<string, string>> => {
    const resolved = new Map<string, string>();
    if (target === sourceLanguage)
      {return resolved;}
    const cacheKey = (text: string) => JSON.stringify([sourceLanguage, target, text]);
    const pending: string[] = [];
    texts.forEach((text) => {
      const cached = translations.get(cacheKey(text));
      if (cached === undefined)
        {pending.push(text);}
      else
        {resolved.set(text, cached);}
    });
    for (let i = 0; i < pending.length;) {
      const batch: string[] = [];
      let characters = 0;
      while (i < pending.length && batch.length < batchSize
        && (batch.length === 0 || characters + pending[i].length <= batchCharacterLimit)) {
        batch.push(pending[i]);
        characters += pending[i].length;
        i++;
      }
      const result = await translate(batch, target);
      if (result.length !== batch.length || result.some((item) => !item.trim()))
        {throw new Error("Translation API returned an invalid response.");}
      batch.forEach((text, index) => {
        resolved.set(text, result[index]);
        translations.set(cacheKey(text), result[index]);
        if (translations.size > cacheSize) {
          const oldest = translations.keys().next().value;
          if (oldest !== undefined)
            {translations.delete(oldest);}
        }
      });
    }
    return resolved;
  };
  const resolved = await resolve(language);
  const tooltipTranslations = tooltipLanguage === language ? resolved : await resolve(tooltipLanguage);

  const translatedCategory = (category: PropertyCategory): PropertyCategory => ({
    ...category,
    label: resolved.get(category.label) ?? category.label,
    childCategories: category.childCategories?.map(translatedCategory),
  });
  const translatedRecord = (record: PropertyRecord): PropertyRecord => {
    const original = record.value;
    let value = original;
    if (original.valueFormat === PropertyValueFormat.Primitive && isTextValue(record) && original.displayValue) {
      value = { ...original, displayValue: resolved.get(original.displayValue) ?? original.displayValue };
    } else if (original.valueFormat === PropertyValueFormat.Array) {
      value = { ...original, items: original.items.map(translatedRecord) };
    } else if (original.valueFormat === PropertyValueFormat.Struct) {
      value = {
        ...original,
        members: Object.fromEntries(Object.entries(original.members).map(([key, member]) => [key, translatedRecord(member)])),
      };
    }
    const result = record.copyWithNewValue(value, {
      ...record.property,
      displayLabel: resolved.get(record.property.displayLabel) ?? record.property.displayLabel,
    });
    const tooltipLabel = tooltipTranslations.get(record.property.displayLabel) ?? record.property.displayLabel;
    const originalText = original.valueFormat === PropertyValueFormat.Primitive ? original.displayValue : undefined;
    const tooltipValue = originalText && isTextValue(record)
      ? tooltipTranslations.get(originalText) ?? originalText
      : originalText;
    result.extendedData = {
      ...result.extendedData,
      [propertyTooltipKey]: { label: tooltipLabel, value: tooltipValue },
    };
    return result;
  };
  return {
    ...data,
    categories: data.categories.map(translatedCategory),
    records: Object.fromEntries(Object.entries(data.records).map(([key, records]) => [key, records.map(translatedRecord)])),
  };
}

export class TranslatedPropertyDataProvider extends PresentationPropertyDataProvider {
  private hasTranslationError = false;
  private readonly removeLanguageListener: () => void;

  public constructor(imodel: IModelConnection) {
    super({ imodel });
    this.removeLanguageListener = subscribeToPropertyLanguage(() => this.onDataChanged.raiseEvent());
  }

  public override [Symbol.dispose](): void {
    this.removeLanguageListener();
    super[Symbol.dispose]();
  }

  public override dispose(): void {
    this[Symbol.dispose]();
  }

  public override async getData(): Promise<PropertyData> {
    const data = await super.getData();
    const language = getPropertyLanguage();
    const tooltipLanguage = getTooltipLanguage();
    const isCurrent = () => language === getPropertyLanguage()
      && tooltipLanguage === getTooltipLanguage();
    try {
      const selectedLabel = data.label.value.valueFormat === PropertyValueFormat.Primitive
        ? data.label.value.displayValue
        : undefined;
      const sampleTexts = [...collectTexts(data)];
      if (selectedLabel && /\p{L}/u.test(selectedLabel))
        {sampleTexts.unshift(selectedLabel);}
      const sample = [...new Set(sampleTexts)].slice(0, 64).map((text) => text.slice(0, 2000));
      const needsDetection = sample.length > 0 && (language !== "original" || tooltipLanguage !== "original");
      const sourceLanguage = needsDetection ? await ITwinViewerApp.ipcCall.detectPropertyLanguage(sample) : "original";
      if (!isCurrent())
        {return data;}
      if (needsDetection && !propertyLanguages.includes(sourceLanguage))
        {throw new Error(`Unsupported detected language: ${sourceLanguage}`);}
      const displayTarget = language === "original" ? sourceLanguage : language;
      const tooltipTarget = tooltipLanguage === "original" ? sourceLanguage : tooltipLanguage;
      const translated = await translatePropertyData(data, sourceLanguage, displayTarget, tooltipTarget, async (texts, targetLanguage) => {
        if (!isCurrent())
          {throw new Error("Property language changed.");}
        return ITwinViewerApp.ipcCall.translateProperties({ texts, sourceLanguage, targetLanguage });
      });
      this.hasTranslationError = false;
      return translated;
    } catch (error) {
      if (!isCurrent())
        {return data;}
      console.error("Property translation failed", error);
      if (!this.hasTranslationError) {
        IModelApp.notifications.outputMessage(new NotifyMessageDetails(
          OutputMessagePriority.Error,
          "Property translation failed. Showing original properties.",
          "Check that the local translation API is running, then select an element again.",
          OutputMessageType.Sticky
        ));
        this.hasTranslationError = true;
      }
      return data;
    }
  }
}
