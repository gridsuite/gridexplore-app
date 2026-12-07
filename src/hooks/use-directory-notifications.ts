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
    CustomError,
    type ElementAttributes,
    NotificationsUrlKeys,
    snackWithFallback,
    useNotificationsListener,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { DirectoryInfos, isExportCaseNotification, NotificationType } from '../utils/notificationType';
import { exploreApi, useGetPathQuery } from '../redux/explore-api';
import type { RootState } from '../redux/store';
import { useUrlElementUuid } from './use-selected-directory';

type Tags = Parameters<typeof exploreApi.util.invalidateTags>[0];

/** Notifications changing the roots list */
const ROOTS_LIST_CHANGES = new Set([
    NotificationType.ADD_DIRECTORY,
    NotificationType.DELETE_DIRECTORY,
    NotificationType.UPDATE_ROOT_DIRECTORY,
]);

/** Cached data made stale by a notification */
function getStaleTags(type: NotificationType, directories: DirectoryInfos[]): Tags {
    return directories.flatMap(({ uuid, isRoot }): Tags => [
        ...(isRoot && ROOTS_LIST_CHANGES.has(type) ? (['RootDirectories'] as const) : []),
        ...(type === NotificationType.UPDATE_DIRECTORY ? [{ type: 'DirectoryElements' as const, id: uuid }] : []),
    ]);
}

/**
 * Whether a notification changes the path (root first) of an element.
 * A change is notified through the parent directory, so a change in the path's last directory doesn't affect it.
 * A root has no parent: it is notified itself (UPDATE_ROOT_DIRECTORY, DELETE_DIRECTORY).
 */
function changesPath(type: NotificationType, directories: DirectoryInfos[], path: ElementAttributes[]): boolean {
    return directories.some(({ uuid }) => {
        const index = path.findIndex((e) => e.elementUuid === uuid);
        return index !== -1 && (type !== NotificationType.UPDATE_DIRECTORY || index < path.length - 1);
    });
}

/** The element no longer exists for this user: deleted (404), or access lost (403). */
const isElementGone = (error: unknown) =>
    error instanceof CustomError && (error.status === 404 || error.status === 403);

/**
 * Keeps the URL valid when its element's path can't be fetched anymore. A deleted element (404, or 403 if access was
 * lost) gives way to its parent from the last loaded path; a deleted parent's own 404 moves up one more level.
 * Any other failure keeps the cached path. An unknown element is reported.
 */
function useUrlElementPathRecovery() {
    const navigate = useNavigate();
    const urlElementUuid = useUrlElementUuid();
    const { snackError } = useSnackMessage();
    // `data`: the last path fetched, kept on error
    const { data: lastPath, error } = useGetPathQuery(urlElementUuid ?? skipToken);
    const knownPathRef = useRef<ElementAttributes[]>([]);

    useEffect(() => {
        if (lastPath && lastPath.at(-1)?.elementUuid === urlElementUuid) {
            knownPathRef.current = lastPath; // kept while moving up through deleted parents
        }
    }, [lastPath, urlElementUuid]);

    useEffect(() => {
        if (!error || !urlElementUuid) {
            return;
        }
        const urlElementIndex = knownPathRef.current.findIndex((e) => e.elementUuid === urlElementUuid);
        if (urlElementIndex !== -1 && !isElementGone(error)) {
            return; // temporary failure: stay
        }
        if (urlElementIndex === -1) {
            snackWithFallback(snackError, error, { headerId: 'pathRetrievingError' });
        }
        const parentDirectory = urlElementIndex > 0 ? knownPathRef.current[urlElementIndex - 1] : undefined;
        void navigate(parentDirectory ? `/elements/${parentDirectory.elementUuid}` : '/', { replace: true });
    }, [error, urlElementUuid, snackError, navigate]);
}

/**
 * Directory websocket notifications → cache invalidation, and navigation away from deleted elements.
 */
export function useDirectoryNotifications() {
    const dispatch = useDispatch();
    const store = useStore<RootState>();
    const { snackError, snackWarning } = useSnackMessage();
    useUrlElementPathRecovery();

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

            const notificationType = headers.notificationType as NotificationType;
            const directories: DirectoryInfos[] = JSON.parse(headers.directoriesInfos ?? '[]');
            const state = store.getState();
            const getCachedPath = (elementUuid: UUID) =>
                exploreApi.endpoints.getPath.select(elementUuid)(state).data ?? [];
            const staleCachedPaths = exploreApi.util
                .selectCachedArgsForQuery(state, 'getPath')
                .filter((uuid) => changesPath(notificationType, directories, getCachedPath(uuid)))
                .map((uuid) => ({ type: 'ElementPath' as const, id: uuid }));
            dispatch(
                exploreApi.util.invalidateTags([...getStaleTags(notificationType, directories), ...staleCachedPaths])
            );
        },
        [dispatch, store, snackError, snackWarning]
    );

    // notifications may have been missed while disconnected
    const onReopen = useCallback(
        () => dispatch(exploreApi.util.invalidateTags(['RootDirectories', 'DirectoryElements', 'ElementPath'])),
        [dispatch]
    );

    useNotificationsListener(NotificationsUrlKeys.DIRECTORY, {
        listenerCallbackMessage: onMessage,
        listenerCallbackOnReopen: onReopen,
    });
}
