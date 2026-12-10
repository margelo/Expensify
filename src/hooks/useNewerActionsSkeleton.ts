/**
 * Decides whether a chat opened from a link shows a skeleton below the linked message while newer messages load.
 * When the linked message is the newest loaded one, nothing below it lets the list scroll it near the top, so it would
 * open at the bottom with the newer messages loading out of sight. The skeleton holds that space instead.
 */
import {useState} from 'react';

type UseNewerActionsSkeletonParams = {
    /** Changes whenever the list remounts, so a skeleton shown for one link never carries over to the next */
    listID: string;

    /** The message the chat was opened at, from the route */
    linkedReportActionID: string | undefined;

    /** The newest message the list has loaded */
    newestLoadedReportActionID: string | undefined;

    hasNewerActions: boolean;

    isOffline: boolean;

    /** Reports aligned to the top open at their first message and don't wait for newer ones */
    shouldBeAlignedToTop: boolean;
};

type UseNewerActionsSkeletonResult = {
    shouldShowNewerActionsSkeleton: boolean;

    /** Removes the skeleton for this list. It otherwise stays below the newer pages after they load. */
    hideNewerActionsSkeleton: () => void;
};

function useNewerActionsSkeleton({
    listID,
    linkedReportActionID,
    newestLoadedReportActionID,
    hasNewerActions,
    isOffline,
    shouldBeAlignedToTop,
}: UseNewerActionsSkeletonParams): UseNewerActionsSkeletonResult {
    const [skeletonListID, setSkeletonListID] = useState<string>();
    const isLinkedActionNewestLoaded = !!linkedReportActionID && linkedReportActionID === newestLoadedReportActionID;
    const shouldStartSkeleton = isLinkedActionNewestLoaded && hasNewerActions && !isOffline && !shouldBeAlignedToTop;
    if (shouldStartSkeleton && skeletonListID !== listID) {
        setSkeletonListID(listID);
    }

    return {
        shouldShowNewerActionsSkeleton: shouldStartSkeleton || skeletonListID === listID,
        hideNewerActionsSkeleton: () => setSkeletonListID(undefined),
    };
}

export default useNewerActionsSkeleton;
