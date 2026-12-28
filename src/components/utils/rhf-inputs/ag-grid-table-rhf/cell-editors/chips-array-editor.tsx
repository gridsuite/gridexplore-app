/**
 * Copyright (c) 2024, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { forwardRef, useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { FieldConstants, findRowIndexByUuid, MultipleAutocompleteInput } from '@gridsuite/commons-ui';
import { ColDef, GridApi, IRowNode } from 'ag-grid-community';
import TableCellWrapper from './table-cell-wrapper';

type AgGridData = {
    [FieldConstants.AG_GRID_ROW_UUID]: string;
    [key: string]: any;
};

export interface SideActionProps {
    row: AgGridData;
    setRowValue: (field: string, value: unknown) => void;
}

export interface ChipsArrayEditorProps {
    name: string;
    node: IRowNode<AgGridData>;
    colDef: ColDef;
    api: GridApi;
    sideActionCallback?: (props: SideActionProps) => void;
}

const ChipsArrayEditor = forwardRef(({ ...props }: ChipsArrayEditorProps, ref) => {
    const { name, node, colDef, api, sideActionCallback } = props;
    const { control, getValues, setValue } = useFormContext();
    const indexByUuid = findRowIndexByUuid(getValues(name), node.data);

    const rowName = `${name}.${indexByUuid}`;
    const cellName = `${rowName}.${colDef.field}`;
    const valuesInChips = useWatch({ control, name: cellName, exact: true });

    useEffect(() => {
        if (indexByUuid < 0) {
            return;
        }
        sideActionCallback?.({
            row: getValues(rowName),
            setRowValue: (field, value) => setValue(`${rowName}.${field}`, value),
        });
        // The form updates node.data in place without AG Grid being notified: redraw the cells whose value changed
        api.refreshCells({ rowNodes: [node] });
    }, [valuesInChips, indexByUuid, rowName, sideActionCallback, getValues, setValue, api, node]);

    return indexByUuid < 0 ? null : (
        <TableCellWrapper ref={ref} name={cellName}>
            <MultipleAutocompleteInput
                name={cellName}
                size="small"
                formProps={{
                    sx: {
                        '& .MuiOutlinedInput-notchedOutline': {
                            border: 'unset', // Remove the border
                        },
                    },
                }}
            />
        </TableCellWrapper>
    );
});

export default ChipsArrayEditor;
