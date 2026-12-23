/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { useCallback, useEffect, useEffectEvent } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router';
import {
    CustomError,
    NotificationsUrlKeys,
    parseError,
    snackWithFallback,
    useNotificationsListener,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { type DirectoryUpdateInfos, isExportCaseNotification, NotificationType } from '../utils/notificationType';
import { exploreApi, useGetPathQuery } from '../redux/explore-api';
import { useSelection } from './use-selection';

type Tags = Parameters<typeof exploreApi.util.invalidateTags>[0];

/** Cached data made stale by a notification */
function getStaleTags({ directoryUuids, changedRoots }: DirectoryUpdateInfos): Tags {
    return [
        ...(changedRoots.length > 0 ? (['RootDirectories'] as const) : []),
        ...directoryUuids.map((id) => ({ type: 'DirectoryElements' as const, id })),
        ...changedRoots.map((id) => ({ type: 'PathRoot' as const, id })),
        { type: 'ElementPath' as const, id: 'Failed' },
    ];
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

    const onPathError = useEffectEvent((pathError: unknown, elementUuid: UUID) => {
        const elementIndex = lastPath?.findIndex((e) => e.elementUuid === elementUuid) ?? -1;
        if (elementIndex !== -1 && !isElementGone(pathError)) {
            return; // temporary failure: stay
        }
        if (elementIndex === -1) {
            snackWithFallback(snackError, pathError, { headerId: 'pathRetrievingError' });
        }
        const parentDirectory = elementIndex > 0 ? lastPath?.[elementIndex - 1] : undefined;
        void navigate(parentDirectory ? `/elements/${parentDirectory.elementUuid}` : '/', { replace: true });
    });

    useEffect(() => {
        if (error && urlElementUuid) {
            onPathError(error, urlElementUuid);
        }
    }, [error, urlElementUuid]);
}

/**
 * Directory websocket notifications → cache invalidation, and navigation away from deleted elements.
 */
export function useDirectoryNotifications() {
    const dispatch = useDispatch();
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
            if (headers.notificationType !== NotificationType.UPDATE_DIRECTORY) {
                return;
            }
            const updateInfos: DirectoryUpdateInfos = JSON.parse(payload);
            if (headers.error) {
                snackWithFallback(snackError, parseError(headers.error), {
                    headerId: 'studyCreatingError',
                    headerValues: { studyName: updateInfos.elementNames.join(', ') },
                });
            }

            dispatch(exploreApi.util.invalidateTags(getStaleTags(updateInfos)));
        },
        [dispatch, snackError, snackWarning]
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
