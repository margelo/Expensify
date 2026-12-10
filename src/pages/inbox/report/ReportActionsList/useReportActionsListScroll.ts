import type {ViewableItemsChangedHandler} from '@components/FlashList/types';

import useNetwork from '@hooks/useNetwork';
import useNewerActionsSkeleton from '@hooks/useNewerActionsSkeleton';
import useOnyx from '@hooks/useOnyx';
import usePrevious from '@hooks/usePrevious';
import useReportActionsScroll from '@hooks/useReportActionsScroll';
import useReportScrollManager from '@hooks/useReportScrollManager';
import useWindowDimensions from '@hooks/useWindowDimensions';

import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {shouldReportAlignToTop} from '@libs/ReportUtils';

import {useActionListRef} from '@pages/inbox/ActionListContext';
import {useReportActionsListActions, useReportActionsListState} from '@pages/inbox/report/ReportActionsListContext';
import useFollowActionBadgeTarget from '@pages/inbox/report/useFollowActionBadgeTarget';
import useScrollToEditingReportAction from '@pages/inbox/report/useScrollToEditingReportAction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {canLoadNewerReportActionsSelector} from '@src/selectors/ReportMetaData';
import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useEffectEvent, useLayoutEffect, useRef} from 'react';

import type {UseReportActionsListScrollParams} from './types';

const START_REACHED_THRESHOLD = 0.75;

const newestFetchedReportActionIDSelector = (paginationState: OnyxEntry<OnyxTypes.ReportPaginationState>) => paginationState?.newestFetchedReportActionID;

/**
 * Create a unique key for each action in the FlatList.
 * We use the reportActionID that is a string representation of a random 64-bit int, which should be
 * random enough to avoid collisions
 */
function keyExtractor(item: OnyxTypes.ReportAction): string {
    // A report has exactly one CREATED action. Using a stable key lets FlashList recycle the same cell
    // when the optimistic CREATED is swapped for the server one, avoiding a remount-induced scroll jump.
    if (item.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        return CONST.REPORT.ACTIONS.TYPE.CREATED;
    }
    return item.reportActionID;
}

/** Owns initial positioning, pagination, unread tracking, and scroll events for the report-actions list. */
function useReportActionsListScroll({
    reportID,
    sortedVisibleReportActions,
    renderedVisibleReportActions: listData,
    reportActionIDToDisplayIndex,
    hasScrolledOverThreshold,
    markNewestActionAsRead,
    completeSkippedMarkAsRead,
    unreadMarkerReportActionID,
    unreadMarkerReportActionIndex,
    draftAutoScrollKey,
    focusRequestedReportActionID,
    actionBadgeTargetID,
    linkedReportActionID,
    onScrolledOverThresholdChange,
    onLayout,
}: UseReportActionsListScrollParams) {
    const {windowHeight} = useWindowDimensions();
    const {report, hasOnceLoadedReportActions, hasNewerActions, sortedAllReportActions, oldestUnreadReportAction, transactionThreadReport, parentReportAction, treatAsNoPaginationAnchor} =
        useReportActionsListState();
    const {setTreatAsNoPaginationAnchor, loadOlderChats, loadNewerChats} = useReportActionsListActions();

    // Remount the list when the deep-linked message or unread anchor changes (scroll positioning), or when the report changes.
    const listID = [reportID, linkedReportActionID, hasOnceLoadedReportActions ? undefined : oldestUnreadReportAction?.reportActionID].join(':');

    const listRef = useActionListRef();
    const {isOffline} = useNetwork();

    const {shouldShowNewerActionsSkeleton, hideNewerActionsSkeleton} = useNewerActionsSkeleton({
        listID,
        linkedReportActionID,
        newestLoadedReportActionID: sortedVisibleReportActions.at(0)?.reportActionID,
        hasNewerActions,
        isOffline,
        shouldBeAlignedToTop: shouldReportAlignToTop(report, parentReportAction),
    });
    // A window's height reaches past the bottom of the list wherever the linked message sits.
    const newerActionsSkeletonHeight = shouldShowNewerActionsSkeleton ? windowHeight : undefined;
    const reportScrollManager = useReportScrollManager();

    // Which rows are on screen, tracked so an edit started on a message the user can already see doesn't move the list.
    const viewableRowIndexesRef = useRef<Set<number>>(new Set());

    const expandedFocusIndex = focusRequestedReportActionID ? (reportActionIDToDisplayIndex.get(focusRequestedReportActionID) ?? -1) : -1;
    useEffect(() => {
        if (expandedFocusIndex < 0 || viewableRowIndexesRef.current.has(expandedFocusIndex)) {
            return;
        }

        // An off-window revealed message must mount before it can hand off focus.
        const frame = requestAnimationFrame(() => {
            listRef.current?.scrollToIndex({index: expandedFocusIndex, animated: false, viewPosition: 0.5});
        });
        return () => cancelAnimationFrame(frame);
    }, [expandedFocusIndex, focusRequestedReportActionID, listRef]);

    // The rendered indexes are known here, so scrolling the row into view mounts it and keeps the message visible while it's edited.
    useScrollToEditingReportAction({
        visibleReportActions: listData,
        scrollToIndex: (index) => {
            // Already on screen, so its editor has mounted and taken focus — scrolling would only yank the user.
            if (viewableRowIndexesRef.current.has(index)) {
                return;
            }

            reportScrollManager.scrollToIndex(index, {animated: false, viewPosition: 0.5});
        },
    });

    // Find the index of the action badge target in the rendered actions list (which is what the FlatList uses as data)
    const actionBadgeTargetIndex = actionBadgeTargetID
        ? (reportActionIDToDisplayIndex.get(actionBadgeTargetID) ?? listData.findIndex((action) => action.reportActionID === actionBadgeTargetID))
        : -1;

    const {
        trackVerticalScrolling,
        onViewableItemsChanged,
        isFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        scrollToBottomAndMarkReportAsRead,
        scrollToActionBadgeTarget,
        flushPendingScrollToBottom,
        shouldBeAlignedToTop,
        shouldFocusToTopOnMount,
        initialScrollIndex,
        initialScrollIndexParams,
        maintainVisibleContentPosition,
        onLoad,
    } = useReportActionsScroll({
        reportID,
        newerActionsSkeletonHeight,
        report,
        transactionThreadReport,
        parentReportAction,
        sortedVisibleReportActions,
        renderedVisibleReportActions: listData,
        reportActionIDToDisplayIndex,
        keyExtractor,
        hasScrolledOverThreshold,
        markNewestActionAsRead,
        completeSkippedMarkAsRead,
        unreadMarkerReportActionID,
        unreadMarkerReportActionIndex,
        hasNewerActions,
        draftAutoScrollKey,
        actionBadgeTargetIndex,
        sortedAllReportActionsForPagination: sortedAllReportActions ?? [],
        treatAsNoPaginationAnchor,
        setTreatAsNoPaginationAnchor,
    });

    const trackScrollPositionAndThreshold = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        trackVerticalScrolling(event);
        onScrolledOverThresholdChange(event.nativeEvent.contentOffset.y >= CONST.REPORT.ACTIONS.ACTION_VISIBLE_THRESHOLD);
        // Once the newest page has loaded, the skeleton goes when the user reaches it. Removing it while it is off screen
        // would move the messages, because FlashList re-measures rows it had only estimated without keeping them in place.
        if (newerActionsSkeletonHeight !== undefined && !hasNewerActions && event.nativeEvent.contentOffset.y < newerActionsSkeletonHeight) {
            hideNewerActionsSkeleton();
        }
    };

    const trackViewableRowIndexes = (info: Parameters<ViewableItemsChangedHandler>[0]) => {
        viewableRowIndexesRef.current = new Set(info.viewableItems.map((token) => token.index).filter((index) => typeof index === 'number'));
        onViewableItemsChanged(info);
    };

    const loadOlderChatsOnEndReached = () => {
        loadOlderChats(false);
    };

    const [newestFetchedReportActionID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${reportID}`, {selector: newestFetchedReportActionIDSelector});
    const [canLoadNewerReportActions = false] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {selector: canLoadNewerReportActionsSelector});
    const requestedNewerCursorRef = useRef(newestFetchedReportActionID);
    const listHeightRef = useRef(0);

    const loadNewerChatsAfterTransitions = () => {
        if (!canLoadNewerReportActions) {
            // FlashList won't call this again while the list stays at the bottom, so let the effect below ask for this page once loading ends
            requestedNewerCursorRef.current = undefined;
            return;
        }
        requestedNewerCursorRef.current = newestFetchedReportActionID;
        if (!isSearchTopmostFullScreenRoute()) {
            loadNewerChats(false);
            return;
        }

        TransitionTracker.runAfterTransitions({
            callback: () => {
                requestAnimationFrame(() => loadNewerChats(false));
            },
        });
    };

    // FlashList won't call onStartReached again while the user stays at the bottom, so ask for the next page when the cursor moves.
    const loadNewerChatsIfAtBottom = useEffectEvent(() => {
        if (!hasNewerActions || !newestFetchedReportActionID || requestedNewerCursorRef.current === newestFetchedReportActionID || listHeightRef.current <= 0) {
            return;
        }
        const scrollOffset = listRef.current?.getAbsoluteLastScrollOffset?.();
        if (scrollOffset === undefined || scrollOffset > listHeightRef.current * START_REACHED_THRESHOLD) {
            return;
        }
        loadNewerChatsAfterTransitions();
    });

    useEffect(() => {
        loadNewerChatsIfAtBottom();
    }, [hasNewerActions, newestFetchedReportActionID, canLoadNewerReportActions]);

    // The skeleton goes while the user sees it, so the newest message lands at the bottom, where the skeleton was, before
    // the frame is painted. FlashList leaves the inverted list's header out when it keeps the visible content in place.
    // A remounted list drops the skeleton too, and has its own initial position.
    const hadNewerActionsSkeleton = usePrevious(newerActionsSkeletonHeight) !== undefined;
    const previousListID = usePrevious(listID);
    useLayoutEffect(() => {
        if (!hadNewerActionsSkeleton || newerActionsSkeletonHeight !== undefined || previousListID !== listID) {
            return;
        }
        listRef.current?.scrollToOffset({offset: 0, animated: false});
    }, [hadNewerActionsSkeleton, listID, listRef, newerActionsSkeletonHeight, previousListID]);

    useFollowActionBadgeTarget({
        reportID,
        actionTargetReportActionID: actionBadgeTargetID,
        actionBadgeTargetIndex,
        renderedVisibleReportActions: listData,
        reportActionIDToDisplayIndex,
        scrollToActionBadgeTarget,
    });

    return {
        listID,
        newerActionsSkeletonHeight,
        shouldBeAlignedToTop,
        isFloatingMessageCounterVisible,
        isActionBadgeAboveViewport,
        isActionBadgeBelowViewport,
        scrollToBottomAndMarkReportAsRead,
        scrollToActionBadgeTarget,
        listProps: {
            ref: listRef,
            keyExtractor,
            getItemType: (item: OnyxTypes.ReportAction) => item.actionName,
            onEndReached: loadOlderChatsOnEndReached,
            onEndReachedThreshold: 0.75,
            // FlashList calls this once per entry into the start zone, so don't use that call up before there are newer messages.
            onStartReached: hasNewerActions ? loadNewerChatsAfterTransitions : undefined,
            onStartReachedThreshold: START_REACHED_THRESHOLD,
            onLayout: (event: LayoutChangeEvent) => {
                listHeightRef.current = event.nativeEvent.layout.height;
                onLayout?.(event);
                flushPendingScrollToBottom();
            },
            onScroll: trackScrollPositionAndThreshold,
            onViewableItemsChanged: trackViewableRowIndexes,
            overrideProps: {
                isInvertedVirtualizedList: true,
                contentOffset: shouldFocusToTopOnMount ? {x: 0, y: windowHeight} : undefined,
            },
            initialScrollIndex,
            initialScrollIndexParams,
            maintainVisibleContentPosition,
            onLoad,
            onContentSizeChange: () => {
                trackVerticalScrolling(undefined);
                flushPendingScrollToBottom();
            },
        },
    };
}

export default useReportActionsListScroll;
