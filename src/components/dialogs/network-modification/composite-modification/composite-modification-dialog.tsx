/**
 * Copyright (c) 2024, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { UUID } from 'node:crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { v5 as uuidv5 } from 'uuid';
import { useDispatch, useSelector } from 'react-redux';
import Box from '@mui/material/Box';
import { useForm, useWatch } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';
import {
    BASE_MODIFICATION_TABLE_COLUMNS,
    CustomMuiDialog,
    FieldConstants,
    GetEditableModificationDialogs,
    ModificationType,
    ModificationDialog,
    NetworkModificationMetadata,
    RootNetworkRowInfo,
    NO_ITEM_SELECTION_FOR_COPY,
    snackWithFallback,
    unscrollableDialogStyles,
    useSnackMessage,
    NameCellRenderer,
    SwitchCellRenderer,
    createRootNetworksColumns,
    ComposedModificationMetadata,
    networkModificationTableStyles,
    NetworkModificationsTable,
    NAME_EMPTY,
    isDisabledValidationButton,
    updateElement,
    fetchNetworkModification,
} from '@gridsuite/commons-ui';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { CellContext, ColumnDef } from '@tanstack/react-table';
import { AppState } from '../../../../redux/types';
import {
    deleteCompositeModificationRootNetworkTags,
    fetchCompositeModificationContent,
    fetchRootNetworkTagsStudyCount,
    saveCompositeModification,
    updateCompositeModificationActivation,
    updateCompositeModificationApplicability,
} from '../../../../utils/rest-api';
import { collectRootNetworkTags, computeDialogWidth, createDeleteSelectedRootNetworksColumn } from './utils';
import CompositeModificationForm from './composite-modification-form';
import RootNetworksTags from './root-networks-tags';
import RootNetworkColumnHeader from './root-network-column-header';
import SharingLinksDialog from '../../sharing-links/sharing-links-dialog';
import { setItemSelectionForCopy } from '../../../../redux/actions';

const schema = yup.object().shape({
    [FieldConstants.NAME]: yup.string().trim().required(NAME_EMPTY),
    [FieldConstants.DESCRIPTION]: yup.string().trim(),
});

const emptyFormData = (name?: string, description?: string) => ({
    [FieldConstants.NAME]: name,
    [FieldConstants.DESCRIPTION]: description,
});

interface FormData {
    [FieldConstants.NAME]: string;
    [FieldConstants.DESCRIPTION]?: string;
}

interface CompositeModificationDialogProps {
    compositeModificationId: UUID;
    open: boolean;
    onClose: () => void;
    titleId: string;
    name: string;
    description: string;
    broadcastChannel: BroadcastChannel;
    isReadOnly?: boolean;
    // true when the composite modification is referenced
    isShared?: boolean;
}

// On a narrow window, halves the indentation of the nested modifications to leave room for their names
const nameColumnCellStyle = {
    ...networkModificationTableStyles.columnCell.modificationName,
    '@media (max-width: 600px)': {
        '.MuiTableBody-root & > div > div:not(:last-child)': { width: '8px' },
        '.MuiTableBody-root & > div > div:last-child > div:not(:last-child)': { width: '20px', flexShrink: 0 },
        '.MuiTableBody-root & .MuiIconButton-root': { width: '20px', height: '20px', padding: 0 },
    },
};

const SWITCH_COLUMN_SIZE = 104;

function ActiveInactiveHeader() {
    return <FormattedMessage id="activeInactive" />;
}

// Rename a (nested) composite modification. It is a network modification inside the parent composite
// (not a directory element), so its metadata is updated directly on the network-modification-server.
const renameCompositeModification = (
    compositeModificationId: UUID,
    modification: ComposedModificationMetadata,
    newName: string
) => {
    return updateElement(compositeModificationId, {
        elementUuid: modification.uuid,
        elementName: newName,
    });
};

export default function CompositeModificationDialog({
    compositeModificationId,
    open,
    onClose,
    titleId,
    name,
    description,
    broadcastChannel,
    isReadOnly = false,
    isShared = false,
}: Readonly<CompositeModificationDialogProps>) {
    const intl = useIntl();
    const [isFetching, setIsFetching] = useState(!!compositeModificationId);
    const { snackError } = useSnackMessage();
    const itemSelectionForCopy = useSelector((state: AppState) => state.itemSelectionForCopy);
    const [modifications, setModifications] = useState<NetworkModificationMetadata[]>([]);
    const [studyCountByTag, setStudyCountByTag] = useState<Record<string, number>>({});
    // the composite itself, with its own applicabilities and those of its children at any depth
    const [compositeModification, setCompositeModification] = useState<NetworkModificationMetadata>();
    const [selectedTags, setSelectedTags] = useState<string[]>([]);

    const toggleTag = useCallback((tag: string) => {
        setSelectedTags((tags) => (tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]));
    }, []);
    // the selected tags still used by studies, whose sharing links are displayed instead of deleting them
    const [tagsInUse, setTagsInUse] = useState<string[]>();
    const dispatch = useDispatch();

    const [selectedModification, setSelectedModification] = useState<ComposedModificationMetadata>();

    const methods = useForm<FormData>({
        defaultValues: emptyFormData(name, description),
        resolver: yupResolver(schema),
    });
    const compositeName = useWatch({ control: methods.control, name: FieldConstants.NAME });

    const {
        formState: { errors },
    } = methods;

    const editableModificationDialogs = useMemo(() => GetEditableModificationDialogs(intl), [intl]);

    const isModificationEditable = useCallback(
        (modificationType: ModificationType) => {
            return editableModificationDialogs.has(modificationType);
        },
        [editableModificationDialogs]
    );

    const editModification = useCallback(
        async (modification: ComposedModificationMetadata) => {
            if (!isModificationEditable(modification.type)) {
                return;
            }
            // special case for operating status: don't edit "Energize" ones cause the Form does not manage them for now
            if (modification.type === ModificationType.OPERATING_STATUS_MODIFICATION) {
                const { action } = JSON.parse(modification.messageValues);
                if (action === 'ENERGISE_END_ONE' || action === 'ENERGISE_END_TWO') {
                    return;
                }
            }
            setSelectedModification(modification);
        },
        [isModificationEditable]
    );

    const handleModificationDialogClose = useCallback(() => {
        setSelectedModification(undefined);
    }, []);

    const fetchModifications = useCallback(() => {
        setIsFetching(true);
        Promise.all([
            fetchCompositeModificationContent(compositeModificationId),
            // the study count is only displayed for a shared composite modification
            isShared ? fetchRootNetworkTagsStudyCount(compositeModificationId) : Promise.resolve({}),
            fetchNetworkModification(compositeModificationId).then((response): Promise<NetworkModificationMetadata> =>
                response.json()
            ),
        ])
            .then(([content, studyCounts, composite]) => {
                if (content) {
                    setModifications(content);
                }
                setStudyCountByTag(studyCounts);
                setCompositeModification(composite);
            })
            .catch((error) => {
                snackWithFallback(snackError, error, { headerId: 'retrieveCompositeModificationError' });
            })
            .finally(() => setIsFetching(false));
    }, [compositeModificationId, isShared, snackError]);

    useEffect(() => {
        fetchModifications();
    }, [fetchModifications, name]);

    // the studies may have changed meanwhile (opened from the sharing links in another tab): the counts are refreshed
    const closeSharingLinks = useCallback(() => {
        setTagsInUse(undefined);
        fetchModifications();
    }, [fetchModifications]);

    // the root networks still used by studies are not deleted: their sharing links are displayed instead
    const deleteSelectedRootNetworks = useCallback(() => {
        const selectedTagsInUse = selectedTags.filter((tag) => (studyCountByTag[tag] ?? 0) > 0);
        if (selectedTagsInUse.length > 0) {
            setTagsInUse(selectedTagsInUse);
            return;
        }
        deleteCompositeModificationRootNetworkTags(compositeModificationId, selectedTags)
            .then(() => setSelectedTags([]))
            .catch((error) => snackWithFallback(snackError, error, { headerId: 'rootNetworksDeletionError' }))
            // also refreshes the study counts, in case a study started using a root network meanwhile
            .finally(fetchModifications);
    }, [compositeModificationId, fetchModifications, selectedTags, snackError, studyCountByTag]);

    const onSubmit = (formData: FormData) => {
        const modificationUuids = modifications.map((modification) => modification.uuid);
        saveCompositeModification(
            compositeModificationId,
            modificationUuids,
            formData[FieldConstants.NAME],
            formData[FieldConstants.DESCRIPTION]
        )
            .then(() => {
                if (itemSelectionForCopy.sourceItemUuid === compositeModificationId) {
                    dispatch(setItemSelectionForCopy(NO_ITEM_SELECTION_FOR_COPY));
                    broadcastChannel.postMessage({ NO_ITEM_SELECTION_FOR_COPY });
                }
                onClose();
            })
            .catch((error: unknown) => {
                snackWithFallback(snackError, error, {
                    headerId: 'compositeModificationEditingError',
                    headerValues: { name },
                });
            });
    };

    // the composite itself is the root row, with its own activation and applicabilities, its content below it
    const compositeRow = useMemo(
        (): (NetworkModificationMetadata & { name: string }) | undefined =>
            compositeModification && {
                ...compositeModification,
                name: compositeName,
                // its global activation is not shown here: it must neither deactivate nor grey out its content
                activated: true,
                // the full composite fetched carries no message, which the label is computed from
                messageType: ModificationType.COMPOSITE_MODIFICATION,
                messageValues: JSON.stringify({ name: compositeName }),
                modificationsInfos: modifications,
            },
        [compositeModification, compositeName, modifications]
    );
    const tableModifications = useMemo(
        () => (compositeRow ? [compositeRow] : modifications),
        [compositeRow, modifications]
    );

    const rootNetworksTags = useMemo(
        () => collectRootNetworkTags(tableModifications, Object.keys(studyCountByTag)),
        [tableModifications, studyCountByTag]
    );

    // the same tag always gives the same uuid, so that the columns and the pending applicabilities keep their id
    const rootNetworksInfos = useMemo(
        (): RootNetworkRowInfo[] =>
            rootNetworksTags.map((tag) => ({
                rootNetworkUuid: uuidv5(tag, uuidv5.URL) as UUID,
                tag,
            })),
        [rootNetworksTags]
    );

    // the composite root row is expanded when the dialog opens, so that its content is shown right away; afterwards
    // the user can collapse and expand it freely
    const isCompositeRowInitiallyExpandedRef = useRef(false);
    const CompositeNameCellRenderer = useCallback(
        function CompositeNameCell(context: CellContext<ComposedModificationMetadata, unknown>) {
            const { row } = context;
            const isCompositeRow = row.original.uuid === compositeModificationId;
            const isExpanded = row.getIsExpanded();
            useEffect(() => {
                if (!isCompositeRow || isCompositeRowInitiallyExpandedRef.current) {
                    return;
                }
                // only considered done once actually expanded, in case the table resets its expanded state meanwhile
                if (isExpanded) {
                    isCompositeRowInitiallyExpandedRef.current = true;
                } else {
                    row.toggleExpanded(true);
                }
            }, [isCompositeRow, isExpanded, row]);
            return <NameCellRenderer {...context} />;
        },
        [compositeModificationId]
    );

    const CompositeSwitchCellRenderer = useCallback(
        function CompositeSwitchCell(context: CellContext<ComposedModificationMetadata, unknown>) {
            if (context.row.original.uuid === compositeModificationId) {
                return null;
            }
            return SwitchCellRenderer(context);
        },
        [compositeModificationId]
    );

    const columns = useMemo((): ColumnDef<ComposedModificationMetadata>[] => {
        return [
            {
                id: BASE_MODIFICATION_TABLE_COLUMNS.NAME.id,
                // no header: the composite is the only root row, a modification count would say nothing
                header: () => null,
                cell: CompositeNameCellRenderer,
                meta: {
                    cellStyle: nameColumnCellStyle,
                    onChange: isReadOnly
                        ? undefined
                        : (modification: ComposedModificationMetadata, newName: string) => {
                              // the composite itself is the directory element: its name is the one of the form
                              if (modification.uuid === compositeModificationId) {
                                  methods.setValue(FieldConstants.NAME, newName, { shouldDirty: true });
                                  return Promise.resolve();
                              }
                              return renameCompositeModification(compositeModificationId, modification, newName);
                          },
                },
                minSize: 160,
            },
            {
                id: BASE_MODIFICATION_TABLE_COLUMNS.SWITCH.id,
                header: ActiveInactiveHeader,
                cell: CompositeSwitchCellRenderer,
                size: SWITCH_COLUMN_SIZE,
                minSize: SWITCH_COLUMN_SIZE,
            },
            ...createRootNetworksColumns(rootNetworksInfos, ({ column }) => (
                <RootNetworkColumnHeader
                    tag={
                        rootNetworksInfos.find((rootNetworkRowInfo) => rootNetworkRowInfo.rootNetworkUuid === column.id)
                            ?.tag ?? ''
                    }
                    selectedTags={selectedTags}
                    toggleTag={toggleTag}
                />
            )),
            ...(selectedTags.length > 0
                ? [createDeleteSelectedRootNetworksColumn(deleteSelectedRootNetworks, isReadOnly)]
                : []),
        ];
    }, [
        isReadOnly,
        rootNetworksInfos,
        selectedTags,
        deleteSelectedRootNetworks,
        compositeModificationId,
        toggleTag,
        methods,
        CompositeNameCellRenderer,
        CompositeSwitchCellRenderer,
    ]);

    const updateModificationActivation = useCallback(
        (modificationUuid: UUID, active: boolean) =>
            updateCompositeModificationActivation(compositeModificationId, [modificationUuid], active),
        [compositeModificationId]
    );
    const updateModificationApplicabilityByRootNetwork = useCallback(
        (rootNetworkUuid: UUID, modificationUuid: UUID, applicable: boolean) => {
            // the root network uuids are derived from the tags, which are what the composite stores
            const tag = rootNetworksInfos.find((info) => info.rootNetworkUuid === rootNetworkUuid)?.tag;
            if (!tag) {
                return Promise.reject(new Error(`Unknown root network ${rootNetworkUuid}`));
            }
            return updateCompositeModificationApplicability(
                compositeModificationId,
                [modificationUuid],
                tag,
                applicable
            );
        },
        [compositeModificationId, rootNetworksInfos]
    );

    const tableMinWidth = useMemo(() => columns.reduce((width, { minSize }) => width + (minSize ?? 0), 0), [columns]);
    const dialogWidth = computeDialogWidth(tableMinWidth);

    return (
        <>
            <CustomMuiDialog
                open={open}
                onClose={onClose}
                titleId={titleId}
                onSave={onSubmit}
                formContext={{
                    ...methods,
                    validationSchema: schema,
                    removeOptional: true,
                    isReadOnly,
                }}
                disabledSave={isDisabledValidationButton(errors)}
                unscrollableFullHeight
                sx={{
                    '.MuiDialog-paper': {
                        width: dialogWidth,
                        maxWidth: dialogWidth,
                    },
                }}
            >
                <Box
                    sx={{
                        ...unscrollableDialogStyles.unscrollableContainer,
                        '& .MuiTable-root': { minWidth: `${tableMinWidth}px` },
                    }}
                >
                    <CompositeModificationForm />
                    {isShared && <RootNetworksTags tags={rootNetworksTags} studyCountByTag={studyCountByTag} />}
                    <NetworkModificationsTable
                        handleCellClick={editModification}
                        modifications={tableModifications}
                        // the following values will be used when we enable composite editing in gridexplore
                        onRowDragStart={() => {}}
                        onRowDragEnd={() => {}}
                        onSelectedRowsChange={() => {}}
                        modificationUuidsToReset={[]}
                        modificationToEditLabel={null}
                        isRowDragDisabled
                        isImpactedByNotification={() => false}
                        notificationMessageId="notificationMessageId"
                        isFetchingModifications={isFetching}
                        pendingState={false}
                        columns={columns}
                        rootNetworks={rootNetworksInfos}
                        highlightedModificationUuid={null}
                        isDisabled={isReadOnly}
                        onUpdateModificationActivation={updateModificationActivation}
                        onUpdateModificationApplicabilityByRootNetwork={updateModificationApplicabilityByRootNetwork}
                    />
                </Box>
            </CustomMuiDialog>
            {selectedModification && (
                <ModificationDialog
                    open={!!selectedModification}
                    onClose={handleModificationDialogClose}
                    onUpdated={fetchModifications}
                    isReadOnly={isReadOnly || selectedModification.childFromReadOnlyShared}
                    modificationUuid={selectedModification.uuid}
                    // We can force to not undefined because if there is a selectedModification it means it is editable
                    // and then a configuration will be associated
                    {...editableModificationDialogs.get(selectedModification.type)!}
                />
            )}
            {tagsInUse && (
                <SharingLinksDialog
                    open
                    onClose={closeSharingLinks}
                    // navigating leaves the composite modification dialog too
                    onNavigate={onClose}
                    element={{ elementUuid: compositeModificationId, elementName: name }}
                    rootNetworkTags={tagsInUse}
                />
            )}
        </>
    );
}
