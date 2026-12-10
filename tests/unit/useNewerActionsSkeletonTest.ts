import {act, renderHook} from '@testing-library/react-native';

import useNewerActionsSkeleton from '@hooks/useNewerActionsSkeleton';

const LIST_ID = '1:777:';
const LINKED_ACTION_ID = '777';

type Params = Parameters<typeof useNewerActionsSkeleton>[0];

function buildParams(overrides: Partial<Params> = {}): Params {
    return {
        listID: LIST_ID,
        linkedReportActionID: LINKED_ACTION_ID,
        newestLoadedReportActionID: LINKED_ACTION_ID,
        hasNewerActions: true,
        isOffline: false,
        shouldBeAlignedToTop: false,
        ...overrides,
    };
}

function renderSkeleton(overrides: Partial<Params> = {}) {
    return renderHook((props: Params) => useNewerActionsSkeleton(props), {initialProps: buildParams(overrides)});
}

describe('useNewerActionsSkeleton', () => {
    it('shows the skeleton when the linked message is the newest loaded one and newer messages are on the server', () => {
        // Given a chat opened at a linked message that is the newest loaded one, with newer messages still to load
        // When the list decides what to show below the message
        const {result} = renderSkeleton();

        // Then the skeleton holds the space below it, so the message can open near the top
        expect(result.current.shouldShowNewerActionsSkeleton).toBe(true);
    });

    it.each([
        ['no message is linked', {linkedReportActionID: undefined}],
        ['the linked message has newer loaded messages below it', {newestLoadedReportActionID: '888'}],
        ['the linked message is the newest one on the server', {hasNewerActions: false}],
        ['the app is offline', {isOffline: true}],
        ['the report is aligned to the top', {shouldBeAlignedToTop: true}],
    ])('does not show the skeleton when %s', (_, overrides: Partial<Params>) => {
        // Given a chat that opens the way it always did
        // When the list decides what to show below the newest message
        const {result} = renderSkeleton(overrides);

        // Then no skeleton changes where it opens
        expect(result.current.shouldShowNewerActionsSkeleton).toBe(false);
    });

    it('keeps the skeleton below the newer pages until it is hidden', () => {
        // Given the skeleton is shown below a linked newest message
        const {result, rerender} = renderSkeleton();

        // When the newest page loads, so the linked message is no longer the newest and nothing newer is left
        rerender(buildParams({newestLoadedReportActionID: '888', hasNewerActions: false}));

        // Then the skeleton stays, because removing it there would move the messages the user is reading
        expect(result.current.shouldShowNewerActionsSkeleton).toBe(true);

        // When the list hides it, once the user reaches it
        act(() => result.current.hideNewerActionsSkeleton());

        // Then it is gone
        expect(result.current.shouldShowNewerActionsSkeleton).toBe(false);
    });

    it('does not carry the skeleton over to another link', () => {
        // Given the skeleton is shown and the newest page has loaded
        const {result, rerender} = renderSkeleton();
        rerender(buildParams({newestLoadedReportActionID: '888', hasNewerActions: false}));

        // When the list remounts for another linked message in the middle of the loaded history
        rerender(buildParams({listID: '1:555:', linkedReportActionID: '555', newestLoadedReportActionID: '888', hasNewerActions: false}));

        // Then no skeleton is shown for it
        expect(result.current.shouldShowNewerActionsSkeleton).toBe(false);
    });
});
