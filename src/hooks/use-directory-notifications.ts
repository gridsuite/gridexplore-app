/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { useCallback, useEffect } from 'react';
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

/**
 * Goes back to the root when the URL element's path can't be fetched anymore: the element was deleted (or access
 * to it lost), or it is unknown, which is reported.
 */
function useUrlElementPathRecovery() {
    const navigate = useNavigate();
    const urlElementUuid = useUrlElementUuid();
    const { snackError } = useSnackMessage();
    // `data`: the last path fetched, kept on error
    const { data: lastPath, error } = useGetPathQuery(urlElementUuid ?? skipToken);

    useEffect(() => {
        if (!error || !urlElementUuid) {
            return;
        }
        if (lastPath?.at(-1)?.elementUuid !== urlElementUuid) {
            snackWithFallback(snackError, error, { headerId: 'pathRetrievingError' });
        }
        void navigate('/', { replace: true });
    }, [error, urlElementUuid, lastPath, snackError, navigate]);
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

            const type = headers.notificationType as NotificationType;
            const directories: DirectoryInfos[] = JSON.parse(headers.directoriesInfos ?? '[]');
            const state = store.getState();
            const getCachedPath = (elementUuid: UUID) =>
                exploreApi.endpoints.getPath.select(elementUuid)(state).data ?? [];
            const staleCachedPaths = exploreApi.util
                .selectCachedArgsForQuery(state, 'getPath')
                .filter((uuid) => changesPath(type, directories, getCachedPath(uuid)))
                .map((uuid) => ({ type: 'ElementPath' as const, id: uuid }));
            dispatch(exploreApi.util.invalidateTags([...getStaleTags(type, directories), ...staleCachedPaths]));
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
