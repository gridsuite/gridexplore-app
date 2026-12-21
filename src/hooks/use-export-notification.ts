/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
    NotificationsUrlKeys,
    parseError,
    snackWithFallback,
    useNotificationsListener,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import { useSelector } from 'react-redux';
import { useCallback } from 'react';
import { AppState } from '../redux/types';
import { buildExportIdentifier, isExportSubscribed, unsetExportSubscription } from '../utils/case-export-utils';
import { useExportDownload } from './use-export-download';
import { isExportCaseNotification } from '../utils/notificationType';

export function useExportNotification() {
    const { snackError } = useSnackMessage();
    const { downloadExportFile } = useExportDownload();
    const userIdProfile = useSelector((state: AppState) => state.user?.profile.sub);
    const handleExportNotification = useCallback(
        (event: MessageEvent<string>) => {
            const eventData = JSON.parse(event.data);
            if (isExportCaseNotification(eventData)) {
                const { userId, exportUuid, error } = eventData.headers;
                const exportIdentifierNotif = buildExportIdentifier(exportUuid);
                const isSubscribed = isExportSubscribed(exportIdentifierNotif);
                if (isSubscribed && userIdProfile === userId) {
                    unsetExportSubscription(exportIdentifierNotif);

                    if (error) {
                        snackWithFallback(snackError, parseError(error), { headerId: 'export.message.failed.header' });
                    } else {
                        downloadExportFile(exportUuid);
                    }
                }
            }
        },
        [userIdProfile, snackError, downloadExportFile]
    );

    useNotificationsListener(NotificationsUrlKeys.DIRECTORY, { listenerCallbackMessage: handleExportNotification });
}
