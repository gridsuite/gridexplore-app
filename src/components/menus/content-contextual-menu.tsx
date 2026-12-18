/*
 * Copyright (c) 2022, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { UUID } from 'node:crypto';
import { useCallback, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { CircularProgress } from '@mui/material';
import {
    ContentCopyRounded as ContentCopyRoundedIcon,
    DatasetLinked as DatasetLinkedIcon,
    Delete as DeleteIcon,
    DoNotDisturbAlt as DoNotDisturbAltIcon,
    DownloadForOffline,
    DriveFileMove as DriveFileMoveIcon,
    Edit as EditIcon,
    FileCopyTwoTone as FileCopyTwoToneIcon,
    FileDownload,
    InsertDriveFile as InsertDriveFileIcon,
    LinkRounded as LinkRoundedIcon,
    PhotoLibrary,
    TableView as TableViewIcon,
} from '@mui/icons-material';
import {
    ArchiveIcon,
    CommonContextualMenu,
    CommonContextualMenuProps,
    ElementAttributes,
    ElementType,
    FilterCreationDialog,
    MenuItemType,
    PARAM_DEVELOPER_MODE,
    PARAM_LANGUAGE,
    snackWithFallback,
    TreeViewFinderNodeProps,
    updateElement,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import RenameDialog from '../dialogs/rename-dialog';
import DeleteDialog from '../dialogs/delete-dialog';
import CreateStudyDialog from '../dialogs/create-study-dialog/create-study-dialog';
import { DialogsId } from '../../utils/UIconstants';
import {
    deleteElements,
    duplicateElement,
    exportStudy,
    moveElementsToDirectory,
    unloadStudy,
} from '../../utils/rest-api';
import { FilterType } from '../../utils/elementType';
import { isElementShared } from '../../utils/element-utils';
import { useDeferredFetch, useMultipleDeferredFetch } from '../../utils/custom-hooks';
import MoveDialog from '../dialogs/move-dialog';
import { extractFilenameFromContentDisposition, triggerDownload, useDownloadUtils } from '../utils/downloadUtils';
import ExportCaseDialog from '../dialogs/export-case-dialog';
import { setItemSelectionForCopy } from '../../redux/actions';
import { useParameterState } from '../dialogs/use-parameters-dialog';
import { AppState } from '../../redux/types';
import CreateSpreadsheetCollectionDialog from '../dialogs/spreadsheet-collection-creation-dialog';
import SharingLinksDialog from '../dialogs/sharing-links/sharing-links-dialog';
import type { useDirectoryContent } from '../../hooks/useDirectoryContent';

interface ContentContextualMenuProps extends CommonContextualMenuProps {
    activeElement: ElementAttributes;
    selectedElements: ElementAttributes[];
    onClose: () => void;
    openDialog: string;
    setOpenDialog: (dialogId: string) => void;
    broadcastChannel: BroadcastChannel;
    childrenMetadata: ReturnType<typeof useDirectoryContent>[1];
}

export default function ContentContextualMenu(props: Readonly<ContentContextualMenuProps>) {
    const {
        activeElement,
        selectedElements,
        open,
        onClose,
        openDialog,
        setOpenDialog,
        broadcastChannel,
        childrenMetadata,
        ...others
    } = props;
    const intl = useIntl();
    const dispatch = useDispatch();
    const itemSelectionForCopy = useSelector((state: AppState) => state.itemSelectionForCopy);
    const activeDirectory = useSelector((state: AppState) => state.activeDirectory);
    const [deleteError, setDeleteError] = useState('');
    const [isDeveloperMode] = useParameterState(PARAM_DEVELOPER_MODE);
    const [isExportingStudy, setIsExportingStudy] = useState(false);

    const { snackError, snackInfo } = useSnackMessage();

    const selectedDirectory = useSelector((state: AppState) => state.selectedDirectory);
    const [hideMenu, setHideMenu] = useState(false);
    const { downloadElements, handleConvertCases, stopCasesExports } = useDownloadUtils();

    const [languageLocal] = useParameterState(PARAM_LANGUAGE);

    const handleOpenDialog = useCallback(
        (dialogId: string) => {
            setHideMenu(true);
            setOpenDialog(dialogId);
        },
        [setOpenDialog]
    );

    const handleCloseDialog = useCallback(() => {
        onClose();
        setOpenDialog(DialogsId.NONE);
        setHideMenu(false);
        setDeleteError('');
    }, [onClose, setOpenDialog]);

    const copyLinkItem = useCallback(() => {
        if (activeElement.elementUuid) {
            const url = new URL(`${activeElement.elementUuid}`, globalThis.location.href);
            navigator.clipboard.writeText(url.toString()).then();
            snackInfo({
                messageTxt: intl.formatMessage({ id: 'linkCopied' }),
            });
            handleCloseDialog();
        }
    }, [activeElement, handleCloseDialog, intl, snackInfo]);

    const copyElement = useCallback(
        (
            typeItem: string,
            nameItem: string,
            descriptionItem: string,
            sourceItemUuid: UUID,
            parentDirectoryUuid?: UUID,
            specificTypeItem?: string
        ) => {
            dispatch(
                setItemSelectionForCopy({
                    sourceItemUuid,
                    typeItem,
                    nameItem,
                    descriptionItem,
                    parentDirectoryUuid: parentDirectoryUuid ?? null,
                    specificTypeItem: specificTypeItem ?? null,
                })
            );
            broadcastChannel.postMessage({
                typeItem,
                nameItem,
                descriptionItem,
                sourceItemUuid,
                parentDirectoryUuid,
                specificTypeItem,
            });

            handleCloseDialog();
        },
        [broadcastChannel, dispatch, handleCloseDialog]
    );

    const copyItem = useCallback(() => {
        if (activeElement) {
            switch (activeElement.type) {
                case ElementType.CASE:
                case ElementType.STUDY:
                case ElementType.FILTER:
                case ElementType.MODIFICATION:
                case ElementType.DIAGRAM_CONFIG:
                case ElementType.VOLTAGE_INIT_PARAMETERS:
                case ElementType.SECURITY_ANALYSIS_PARAMETERS:
                case ElementType.SENSITIVITY_PARAMETERS:
                case ElementType.LOADFLOW_PARAMETERS:
                case ElementType.SHORT_CIRCUIT_PARAMETERS:
                case ElementType.PCC_MIN_PARAMETERS:
                case ElementType.NETWORK_VISUALIZATIONS_PARAMETERS:
                case ElementType.SPREADSHEET_CONFIG:
                case ElementType.SPREADSHEET_CONFIG_COLLECTION:
                case ElementType.WORKSPACE:
                case ElementType.PROCESS_CONFIG:
                case ElementType.DYNAMIC_MAPPING:
                    console.info(
                        `${activeElement.type} with uuid ${activeElement.elementUuid} from directory ${selectedDirectory?.elementUuid} selected for copy`
                    );
                    copyElement(
                        activeElement.type,
                        activeElement.elementName,
                        activeElement.description,
                        activeElement.elementUuid,
                        selectedDirectory?.elementUuid
                    );
                    break;
                case ElementType.CONTINGENCY_LIST:
                    console.info(
                        `${activeElement.type} with uuid ${activeElement.elementUuid} from directory ${selectedDirectory?.elementUuid} selected for copy`
                    );
                    copyElement(
                        activeElement.type,
                        activeElement.elementName,
                        activeElement.description,
                        activeElement.elementUuid,
                        selectedDirectory?.elementUuid,
                        activeElement.specificMetadata.type
                    );
                    break;

                default:
                    snackError({ headerId: 'unsupportedItem' });
            }
        }
    }, [activeElement, copyElement, selectedDirectory?.elementUuid, snackError]);

    const snackDuplicateError = useCallback(
        (error: unknown) =>
            snackWithFallback(snackError, error, {
                headerId: 'duplicateElementFailure',
                headerValues: {
                    itemName: activeElement.elementName,
                },
            }),
        [activeElement.elementName, snackError]
    );

    const duplicateItem = useCallback(() => {
        if (activeElement) {
            switch (activeElement.type) {
                case ElementType.CASE:
                case ElementType.STUDY:
                case ElementType.FILTER:
                case ElementType.MODIFICATION:
                case ElementType.DIAGRAM_CONFIG:
                case ElementType.WORKSPACE:
                case ElementType.SPREADSHEET_CONFIG:
                case ElementType.SPREADSHEET_CONFIG_COLLECTION:
                case ElementType.PROCESS_CONFIG:
                case ElementType.DYNAMIC_MAPPING:
                    duplicateElement(activeElement.elementUuid, undefined, activeElement.type).catch(
                        snackDuplicateError
                    );
                    break;
                case ElementType.CONTINGENCY_LIST:
                    duplicateElement(
                        activeElement.elementUuid,
                        undefined,
                        activeElement.type,
                        activeElement.specificMetadata.type
                    ).catch(snackDuplicateError);
                    break;
                case ElementType.VOLTAGE_INIT_PARAMETERS:
                case ElementType.SENSITIVITY_PARAMETERS:
                case ElementType.SECURITY_ANALYSIS_PARAMETERS:
                case ElementType.LOADFLOW_PARAMETERS:
                case ElementType.SHORT_CIRCUIT_PARAMETERS:
                case ElementType.PCC_MIN_PARAMETERS:
                case ElementType.NETWORK_VISUALIZATIONS_PARAMETERS:
                    duplicateElement(
                        activeElement.elementUuid,
                        undefined,
                        activeElement.type,
                        activeElement.type
                    ).catch(snackDuplicateError);
                    break;
                default: {
                    snackError({ headerId: 'unsupportedItem' });
                }
            }
            handleCloseDialog();
        }
    }, [activeElement, handleCloseDialog, snackDuplicateError, snackError]);

    const handleCloseExportDialog = useCallback(() => {
        stopCasesExports();
        handleCloseDialog();
    }, [handleCloseDialog, stopCasesExports]);

    const handleDeleteElements = useCallback(
        (elementsUuids: string[]) => {
            setDeleteError('');
            // @ts-expect-error TODO: manage null case
            deleteElements(elementsUuids, selectedDirectory?.elementUuid)
                .then(() => handleCloseDialog())
                // show the error message and don't close the dialog
                .catch((error) => {
                    snackWithFallback(snackError, error, {
                        headerId: 'deleteConflictError',
                    });
                });
        },
        [selectedDirectory?.elementUuid, handleCloseDialog, snackError]
    );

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

    const [renameCB, renameErrorMessage] = useDeferredFetch(updateElement, (renamedElement: any[]) => {
        // if copied element is renamed
        if (itemSelectionForCopy.sourceItemUuid === renamedElement[0]) {
            dispatch(
                setItemSelectionForCopy({
                    ...itemSelectionForCopy,
                    nameItem: renamedElement[1],
                })
            );
            broadcastChannel.postMessage({
                ...itemSelectionForCopy,
                nameItem: renamedElement[1],
            });
        }

        handleCloseDialog();
    });

    const isStudyOrCase = useCallback((): boolean => {
        return selectedElements[0].type === ElementType.CASE || selectedElements[0].type === ElementType.STUDY;
    }, [selectedElements]);
    const noCreationInProgress = useCallback(() => selectedElements.every((el) => el.hasMetadata), [selectedElements]);

    const uploadingInProgress = useCallback(
        () => selectedElements.every((el) => el.elementUuid === undefined),
        [selectedElements]
    );
    const isSingleElement = selectedElements.length === 1;

    const couldDuplicate = useCallback(() => {
        const allowedTypes = [
            ElementType.CASE,
            ElementType.STUDY,
            ElementType.CONTINGENCY_LIST,
            ElementType.FILTER,
            ElementType.MODIFICATION,
            ElementType.VOLTAGE_INIT_PARAMETERS,
            ElementType.SECURITY_ANALYSIS_PARAMETERS,
            ElementType.SENSITIVITY_PARAMETERS,
            ElementType.SHORT_CIRCUIT_PARAMETERS,
            ElementType.PCC_MIN_PARAMETERS,
            ElementType.LOADFLOW_PARAMETERS,
            ElementType.NETWORK_VISUALIZATIONS_PARAMETERS,
            ElementType.SPREADSHEET_CONFIG,
            ElementType.SPREADSHEET_CONFIG_COLLECTION,
            ElementType.DIAGRAM_CONFIG,
            ElementType.WORKSPACE,
            ElementType.PROCESS_CONFIG,
            ElementType.DYNAMIC_MAPPING,
        ];

        const isAllowedType = allowedTypes.includes(selectedElements[0]?.type);

        return isSingleElement && isAllowedType && (selectedDirectory?.writePermission ?? false);
    }, [selectedElements, isSingleElement, selectedDirectory?.writePermission]);

    const couldCreateNewStudyFromCase = useCallback(
        () => isSingleElement && selectedElements[0].type === ElementType.CASE && selectedElements[0].hasMetadata,
        [isSingleElement, selectedElements]
    );

    const couldConvertFilterIntoExplicitNaming = useCallback(
        () =>
            isSingleElement &&
            selectedElements[0].type === ElementType.FILTER &&
            selectedElements[0].subtype !== FilterType.EXPLICIT_NAMING.id &&
            (selectedDirectory?.writePermission ?? false),
        [isSingleElement, selectedElements, selectedDirectory?.writePermission]
    );

    const couldDownload = useCallback(() => {
        const hasDownloadableElement = selectedElements.some((element) => {
            if (element.type === ElementType.CASE) {
                return true; // Cases can always be downloaded
            }
            // Spreadsheets, workspaces and network area diagrams require developer mode
            return (
                isDeveloperMode &&
                (element.type === ElementType.SPREADSHEET_CONFIG ||
                    element.type === ElementType.SPREADSHEET_CONFIG_COLLECTION ||
                    element.type === ElementType.WORKSPACE ||
                    element.type === ElementType.DIAGRAM_CONFIG)
            );
        });
        return hasDownloadableElement && noCreationInProgress();
    }, [selectedElements, noCreationInProgress, isDeveloperMode]);

    const couldExportCase = useCallback(() => {
        // if selectedElements contains at least one case
        return selectedElements.some((element) => element.type === ElementType.CASE) && noCreationInProgress();
    }, [selectedElements, noCreationInProgress]);

    const couldCreateSpreadsheetCollection = useMemo(() => {
        return selectedElements.every((element) => ElementType.SPREADSHEET_CONFIG === element.type);
    }, [selectedElements]);

    const couldRenameOrMoveOrDelete = useCallback(() => {
        return isSingleElement && (selectedDirectory?.writePermission ?? false);
    }, [selectedDirectory?.writePermission, isSingleElement]);

    const couldUnloadStudy = useCallback(() => {
        return (
            selectedElements[0].type === ElementType.STUDY &&
            noCreationInProgress() &&
            !uploadingInProgress() &&
            (selectedDirectory?.writePermission ?? false)
        );
    }, [selectedElements, noCreationInProgress, uploadingInProgress, selectedDirectory?.writePermission]);

    const allowsRenameOrMoveOrCopy = useCallback(() => {
        return !(isStudyOrCase() && uploadingInProgress());
    }, [isStudyOrCase, uploadingInProgress]);

    const couldCopy = useCallback(() => {
        return isSingleElement;
    }, [isSingleElement]);

    const allowsDuplicateOrCopy = useCallback(() => {
        return !(isStudyOrCase() && (!noCreationInProgress() || uploadingInProgress()));
    }, [isStudyOrCase, noCreationInProgress, uploadingInProgress]);

    const couldDisplaySharingLinks = useCallback(() => {
        return (
            isSingleElement &&
            selectedElements[0].type === ElementType.MODIFICATION &&
            isElementShared(selectedElements[0])
        );
    }, [isSingleElement, selectedElements]);

    const couldExportStudy = useCallback(() => {
        return (
            isDeveloperMode &&
            isSingleElement &&
            activeElement.elementUuid &&
            activeElement.type === ElementType.STUDY &&
            noCreationInProgress()
        );
    }, [isDeveloperMode, isSingleElement, activeElement.elementUuid, activeElement.type, noCreationInProgress]);

    const handleExportStudy = useCallback(async () => {
        if (isExportingStudy) {
            return;
        }
        setIsExportingStudy(true);
        try {
            const response = await exportStudy(activeElement.elementUuid, activeElement.elementName);
            const fileName = extractFilenameFromContentDisposition(response, `${activeElement.elementName}.zip`);
            const blob = await response.blob();
            triggerDownload({ blob, filename: fileName });
            snackInfo({
                messageTxt: `${intl.formatMessage({ id: 'exportStudy' })} ${activeElement.elementName}`,
            });
            handleCloseDialog();
        } catch {
            snackError({ headerId: 'exportStudyFailed' });
        } finally {
            setIsExportingStudy(false);
        }
    }, [activeElement, handleCloseDialog, intl, snackInfo, snackError, isExportingStudy]);

    const buildMenu = useMemo(() => {
        if (selectedElements.length === 0) {
            return undefined;
        }

        // build menuItems here in order
        const menuItems: MenuItemType[] = [];

        if (couldRenameOrMoveOrDelete()) {
            menuItems.push({
                messageDescriptorId: 'rename',
                callback: () => {
                    handleOpenDialog(DialogsId.RENAME);
                },
                icon: <EditIcon fontSize="small" data-testid="RenameIcon" />,
                disabled: !allowsRenameOrMoveOrCopy(),
            });

            menuItems.push({
                messageDescriptorId: 'move',
                callback: () => {
                    handleOpenDialog(DialogsId.MOVE);
                },
                icon: <DriveFileMoveIcon fontSize="small" data-testid="MoveIcon" />,
                disabled: !allowsRenameOrMoveOrCopy(),
            });
        }

        if (couldCreateNewStudyFromCase()) {
            menuItems.push({
                messageDescriptorId: 'createNewStudyFromImportedCase',
                callback: () => {
                    handleOpenDialog(DialogsId.ADD_NEW_STUDY_FROM_CASE);
                },
                icon: <PhotoLibrary fontSize="small" data-testid="CreateNewStudyFromImportedCaseIcon" />,
            });
        }

        if (couldDuplicate()) {
            menuItems.push({
                messageDescriptorId: 'duplicate',
                callback: duplicateItem,
                icon: <FileCopyTwoToneIcon fontSize="small" data-testid="DuplicateIcon" />,
                disabled: !allowsDuplicateOrCopy(),
            });
        }

        if (couldCopy()) {
            menuItems.push(
                {
                    messageDescriptorId: 'copy',
                    callback: copyItem,
                    icon: <ContentCopyRoundedIcon fontSize="small" data-testid="CopyIcon" />,
                    disabled: !allowsDuplicateOrCopy(),
                },
                { isDivider: true },
                {
                    messageDescriptorId: 'copyLink',
                    callback: copyLinkItem,
                    icon: (
                        <LinkRoundedIcon
                            data-testid="CopyLinkRoundedIcon"
                            sx={{
                                transform: 'rotate(-50deg)',
                            }}
                        />
                    ),
                },
                { isDivider: true }
            );
        }

        if (couldDisplaySharingLinks()) {
            // the entry is isolated between two dividers, whatever the entries built before it
            if (menuItems.at(-1)?.isDivider !== true) {
                menuItems.push({ isDivider: true });
            }
            menuItems.push(
                {
                    messageDescriptorId: 'displaySharingLinks',
                    callback: () => {
                        handleOpenDialog(DialogsId.SHARING_LINKS);
                    },
                    icon: <DatasetLinkedIcon fontSize="small" data-testid="SharingLinksIcon" />,
                },
                { isDivider: true }
            );
        }

        if (couldExportStudy()) {
            menuItems.push({
                messageDescriptorId: 'export.button',
                callback: handleExportStudy,
                icon: isExportingStudy ? (
                    <CircularProgress size={20} data-testid="ExportStudyProgress" />
                ) : (
                    <FileDownload fontSize="small" data-testid="ExportStudyIcon" />
                ),
                disabled: isExportingStudy,
            });
        }

        if (couldRenameOrMoveOrDelete()) {
            menuItems.push({
                messageDescriptorId: 'delete',
                callback: () => {
                    handleOpenDialog(DialogsId.DELETE);
                },
                icon: <DeleteIcon fontSize="small" data-testid="DeleteIcon" />,
                disabled: !allowsRenameOrMoveOrCopy(),
            });
        }

        if (couldDownload()) {
            menuItems.push({
                messageDescriptorId: 'download.button',
                callback: async () => {
                    await downloadElements(selectedElements);
                    handleCloseDialog();
                },
                icon: <FileDownload fontSize="small" data-testid="DownloadIcon" />,
            });
        }

        if (isDeveloperMode && couldExportCase()) {
            menuItems.push({
                messageDescriptorId: 'download.export.button',
                callback: () => handleOpenDialog(DialogsId.EXPORT),
                icon: <DownloadForOffline fontSize="small" data-testid="ExportIcon" />,
            });
        }

        if (couldCreateSpreadsheetCollection) {
            menuItems.push({
                messageDescriptorId: 'createSpreadsheetCollection',
                callback: () => {
                    handleOpenDialog(DialogsId.CREATE_SPREADSHEET_COLLECTION);
                },
                icon: <TableViewIcon fontSize="small" data-testid="CreateSpreadsheetCollectionIcon" />,
            });
        }

        if (couldConvertFilterIntoExplicitNaming()) {
            menuItems.push({
                messageDescriptorId: 'convertFilterIntoExplicitNaming',
                callback: () => {
                    handleOpenDialog(DialogsId.CONVERT_TO_EXPLICIT_NAMING_FILTER);
                },
                icon: <InsertDriveFileIcon fontSize="small" data-testid="ConvertFilterIcon" />,
            });
        }

        if (couldUnloadStudy()) {
            menuItems.push({
                messageDescriptorId: 'unloadStudy',
                callback: () => {
                    handleCloseDialog();
                    unloadStudy(activeElement.elementUuid)
                        .then(() => {
                            snackInfo({
                                messageTxt: intl.formatMessage({ id: 'studyUnloadingSucceeded' }),
                            });
                        })
                        .catch((error) => {
                            snackWithFallback(snackError, error, {
                                headerId: 'studyUnloadingError',
                            });
                        });
                },
                icon: <ArchiveIcon fontSize="small" data-testid="ConvertFilterIcon" />,
            });
        }

        if (menuItems.length === 0) {
            menuItems.push({
                messageDescriptorId: noCreationInProgress() ? 'noActionAvailable' : 'elementCreationInProgress',
                icon: <DoNotDisturbAltIcon fontSize="small" />,
                disabled: true,
            });
        }

        return menuItems;
    }, [
        selectedElements,
        couldRenameOrMoveOrDelete,
        couldCreateNewStudyFromCase,
        couldDuplicate,
        couldCopy,
        couldDisplaySharingLinks,
        couldExportStudy,
        couldDownload,
        isDeveloperMode,
        couldExportCase,
        couldCreateSpreadsheetCollection,
        couldConvertFilterIntoExplicitNaming,
        couldUnloadStudy,
        allowsRenameOrMoveOrCopy,
        handleOpenDialog,
        duplicateItem,
        allowsDuplicateOrCopy,
        copyItem,
        copyLinkItem,
        handleExportStudy,
        isExportingStudy,
        downloadElements,
        handleCloseDialog,
        activeElement.elementUuid,
        snackInfo,
        intl,
        snackError,
        noCreationInProgress,
    ]);

    const renderDialog = () => {
        switch (openDialog) {
            case DialogsId.RENAME: {
                let currentName = '';
                if (activeElement) {
                    if (childrenMetadata) {
                        currentName = childrenMetadata[activeElement.elementUuid].elementName;
                    } else {
                        currentName = activeElement.elementName;
                    }
                }
                return (
                    <RenameDialog
                        open
                        onClose={handleCloseDialog}
                        onClick={(elementName) =>
                            renameCB(activeElement?.elementUuid, { elementName }, activeElement?.type)
                        }
                        title={intl.formatMessage({ id: 'renameElement' })}
                        message="renameElementMsg"
                        currentName={currentName}
                        type={activeElement ? activeElement.type : ('' as ElementType)}
                        error={renameErrorMessage}
                    />
                );
            }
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
                        onClose={(selectedDir: TreeViewFinderNodeProps[]) => {
                            if (selectedDir.length > 0) {
                                moveCB([[selectedElements.map((element) => element.elementUuid), selectedDir[0].id]]);
                            }
                            handleCloseDialog();
                        }}
                        validationButtonText={intl.formatMessage(
                            { id: 'moveItemValidate' },
                            { nbElements: selectedElements.length }
                        )}
                        title={intl.formatMessage({ id: 'moveItemTitle' })}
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

            case DialogsId.CONVERT_TO_EXPLICIT_NAMING_FILTER:
                return (
                    <FilterCreationDialog
                        open
                        onClose={handleCloseDialog}
                        sourceFilterForExplicitNamingConversion={{
                            id: activeElement.elementUuid,
                            equipmentType: activeElement.specificMetadata.equipmentType,
                        }}
                        activeDirectory={activeDirectory}
                        language={languageLocal}
                        filterType={FilterType.EXPLICIT_NAMING}
                        isDeveloperMode={isDeveloperMode}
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
            case DialogsId.ADD_NEW_STUDY_FROM_CASE:
                return <CreateStudyDialog open onClose={handleCloseDialog} providedExistingCase={activeElement} />;
            case DialogsId.SHARING_LINKS:
                return <SharingLinksDialog open onClose={handleCloseDialog} element={activeElement} />;
            default:
                return null;
        }
    };
    return (
        <>
            {open && (
                <CommonContextualMenu
                    {...others}
                    menuItems={buildMenu}
                    open={open && !hideMenu}
                    onClose={onClose}
                    sx={{
                        '& .MuiMenuItem-root > .MuiListItemIcon-root': {
                            minWidth: '25px !important',
                        },
                    }}
                />
            )}
            {renderDialog()}
        </>
    );
}

ContentContextualMenu.propTypes = {
    onClose: PropTypes.func,
};
