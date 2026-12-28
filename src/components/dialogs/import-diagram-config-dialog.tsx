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
    ElementType,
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
import { createDiagramConfig } from '../../utils/rest-api';
import { parseDiagramConfig } from '../../utils/diagram-config-utils';
import PrefilledNameInput from './commons/prefilled-name-input';

const DIAGRAM_CONFIG_FILE = 'diagramConfigFile';

interface DiagramConfigFile {
    name: string;
    // undefined when the content of the file is not a valid network area diagram config
    diagramConfig?: ReturnType<typeof parseDiagramConfig>;
}

interface ImportDiagramConfigDialogProps {
    open: boolean;
    onClose: () => void;
}

interface ImportDiagramConfigFormData {
    [FieldConstants.NAME]: string;
    [FieldConstants.DESCRIPTION]?: string;
    [DIAGRAM_CONFIG_FILE]?: DiagramConfigFile;
}

export default function ImportDiagramConfigDialog({ open, onClose }: Readonly<ImportDiagramConfigDialogProps>) {
    const intl = useIntl();
    const { snackError } = useSnackMessage();
    const activeDirectory = useSelector((state: AppState) => state.activeDirectory);

    const schema: yup.ObjectSchema<ImportDiagramConfigFormData> = yup.object().shape({
        [FieldConstants.NAME]: yup.string().trim().required(NAME_EMPTY),
        [FieldConstants.DESCRIPTION]: yup.string().max(MAX_CHAR_DESCRIPTION),
        [DIAGRAM_CONFIG_FILE]: yup
            .mixed<DiagramConfigFile>()
            .test('valid', 'invalidDiagramConfigFile', (value) => !!value?.diagramConfig),
    }) as yup.ObjectSchema<ImportDiagramConfigFormData>;

    const formMethods = useForm<ImportDiagramConfigFormData>({
        mode: 'onChange',
        resolver: yupResolver<ImportDiagramConfigFormData>(schema),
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
        field: { ref, value: diagramConfigFile, onChange: onDiagramConfigFileChange },
    } = useController({ name: DIAGRAM_CONFIG_FILE, control });

    const fileName = diagramConfigFile?.name;

    const onFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) {
            return;
        }
        let diagramConfig;
        try {
            diagramConfig = parseDiagramConfig(await file.text());
        } catch (error) {
            console.error('Invalid network area diagram config file:', error);
        }
        onDiagramConfigFileChange({ name: file.name, diagramConfig });
        setValue(FieldConstants.NAME, file.name.replace(/\.json$/i, ''), { shouldValidate: true });
    };

    const handleImport = useCallback(
        async (data: FieldValues) => {
            const name: string = data[FieldConstants.NAME];
            const diagramConfig = (data[DIAGRAM_CONFIG_FILE] as DiagramConfigFile | undefined)?.diagramConfig;
            if (!activeDirectory || !diagramConfig) {
                snackError({ headerId: 'diagramConfigImportError', headerValues: { name } });
                return;
            }
            // CustomMuiDialog closes the dialog by itself on save: onClose must not be called again here
            try {
                await createDiagramConfig(diagramConfig, name, data[FieldConstants.DESCRIPTION] ?? '', activeDirectory);
            } catch (error) {
                snackWithFallback(snackError, error, {
                    headerId: 'diagramConfigImportError',
                    headerValues: { name },
                });
            }
        },
        [activeDirectory, snackError]
    );

    return (
        <CustomMuiDialog
            titleId="importDiagramConfig"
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
                        elementType={ElementType.DIAGRAM_CONFIG}
                    />
                </Grid>
                <Grid>
                    <DescriptionField />
                </Grid>
                <Grid container spacing={1} sx={{ alignItems: 'center', paddingTop: 1 }}>
                    <Grid>
                        <Button variant="contained" color="primary" component="label">
                            <FormattedMessage id="uploadDiagramConfigFile" />
                            <Input
                                ref={ref}
                                type="file"
                                name={DIAGRAM_CONFIG_FILE}
                                inputProps={{ accept: '.json,application/json' }}
                                onChange={onFileChange}
                                sx={{ display: 'none' }}
                                data-testid="DiagramConfigFileUpload"
                            />
                        </Button>
                    </Grid>
                    <Grid sx={{ fontWeight: 'bold' }}>
                        <p>{fileName ?? intl.formatMessage({ id: 'uploadMessage' })}</p>
                    </Grid>
                </Grid>
            </Stack>
            <ErrorInput name={DIAGRAM_CONFIG_FILE} InputField={FieldErrorAlert} />
        </CustomMuiDialog>
    );
}
