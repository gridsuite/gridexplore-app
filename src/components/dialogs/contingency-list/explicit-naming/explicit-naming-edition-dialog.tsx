/**
 * Copyright (c) 2023, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
    CustomMuiDialog,
    FieldConstants,
    isDisabledValidationButton,
    isOnlyNameOrDescriptionModified,
    MAX_CHAR_DESCRIPTION,
    NAME_EMPTY,
    snackWithFallback,
    updateElement,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import * as yup from 'yup';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useEffect, useState } from 'react';
import { getContingencyList, saveExplicitNamingContingencyList } from 'utils/rest-api';
import { prepareContingencyListForBackend } from 'components/dialogs/contingency-list-helper';
import {
    getContingencyListEmptyFormData,
    getExplicitNamingFormDataFromFetchedElement,
} from '../contingency-list-utils';
import { useRemoveCopiedElement } from '../../../../hooks/useCopyElements';
import { getExplicitNamingEditSchema } from './explicit-naming-utils';
import ExplicitNamingForm from './explicit-naming-form';
import { ContingencyListType } from '../../../../utils/elementType';

interface ExplicitNamingEditionFormData {
    [FieldConstants.NAME]: string;
    [FieldConstants.DESCRIPTION]?: string;
    [FieldConstants.EQUIPMENT_TABLE]?: {
        [FieldConstants.CONTINGENCY_NAME]?: string | null;
        [FieldConstants.EQUIPMENT_IDS]?: (string | null | undefined)[];
    }[];
}

const schema = yup.object().shape({
    [FieldConstants.NAME]: yup.string().trim().required(NAME_EMPTY),
    [FieldConstants.DESCRIPTION]: yup.string().max(MAX_CHAR_DESCRIPTION),
    ...getExplicitNamingEditSchema(),
});

const emptyFormData = (name?: string) => getContingencyListEmptyFormData(name);

export interface ExplicitNamingEditionDialogProps {
    contingencyListId: string;
    open: boolean;
    onClose: () => void;
    titleId: string;
    name: string;
    broadcastChannel: BroadcastChannel;
    description: string;
}

export default function ExplicitNamingEditionDialog({
    contingencyListId,
    open,
    onClose,
    titleId,
    name,
    broadcastChannel,
    description,
}: Readonly<ExplicitNamingEditionDialogProps>) {
    const [isFetching, setIsFetching] = useState(!!contingencyListId);
    const { snackError } = useSnackMessage();
    const removeCopiedElement = useRemoveCopiedElement(broadcastChannel);
    const methods = useForm({
        defaultValues: emptyFormData(name),
        resolver: yupResolver(schema),
    });
    const {
        reset,
        formState: { errors },
    } = methods;

    useEffect(() => {
        setIsFetching(true);
        getContingencyList(ContingencyListType.EXPLICIT_NAMING.id, contingencyListId)
            .then((response) => {
                if (response) {
                    const formData = getExplicitNamingFormDataFromFetchedElement(response, name, description);
                    reset({ ...formData });
                }
            })
            .catch((error) => {
                snackWithFallback(snackError, error, { headerId: 'cannotRetrieveContingencyList' });
            })
            .finally(() => setIsFetching(false));
    }, [contingencyListId, name, reset, snackError, description]);

    const closeAndClear = () => {
        reset(emptyFormData());
        onClose();
    };

    const editContingencyList = (contingencyListId2: string, contingencyList: ExplicitNamingEditionFormData) => {
        const equipments = prepareContingencyListForBackend(contingencyListId2, contingencyList);
        return saveExplicitNamingContingencyList(
            equipments,
            contingencyList[FieldConstants.NAME],
            contingencyList[FieldConstants.DESCRIPTION] ?? ''
        );
    };

    const onSubmit = (contingencyList: ExplicitNamingEditionFormData) => {
        const save = isOnlyNameOrDescriptionModified(methods.getValues(), methods.formState.defaultValues)
            ? updateElement(contingencyListId as UUID, {
                  elementName: contingencyList[FieldConstants.NAME],
                  description: contingencyList[FieldConstants.DESCRIPTION] ?? '',
              })
            : editContingencyList(contingencyListId, contingencyList);
        save.then(() => {
            removeCopiedElement(contingencyListId as UUID);
            closeAndClear();
        }).catch((errorMessage) => {
            snackWithFallback(snackError, errorMessage, {
                headerId: 'contingencyListEditingError',
                headerValues: { name },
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
            disabledSave={isDisabledValidationButton(errors)}
            isDataFetching={isFetching}
            unscrollableFullHeight
        >
            {!isFetching && <ExplicitNamingForm />}
        </CustomMuiDialog>
    );
}
