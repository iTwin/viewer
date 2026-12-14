const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const { PropertyRecord, PropertyValueFormat } = require("@itwin/appui-abstract");
let providerData;
let ipcTranslate;
let ipcDetect = async () => "en";
let changes = 0;
const notifications = [];

const languageFilename = path.resolve(__dirname, "../src/frontend/services/propertyLanguage.ts");
const languageModule = new Module(languageFilename, module);
languageModule._compile(ts.transpileModule(fs.readFileSync(languageFilename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, languageFilename);
const { setPropertyLanguage, setTooltipLanguage, propertyTooltipKey } = languageModule.exports;

const filename = path.resolve(__dirname, "../src/frontend/services/TranslatedPropertyDataProvider.ts");
const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = module.paths;
const originalRequire = loaded.require.bind(loaded);
loaded.require = (name) => {
  if (name === "@itwin/presentation-components")
    return { PresentationPropertyDataProvider: class {
      onDataChanged = { raiseEvent: () => changes++ };
      async getData() { return providerData; }
      [Symbol.dispose]() {}
    } };
  if (name === "./propertyLanguage")
    return languageModule.exports;
  if (name === "@itwin/core-frontend")
    return {
      IModelApp: { notifications: { outputMessage: (message) => notifications.push(message) } },
      NotifyMessageDetails: class { constructor(_priority, message) { this.message = message; } },
      OutputMessagePriority: { Error: 10 },
      OutputMessageType: { Sticky: 2 },
    };
  if (name === "../app/ITwinViewerApp")
    return { ITwinViewerApp: { ipcCall: {
      translateProperties: (request) => ipcTranslate(request),
      detectPropertyLanguage: (texts) => ipcDetect(texts),
    } } };
  return originalRequire(name);
};
loaded._compile(source, filename);
const { translatePropertyData, TranslatedPropertyDataProvider } = loaded.exports;

const text = (name, label, value) => new PropertyRecord(
  { valueFormat: PropertyValueFormat.Primitive, value, displayValue: value },
  { name, displayLabel: label, typename: "string" }
);

test("translates nested labels and prose without changing raw values or identifiers", async () => {
  const prose = text("Description", "Description", "Concrete wall");
  const identifier = text("elementName", "Element name", "Lobby wall");
  const numeric = new PropertyRecord(
    { valueFormat: PropertyValueFormat.Primitive, value: 12, displayValue: "12 m" },
    { name: "length", displayLabel: "Length", typename: "double" }
  );
  const nested = new PropertyRecord(
    { valueFormat: PropertyValueFormat.Struct, members: { prose, identifier, numeric } },
    { name: "nested", displayLabel: "Details", typename: "struct" }
  );
  prose.isReadonly = true;
  const data = {
    label: text("item", "Item", "Model name"),
    categories: [{ name: "cat", label: "Category", expand: true, childCategories: [{ name: "child", label: "Child category", expand: true }] }],
    records: { cat: [nested, text("other", "Description", "Concrete wall")] },
  };
  const requests = [];
  const result = await translatePropertyData(data, "en", "ru", "en", async (batch) => {
    requests.push(...batch);
    return batch.map((item) => `ru:${item}`);
  });
  assert.equal(requests.filter((item) => item === "Concrete wall").length, 1);
  assert.equal(result.categories[0].name, "cat");
  assert.equal(result.categories[0].label, "ru:Category");
  assert.equal(result.categories[0].childCategories[0].label, "ru:Child category");
  const translated = result.records.cat[0].value.members;
  assert.equal(translated.prose.value.displayValue, "ru:Concrete wall");
  assert.equal(translated.prose.value.value, "Concrete wall");
  assert.deepEqual(translated.prose.extendedData[propertyTooltipKey], { label: "Description", value: "Concrete wall" });
  assert.equal(translated.prose.isReadonly, true);
  assert.equal(translated.identifier.value.displayValue, "Lobby wall");
  assert.equal(translated.numeric.value.displayValue, "12 m");
  assert.equal(prose.value.displayValue, "Concrete wall");
  assert.equal(data.categories[0].label, "Category");
  assert.equal(result.label.value.displayValue, "Model name");
  await translatePropertyData(data, "en", "ru", "en", async () => { throw new Error("cache was not used"); });
  const french = await translatePropertyData(data, "en", "fr", "en", async (batch) => batch.map((item) => `fr:${item}`));
  assert.equal(french.records.cat[0].value.members.prose.value.displayValue, "fr:Concrete wall");
});

test("translates array entries and leaves enum values unchanged", async () => {
  const enumValue = text("status", "Status", "In progress");
  enumValue.property.enum = { choices: [] };
  const array = new PropertyRecord(
    { valueFormat: PropertyValueFormat.Array, items: [text("entry", "Array entry", "Solid concrete"), enumValue], itemsTypeName: "string" },
    { name: "array", displayLabel: "Array", typename: "array" }
  );
  const data = { label: text("model", "Model", "Model"), categories: [], records: { cat: [array] } };
  const result = await translatePropertyData(data, "en", "ru", "en", async (batch) => batch.map((item) => `ru:${item}`));
  assert.equal(result.records.cat[0].value.items[0].value.displayValue, "ru:Solid concrete");
  assert.equal(result.records.cat[0].value.items[1].value.displayValue, "In progress");
});

test("batches requests and reports translation failures", async () => {
  const data = {
    label: text("model", "Model", "Model"),
    categories: [],
    records: { cat: Array.from({ length: 65 }, (_, i) => text(`p${i}`, `Batch label ${i}`, "x")) },
  };
  const batches = [];
  await translatePropertyData(data, "en", "ru", "en", async (batch) => {
    batches.push(batch.length);
    return batch.map((item) => `ru:${item}`);
  });
  assert.deepEqual(batches, [32, 32, 1]);
  const failureData = { ...data, records: { cat: [text("failure", "Unique failure label", "x")] } };
  await assert.rejects(translatePropertyData(failureData, "en", "ru", "en", async () => { throw new Error("service unavailable"); }), /service unavailable/);
});

test("limits the total size of batches containing long labels", async () => {
  const data = {
    label: text("model", "Model", "Model"),
    categories: [],
    records: { cat: [
      text("a", "Long A " + "a".repeat(600), "x"),
      text("b", "Long B " + "b".repeat(500), "x"),
      text("c", "Long C " + "c".repeat(500), "x"),
      text("d", "Long D " + "d".repeat(1500), "x"),
    ] },
  };
  const batches = [];
  await translatePropertyData(data, "en", "ru", "en", async (batch) => {
    batches.push(batch.map((item) => item.length));
    return batch.map((item) => `ru:${item}`);
  });
  assert.deepEqual(batches.map((batch) => batch.length), [1, 2, 1]);
  assert.ok(batches.every((batch) => batch.length === 1 || batch.reduce((sum, length) => sum + length, 0) <= 1024));
});

test("notifies on service failure, returns original data and retries", async () => {
  providerData = { label: text("model", "Model", "Model"), categories: [], records: { cat: [text("p", "Retry unique label", "x")] } };
  setPropertyLanguage("ru");
  ipcTranslate = async () => { throw new Error("offline"); };
  const provider = new TranslatedPropertyDataProvider({});
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.equal(await provider.getData(), providerData);
    assert.equal(await provider.getData(), providerData);
    assert.equal(notifications.length, 1);
    assert.match(notifications[0].message, /translation failed/i);
    ipcTranslate = async ({ texts, targetLanguage }) => texts.map((item) => `${targetLanguage}:${item}`);
    const result = await provider.getData();
    assert.equal(result.records.cat[0].property.displayLabel, "ru:Retry unique label");
  } finally {
    console.error = originalError;
    provider.dispose();
  }
});

test("language selection refreshes the provider and English bypasses translation", async () => {
  providerData = { label: text("model", "Model", "Model"), categories: [], records: { cat: [text("p", "Language test", "x")] } };
  setPropertyLanguage("en");
  const provider = new TranslatedPropertyDataProvider({});
  ipcTranslate = async () => { throw new Error("English should not invoke translation"); };
  assert.deepEqual((await provider.getData()).records.cat[0].extendedData[propertyTooltipKey], { label: "Language test", value: "x" });
  ipcTranslate = async ({ texts, targetLanguage }) => texts.map((item) => `${targetLanguage}:${item}`);
  const before = changes;
  setPropertyLanguage("fr");
  assert.equal(changes, before + 1);
  assert.equal((await provider.getData()).records.cat[0].property.displayLabel, "fr:Language test");
  setPropertyLanguage("ru");
  assert.equal((await provider.getData()).records.cat[0].property.displayLabel, "ru:Language test");
  setPropertyLanguage("en");
  assert.equal((await provider.getData()).records.cat[0].property.displayLabel, "Language test");
  provider.dispose();
  const after = changes;
  setPropertyLanguage("fr");
  assert.equal(changes, after);
  assert.throws(() => setPropertyLanguage("invalid"), /Unsupported/);
});

test("selector renders model languages and the selected option", () => {
  const componentFilename = path.resolve(__dirname, "../src/frontend/components/PropertyLanguageSelector.tsx");
  const componentModule = new Module(componentFilename, module);
  componentModule.filename = componentFilename;
  componentModule.paths = module.paths;
  const componentRequire = componentModule.require.bind(componentModule);
  componentModule.require = (name) => name === "../services/propertyLanguage" ? languageModule.exports : componentRequire(name);
  componentModule._compile(ts.transpileModule(fs.readFileSync(componentFilename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, componentFilename);
  setPropertyLanguage("ru");
  const html = require("react-dom/server").renderToStaticMarkup(
    require("react").createElement(componentModule.exports.PropertyLanguageSelector)
  );
  assert.match(html, /Property language/);
  assert.match(html, /value="ru" selected=""/);
  assert.match(html, /Tooltip language/);
  assert.doesNotMatch(html, /iModel language/);
  assert.equal((html.match(/<option /g) ?? []).length, 202);
});

test("tooltip marker exposes translated labels and values", () => {
  const react = require("react");
  const componentFilename = path.resolve(__dirname, "../src/frontend/components/PropertyTranslationTooltip.tsx");
  const componentModule = new Module(componentFilename, module);
  componentModule.filename = componentFilename;
  componentModule.paths = module.paths;
  const componentRequire = componentModule.require.bind(componentModule);
  componentModule.require = (name) => {
    if (name === "../services/propertyLanguage")
      return languageModule.exports;
    return componentRequire(name);
  };
  componentModule._compile(ts.transpileModule(fs.readFileSync(componentFilename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, componentFilename);
  const property = text("p", "Описание", "x");
  property.extendedData = { [propertyTooltipKey]: { label: "Description", value: "Concrete wall" } };
  const html = require("react-dom/server").renderToStaticMarkup(
    react.createElement(componentModule.exports.PropertyTranslationTooltip, { property })
  );
  assert.match(html, /data-viewer-tooltip-label="Description"/);
  assert.match(html, /data-viewer-tooltip-value="Concrete wall"/);
  delete property.extendedData;
  assert.equal(require("react-dom/server").renderToStaticMarkup(
    react.createElement(componentModule.exports.PropertyTranslationTooltip, { property })
  ), "");

  const previousHTMLElement = global.HTMLElement;
  global.HTMLElement = class {
    constructor() { this.title = "Original"; }
    closest() {
      return {
        parentElement: {
          matches: () => true,
          querySelector: () => ({ dataset: { viewerTooltipLabel: "Translated" } }),
        },
        classList: { contains: () => true },
      };
    }
    getAttribute() { return this.title; }
    setAttribute(_name, value) { this.title = value; }
    removeAttribute() { this.title = null; }
  };
  try {
    const target = new global.HTMLElement();
    componentModule.exports.showPropertyTooltip(target);
    assert.equal(target.title, "Translated");
    target.title = "Recycled original";
    componentModule.exports.showPropertyTooltip(target);
    componentModule.exports.restorePropertyTooltip(target);
    assert.equal(target.title, "Recycled original");
    componentModule.exports.showPropertyTooltip(target);
    target.title = "Updated by grid";
    componentModule.exports.restorePropertyTooltip(target);
    assert.equal(target.title, "Updated by grid");
  } finally {
    global.HTMLElement = previousHTMLElement;
  }
});

test("translates non-English source into display and tooltip languages without changing originals", async () => {
  const record = text("Description", "Описание", "Бетонная стена");
  record.description = "existing description";
  record.extendedData = { existing: "metadata" };
  const data = { label: text("model", "Model", "Model"), categories: [{ name: "cat", label: "Материалы", expand: true }], records: { cat: [record] } };
  const requests = [];
  const translate = async (batch, target) => {
    requests.push({ batch, target });
    return batch.map((item) => `${target}:${item}`);
  };
  const result = await translatePropertyData(data, "ru", "fr", "en", translate);
  const translated = result.records.cat[0];
  assert.equal(result.categories[0].label, "fr:Материалы");
  assert.equal(translated.property.displayLabel, "fr:Описание");
  assert.equal(translated.value.displayValue, "fr:Бетонная стена");
  assert.equal(translated.value.value, "Бетонная стена");
  assert.deepEqual(translated.extendedData[propertyTooltipKey], { label: "en:Описание", value: "en:Бетонная стена" });
  assert.equal(translated.extendedData.existing, "metadata");
  assert.equal(translated.description, "existing description");
  assert.equal(record.property.displayLabel, "Описание");
  assert.deepEqual(requests.map((request) => request.target), ["fr", "en"]);
  const originalTooltip = await translatePropertyData(data, "ru", "fr", "ru", translate);
  assert.deepEqual(originalTooltip.records.cat[0].extendedData[propertyTooltipKey], { label: "Описание", value: "Бетонная стена" });
  const calls = requests.length;
  await translatePropertyData(data, "ru", "en", "en", translate);
  assert.equal(requests.length, calls);
  await translatePropertyData(data, "uk", "en", "en", translate);
  assert.equal(requests.length, calls + 1);
});

test("display and tooltip language changes refresh the provider", async () => {
  setPropertyLanguage("en");
  setTooltipLanguage("en");
  const provider = new TranslatedPropertyDataProvider({});
  const before = changes;
  setPropertyLanguage("ru");
  setTooltipLanguage("fr");
  assert.equal(changes, before + 2);
  provider.dispose();
  setPropertyLanguage("en");
  setTooltipLanguage("en");
});

test("automatically detects the source and translates the selected tooltip language", async () => {
  providerData = { label: text("model", "Model", "Model"), categories: [], records: { cat: [text("p", "Описание", "Бетонная стена")] } };
  setPropertyLanguage("original");
  setTooltipLanguage("bn");
  const provider = new TranslatedPropertyDataProvider({});
  const requests = [];
  ipcDetect = async (texts) => {
    assert.ok(texts.includes("Описание"));
    return "ru";
  };
  ipcTranslate = async (request) => {
    requests.push(request);
    return request.texts.map((item) => `bn:${item}`);
  };
  try {
    const result = await provider.getData();
    assert.equal(result.records.cat[0].property.displayLabel, "Описание");
    assert.deepEqual(result.records.cat[0].extendedData[propertyTooltipKey], { label: "bn:Описание", value: "bn:Бетонная стена" });
    assert.equal(requests[0].sourceLanguage, "ru");
    assert.equal(requests[0].targetLanguage, "bn");
  } finally {
    provider.dispose();
    ipcDetect = async () => "en";
    setTooltipLanguage("en");
  }
});

test("language changes stop remaining batches of an outdated request", async () => {
  providerData = {
    label: text("model", "Model", "Model"),
    categories: [],
    records: { cat: Array.from({ length: 33 }, (_, i) => text(`p${i}`, `Obsolete batch ${i}`, "x")) },
  };
  setPropertyLanguage("ru");
  const provider = new TranslatedPropertyDataProvider({});
  let resolveFirst;
  let calls = 0;
  ipcTranslate = ({ texts }) => {
    calls++;
    return new Promise((resolve) => { resolveFirst = () => resolve(texts.map((item) => `ru:${item}`)); });
  };
  const pending = provider.getData();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 1);
  setPropertyLanguage("en");
  resolveFirst();
  assert.equal(await pending, providerData);
  assert.equal(calls, 1);
  provider.dispose();
});
