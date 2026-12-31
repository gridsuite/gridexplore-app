/**
 * Copyright (c) 2023, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { useIntl } from 'react-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FieldValues, useFormContext, UseFieldArrayReturn, useFormState, useWatch } from 'react-hook-form';
import { v4 as uuid4 } from 'uuid';
import {
    CsvDownloadButton,
    CsvPicker,
    CustomAgGridTable,
    DescriptionField,
    ElementType,
    FieldConstants,
    getCsvDelimiter,
    PARAM_LANGUAGE,
    UniqueNameInput,
    makeStatusColumnDef,
    STATUS_COLUMN_ID,
} from '@gridsuite/commons-ui';
import { ColDef, GridApi, RowClassRules, SuppressKeyboardEventParams } from 'ag-grid-community';
import { alpha, Box, Grid, Stack, useTheme } from '@mui/material';
import { useSelector } from 'react-redux';
import ChipsArrayEditor from '../../../utils/rhf-inputs/ag-grid-table-rhf/cell-editors/chips-array-editor';
import { makeDefaultRowData } from '../contingency-list-utils';
import { AGGRID_LOCALES } from '../../../../translations/not-intl/aggrid-locales';
import {
    getExplicitNamingRowSchema,
    getDefaultContingencyName,
    getDuplicatedEquipmentIds,
    isEmptyContingencyRow,
    manageContingencyName,
} from './explicit-naming-utils';
import { useParameterState } from '../../use-parameters-dialog';
import { AppState } from '../../../../redux/types';

const suppressKeyboardEvent = (params: SuppressKeyboardEventParams) => {
    const { key } = params.event;
    return key === 'Enter' || key === 'ArrowLeft' || key === 'ArrowRight';
};

export default function ExplicitNamingForm() {
    const intl = useIntl();
    const theme = useTheme();
    const activeDirectory = useSelector((state: AppState) => state.activeDirectory);
    const [languageLocal] = useParameterState(PARAM_LANGUAGE);
    const { control, getValues } = useFormContext();
    const { submitCount } = useFormState({ control });
    const tableRef = useRef<UseFieldArrayReturn<FieldValues, string>>(null);
    const [selectedFile, setSelectedFile] = useState<File | undefined>();
    const [fileErrorMessage, setFileErrorMessage] = useState<string | undefined>();
    const [gridApi, setGridApi] = useState<GridApi | null>(null);
    const equipmentRows = useWatch({
        control,
        name: FieldConstants.EQUIPMENT_TABLE,
    }) as Record<string, any>[] | undefined;
    const duplicatedEquipmentIds = useMemo(() => getDuplicatedEquipmentIds(equipmentRows), [equipmentRows]);
    const rowClassRules = useMemo<RowClassRules<Record<string, any>>>(
        () => ({
            'duplicate-equipment-row': ({ data }) =>
                !!data &&
                (data[FieldConstants.EQUIPMENT_IDS] ?? []).some((id: string) => duplicatedEquipmentIds.has(id)),
        }),
        [duplicatedEquipmentIds]
    );

    useEffect(() => {
        if (!gridApi || gridApi.isDestroyed() || submitCount === 0) {
            return;
        }
        const duplicates = getDuplicatedEquipmentIds(getValues(FieldConstants.EQUIPMENT_TABLE));
        let firstDuplicateIndex: number | null = null;
        gridApi.forEachNodeAfterFilterAndSort((node) => {
            if (
                firstDuplicateIndex === null &&
                node.data &&
                (node.data[FieldConstants.EQUIPMENT_IDS] ?? []).some((id: string) => duplicates.has(id))
            ) {
                firstDuplicateIndex = node.rowIndex;
            }
        });
        if (firstDuplicateIndex !== null) {
            gridApi.paginationGoToPage(Math.floor(firstDuplicateIndex / gridApi.paginationGetPageSize()));
            gridApi.ensureIndexVisible(firstDuplicateIndex, 'top');
        }
    }, [getValues, gridApi, submitCount]);
    const columnDefs = useMemo<ColDef[]>(
        () => [
            {
                headerName: intl.formatMessage({ id: 'equipments' }),
                field: FieldConstants.EQUIPMENT_IDS,
                suppressKeyboardEvent: (params: SuppressKeyboardEventParams) =>
                    // we suppress the keys that are used by cellRenderer
                    suppressKeyboardEvent(params),
                autoHeight: true,
                wrapText: true,
                cellRenderer: ChipsArrayEditor,
                cellRendererParams: {
                    name: FieldConstants.EQUIPMENT_TABLE,
                    sideActionCallback: manageContingencyName,
                },
                cellStyle: { padding: 0 },
            },
            {
                headerName: intl.formatMessage({ id: 'elementName' }),
                field: FieldConstants.CONTINGENCY_NAME,
                // force the data type instead of letting AG Grid infer it from the (CSV) cell values
                cellDataType: 'text',
                editable: true,
            },
            makeStatusColumnDef({
                intl,
                rowSchema: getExplicitNamingRowSchema(equipmentRows),
                isIgnoredRow: isEmptyContingencyRow,
                extraColDef: { flex: 0.5 },
            }),
        ],
        [intl, equipmentRows]
    );

    const csvFileHeaders = useMemo(
        () => columnDefs.filter((c) => c.colId !== STATUS_COLUMN_ID).map((c) => c.headerName as string),
        [columnDefs]
    );

    const getDataFromCsvFile = useCallback(
        (csvData: Record<string, string>[]) => {
            const [equipmentsHeader, contingencyHeader] = csvFileHeaders;
            return csvData.map((row) => {
                const equipmentIds = row[equipmentsHeader]
                    ?.split('|')
                    .map((n) => n.trim())
                    .filter((n) => n);
                return {
                    [FieldConstants.AG_GRID_ROW_UUID]: uuid4(),
                    [FieldConstants.EQUIPMENT_IDS]: equipmentIds || undefined,
                    // filled here and not only by ChipsArrayEditor, which only runs for the rendered rows
                    [FieldConstants.CONTINGENCY_NAME]:
                        row[contingencyHeader]?.trim() || getDefaultContingencyName(equipmentIds) || '',
                };
            });
        },
        [csvFileHeaders]
    );

    const csvInitialData = useMemo(() => {
        const separator = getCsvDelimiter(languageLocal);
        return [
            [intl.formatMessage({ id: 'CSVFileCommentContingencyList1' })],
            intl.formatMessage({ id: 'CSVFileCommentContingencyList2' }).split(separator),
            intl.formatMessage({ id: 'CSVFileCommentContingencyList3' }).split(separator),
            intl.formatMessage({ id: 'CSVFileCommentContingencyList4' }).split(separator),
        ];
    }, [intl, languageLocal]);

    const defaultColDef = useMemo(
        () => ({
            flex: 1,
            suppressMovable: true,
            singleClickEdit: true,
        }),
        []
    );

    const getTemplateData = useCallback(() => [csvFileHeaders, ...csvInitialData], [csvFileHeaders, csvInitialData]);

    const getTableData = useCallback(() => {
        const rows = (getValues(FieldConstants.EQUIPMENT_TABLE) ?? []) as Record<string, any>[];
        return [
            ...getTemplateData(),
            ...rows.map((r) => [
                (r[FieldConstants.EQUIPMENT_IDS] ?? []).join('|'),
                r[FieldConstants.CONTINGENCY_NAME] ?? '',
            ]),
        ];
    }, [getTemplateData, getValues]);

    return (
        <Stack spacing={2} sx={{ flexGrow: 1, minHeight: 0 }}>
            <Grid>
                <UniqueNameInput
                    name={FieldConstants.NAME}
                    label="nameProperty"
                    elementType={ElementType.CONTINGENCY_LIST}
                    activeDirectory={activeDirectory}
                />
            </Grid>
            <Grid>
                <DescriptionField />
            </Grid>
            <Grid
                container
                spacing={2}
                sx={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <Grid>
                    <CsvDownloadButton
                        data={getTemplateData}
                        fileName={intl.formatMessage({ id: 'contingencyListCreation' })}
                        language={languageLocal}
                        labelId="GenerateCSV"
                        variant="contained"
                    />
                </Grid>
                <Grid sx={{ flex: 1, minWidth: 0 }}>
                    <CsvPicker<Record<string, string>>
                        label="UploadCSV"
                        requiredColumns={csvFileHeaders}
                        language={languageLocal}
                        selectedFile={selectedFile}
                        onFileChange={setSelectedFile}
                        onFileError={setFileErrorMessage}
                        getTableData={() => getValues(FieldConstants.EQUIPMENT_TABLE)}
                        onAppend={(results) => tableRef.current?.append(getDataFromCsvFile(results.data))}
                        onReplace={(results) => tableRef.current?.replace(getDataFromCsvFile(results.data))}
                    />
                </Grid>
            </Grid>
            <Box sx={{ flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                <CustomAgGridTable
                    ref={tableRef}
                    onGridReady={({ api }) => setGridApi(api)}
                    name={FieldConstants.EQUIPMENT_TABLE}
                    columnDefs={columnDefs}
                    makeDefaultRowData={makeDefaultRowData}
                    pagination
                    rowSelection={{
                        mode: 'multiRow',
                        enableClickSelection: false,
                        checkboxes: true,
                        headerCheckbox: true,
                    }}
                    defaultColDef={defaultColDef}
                    alwaysShowVerticalScroll
                    rowClassRules={rowClassRules}
                    cssProps={{
                        '& .ag-row.duplicate-equipment-row': {
                            borderBottom: `4px solid ${alpha(theme.palette.error.main, 0.5)}`,
                        },
                        '& .ag-row.duplicate-equipment-row .ag-cell': {
                            backgroundColor: alpha(theme.palette.error.light, 0.15),
                            color: theme.palette.error.dark,
                        },
                    }}
                    overrideLocales={AGGRID_LOCALES}
                    csvProps={{
                        fileName: intl.formatMessage({ id: 'contingencyListCreation' }),
                        language: languageLocal,
                        getTableData,
                    }}
                    fileErrorMessage={fileErrorMessage}
                />
            </Box>
        </Stack>
    );
}
