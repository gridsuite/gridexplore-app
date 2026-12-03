/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { useCallback } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { NotificationsUrlKeys, useNotificationsListener, useSnackMessage } from '@gridsuite/commons-ui';
import { DirectoryInfos, isExportCaseNotification, NotificationType } from '../utils/notificationType';
import { exploreApi } from '../redux/explore-api';
import type { RootState } from '../redux/store';
import { useUrlElementUuid } from './use-selected-directory';

/**
 * Directory websocket notifications → cache invalidation.
 *
 * A notification names the directories whose content changed. Invalidating them only refetches
 * the queries currently displayed (expanded tree nodes, selected directory); the others are just
 * dropped from the cache and will be fetched when displayed again.
 */
export const useDirectoryNotifications = () => {
    const dispatch = useDispatch();
    const store = useStore<RootState>();
    const { snackError, snackWarning } = useSnackMessage();
    const urlElementUuid = useUrlElementUuid();

    const onMessage = useCallback(
        (event: MessageEvent) => {
            const eventData = JSON.parse(event.data);
            const { headers } = eventData;
            if (!headers || isExportCaseNotification(eventData)) {
                return;
            }
            if (Object.hasOwn(headers, 'userMessage') && eventData.payload) {
                snackWarning({ messageId: headers.userMessage, messageValues: JSON.parse(eventData.payload) });
                return;
            }
            if (headers.error) {
                snackError({
                    messageTxt: headers.error,
                    headerId: 'studyCreatingError',
                    headerValues: { studyName: ((headers.elementNames as string[]) ?? []).join(', ') },
                });
            }
            const directoriesInfos: DirectoryInfos[] = JSON.parse(headers.directoriesInfos ?? '[]');
            const notificationType = headers.notificationType as NotificationType;
            // the roots list changed: a root was created, deleted or itself updated (a change inside a root
            // is an UPDATE_DIRECTORY, which only affects the root's elements, as for any directory)
            const isRootsListChange =
                notificationType === NotificationType.ADD_DIRECTORY ||
                notificationType === NotificationType.DELETE_DIRECTORY ||
                notificationType === NotificationType.UPDATE_ROOT_DIRECTORY;
            const currentPath = urlElementUuid
                ? exploreApi.endpoints.getPath.select(urlElementUuid)(store.getState()).data
                : undefined;

            directoriesInfos.forEach(({ uuid, isRoot }) => {
                if (isRoot && isRootsListChange) {
                    dispatch(exploreApi.util.invalidateTags(['RootDirectories']));
                }
                if (notificationType === NotificationType.UPDATE_DIRECTORY) {
                    dispatch(exploreApi.util.invalidateTags([{ type: 'DirectoryElements', id: uuid }]));
                }
                // The path changes when something on it is renamed, moved or deleted. Such a change is notified
                // through the parent directory (so a change in the path's last directory doesn't affect it),
                // except for a root, which is notified itself (UPDATE_ROOT_DIRECTORY, e.g. moved into a directory).
                const index = currentPath?.findIndex((e) => e.elementUuid === uuid) ?? -1;
                const isPathChange =
                    notificationType === NotificationType.UPDATE_ROOT_DIRECTORY
                        ? index !== -1
                        : index !== -1 && index < (currentPath?.length ?? 0) - 1;
                if (urlElementUuid && isPathChange) {
                    dispatch(exploreApi.util.invalidateTags([{ type: 'ElementPath', id: urlElementUuid }]));
                }
            });
        },
        [dispatch, snackError, snackWarning, store, urlElementUuid]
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
};
