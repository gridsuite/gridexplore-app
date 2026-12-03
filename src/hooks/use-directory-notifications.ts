/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { useNavigate } from 'react-router';
import {
    type ElementAttributes,
    NotificationsUrlKeys,
    snackWithFallback,
    useNotificationsListener,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { DirectoryInfos, isExportCaseNotification, NotificationType } from '../utils/notificationType';
import { exploreApi } from '../redux/explore-api';
import type { RootState } from '../redux/store';
import { useUrlElementPath, useUrlElementUuid } from './use-selected-directory';

type Tags = Parameters<typeof exploreApi.util.invalidateTags>[0];

/** Notifications of a change in the roots list (a change inside a root is an UPDATE_DIRECTORY, as for any directory). */
const ROOTS_LIST_CHANGES = new Set([
    NotificationType.ADD_DIRECTORY,
    NotificationType.DELETE_DIRECTORY,
    NotificationType.UPDATE_ROOT_DIRECTORY,
]);

/** Cached data made stale by a notification. Only the displayed queries are refetched, the others are dropped. */
function getStaleTags(type: NotificationType, directories: DirectoryInfos[]): Tags {
    return directories.flatMap(({ uuid, isRoot }): Tags => [
        ...(isRoot && ROOTS_LIST_CHANGES.has(type) ? (['RootDirectories'] as const) : []),
        ...(type === NotificationType.UPDATE_DIRECTORY ? [{ type: 'DirectoryElements' as const, id: uuid }] : []),
    ]);
}

type PathChange =
    /** a root of the path was deleted, with everything under it */
    | { kind: 'rootDeleted' }
    /** something on the path was renamed, moved or deleted, as notified by `ancestorUuid` (which still exists) */
    | { kind: 'changed'; ancestorUuid: UUID };

/**
 * How a notification affects the path (root first) of the URL element.
 * A change is notified through the parent directory, so a change in the path's last directory doesn't affect it.
 * A root has no parent: it is notified itself (UPDATE_ROOT_DIRECTORY, DELETE_DIRECTORY).
 */
function getPathChange(
    type: NotificationType,
    directories: DirectoryInfos[],
    path: ElementAttributes[]
): PathChange | undefined {
    const notifiedOnPath = directories
        .map(({ uuid }) => ({ uuid, index: path.findIndex((e) => e.elementUuid === uuid) }))
        .filter(({ index }) => index !== -1);
    if (notifiedOnPath.length === 0) {
        return undefined;
    }
    if (type === NotificationType.DELETE_DIRECTORY) {
        return { kind: 'rootDeleted' };
    }
    const changed = notifiedOnPath.find(
        ({ index }) => type === NotificationType.UPDATE_ROOT_DIRECTORY || index < path.length - 1
    );
    return changed && { kind: 'changed', ancestorUuid: changed.uuid };
}

/**
 * Keeps the URL valid when its element's path can't be fetched anymore.
 * Returns `expectPathChange`: after a notified change, a failure means the element was deleted,
 * so it navigates silently to the notifying ancestor. Any other failure is reported (unknown element).
 */
function useUrlElementPathRecovery(urlElementUuid: UUID | undefined) {
    const navigate = useNavigate();
    const { snackError } = useSnackMessage();
    const { error } = useUrlElementPath();
    const fallbackRef = useRef<{ elementUuid: UUID; ancestorUuid: UUID }>(undefined);

    useEffect(() => {
        if (!error || !urlElementUuid) {
            return;
        }
        const fallback = fallbackRef.current;
        fallbackRef.current = undefined;
        if (fallback?.elementUuid === urlElementUuid) {
            void navigate(`/elements/${fallback.ancestorUuid}`, { replace: true });
        } else {
            snackWithFallback(snackError, error, { headerId: 'pathRetrievingError' });
            void navigate('/', { replace: true });
        }
    }, [error, urlElementUuid, snackError, navigate]);

    return useCallback((elementUuid: UUID, ancestorUuid: UUID) => {
        fallbackRef.current = { elementUuid, ancestorUuid };
    }, []);
}

/**
 * Directory websocket notifications → cache invalidation, and navigation away from deleted elements.
 */
export function useDirectoryNotifications() {
    const dispatch = useDispatch();
    const store = useStore<RootState>();
    const navigate = useNavigate();
    const { snackError, snackWarning } = useSnackMessage();
    const urlElementUuid = useUrlElementUuid();
    const expectPathChange = useUrlElementPathRecovery(urlElementUuid);

    const onMessage = useCallback(
        (event: MessageEvent) => {
            const eventData = JSON.parse(event.data);
            const { headers, payload } = eventData;
            if (!headers || isExportCaseNotification(eventData)) {
                return;
            }
            if (Object.hasOwn(headers, 'userMessage') && payload) {
                snackWarning({ messageId: headers.userMessage, messageValues: JSON.parse(payload) });
                return;
            }
            if (headers.error) {
                snackError({
                    messageTxt: headers.error,
                    headerId: 'studyCreatingError',
                    headerValues: { studyName: ((headers.elementNames as string[]) ?? []).join(', ') },
                });
            }

            const type = headers.notificationType as NotificationType;
            const directories: DirectoryInfos[] = JSON.parse(headers.directoriesInfos ?? '[]');
            const state = store.getState();
            const getCachedPath = (elementUuid: UUID) =>
                exploreApi.endpoints.getPath.select(elementUuid)(state).data ?? [];
            // Paths cached for other elements (visited earlier, not displayed) are dropped when affected:
            // they'll be fetched again if the element is visited again, instead of showing a stale path.
            const staleCachedPaths = exploreApi.util
                .selectCachedArgsForQuery(state, 'getPath')
                .filter((uuid) => uuid !== urlElementUuid && getPathChange(type, directories, getCachedPath(uuid)))
                .map((uuid) => ({ type: 'ElementPath' as const, id: uuid }));
            dispatch(exploreApi.util.invalidateTags([...getStaleTags(type, directories), ...staleCachedPaths]));

            if (!urlElementUuid) {
                return;
            }
            const pathChange = getPathChange(type, directories, getCachedPath(urlElementUuid));
            if (pathChange?.kind === 'rootDeleted') {
                void navigate('/', { replace: true });
            } else if (pathChange?.kind === 'changed') {
                expectPathChange(urlElementUuid, pathChange.ancestorUuid);
                dispatch(exploreApi.util.invalidateTags([{ type: 'ElementPath', id: urlElementUuid }]));
            }
        },
        [dispatch, store, navigate, snackError, snackWarning, urlElementUuid, expectPathChange]
    );

    // Notifications may have been missed while disconnected: refresh everything displayed.
    const onReopen = useCallback(
        () => dispatch(exploreApi.util.invalidateTags(['RootDirectories', 'DirectoryElements', 'ElementPath'])),
        [dispatch]
    );

    useNotificationsListener(NotificationsUrlKeys.DIRECTORY, {
        listenerCallbackMessage: onMessage,
        listenerCallbackOnReopen: onReopen,
    });
}
