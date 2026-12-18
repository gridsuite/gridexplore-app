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
    parseError,
    snackWithFallback,
    useNotificationsListener,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { type DirectoryUpdateInfos, isExportCaseNotification } from '../utils/notificationType';
import { exploreApi, useGetPathQuery } from '../redux/explore-api';
import type { RootState } from '../redux/store';
import { useSelection } from './use-selection';

type Tags = Parameters<typeof exploreApi.util.invalidateTags>[0];

/** Cached data made stale by a notification */
function getStaleTags({ directoryUuids, changedRoots }: DirectoryUpdateInfos): Tags {
    return [
        ...(changedRoots.length > 0 ? (['RootDirectories'] as const) : []),
        ...directoryUuids.map((uuid) => ({ type: 'DirectoryElements' as const, id: uuid })),
    ];
}

/**
 * Whether a notification changes the path (root first) of an element: its root itself changed, or the content of one
 * of its directories but the last, where an element of the path may have been renamed, moved or deleted.
 */
function changesPath({ directoryUuids, changedRoots }: DirectoryUpdateInfos, path: ElementAttributes[]): boolean {
    return path.some(
        (e, index) =>
            changedRoots.includes(e.elementUuid) || (index < path.length - 1 && directoryUuids.includes(e.elementUuid))
    );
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
    const { urlElementUuid } = useSelection();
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
                snackWithFallback(snackError, parseError(headers.error), {
                    headerId: 'studyCreatingError',
                    headerValues: { studyName: ((headers.elementNames as string[]) ?? []).join(', ') },
                });
            }

            const updateInfos: DirectoryUpdateInfos = {
                directoryUuids: JSON.parse(headers.directoryUuids ?? '[]'),
                changedRoots: JSON.parse(headers.changedRoots ?? '[]'),
            };
            const state = store.getState();
            const getCachedPath = (elementUuid: UUID) =>
                exploreApi.endpoints.getPath.select(elementUuid)(state).data ?? [];
            const staleCachedPaths = exploreApi.util
                .selectCachedArgsForQuery(state, 'getPath')
                .filter((uuid) => changesPath(updateInfos, getCachedPath(uuid)))
                .map((uuid) => ({ type: 'ElementPath' as const, id: uuid }));
            dispatch(exploreApi.util.invalidateTags([...getStaleTags(updateInfos), ...staleCachedPaths]));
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
