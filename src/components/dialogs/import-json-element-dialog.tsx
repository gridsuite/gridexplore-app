/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ChangeEvent, useCallback } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import {
    CustomMuiDialog,
    DescriptionField,
    ErrorInput,
    FieldConstants,
    FieldErrorAlert,
    isObjectEmpty,
    MAX_CHAR_DESCRIPTION,
    NAME_EMPTY,
    snackWithFallback,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import { Button, Grid, Input, Stack } from '@mui/material';
import { FieldValues, useController, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { AppState } from '../../redux/types';
import PrefilledNameInput from './commons/prefilled-name-input';
import type { ImportJsonElementConfig } from './import-json-element-configs';

const JSON_FILE = 'jsonFile';

interface JsonFile {
    name: string;
    // undefined when the content of the file is not valid
    content?: Record<string, unknown>;
}

interface ImportJsonElementDialogProps {
    open: boolean;
    onClose: () => void;
    config: ImportJsonElementConfig;
}

interface ImportJsonElementFormData {
    [FieldConstants.NAME]: string;
    [FieldConstants.DESCRIPTION]?: string;
    [JSON_FILE]?: JsonFile;
}

export default function ImportJsonElementDialog({ open, onClose, config }: Readonly<ImportJsonElementDialogProps>) {
    const intl = useIntl();
    const { snackError } = useSnackMessage();
    const activeDirectory = useSelector((state: AppState) => state.activeDirectory);

    const schema: yup.ObjectSchema<ImportJsonElementFormData> = yup.object().shape({
        [FieldConstants.NAME]: yup.string().trim().required(NAME_EMPTY),
        [FieldConstants.DESCRIPTION]: yup.string().max(MAX_CHAR_DESCRIPTION),
        [JSON_FILE]: yup.mixed<JsonFile>().test('valid', config.invalidFileId, (value) => !!value?.content),
    }) as yup.ObjectSchema<ImportJsonElementFormData>;

    const formMethods = useForm<ImportJsonElementFormData>({
        mode: 'onChange',
        resolver: yupResolver<ImportJsonElementFormData>(schema),
        defaultValues: {
            [FieldConstants.NAME]: '',
            [FieldConstants.DESCRIPTION]: '',
        },
    });
    const {
        formState: { errors, isValid },
        setValue,
        control,
    } = formMethods;

    const {
        field: { ref, value: jsonFile, onChange: onJsonFileChange },
    } = useController({ name: JSON_FILE, control });

    const fileName = jsonFile?.name;

    const onFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) {
            return;
        }
        let content;
        try {
            content = config.parse(await file.text());
        } catch (error) {
            console.error(`Invalid ${config.elementType} file:`, error);
        }
        onJsonFileChange({ name: file.name, content });
        setValue(FieldConstants.NAME, file.name.replace(/\.json$/i, ''), { shouldValidate: true });
    };

    const handleImport = useCallback(
        async (data: FieldValues) => {
            const name: string = data[FieldConstants.NAME];
            const content = (data[JSON_FILE] as JsonFile | undefined)?.content;
            if (!activeDirectory || !content) {
                snackError({ headerId: config.importErrorId, headerValues: { name } });
                return;
            }
            // CustomMuiDialog closes the dialog by itself on save: onClose must not be called again here
            try {
                await config.create(content, name, data[FieldConstants.DESCRIPTION] ?? '', activeDirectory);
            } catch (error) {
                snackWithFallback(snackError, error, {
                    headerId: config.importErrorId,
                    headerValues: { name },
                });
            }
        },
        [activeDirectory, config, snackError]
    );

    return (
        <CustomMuiDialog
            titleId={config.titleId}
            formContext={{
                ...formMethods,
                validationSchema: schema,
                removeOptional: true,
            }}
            open={open}
            onClose={onClose}
            onSave={handleImport}
            onCancel={onClose}
            disabledSave={!(isObjectEmpty(errors) && isValid)}
        >
            <Stack spacing={2} sx={{ marginTop: 'auto' }}>
                <Grid>
                    <PrefilledNameInput
                        name={FieldConstants.NAME}
                        label="nameProperty"
                        elementType={config.elementType}
                    />
                </Grid>
                <Grid>
                    <DescriptionField />
                </Grid>
                <Grid container spacing={1} sx={{ alignItems: 'center', paddingTop: 1 }}>
                    <Grid>
                        <Button variant="contained" color="primary" component="label">
                            <FormattedMessage id="uploadJsonFile" />
                            <Input
                                ref={ref}
                                type="file"
                                name={JSON_FILE}
                                inputProps={{ accept: '.json,application/json' }}
                                onChange={onFileChange}
                                sx={{ display: 'none' }}
                                data-testid="JsonFileUpload"
                            />
                        </Button>
                    </Grid>
                    <Grid sx={{ fontWeight: 'bold' }}>
                        <p>{fileName ?? intl.formatMessage({ id: 'uploadMessage' })}</p>
                    </Grid>
                </Grid>
            </Stack>
            <ErrorInput name={JSON_FILE} InputField={FieldErrorAlert} />
        </CustomMuiDialog>
    );
}
