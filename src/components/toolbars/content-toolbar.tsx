/**
 * Copyright (c) 2022, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { useCallback, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import {
    ContentCopyRounded as ContentCopyRoundedIcon,
    Delete as DeleteIcon,
    DownloadForOffline,
    DriveFileMove as DriveFileMoveIcon,
    FileDownload,
    TableView as TableViewIcon,
    FileCopyTwoTone as FileCopyTwoToneIcon,
} from '@mui/icons-material';
import {
    ElementAttributes,
    ElementType,
    PARAM_DEVELOPER_MODE,
    snackWithFallback,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import { deleteElements, moveElementsToDirectory } from '../../utils/rest-api';
import DeleteDialog from '../dialogs/delete-dialog';
import CommonToolbar, { CommonToolbarProps } from './common-toolbar';
import { useMultipleDeferredFetch } from '../../utils/custom-hooks';
import MoveDialog from '../dialogs/move-dialog';
import { useDownloadUtils } from '../utils/downloadUtils';
import ExportCaseDialog from '../dialogs/export-case-dialog';
import * as constants from '../../utils/UIconstants';
import { DialogsId } from '../../utils/UIconstants';
import CreateSpreadsheetCollectionDialog from '../dialogs/spreadsheet-collection-creation-dialog';
import { useParameterState } from '../dialogs/use-parameters-dialog';
import { useCopyElements } from '../../hooks/useCopyElements';
import { useDuplicateElements } from '../../hooks/useDuplicateElements';

export type ContentToolbarProps = Omit<CommonToolbarProps, 'items'> & {
    selectedElements: ElementAttributes[];
    selectedDirectory: ElementAttributes | null;
    selectedDirectoryWritable: boolean;
    broadcastChannel: BroadcastChannel;
};

export default function ContentToolbar(props: Readonly<ContentToolbarProps>) {
    const { selectedElements, selectedDirectory, selectedDirectoryWritable, broadcastChannel, ...others } = props;
    const copyElements = useCopyElements(broadcastChannel);
    const duplicateElements = useDuplicateElements();
    const { snackError } = useSnackMessage();
    const intl = useIntl();
    const { downloadElements, handleConvertCases, stopCasesExports } = useDownloadUtils();
    const [deleteError, setDeleteError] = useState('');
    const [openDialog, setOpenDialog] = useState(constants.DialogsId.NONE);
    const [isDeveloperMode] = useParameterState(PARAM_DEVELOPER_MODE);

    const handleOpenDialog = (DialogId: string) => {
        setOpenDialog(DialogId);
    };

    const handleCloseDialog = useCallback(() => {
        setOpenDialog(DialogsId.NONE);
        setDeleteError('');
    }, []);

    const handleCloseExportDialog = useCallback(() => {
        stopCasesExports();
        handleCloseDialog();
    }, [handleCloseDialog, stopCasesExports]);

    const [moveCB] = useMultipleDeferredFetch(moveElementsToDirectory, undefined, (errors, params, _, snacker) =>
        snackWithFallback(snacker, errors[0], {
            // First error taken arbitrarily but that was also the case before in the handler
            headerId: 'moveElementsFailure',
            headerValues: {
                pbn: params[0].length,
                stn: params[0].length,
                problematic: params.map((p) => (p as string[])[0]).join(' '),
            },
        })
    );

    const noCreationInProgress = useMemo(() => selectedElements.every((el) => el.hasMetadata), [selectedElements]);

    const allowsDelete = useMemo(() => selectedElements.every((el) => el.elementUuid != null), [selectedElements]);

    const allowsCopy = useMemo(
        () =>
            selectedElements.every((el) => el.elementUuid != null && el.type != null && el.type !== ElementType.STUDY),
        [selectedElements]
    );

    const allowsMove = useMemo(
        () => selectedElements.every((element) => element.type !== ElementType.DIRECTORY) && noCreationInProgress,
        [selectedElements, noCreationInProgress]
    );

    const allowsDownload = useMemo(() => {
        const hasDownloadableElement = selectedElements.some((element) => {
            if (element.type === ElementType.CASE) {
                return true; // Cases can always be downloaded
            }
            // Spreadsheets and workspaces require developer mode
            return (
                isDeveloperMode &&
                (element.type === ElementType.SPREADSHEET_CONFIG ||
                    element.type === ElementType.SPREADSHEET_CONFIG_COLLECTION ||
                    element.type === ElementType.WORKSPACE)
            );
        });
        return hasDownloadableElement && noCreationInProgress;
    }, [selectedElements, noCreationInProgress, isDeveloperMode]);

    const allowsSpreadsheetCollection = useMemo(() => {
        return selectedElements.every((element) => ElementType.SPREADSHEET_CONFIG === element.type);
    }, [selectedElements]);

    const allowsExportCases = useMemo(
        () => selectedElements.some((element) => element.type === ElementType.CASE) && noCreationInProgress,
        [selectedElements, noCreationInProgress]
    );

    const handleDeleteElements = useCallback(
        (elementsUuids: string[]) => {
            setDeleteError('');
            // @ts-expect-error TODO: manage null case
            deleteElements(elementsUuids, selectedDirectory.elementUuid)
                .then(handleCloseDialog)
                .catch((error) => {
                    snackWithFallback(snackError, error, {
                        headerId: 'deleteConflictError',
                    });
                });
        },
        [selectedDirectory?.elementUuid, handleCloseDialog, snackError]
    );

    const items = useMemo(() => {
        const toolbarItems = [];

        if (selectedElements.length) {
            if (allowsDelete || allowsMove || allowsDownload || allowsExportCases || allowsCopy) {
                // actions callable for several element types
                toolbarItems.push({
                    tooltipTextId: 'copy',
                    callback: () => copyElements(selectedElements, selectedDirectory?.elementUuid),
                    icon: <ContentCopyRoundedIcon fontSize="small" data-testid="CopyIcon" />,
                    disabled: !allowsCopy,
                });
                if (selectedDirectoryWritable) {
                    toolbarItems.push(
                        {
                            tooltipTextId: 'duplicate',
                            callback: () => duplicateElements(selectedElements),
                            icon: <FileCopyTwoToneIcon fontSize="small" data-testid="DuplicateIcon" />,
                            disabled: !allowsCopy || !noCreationInProgress,
                        },
                        {
                            tooltipTextId: 'move',
                            callback: () => {
                                handleOpenDialog(DialogsId.MOVE);
                            },
                            icon: <DriveFileMoveIcon fontSize="small" />,
                            disabled: !allowsMove,
                        },
                        {
                            tooltipTextId: 'delete',
                            callback: () => {
                                handleOpenDialog(DialogsId.DELETE);
                            },
                            icon: <DeleteIcon fontSize="small" />,
                            disabled: !allowsDelete,
                        }
                    );
                }

                if (allowsDownload) {
                    toolbarItems.push({
                        tooltipTextId: 'download.button',
                        callback: () => downloadElements(selectedElements),
                        icon: <FileDownload fontSize="small" />,
                        disabled: !allowsDownload,
                    });
                }
                if (isDeveloperMode && allowsExportCases) {
                    toolbarItems.push({
                        tooltipTextId: 'download.export.button',
                        callback: () => handleOpenDialog(DialogsId.EXPORT),
                        icon: <DownloadForOffline fontSize="small" />,
                        disabled: !selectedElements.length || !allowsExportCases,
                    });
                }
            }
            if (allowsSpreadsheetCollection) {
                // action specific to spreadsheet models
                toolbarItems.push({
                    tooltipTextId: 'createSpreadsheetCollection',
                    callback: () => {
                        handleOpenDialog(DialogsId.CREATE_SPREADSHEET_COLLECTION);
                    },
                    icon: <TableViewIcon fontSize="small" />,
                    disabled: false,
                });
            }
        }
        return toolbarItems;
    }, [
        allowsDelete,
        allowsCopy,
        allowsDownload,
        allowsExportCases,
        allowsMove,
        allowsSpreadsheetCollection,
        copyElements,
        downloadElements,
        duplicateElements,
        noCreationInProgress,
        selectedElements,
        selectedDirectory?.elementUuid,
        selectedDirectoryWritable,
        isDeveloperMode,
    ]);

    const renderDialog = () => {
        switch (openDialog) {
            case DialogsId.DELETE:
                return (
                    <DeleteDialog
                        open
                        onClose={handleCloseDialog}
                        onClick={() => handleDeleteElements(selectedElements.map((e) => e.elementUuid))}
                        items={selectedElements}
                        multipleDeleteFormatMessageId="deleteMultipleItemsDialogMessage"
                        simpleDeleteFormatMessageId="deleteItemDialogMessage"
                        error={deleteError}
                    />
                );
            case DialogsId.MOVE:
                return (
                    <MoveDialog
                        open
                        onClose={(selectedDir) => {
                            if (selectedDir.length > 0) {
                                moveCB([[selectedElements.map((element) => element.elementUuid), selectedDir[0].id]]);
                            }
                            handleCloseDialog();
                        }}
                        title={intl.formatMessage({ id: 'moveItemTitle' })}
                        validationButtonText={intl.formatMessage(
                            { id: 'moveItemValidate' },
                            { nbElements: selectedElements.length }
                        )}
                    />
                );
            case DialogsId.EXPORT:
                return (
                    <ExportCaseDialog
                        selectedElements={selectedElements}
                        onClose={handleCloseExportDialog}
                        onExport={handleConvertCases}
                    />
                );
            case DialogsId.CREATE_SPREADSHEET_COLLECTION:
                return (
                    selectedDirectory && (
                        <CreateSpreadsheetCollectionDialog
                            open
                            onClose={handleCloseDialog}
                            initDirectory={selectedDirectory}
                            spreadsheetConfigIds={selectedElements?.map((e) => e.elementUuid)}
                        />
                    )
                );
            default:
                return null;
        }
    };
    return (
        <>
            <CommonToolbar {...others} items={items} />
            {renderDialog()}
        </>
    );
}
