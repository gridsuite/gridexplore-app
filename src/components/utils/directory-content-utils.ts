/**
 * Copyright (c) 2024, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { IntlShape } from 'react-intl';
import type { Theme } from '@mui/material';
import type { UUID } from 'node:crypto';
import { AgGridReact } from 'ag-grid-react';
import { RefObject } from 'react';
import { ColDef, ValueGetterParams } from 'ag-grid-community';
import type { ElementAttributes } from '@gridsuite/commons-ui';
import { NameCellRenderer } from './renderers/name-cell-renderer';
import { DescriptionCellRenderer } from './renderers/description-cell-renderer';
import { TypeCellRenderer } from './renderers/type-cell-renderer';
import { UserCellRenderer } from './renderers/user-cell-renderer';
import { DateCellRenderer } from './renderers/date-cell-renderer';
import { SharingStatusCellRenderer } from './renderers/sharing-status-cell-renderer';
import { getElementTypeLabel } from './translation-utils';
import { isElementShared, isStudyUnloaded } from '../../utils/element-utils';

export enum DirectoryField {
    NAME = 'elementName',
    DESCRIPTION = 'description',
    TYPE = 'type',
    SHARING = 'sharingStatus',
    OWNER = 'ownerLabel',
    CREATION_DATE = 'creationDate',
    LAST_UPDATE_LABEL = 'lastModifiedByLabel',
    LAST_UPDATE_DATE = 'lastModificationDate',
}

export type DirectoryContentGridContext = {
    childrenMetadata: Record<UUID, ElementAttributes>;
    directoryWritable: boolean;
};

export const formatMetadata = (
    data: ElementAttributes,
    childrenMetadata: Record<UUID, ElementAttributes>
): ElementAttributes => ({
    ...data,
    subtype: childrenMetadata[data.elementUuid]?.specificMetadata.type,
    hasMetadata: !!childrenMetadata[data.elementUuid],
});

export const computeCheckedElements = (
    gridRef: RefObject<AgGridReact | null>,
    childrenMetadata: Record<UUID, ElementAttributes>
): ElementAttributes[] =>
    gridRef.current?.api?.getSelectedRows().map((row: ElementAttributes) => formatMetadata(row, childrenMetadata)) ??
    [];

export const isRowUnchecked = (row: ElementAttributes, checkedRows: ElementAttributes[]) =>
    checkedRows?.length &&
    row?.elementUuid &&
    !checkedRows.find((checkedRow) => checkedRow.elementUuid === row.elementUuid);

export const defaultColumnDefinition: ColDef<unknown> = {
    sortable: true,
    resizable: true,
    lockPinned: true,
    wrapHeaderText: true,
    autoHeaderHeight: true,
    lockVisible: true,
    unSortIcon: true,
    comparator: (valueA: string | null | undefined, valueB: string | null | undefined) => {
        // Need to check because ghost elements (uploading ones) don't have
        // created or modification dates yet
        if (!valueA || !valueB) {
            return -1;
        }
        return valueA.toLowerCase().localeCompare(valueB.toLowerCase());
    },
};

// Sort value of the status column: elements without status, then shared elements, then unloaded studies
const getStatusSortValue = (element?: ElementAttributes): number => {
    if (!element) {
        return 0;
    }
    if (isStudyUnloaded(element)) {
        return 2;
    }
    return isElementShared(element) ? 1 : 0;
};

export const getColumnsDefinition = (intl: IntlShape, theme: Theme): ColDef[] => [
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.name',
        }),
        field: DirectoryField.NAME,
        pinned: true,
        // Reduce the gap between the selection checkbox and the element name.
        cellStyle: { paddingLeft: theme.spacing(0.75) },
        headerStyle: { paddingLeft: theme.spacing(0.75) },
        cellRenderer: NameCellRenderer,
        initialWidth: 300,
        minWidth: 125,
    },
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.description',
        }),
        field: DirectoryField.DESCRIPTION,
        cellRenderer: DescriptionCellRenderer,
        sortable: false,
        minWidth: 90,
        initialFlex: 1,
    },
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.type',
        }),
        field: DirectoryField.TYPE,
        sortable: true,
        cellRenderer: TypeCellRenderer,
        minWidth: 230,
        initialFlex: 2,
        valueGetter: ({ data, context }: ValueGetterParams<ElementAttributes, string, DirectoryContentGridContext>) => {
            if (!data?.type) {
                return '';
            }
            return getElementTypeLabel(data.type, context.childrenMetadata[data.elementUuid]?.specificMetadata, intl);
        },
        comparator: (valueA: string, valueB: string) => valueA.localeCompare(valueB),
    },
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.sharingStatus',
        }),
        field: DirectoryField.SHARING,
        sortable: true,
        cellRenderer: SharingStatusCellRenderer,
        valueGetter: (params) => getStatusSortValue(params.data),
        comparator: (valueA: number, valueB: number) => valueA - valueB,
        minWidth: 120,
        initialFlex: 1,
    },
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.creator',
        }),
        field: DirectoryField.OWNER,
        cellRenderer: UserCellRenderer,
        minWidth: 100,
        initialFlex: 1,
    },
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.created',
        }),
        field: DirectoryField.CREATION_DATE,
        cellRenderer: DateCellRenderer,
        minWidth: 120,
        initialFlex: 2,
    },
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.modifiedBy',
        }),
        field: DirectoryField.LAST_UPDATE_LABEL,
        cellRenderer: UserCellRenderer,
        minWidth: 130,
        initialFlex: 1,
    },
    {
        headerName: intl.formatMessage({
            id: 'directoryContent.column.modified',
        }),
        field: DirectoryField.LAST_UPDATE_DATE,
        cellRenderer: DateCellRenderer,
        minWidth: 120,
        initialFlex: 2,
    },
];
