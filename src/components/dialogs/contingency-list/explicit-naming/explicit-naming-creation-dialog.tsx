/**
 * Copyright (c) 2023, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { useSelector } from 'react-redux';
import {
    CustomMuiDialog,
    FieldConstants,
    MAX_CHAR_DESCRIPTION,
    useSnackMessage,
    snackWithFallback,
    NAME_EMPTY,
} from '@gridsuite/commons-ui';
import * as yup from 'yup';
import { useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { createContingencyList } from '../../../../utils/rest-api';
import { ContingencyListFormData, getContingencyListEmptyFormData, getFormContent } from '../contingency-list-utils';
import { AppState } from '../../../../redux/types';
import { getDuplicatedEquipmentIds, getExplicitNamingSchema } from './explicit-naming-utils';
import ExplicitNamingForm from './explicit-naming-form';

const schema = yup.object().shape({
    [FieldConstants.NAME]: yup.string().trim().required(NAME_EMPTY),
    [FieldConstants.DESCRIPTION]: yup.string().max(MAX_CHAR_DESCRIPTION),
    [FieldConstants.CONTINGENCY_LIST_TYPE]: yup.string().nullable(),
    ...getExplicitNamingSchema(),
});

const emptyFormData = getContingencyListEmptyFormData();

export interface ExplicitNamingCreationDialogProps {
    onClose: () => void;
    open: boolean;
    titleId: string;
}

export default function ExplicitNamingCreationDialog({
    onClose,
    open,
    titleId,
}: Readonly<ExplicitNamingCreationDialogProps>) {
    const activeDirectory = useSelector((state: AppState) => state.activeDirectory);
    const { snackError } = useSnackMessage();

    const methods = useForm<ContingencyListFormData>({
        defaultValues: emptyFormData,
        resolver: yupResolver<ContingencyListFormData>(schema),
        mode: 'onChange',
    });

    const {
        reset,
        formState: { errors },
    } = methods;
    const equipmentRows = useWatch({ control: methods.control, name: FieldConstants.EQUIPMENT_TABLE });
    const hasDuplicateEquipment = getDuplicatedEquipmentIds(equipmentRows).size > 0;

    const closeAndClear = () => {
        reset(emptyFormData);
        onClose();
    };

    const onSubmit = (data: ContingencyListFormData) => {
        const formContent = getFormContent(null, data);
        createContingencyList(
            data[FieldConstants.CONTINGENCY_LIST_TYPE],
            data[FieldConstants.NAME],
            data[FieldConstants.DESCRIPTION] ?? '',
            formContent,
            // @ts-expect-error TODO: manage null case of activeDirectory
            activeDirectory
        )
            .then(() => closeAndClear())
            .catch((error) => {
                snackWithFallback(snackError, error, {
                    headerId: 'contingencyListCreationError',
                    headerValues: { name: data[FieldConstants.NAME] },
                });
            });
    };
    return (
        <CustomMuiDialog
            open={open}
            onClose={closeAndClear}
            onSave={onSubmit}
            formContext={{
                ...methods,
                validationSchema: schema,
                removeOptional: true,
            }}
            titleId={titleId}
            disabledSave={hasDuplicateEquipment || Object.keys(errors).length > 0}
            unscrollableFullHeight
        >
            <ExplicitNamingForm />
        </CustomMuiDialog>
    );
}
