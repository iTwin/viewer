/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly IMJS_VIEWER_CLIENT_ID?: string;
  readonly IMJS_TRANSLATE_PROPERTIES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}