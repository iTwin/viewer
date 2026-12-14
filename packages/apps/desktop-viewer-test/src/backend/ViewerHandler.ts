/*---------------------------------------------------------------------------------------------
* Copyright (c) Bentley Systems, Incorporated. All rights reserved.
* See LICENSE.md in the project root for license terms and full copyright notice.
*--------------------------------------------------------------------------------------------*/


import { existsSync } from "node:fs";

import { IModelHost, IpcHandler } from "@itwin/core-backend";
import { InternetConnectivityStatus } from "@itwin/core-common";
import { ElectronMainAuthorization } from "@itwin/electron-authorization/Main";
import type {
  OpenDialogOptions,
  OpenDialogReturnValue,
  SaveDialogOptions,
  SaveDialogReturnValue,
} from "electron";
import { dialog, Menu } from "electron";
import * as minimist from "minimist";

import type {
  ViewerConfig,
  ViewerFile,
  ViewerIpc,
  ViewerSettings,
} from "../common/ViewerConfig";
import { channelName } from "../common/ViewerConfig";
import { getAppEnvVar } from "./AppInfo";
import UserSettings from "./UserSettings";

class ViewerHandler extends IpcHandler implements ViewerIpc {
  private static _authInitialized = false;

  public get channelName() {
    return channelName;
  }
  /**
   * create the config object to send to the frontend
   * @returns Promise<ViewerConfig>
   */
  public async getConfig(): Promise<ViewerConfig> {
    const parsedArgs = minimist(process.argv.slice(2)); // first two arguments are .exe name and the path to ViewerMain.js. Skip them.
    return {
      snapshotName: parsedArgs._[0] ?? getAppEnvVar("SNAPSHOT"),
      clientId: getAppEnvVar("CLIENT_ID") ?? "",
      redirectUri: getAppEnvVar("REDIRECT_URI") ?? "",
      issuerUrl: getAppEnvVar("ISSUER_URL"),
    };
  }
  /**
   * Open file dialog
   * @param options
   * @returns
   */
  public async openFile(
    options: OpenDialogOptions
  ): Promise<OpenDialogReturnValue> {
    return dialog.showOpenDialog(options);
  }

  public async translateProperties({ texts, sourceLanguage, targetLanguage }: { texts: string[]; sourceLanguage: string; targetLanguage: string }): Promise<string[]> {
    const response = await fetch("http://127.0.0.1:8765/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts, source_language: sourceLanguage, target_language: targetLanguage }),
      signal: AbortSignal.timeout(300_000),
    });
    if (!response.ok)
      {throw new Error(`Translation API failed (${response.status}): ${await response.text()}`);}

    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("translations" in body)
      || !Array.isArray(body.translations) || body.translations.length !== texts.length
      || !body.translations.every((translation: unknown) => typeof translation === "string" && translation.trim().length > 0))
      {throw new Error("Translation API returned an invalid response.");}
    return body.translations;
  }

  public async detectPropertyLanguage(texts: string[]): Promise<string> {
    const response = await fetch("http://127.0.0.1:8765/detect-language", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok)
      {throw new Error(`Language detection failed (${response.status}): ${await response.text()}`);}
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("language" in body)
      || typeof body.language !== "string" || !body.language)
      {throw new Error("Language detection returned an invalid response.");}
    return body.language;
  }

  /**
   * Save file dialog
   * @param options
   * @returns
   */
  public async saveFile(
    options: SaveDialogOptions
  ): Promise<SaveDialogReturnValue> {
    return dialog.showSaveDialog(options);
  }

  /**
   * Get user settings
   * @returns ViewerSettings
   */
  public async getSettings(): Promise<ViewerSettings> {
    return UserSettings.settings;
  }

  /**
   * Add a recent file
   * @param file
   */
  public async addRecentFile(file: ViewerFile): Promise<void> {
    UserSettings.addRecent(file);
  }

  /**
   * Remove file from recent settings
   * @param file
   */
  public async removeRecentFile(file: ViewerFile): Promise<void> {
    UserSettings.removeRecent(file);
  }

  /**
   * Check if file exists in the given path, returns false if path is blank
   * @param file
   */
  public async checkFileExists(file: ViewerFile): Promise<boolean> {
    return file.path ? existsSync(file.path) : false;
  }

  /**
   * Changes due to connectivity status
   * @param connectivityStatus
   */
  public async setConnectivity(
    connectivityStatus: InternetConnectivityStatus
  ): Promise<void> {
    const downloadMenuItem =
      Menu.getApplicationMenu()?.getMenuItemById("download-menu-item");
    if (connectivityStatus === InternetConnectivityStatus.Offline) {
      // offline, disable the download menu item
      if (downloadMenuItem) {
        downloadMenuItem.enabled = false;
      }
    } else if (connectivityStatus === InternetConnectivityStatus.Online) {
      if (!ViewerHandler._authInitialized) {
        // we are online now and were not before so configure the auth backend
        const clientId = getAppEnvVar("CLIENT_ID") ?? "";
        const scopes = getAppEnvVar("SCOPE") ?? "";
        const redirectUri = getAppEnvVar("REDIRECT_URI") ?? "";
        const issuerUrl = getAppEnvVar("ISSUER_URL");

        const authClient = new ElectronMainAuthorization({
          clientId,
          scopes,
          redirectUris: [redirectUri],
          issuerUrl: issuerUrl || undefined,
        });
        await authClient.signInSilent();
        IModelHost.authorizationClient = authClient;
        ViewerHandler._authInitialized = true;
      }
      if (downloadMenuItem) {
        // online so enable the download menu item
        downloadMenuItem.enabled = true;
      }
    }
  }
}

export default ViewerHandler;
