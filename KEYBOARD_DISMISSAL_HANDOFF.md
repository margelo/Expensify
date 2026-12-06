# Interactive keyboard dismissal handoff

Continue [Expensify/App #54270](https://github.com/Expensify/App/issues/54270) with `KeyboardAwareLegendList` from `@legendapp/list/keyboard`. The existing branch already contains an integration. The next implementation task is to adapt its keyboard-specific changes to the current chronological LegendList migration while preserving chat scrolling, composer behavior, and action sheets.

This handoff combines [Interactive keyboard dismissal](thread://01a08604-1abf-7171-ad20-0b1ea533947b?hostId=local) and [Exp: Keyboard dismissal issue](thread://01a09fc5-9b93-7850-95b4-63be8231157d?hostId=local), with repository and upstream status checked on 28 October 2026. Treat the earlier chats as historical evidence. Use the current code and linked upstream issues when continuing.

## Workspace

| Item | Value |
| --- | --- |
| Worktree name | `expensify-app-legend-list-keyboard-aware` |
| Worktree path | `/Users/chris/.t3/worktrees/expensify-app/expensify-app-legend-list-keyboard-aware` |
| Existing branch | `@chrispader/feat/legend-list-keyboard-aware` |
| Tracking branch | `margelo/@chrispader/feat/legend-list-keyboard-aware` |
| Push remote | `margelo`, the `margelo/Expensify` fork |
| Starting code revision | `6897c56b1fd3c93a141eae63f34c1cb78fc1c329`, dated 14 September 2026 |
| Linked submodule | `/Users/chris/.t3/worktrees/expensify-app/expensify-app-legend-list-keyboard-aware/Mobile-Expensify` |
| Recorded submodule revision | `d890fbf26ea301e44d40c3bc86089768a3f136af` |

Continue on this branch. The submodule is a registered linked worktree backed by the canonical App repository's Mobile-Expensify Git directory. Follow the repository's HybridApp setup before native builds, use Rock first, and use SimFleet for device claims and lifecycle.

## Continue here

1. Refresh the branch against the current report-actions migration. Review the keyboard-specific commits below and adapt their behavior to the current implementation. The September branch contains an older version of the wider LegendList migration, so replaying its complete list implementation would reintroduce stale pagination and scrolling decisions. Finish this step with the current migration's loading skeleton, chronological data, recycled row state, refs, composer notifications, pagination callbacks, and drag handling intact.
2. Audit the dependency patches before changing versions. This branch locks LegendList `3.3.10`, RNKC `1.22.5`, and React Native `0.86.0`. Upstream has since released [LegendList 3.7.0](https://github.com/LegendApp/legend-list/releases/tag/v3.7.0) and [RNKC 1.22.9](https://github.com/kirillzyusko/react-native-keyboard-controller/releases/tag/1.22.9). Check which fixes already exist upstream and keep each remaining workaround tied to a reproducible symptom.
3. Keep `KeyboardAwareLegendList` responsible for the list's keyboard-aware scroll renderer. Preserve the action-sheet-aware underlying scroll view, active-screen gesture gating, measured composer height, and safe-area handling described below. Keep the production `KeyboardProvider` enabled. Avoid a second ancestor keyboard-avoidance adjustment that moves the same content again.
4. Investigate any remaining iOS jump separately from the migration. Compare the plain React Native diagnostic, the minimal RNKC case, and the real LegendList chat on the same device and OS. Record the start of the gesture and its final state separately. The cancellation patch and the initial tracking lag address different symptoms.
5. Verify the behavior matrix below before treating interactive dismissal as complete. Preserve existing platforms and capabilities. Any proposed removal or fallback that disables working behavior needs Christoph's approval.

The main keyboard-specific commits are [903b0062702](https://github.com/margelo/Expensify/commit/903b00627022f6627025b9a7715919d14feb03e2), which introduces the aware list and compatible scroll-view mocks, [3b536938a06](https://github.com/margelo/Expensify/commit/3b536938a06278c9a80f1d0720b90be8b2aea274), which adjusts scroll-view types, [50bcc8fedd5](https://github.com/margelo/Expensify/commit/50bcc8fedd5167390ccee5851c48dd0ba368329d), which integrates the screen and composer, and [191f7f3cbc6](https://github.com/margelo/Expensify/commit/191f7f3cbc6d7cbdbda51b49be83d176ff1d6b32), which refreshes dependencies and patches. Use them to understand intent. Some also contain historical deletions that need a fresh caller and capability review.

## Current LegendList dependency

The [latest keyboard issue update](https://github.com/Expensify/App/issues/54270#issuecomment-5662915080) explicitly chooses `KeyboardAwareLegendList`. Its reference to waiting for PRs 2 through 4 predates the current nine-part rollout in [#98994](https://github.com/Expensify/App/issues/98994#issuecomment-5625433192).

| Relevant rollout PR | Status on 28 October 2026 | Why it matters |
| --- | --- | --- |
| [#104977, layer 4](https://github.com/Expensify/App/pull/104977) | Merged | Composer focus and scroll notifications. |
| [#104978, layer 5](https://github.com/Expensify/App/pull/104978) | Open | Shared list refs and recycled row state. |
| [#100733, layer 6](https://github.com/Expensify/App/pull/100733) | Open | The chronological report-actions migration to build on. |
| [#100740, layer 7](https://github.com/Expensify/App/pull/100740) | Open | Subsequent chat pagination loading behavior to preserve when included. |

The current layer 6 head is `a163c7a6b0635b1aae9520838631e1e09eea39a4`. The refreshed upstream `main` snapshot is `80700bec6b3`, which includes layer 4. Recheck these refs before integrating. The old monolithic `@chrispader/feat/legend-list` branch is not the current rollout plan.

One concrete difference matters during the port. The September aware-list implementation conditionally enables `maintainScrollAtEnd` with a `0.01` threshold. The current layer 6 list sets `maintainScrollAtEnd={false}` and has explicit pagination and drag callbacks. Preserve the current migration's scroll policy instead of copying the older props wholesale. See its [ReportActionsList](https://github.com/margelo/Expensify/blob/a163c7a6b0635b1aae9520838631e1e09eea39a4/src/pages/inbox/report/ReportActionsList.tsx#L822).

## Existing integration

These links point to the starting code revision.

| Code | Existing behavior to understand and preserve |
| --- | --- |
| [ReportActionsList.tsx](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/src/pages/inbox/report/ReportActionsList.tsx#L631) | Imports `KeyboardAwareLegendList` from `@legendapp/list/keyboard`. Passes `ScrollViewComponent={ActionSheetAwareScrollView}`, `keyboardOffset={safeAreaPaddings.paddingBottom}`, `keyboardDismissMode="interactive"`, `automaticallyAdjustContentInsets={false}`, and `contentInsetAdjustmentBehavior="never"`. Retains the normal ref, scroll, content-size, and viewability callbacks. |
| [ReportScreen.tsx](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/src/pages/inbox/ReportScreen.tsx#L78) | Wraps the report in `KeyboardGestureArea`. Its offset is measured composer height minus bottom safe-area padding. It targets `CONST.COMPOSER.NATIVE_ID` and enables swiping only for the active report or narrow-pane modal, with the full-size composer excluded. |
| [ReportScreen.tsx, footer](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/src/pages/inbox/ReportScreen.tsx#L176) | Measures the `KeyboardStickyView` around the footer and uses `offset={{closed: 0, opened: safeAreaPaddings.paddingBottom}}`. `ScreenWrapper` disables its keyboard-avoiding view. The collapsible header, offline UI, deferred mounting, and report providers remain part of the screen. |
| [ActionSheetAwareScrollView](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/src/components/ActionSheetAwareScrollView/index.ios.tsx) and [types](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/src/components/ActionSheetAwareScrollView/types.ts) | Supplies the underlying Reanimated scroll view, its ref, and action-sheet spacing. Preserve this composition rather than replacing the aware list's renderer with a plain scroll view. |
| [ReportFooter.tsx](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/src/pages/inbox/report/ReportFooter.tsx) and [ComposerDefaultFooter.tsx](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/src/pages/inbox/report/ReportActionCompose/ComposerDefaultFooter.tsx) | Contain the matching composer and footer changes. Check them when reconciling the newer composer preparation work. |

For a newer composition reference, read the upstream [keyboard integration source](https://github.com/LegendApp/legend-list/blob/v3.7.0/src/integrations/keyboard.tsx). It also exports `useKeyboardChatComposerInset` and `useKeyboardScrollToEnd`. Evaluate them against the app's actual layout before adopting them. Account for composer and safe-area space once.

### Dependency patches

| Patch in the starting branch | Purpose and constraint |
| --- | --- |
| [LegendList 3.3.10 patch](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/patches/%40legendapp/list/%40legendapp%2Blist%2B3.3.10%2B001%2Bscroll-view-component.patch) | Exposes and forwards `ScrollViewComponent` through `KeyboardAwareLegendList` so action sheets keep working. It also limits `onContentInsetChange` reporting to Android because the branch relies on native iOS scroll events for keyboard-adjusted insets. Reassess both parts against the chosen upstream version. Newer integration code has changed its inset handling. |
| [RNKC 1.22.5 patch](https://github.com/margelo/Expensify/blob/6897c56b1fd3c93a141eae63f34c1cb78fc1c329/patches/react-native-keyboard-controller/react-native-keyboard-controller%2B1.22.5%2B001%2Bfix-insets-in-landscape.patch) | Despite its filename, it contains Android landscape inset handling and two iOS changes. It rejects invalid layout-guide positions and copies final keyboard events into both Animated and Reanimated values on iOS. The final-state changes address a cancelled drag leaving the composer at an intermediate height. They do not prove that the start-of-gesture lag is fixed. |

Read each patch's adjacent `details.md` before updating it. Preserve the Android fix independently of the iOS investigation. An RNKC native-source change requires a rebuilt native app to exercise it.

## What the earlier chats established

### Interactive keyboard dismissal

The first chat completed a local update of [#71440](https://github.com/Expensify/App/pull/71440), then recommended continuing with the LegendList integration. The older architecture stored list dimensions, offset, and inversion behavior in a shared keyboard context. Its review found a risk of one mounted report list changing another list's keyboard state, plus a web scroll-event forwarding problem. Those findings concern that older implementation and need confirmation before applying them elsewhere.

The chat later refreshed this aware-list branch onto the then-current LegendList work, updated RNKC to `1.22.5`, refreshed both patches, and pushed through `6897c56`. That makes this branch the useful starting implementation. The old device bootstrap settings and installed apps were specific to the earlier checkout.

[#71438](https://github.com/Expensify/App/pull/71438), which added foundational components, is merged. #71440 remains open and held. The alternative [#96167](https://github.com/Expensify/App/pull/96167) uses `KeyboardChatScrollView` and remains an open draft. Keep those PRs as design and regression references while pursuing the selected aware-list approach.

The old decreasing-height workaround for [RNKC #1298](https://github.com/kirillzyusko/react-native-keyboard-controller/issues/1298) is a separate matter. That issue is closed and [#1304](https://github.com/kirillzyusko/react-native-keyboard-controller/pull/1304) merged its fix. Review any surviving guard against the actual installed RNKC version before carrying it forward. Legacy keyboard context code still exists in the starting branch, so inspect its remaining consumers before changing it.

### Exp: Keyboard dismissal issue

The second chat created a disposable plain React Native diagnostic on detached HEAD. It added `ReportKeyboardEventRepro.tsx`, replaced the report's list and composer with a normal `ScrollView`, `TextInput`, and 60 dummy messages, and commented out the app-level `KeyboardProvider`. The diagnostic bypassed `KeyboardAwareLegendList`, `KeyboardGestureArea`, `KeyboardStickyView`, and the collapsible keyboard header.

Its yellow readout showed the latest React Native keyboard event, height, start and end `screenY`, and `Keyboard.metrics()`. `startCoordinates` required an optional-value check. The intended flow was to open a report, focus the input, and drag the scroll view with `keyboardDismissMode="interactive"`.

The chat records the diagnostic implementation, but no observed device result that establishes the root cause. Its changes were uncommitted, and its old checkout at `/Users/chris/.codex/worktrees/8b0c/ExpensifyApp1` no longer exists at that path. Use the chat as the reconstruction reference if this diagnostic is needed again. Keep that experiment separate from the production provider configuration.

## Remaining iOS question

[RNKC #1563](https://github.com/kirillzyusko/react-native-keyboard-controller/issues/1563) remains open. It describes sticky content lagging at the start of an interactive dismissal and catching up with a jump. The issue includes an RNKC example-app reproduction, so the symptom is broader than Expensify's report list. That does not establish a pure UIKit bug.

The original chat interpreted Kiryl's explanation as missing keyboard movement reports during the bad transition. Treat that as an investigation direction. A [later upstream report](https://github.com/kirillzyusko/react-native-keyboard-controller/issues/1563#issuecomment-6048447029) also describes initial lag on a physical device without `KeyboardStickyView` or `KeyboardGestureArea`, while its simulator behaved differently. Its proposed observer causes are hypotheses. Another [report concerns a snap at the end](https://github.com/kirillzyusko/react-native-keyboard-controller/issues/1563#issuecomment-6234913213), which should be distinguished from initial lag and cancelled-gesture recovery.

For the next diagnosis, correlate the physical keyboard edge, composer position, and RNKC start, move, interactive, and end heights during the first part of the drag and after release. Compare the plain RN case with the RNKC case on the same hardware. React Native notification events alone do not establish whether per-frame RNKC tracking is correct. `KeyboardAwareLegendList` simplifies the list integration but still depends on that tracking.

## Behavior to verify

| Flow | Expected result |
| --- | --- |
| Open a chat, focus the composer, and drag downward through the list toward the keyboard. | The keyboard follows the finger and the composer stays attached without a gap or jump. |
| Begin a dismissal, drag back upward, and release. | The keyboard remains open and the composer returns to its fully open position. A later dismissal still works. |
| Dismiss while reading older messages or a linked message window. | The same content remains anchored. The list does not jump to the newest message. |
| Load older and newer pages with the keyboard open and closed. | Pagination and loading indicators work at the correct chronological ends without duplicate loads or offset jumps. |
| Grow the composer, select text, scroll a long draft, and use its full-size mode. | Text interaction works without accidental dismissal. Composer height and safe-area spacing stay correct. |
| Open and close a message action sheet while the keyboard is open. | The selected message remains visible and closing the sheet preserves the scroll position. |
| Send a message and receive a message while at the end, then repeat while reading history. | End-follow behavior matches the current migration and does not interrupt history reading. |
| Switch between reports, money-request conversations, and search report views. | The active screen owns its keyboard interaction. Background screens do not change its offsets or mode. |
| Show the offline indicator, rotate the device, and exercise supported Android navigation modes. | Footer and safe-area spacing stay correct, including the landscape inset behavior. |
| Scroll a report on web. | Scroll notifications, hover suppression, and list interaction remain intact. |

Use a physical iPhone as well as a simulator for the tracking issue. Relevant existing coverage includes `ReportActionsListTest.tsx`, `ReportActionComposeTest.tsx`, `ReportActionsListThresholdTest.tsx`, the report pagination and scroll-hook tests, the unread-message tracking test, and the LegendList mocks. Reconcile the mocks with the component and ref API selected for the final integration.
