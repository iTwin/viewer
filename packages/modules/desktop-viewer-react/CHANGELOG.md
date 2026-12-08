# Change Log - @itwin/desktop-viewer-react

This log was last generated on Tue, 08 Dec 2026 20:06:50 GMT and should not be manually modified.

## 5.3.1
Tue, 08 Dec 2026 20:06:50 GMT

### Patches

- Version-only release to configure npm trusted publishing

## 5.3.0
Wed, 25 Nov 2026 00:33:03 GMT

### Minor changes

- Support React 19 in addition to React 18.

## 5.2.0
Tue, 24 Nov 2026 19:39:18 GMT

### Minor changes

- Add support for Electron 42 and @itwin/electron-authorization 0.23. To use Electron 42, upgrade @itwin/core-electron to 5.10.0 or later within the 5.x series.

## 5.1.1
Thu, 23 Jul 2026 14:57:23 GMT

_Version update only_

## 5.1.0
Thu, 09 Apr 2026 13:52:13 GMT

### Minor changes

- Added support for Electron versions 37-41

## 5.0.1
Thu, 04 Sep 2025 14:24:17 GMT

_Version update only_

## 5.0.0
Thu, 03 Jul 2025 10:36:27 GMT

### Breaking changes

- See [release notes](https://github.com/iTwin/viewer/blob/master/releases/CHANGELOG-5.0.md).

## 4.3.6
Thu, 01 May 2025 21:20:17 GMT

_Version update only_

## 4.3.5
Fri, 14 Mar 2025 00:25:22 GMT

_Version update only_

## 4.3.4
Mon, 13 Jan 2025 18:37:59 GMT

_Version update only_

## 4.3.3
Fri, 01 Nov 2024 14:07:47 GMT

_Version update only_

## 4.3.2
Thu, 22 Aug 2024 08:01:56 GMT

_Version update only_

## 4.3.1
Mon, 12 Aug 2024 15:19:39 GMT

_Version update only_

## 4.3.0
Mon, 05 Aug 2024 06:05:01 GMT

### Minor changes

- Integrated `@itwin/unified-selection` for unified selection handling when `SelectionStorage` is provided.

## 4.2.6
Fri, 24 May 2024 16:04:17 GMT

_Version update only_

## 4.2.5
Mon, 04 Mar 2024 20:13:48 GMT

### Patches

- Add IModelApp.shutdown() on page unload

## 4.2.4
Thu, 22 Feb 2024 19:25:13 GMT

_Version update only_

## 4.2.3
Tue, 05 Dec 2023 22:00:43 GMT

### Patches

- increase support peer range of @itwin/electron-authorization

## 4.2.2
Fri, 22 Sep 2023 16:46:01 GMT

_Version update only_

## 4.2.1
Thu, 21 Sep 2023 19:31:41 GMT

_Version update only_

## 4.2.0
Fri, 08 Sep 2023 17:51:30 GMT

### Minor changes

- Make clientId optional unless iTwinId is supplied

## 4.1.5
Tue, 05 Sep 2023 20:23:39 GMT

_Version update only_

## 4.1.4
Tue, 29 Aug 2023 20:16:30 GMT

### Patches

- No need to open a remote connection to get latest changeset id.
- Fix bug where vp would not correctly refresh after pulling in new changes.

## 4.1.3
Wed, 23 Aug 2023 21:29:07 GMT

_Version update only_

## 4.1.2
Wed, 02 Aug 2023 12:31:38 GMT

_Version update only_

## 4.1.1
Fri, 28 Jul 2023 20:20:58 GMT

_Version update only_

## 4.1.0
Wed, 19 Jul 2023 13:01:25 GMT

### Minor changes

- Update peers to now allow support of React 18, see [their changelog](https://github.com/facebook/react/blob/main/CHANGELOG.md)

## 4.0.4
Thu, 22 Jun 2023 22:45:53 GMT

_Version update only_

## 4.0.3
Thu, 01 Jun 2023 13:42:05 GMT

_Version update only_

## 4.0.2
Tue, 30 May 2023 14:17:32 GMT

_Version update only_

## 4.0.1
Fri, 26 May 2023 12:04:29 GMT

_Version update only_

## 4.0.0
Wed, 24 May 2023 21:22:26 GMT

### Breaking changes

- See [release notes](https://github.com/iTwin/viewer/blob/master/releases/CHANGELOG-4.0.md).

## 3.1.5
Mon, 15 May 2023 15:10:14 GMT

_Version update only_

## 3.1.4
Tue, 28 Mar 2023 20:57:53 GMT

_Version update only_

## 3.1.3
Tue, 28 Mar 2023 19:01:29 GMT

_Version update only_

## 3.1.2
Thu, 19 Jan 2023 13:51:29 GMT

_Version update only_

## 3.1.1
Wed, 16 Nov 2022 07:15:12 GMT

### Patches

- Added redux, react-redux and @itwin/imodels-client-management as dependency

## 3.1.0
Thu, 10 Nov 2022 13:34:14 GMT

### Minor changes

- blank connection will be created if iTwinId is supplied and iModelId is not; deprecate blankConnectionProps

## 3.0.9
Wed, 21 Sep 2022 12:09:30 GMT

_Version update only_

## 3.0.8
Thu, 08 Sep 2022 14:52:15 GMT

### Patches

- revert https://github.com/iTwin/viewer/pull/210

## 3.0.7
Wed, 17 Aug 2022 20:24:25 GMT

### Patches

- Fixes DesktopInitializer.initialized error if IModelApp is already initialized

## 3.0.6
Wed, 20 Jul 2022 14:16:19 GMT

_Version update only_

## 3.0.5
Wed, 20 Jul 2022 03:20:17 GMT

_Version update only_

## 3.0.4
Tue, 19 Jul 2022 19:45:36 GMT

_Version update only_

## 3.0.3
Thu, 07 Jul 2022 21:04:19 GMT

_Version update only_

## 3.0.2
Thu, 07 Jul 2022 18:12:22 GMT

_Version update only_

## 3.0.1
Tue, 05 Jul 2022 20:30:55 GMT

### Patches

- Added custom localization option in the base viewer

## 3.0.0
Mon, 20 Jun 2022 14:39:09 GMT

### Breaking changes

- See [release notes](https://github.com/iTwin/viewer/blob/master/releases/CHANGELOG-3.0.md).

## 2.0.12
Mon, 23 May 2022 21:37:15 GMT

_Version update only_

## 2.0.11
Mon, 16 May 2022 15:03:07 GMT

_Version update only_

## 2.0.10
Wed, 02 Mar 2022 18:47:06 GMT

_Version update only_

## 2.0.9
Tue, 01 Mar 2022 21:57:06 GMT

### Patches

- Removed unnecessary webpack plugin section from README

## 2.0.8
Thu, 17 Feb 2022 17:58:47 GMT

_Version update only_

## 2.0.7
Wed, 16 Feb 2022 18:52:55 GMT

_Version update only_

## 2.0.6
Fri, 11 Feb 2022 20:57:09 GMT

### Patches

- Cleanup

## 2.0.5
Mon, 07 Feb 2022 14:48:13 GMT

_Version update only_

## 2.0.4
Mon, 07 Feb 2022 13:54:26 GMT

### Patches

- Upgrade min auth package

## 2.0.3
Tue, 01 Feb 2022 21:30:27 GMT

_Version update only_

## 2.0.2
Thu, 27 Jan 2022 18:31:31 GMT

_Version update only_

## 2.0.1
Tue, 25 Jan 2022 22:20:19 GMT

### Patches

- Updated Changelog

## 2.0.0
Tue, 25 Jan 2022 20:14:40 GMT

### Breaking changes

- Upgrade to iTwin.js 3.0

## 1.2.1
Fri, 10 Dec 2021 14:41:02 GMT

_Version update only_

## 1.2.0
Tue, 07 Dec 2021 15:48:19 GMT

### Minor changes

- Add support for local briefcases

## 1.1.7
Fri, 19 Nov 2021 19:48:35 GMT

_Version update only_

## 1.1.6
Tue, 16 Nov 2021 17:38:03 GMT

### Patches

- Strongly type what's being memoized in initializer

## 1.1.5
Mon, 08 Nov 2021 20:49:09 GMT

_Version update only_

## 1.1.4
Thu, 21 Oct 2021 14:29:56 GMT

_Version update only_

## 1.1.3
Fri, 08 Oct 2021 17:32:09 GMT

_Version update only_

## 1.1.2
Fri, 01 Oct 2021 13:57:31 GMT

_Version update only_

## 1.1.1
Wed, 29 Sep 2021 17:58:34 GMT

_Version update only_

## 1.1.0
Tue, 28 Sep 2021 21:15:48 GMT

### Minor changes

- Add hook for pre-initialization 

## 1.0.16
Thu, 26 Aug 2021 17:06:47 GMT

_Version update only_

## 1.0.15
Fri, 20 Aug 2021 19:35:01 GMT

### Patches

- Changed how cencelling initialization works. Cancelling now returns early.

## 1.0.14
Thu, 19 Aug 2021 16:48:09 GMT

_Version update only_

## 1.0.13
Mon, 16 Aug 2021 13:47:40 GMT

_Version update only_

## 1.0.12
Tue, 10 Aug 2021 14:16:48 GMT

_Version update only_

## 1.0.11
Mon, 02 Aug 2021 19:16:49 GMT

_Version update only_

## 1.0.10
Fri, 30 Jul 2021 15:01:33 GMT

_Version update only_

## 1.0.9
Wed, 28 Jul 2021 13:51:25 GMT

_Version update only_

## 1.0.8
Wed, 21 Jul 2021 19:45:37 GMT

_Version update only_

## 1.0.7
Fri, 16 Jul 2021 01:06:41 GMT

_Version update only_

## 1.0.6
Thu, 15 Jul 2021 17:38:16 GMT

_Version update only_

## 1.0.5
Tue, 13 Jul 2021 14:25:52 GMT

_Version update only_

## 1.0.4
Mon, 12 Jul 2021 18:54:20 GMT

_Version update only_

## 1.0.3
Wed, 07 Jul 2021 21:58:42 GMT

### Patches

- Bump TS to ~4.3

## 1.0.2
Thu, 01 Jul 2021 18:46:45 GMT

_Version update only_

## 1.0.1
Wed, 30 Jun 2021 18:27:06 GMT

### Patches

- Update README

## 1.0.0
Sun, 27 Jun 2021 21:12:37 GMT

### Breaking changes

- Add desktop viewer package

