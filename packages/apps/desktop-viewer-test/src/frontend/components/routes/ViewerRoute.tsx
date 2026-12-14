/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/

import {
  Viewer,
  ViewerContentToolsProvider,
  ViewerNavigationToolsProvider,
  ViewerStatusbarItemsProvider,
} from "@itwin/desktop-viewer-react";
import { MeasureToolsUiItemsProvider } from "@itwin/measure-tools-react";
import {
  AncestorsNavigationControls,
  CopyPropertyTextContextMenuItem,
  createPropertyGrid,
  ShowHideEmptyValuesSettingsMenuItem,
} from "@itwin/property-grid-react";
import {
  CategoriesTreeComponent,
  createTreeWidget,
  ModelsTreeComponent,
} from "@itwin/tree-widget-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import { viewerRpcs } from "../../../common/ViewerConfig";
import { IModelMergeItemsProvider } from "../../extensions";
import {
  unifiedSelectionStorage,
} from "../../selectionStorage";
import { setPropertyLanguage } from "../../services/propertyLanguage";
import { TranslatedPropertyDataProvider } from "../../services/TranslatedPropertyDataProvider";
import { PropertyLanguageSelector } from "../PropertyLanguageSelector";
import { PropertyTranslationTooltip, restorePropertyTooltip, showPropertyTooltip } from "../PropertyTranslationTooltip";

if (import.meta.env.IMJS_TRANSLATE_PROPERTIES === "true")
  {setPropertyLanguage("ru");}

export interface ViewerRouteState {
  filePath?: string;
}

export const ViewerRoute = () => {
  const location = useLocation();
  const [filePath, setFilePath] = useState<string>();

  useEffect(() => {
    const routeState = location?.state as ViewerRouteState | undefined;
    if (routeState?.filePath) {
      setFilePath(routeState?.filePath);
    }
  }, [location?.state]);

  return filePath ? (
    <Viewer
      clientId={import.meta.env.IMJS_VIEWER_CLIENT_ID ?? ""}
      rpcInterfaces={viewerRpcs}
      filePath={filePath}
      uiProviders={[
        new ViewerNavigationToolsProvider(),
        new ViewerContentToolsProvider({
          vertical: {
            measureGroup: false,
          },
        }),
        new ViewerStatusbarItemsProvider(),
        {
          id: "TreeWidgetUIProvider",
          getWidgets: () => [
            createTreeWidget({
              trees: [
                {
                  id: ModelsTreeComponent.id,
                  getLabel: () => ModelsTreeComponent.getLabel(),
                  render: (props) => (
                    <ModelsTreeComponent
                      getSchemaContext={(iModel) => iModel.schemaContext}
                      density={props.density}
                      selectionStorage={unifiedSelectionStorage}
                      selectionMode={"extended"}
                      onPerformanceMeasured={props.onPerformanceMeasured}
                      onFeatureUsed={props.onFeatureUsed}
                    />
                  ),
                },
                {
                  id: CategoriesTreeComponent.id,
                  getLabel: () => CategoriesTreeComponent.getLabel(),
                  render: (props) => (
                    <CategoriesTreeComponent
                      getSchemaContext={(iModel) => iModel.schemaContext}
                      density={props.density}
                      selectionStorage={unifiedSelectionStorage}
                      onPerformanceMeasured={props.onPerformanceMeasured}
                      onFeatureUsed={props.onFeatureUsed}
                    />
                  ),
                },
              ],
              onPerformanceMeasured: (feature, elapsedTime) => {
                console.log(`TreeWidget [${feature}] took ${elapsedTime} ms`);
              },
              onFeatureUsed: (feature) => {
                console.log(`TreeWidget [${feature}] used`);
              },
            }),
          ],
        },
        {
          id: "PropertyWidgetUIProvider",
          getWidgets: () => {
            const grid = createPropertyGrid({
              createDataProvider: (imodel) => new TranslatedPropertyDataProvider(imodel),
              actionButtonRenderers: [
                ({ property }) => <PropertyTranslationTooltip property={property} />,
              ],
              actionButtonWidth: 0,
              autoExpandChildCategories: true,
              ancestorsNavigationControls: (props) => (
                <AncestorsNavigationControls {...props} />
              ),
              contextMenuItems: [
                (props) => <CopyPropertyTextContextMenuItem {...props} />,
              ],
              settingsMenuItems: [
                (props) => (
                  <ShowHideEmptyValuesSettingsMenuItem
                    {...props}
                    persist={true}
                  />
                ),
              ],
              selectionStorage: unifiedSelectionStorage,
            });
            return [{
              ...grid,
              content: (
                <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                  <PropertyLanguageSelector />
                  <div
                    style={{ flex: 1, minHeight: 0 }}
                    onMouseOverCapture={(event) => showPropertyTooltip(event.target)}
                    onMouseMoveCapture={(event) => showPropertyTooltip(event.target)}
                    onMouseOutCapture={(event) => restorePropertyTooltip(event.target)}
                    onFocusCapture={(event) => showPropertyTooltip(event.target)}
                    onBlurCapture={(event) => restorePropertyTooltip(event.target)}
                  >{grid.content}</div>
                </div>
              ),
            }];
          },
        },
        new MeasureToolsUiItemsProvider(),
        new IModelMergeItemsProvider(),
      ]}
      enablePerformanceMonitors={true}
      selectionStorage={unifiedSelectionStorage}
      selectionScopes={{
        active: "element",
        available: availableSelectionScopes,
      }}
    />
  ) : null;
};

const availableSelectionScopes = {
  element: {
    label: "Element",
    def: { id: "element" as const },
  },
  assembly: {
    label: "Assembly",
    def: { id: "element" as const, ancestorLevel: 1 },
  },
  "top-assembly": {
    label: "Top assembly",
    def: { id: "element" as const, ancestorLevel: -1 },
  },
};
