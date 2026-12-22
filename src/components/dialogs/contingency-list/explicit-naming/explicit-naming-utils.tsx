/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FieldConstants } from '@gridsuite/commons-ui';
import * as yup from 'yup';
import { ContingencyListType } from '../../../../utils/elementType';
import { SideActionProps } from '../../../utils/rhf-inputs/ag-grid-table-rhf/cell-editors/chips-array-editor';

export const isEmptyContingencyRow = (row: any) =>
    !row[FieldConstants.CONTINGENCY_NAME] && !row[FieldConstants.EQUIPMENT_IDS]?.length;

export const contingencyRowSchema = yup.object().shape({
    [FieldConstants.CONTINGENCY_NAME]: yup.string().trim().required(),
    [FieldConstants.EQUIPMENT_IDS]: yup.array().required().min(1),
});

const getExplicitNamingConditionSchema = (schema: yup.ArraySchema<any, any, any, any>) =>
    schema
        .min(1, 'contingencyTableContainAtLeastOneRowError')
        .test('partiallyDefinedRow', 'contingencyTablePartiallyDefinedError', (array) =>
            array.every((row: any) => contingencyRowSchema.isValidSync(row))
        );

const getSchema = () =>
    yup
        .array()
        .of(
            yup.object().shape({
                [FieldConstants.CONTINGENCY_NAME]: yup.string().nullable(),
                [FieldConstants.EQUIPMENT_IDS]: yup.array().of(yup.string().nullable()),
            })
        ) // we remove empty lines
        .compact(isEmptyContingencyRow);

export const getExplicitNamingSchema = () => ({
    [FieldConstants.EQUIPMENT_TABLE]: getSchema().when([FieldConstants.CONTINGENCY_LIST_TYPE], {
        is: ContingencyListType.EXPLICIT_NAMING.id,
        then: (schema) => getExplicitNamingConditionSchema(schema),
    }),
});

export const getExplicitNamingEditSchema = () => {
    return {
        [FieldConstants.EQUIPMENT_TABLE]: getExplicitNamingConditionSchema(getSchema()),
    };
};

// the first equipment id is the default contingency name
export const getDefaultContingencyName = (equipmentIds?: string[]) => {
    const [first, ...others] = equipmentIds ?? [];
    return first ? first + (others.length > 0 ? '...' : '') : undefined;
};

export const manageContingencyName = ({ row, setRowValue }: SideActionProps) => {
    const equipmentIds = row?.[FieldConstants.EQUIPMENT_IDS] as string[] | undefined;
    const defaultName = getDefaultContingencyName(equipmentIds);
    const name = row?.[FieldConstants.CONTINGENCY_NAME];
    // the name is only replaced when the user hasn't chosen one
    if (defaultName && name !== defaultName && (!name || name.startsWith(equipmentIds![0]))) {
        setRowValue(FieldConstants.CONTINGENCY_NAME, defaultName);
    }
};
