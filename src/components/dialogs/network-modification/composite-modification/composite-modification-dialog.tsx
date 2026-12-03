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
    equipmentDeletionDtoToForm,
    equipmentDeletionFormToDto,
    equipmentDeletionFormSchema,
    EquipmentDeletionForm,
    FieldConstants,
    loadCreationDtoToForm,
    loadCreationFormSchema,
    loadCreationFormToDto,
    loadModificationDtoToForm,
    loadModificationFormSchema,
    loadModificationFormToDto,
    LoadForm,
    ModificationType,
    NetworkModificationMetadata,
    RootNetworkRowInfo,
    NO_ITEM_SELECTION_FOR_COPY,
    snackWithFallback,
    byFilterDeletionDtoToForm,
    byFilterDeletionFormSchema,
    byFilterDeletionFormToDto,
    ByFilterDeletionForm,
    ModificationByAssignmentForm,
    modificationByAssignmentDtoToForm,
    modificationByAssignmentFormSchema,
    modificationByAssignmentFormToDto,
    substationCreationDtoToForm,
    SubstationCreationForm,
    substationCreationFormSchema,
    substationCreationFormToDto,
    substationModificationDtoToForm,
    SubstationModificationForm,
    substationModificationFormSchema,
    substationModificationFormToDto,
    unscrollableDialogStyles,
    useSnackMessage,
    voltageLevelCreationDtoToForm,
    VoltageLevelCreationForm,
    voltageLevelCreationFormSchema,
    voltageLevelCreationFormToDto,
    NameCellRenderer,
    SwitchCellRenderer,
    createRootNetworksColumns,
    VoltageLevelModificationForm,
    voltageLevelModificationWithMeasurementsDtoToForm,
    voltageLevelModificationWithMeasurementsFormSchema,
    voltageLevelModificationWithMeasurementsFormToDto,
    shuntCompensatorCreationDtoToForm,
    ShuntCompensatorCreationForm,
    shuntCompensatorCreationFormSchema,
    shuntCompensatorCreationFormToDto,
    lineSplitWithVoltageLevelCreationDtoToForm,
    LineSplitWithVoltageLevelCreationForm,
    lineSplitWithVoltageLevelCreationFormSchema,
    lineSplitWithVoltageLevelCreationFormToDto,
    LineSplitWithVoltageLevelIllustration,
    deleteAttachingLineDtoToForm,
    DeleteAttachingLineForm,
    deleteAttachingLineFormSchema,
    deleteAttachingLineFormToDto,
    DeleteAttachingLineIllustration,
    lineAttachToVoltageLevelCreationDtoToForm,
    LineAttachToVoltageLevelCreationForm,
    lineAttachToVoltageLevelCreationFormSchema,
    lineAttachToVoltageLevelCreationFormToDto,
    LineAttachToVoltageLevelIllustration,
    shuntCompensatorModificationDtoToForm,
    ShuntCompensatorModificationForm,
    shuntCompensatorModificationFormSchema,
    shuntCompensatorModificationFormToDto,
    ComposedModificationMetadata,
    networkModificationTableStyles,
    NetworkModificationsTable,
    batteryCreationFormSchema,
    BatteryCreationForm,
    batteryCreationFormToDto,
    batteryCreationDtoToForm,
    batteryModificationDtoToForm,
    batteryModificationFormSchema,
    batteryModificationFormToDto,
    BatteryModificationForm,
    deleteVoltageLevelOnLineFormSchema,
    deleteVoltageLevelOnLineDtoToForm,
    deleteVoltageLevelOnLineFormToDto,
    DeleteVoltageLevelOnLineForm,
    generatorCreationFormSchema,
    generatorCreationDtoToForm,
    generatorCreationFormToDto,
    GeneratorCreationForm,
    generatorModificationFormSchema,
    generatorModificationDtoToForm,
    generatorModificationFormToDto,
    GeneratorModificationForm,
    NAME_EMPTY,
    isDisabledValidationButton,
    VscHvdcLineForm,
    vscHvdcLineCreationFormSchema,
    vscHvdcLineCreationDtoToForm,
    vscHvdcLineCreationFormToDto,
    vscHvdcLineModificationFormSchema,
    vscHvdcLineModificationDtoToForm,
    vscHvdcLineModificationFormToDto,
    LineForm,
    lineCreationFormSchema,
    lineCreationDtoToForm,
    lineCreationFormToDto,
    lineModificationFormSchema,
    lineModificationDtoToForm,
    lineModificationFormToDto,
    modificationByFormulaFormSchema,
    modificationByFormulaDtoToForm,
    modificationByFormulaFormToDto,
    ModificationByFormulaForm,
    TwoWindingsTransformerForm,
    twoWindingsTransformerCreationFormSchema,
    twoWindingsTransformerCreationDtoToForm,
    twoWindingsTransformerCreationFormToDto,
    twoWindingsTransformerModificationFormSchema,
    twoWindingsTransformerModificationDtoToForm,
    twoWindingsTransformerModificationFormToDto,
    staticVarCompensatorCreationFormSchema,
    staticVarCompensatorDtoToForm,
    staticVarCompensatorCreationFormToDto,
    StaticVarCompensatorForm,
    couplingDeviceCreationFormSchema,
    couplingDeviceCreationDtoToForm,
    couplingDeviceCreationFormToDto,
    CouplingDeviceCreationForm,
    CreateVoltageLevelTopologyForm,
    createVoltageLevelTopologyFormSchema,
    createVoltageLevelTopologyDtoToForm,
    createVoltageLevelTopologyFormToDto,
    CreateVoltageLevelTopologyDto,
    voltageLevelSectionCreationFormSchema,
    voltageLevelSectionCreationDtoToForm,
    voltageLevelSectionCreationFormToDto,
    VoltageLevelSectionCreationForm,
    MoveVoltageLevelFeederBaysForm,
    moveVoltageLevelFeederBaysFormToDto,
    moveVoltageLevelFeederBaysFormSchema,
    moveVoltageLevelFeederBaysDtoToForm,
    tabularCreationDtoToForm,
    tabularCreationFormToDto,
    tabularFormSchema,
    tabularModificationDtoToForm,
    tabularModificationFormToDto,
    LimitSetsTabularModificationForm,
    limitSetsTabularModificationDtoToForm,
    limitSetsTabularModificationFormSchema,
    limitSetsTabularModificationFormToDto,
    voltageLevelTopologyModificationFormSchema,
    voltageLevelTopologyModificationFormToDto,
    VoltageLevelTopologyModificationForm,
    voltageLevelTopologyModificationDtoToForm,
    TopologyVoltageLevelModificationDto,
    BatteryDialogTab,
    BATTERY_TAB_FIELDS,
    GeneratorDialogTab,
    GENERATOR_TAB_FIELDS,
    LineDialogTab,
    LINE_TAB_FIELDS,
    LoadDialogTab,
    LOAD_TAB_FIELDS,
    StaticVarCompensatorDialogTab,
    STATIC_VAR_COMPENSATOR_TAB_FIELDS,
    TwoWindingsTransformerDialogTab,
    TWT_TAB_FIELDS,
    VoltageLevelTab,
    VOLTAGE_LEVEL_TAB_FIELDS,
    HVDC_LINE_TAB_FIELDS,
    VscHvdcLineDialogTab,
    DeleteVoltageLevelOnLineIllustration,
    BalancesAdjustmentForm,
    balancesAdjustmentDtoToForm,
    balancesAdjustmentFormSchema,
    balancesAdjustmentFormToDto,
    BalancesAdjustmentTab,
    BALANCES_ADJUSTMENT_TAB_FIELDS,
    lccHvdcLineCreationFormSchema,
    lccHvdcLineCreationDtoToForm,
    lccHvdcLineCreationFormToDto,
    LccHvdcLineDialogTab,
    LccHvdcLineForm,
    HVDC_LCC_LINE_TAB_FIELDS,
    lccHvdcLineModificationFormSchema,
    lccHvdcLineModificationDtoToForm,
    lccHvdcLineModificationFormToDto,
    linesAttachToSplittingLinesFormSchema,
    linesAttachToSplittingLinesFormToDto,
    LinesAttachToSplittingLinesForm,
    LineAttachToSplitLinesIllustration,
    linesAttachToSplittingLinesDtoToForm,
    generationDispatchFormSchema,
    generationDispatchDtoToForm,
    generationDispatchFormToDto,
    GenerationDispatchForm,
    loadScalingFormSchema,
    loadScalingDtoToForm,
    loadScalingFormToDto,
    LoadScalingForm,
    GeneratorScalingForm,
    generatorScalingFormSchema,
    generatorScalingFormToDto,
    generatorScalingDtoToForm,
    NetworkReductionForm,
    networkReductionDtoToForm,
    networkReductionFormToDto,
    networkReductionFormSchema,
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
import { NewVoltageLevelCreationPane, AttachmentPointCreationPane } from './common/FreeEntryVoltageLevelCreationPane';
import { FreeEntryLineCreationPane } from './common/FreeEntryLineCreationPane';
import { setItemSelectionForCopy } from '../../../../redux/actions';
import { ModificationDialog, ModificationDialogProps } from '../simple-modification/ModificationDialog';
import { TabularCreationForm, TabularModificationForm } from '../tabular/tabular-forms';

type SpecificModificationDialogProps = Pick<
    ModificationDialogProps<any, any>,
    | 'formSchema'
    | 'dtoToForm'
    | 'formToDto'
    | 'errorHeaderId'
    | 'titleId'
    | 'ModificationForm'
    | 'isModification'
    | 'removeOptional'
    | 'dialogWidth'
    | 'unscrollableFullHeight'
    | 'getExtraFormProps'
    | 'tabsProps'
    | 'subtitle'
>;

const getVoltageLevelTopologyExtraFormProps = (dto: CreateVoltageLevelTopologyDto) => ({
    voltageLevelId: dto.voltageLevelId,
});

const getVoltageLevelTopologyModificationExtraFormProps = (dto: TopologyVoltageLevelModificationDto) => ({
    voltageLevelToModify: dto,
});

const getLineSplitWithVoltageLevelExtraFormProps = () => ({
    NewVoltageLevelPane: NewVoltageLevelCreationPane,
});

const getLineAttachToVoltageLevelExtraFormProps = () => ({
    NewVoltageLevelPane: NewVoltageLevelCreationPane,
    AttachmentPointPane: AttachmentPointCreationPane,
    AttachedLinePane: FreeEntryLineCreationPane,
});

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

    const editableModificationDialogs = useMemo(
        () =>
            new Map<ModificationType, SpecificModificationDialogProps>([
                [
                    ModificationType.GENERATION_DISPATCH,
                    {
                        formSchema: generationDispatchFormSchema,
                        dtoToForm: generationDispatchDtoToForm,
                        formToDto: generationDispatchFormToDto,
                        errorHeaderId: 'GenerationDispatchError',
                        titleId: 'GenerationDispatch',
                        ModificationForm: GenerationDispatchForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.EQUIPMENT_DELETION,
                    {
                        formSchema: equipmentDeletionFormSchema,
                        dtoToForm: equipmentDeletionDtoToForm,
                        formToDto: equipmentDeletionFormToDto,
                        errorHeaderId: 'UnableToDeleteEquipment',
                        titleId: 'DeleteEquipment',
                        ModificationForm: EquipmentDeletionForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.SUBSTATION_CREATION,
                    {
                        formSchema: substationCreationFormSchema,
                        dtoToForm: substationCreationDtoToForm,
                        formToDto: substationCreationFormToDto,
                        errorHeaderId: 'SubstationCreationError',
                        titleId: 'CreateSubstation',
                        ModificationForm: SubstationCreationForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.SUBSTATION_MODIFICATION,
                    {
                        formSchema: substationModificationFormSchema,
                        dtoToForm: (substationDto) => substationModificationDtoToForm(substationDto, false),
                        formToDto: substationModificationFormToDto,
                        errorHeaderId: 'SubstationModificationError',
                        titleId: 'ModifySubstation',
                        ModificationForm: SubstationModificationForm,
                        removeOptional: true,
                    },
                ],
                [
                    ModificationType.VSC_CREATION,
                    {
                        formSchema: vscHvdcLineCreationFormSchema,
                        dtoToForm: vscHvdcLineCreationDtoToForm,
                        formToDto: vscHvdcLineCreationFormToDto,
                        errorHeaderId: 'HvdcCreationError',
                        titleId: 'CreateVsc',
                        ModificationForm: VscHvdcLineForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        isModification: false,
                        removeOptional: false,
                        tabsProps: {
                            defaultTab: VscHvdcLineDialogTab.HVDC_LINE_TAB,
                            tabFields: HVDC_LINE_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.VSC_MODIFICATION,
                    {
                        formSchema: vscHvdcLineModificationFormSchema,
                        dtoToForm: (lineDto) => vscHvdcLineModificationDtoToForm(lineDto, false),
                        formToDto: vscHvdcLineModificationFormToDto,
                        errorHeaderId: 'HvdcModificationError',
                        titleId: 'ModifyVsc',
                        ModificationForm: VscHvdcLineForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        isModification: true,
                        removeOptional: true,
                        tabsProps: {
                            defaultTab: VscHvdcLineDialogTab.HVDC_LINE_TAB,
                            tabFields: HVDC_LINE_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.LCC_CREATION,
                    {
                        formSchema: lccHvdcLineCreationFormSchema,
                        dtoToForm: lccHvdcLineCreationDtoToForm,
                        formToDto: lccHvdcLineCreationFormToDto,
                        errorHeaderId: 'HvdcLccCreationError',
                        titleId: 'CreateLcc',
                        ModificationForm: LccHvdcLineForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        isModification: false,
                        removeOptional: false,
                        tabsProps: {
                            defaultTab: LccHvdcLineDialogTab.HVDC_LINE_TAB,
                            tabFields: HVDC_LCC_LINE_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.LCC_MODIFICATION,
                    {
                        formSchema: lccHvdcLineModificationFormSchema,
                        dtoToForm: (lineDto) => lccHvdcLineModificationDtoToForm(lineDto, false),
                        formToDto: lccHvdcLineModificationFormToDto,
                        errorHeaderId: 'HvdcLccModificationError',
                        titleId: 'ModifyLcc',
                        ModificationForm: LccHvdcLineForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        isModification: true,
                        removeOptional: true,
                        tabsProps: {
                            defaultTab: LccHvdcLineDialogTab.HVDC_LINE_TAB,
                            tabFields: HVDC_LCC_LINE_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.TWO_WINDINGS_TRANSFORMER_CREATION,
                    {
                        formSchema: twoWindingsTransformerCreationFormSchema,
                        dtoToForm: twoWindingsTransformerCreationDtoToForm,
                        formToDto: twoWindingsTransformerCreationFormToDto,
                        errorHeaderId: 'TwoWindingsTransformerCreationError',
                        titleId: 'CreateTwoWindingsTransformer',
                        ModificationForm: TwoWindingsTransformerForm,
                        unscrollableFullHeight: true,
                        isModification: false,
                        removeOptional: false,
                        dialogWidth: 'xl', // for steps table
                        tabsProps: {
                            defaultTab: TwoWindingsTransformerDialogTab.CONNECTIVITY_TAB,
                            tabFields: TWT_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.TWO_WINDINGS_TRANSFORMER_MODIFICATION,
                    {
                        formSchema: twoWindingsTransformerModificationFormSchema,
                        dtoToForm: (twtDto) => twoWindingsTransformerModificationDtoToForm(twtDto, false),
                        formToDto: (twtForm, editData) =>
                            twoWindingsTransformerModificationFormToDto(twtForm, editData, intl, null),
                        errorHeaderId: 'TwoWindingsTransformerModificationError',
                        titleId: 'ModifyTwoWindingsTransformer',
                        ModificationForm: TwoWindingsTransformerForm,
                        unscrollableFullHeight: true,
                        isModification: true,
                        removeOptional: true,
                        dialogWidth: 'xl',
                        tabsProps: {
                            defaultTab: TwoWindingsTransformerDialogTab.CONNECTIVITY_TAB,
                            tabFields: TWT_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.LINE_CREATION,
                    {
                        formSchema: lineCreationFormSchema(true),
                        dtoToForm: lineCreationDtoToForm,
                        formToDto: lineCreationFormToDto,
                        errorHeaderId: 'LineCreationError',
                        titleId: 'CreateLine',
                        ModificationForm: LineForm,
                        dialogWidth: 'xl',
                        unscrollableFullHeight: true,
                        isModification: false,
                        removeOptional: false,
                        tabsProps: { defaultTab: LineDialogTab.CONNECTIVITY_TAB, tabFields: LINE_TAB_FIELDS },
                    },
                ],
                [
                    ModificationType.LINE_MODIFICATION,
                    {
                        formSchema: lineModificationFormSchema,
                        dtoToForm: (lineDto) => lineModificationDtoToForm(lineDto, false),
                        formToDto: (lineForm) => lineModificationFormToDto(lineForm, intl),
                        errorHeaderId: 'LineModificationError',
                        titleId: 'ModifyLine',
                        ModificationForm: LineForm,
                        dialogWidth: 'xl',
                        unscrollableFullHeight: true,
                        isModification: true,
                        removeOptional: true,
                        tabsProps: { defaultTab: LineDialogTab.CONNECTIVITY_TAB, tabFields: LINE_TAB_FIELDS },
                    },
                ],
                [
                    ModificationType.BATTERY_CREATION,
                    {
                        formSchema: batteryCreationFormSchema,
                        dtoToForm: batteryCreationDtoToForm,
                        formToDto: batteryCreationFormToDto,
                        errorHeaderId: 'BatteryCreationError',
                        titleId: 'CreateBattery',
                        ModificationForm: BatteryCreationForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.BATTERY_MODIFICATION,
                    {
                        formSchema: batteryModificationFormSchema,
                        dtoToForm: (batteryDto) => batteryModificationDtoToForm(batteryDto, false),
                        formToDto: batteryModificationFormToDto,
                        errorHeaderId: 'BatteryModificationError',
                        titleId: 'ModifyBattery',
                        ModificationForm: BatteryModificationForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        removeOptional: true,
                        tabsProps: { defaultTab: BatteryDialogTab.CONNECTIVITY_TAB, tabFields: BATTERY_TAB_FIELDS },
                    },
                ],
                [
                    ModificationType.GENERATOR_CREATION,
                    {
                        formSchema: generatorCreationFormSchema,
                        dtoToForm: generatorCreationDtoToForm,
                        formToDto: generatorCreationFormToDto,
                        errorHeaderId: 'GeneratorCreationError',
                        titleId: 'CreateGenerator',
                        ModificationForm: GeneratorCreationForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.GENERATOR_MODIFICATION,
                    {
                        formSchema: generatorModificationFormSchema,
                        dtoToForm: (generatorDto) => generatorModificationDtoToForm(generatorDto, false),
                        formToDto: generatorModificationFormToDto,
                        errorHeaderId: 'GeneratorModificationError',
                        titleId: 'ModifyGenerator',
                        ModificationForm: GeneratorModificationForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        removeOptional: true,
                        tabsProps: { defaultTab: GeneratorDialogTab.CONNECTIVITY_TAB, tabFields: GENERATOR_TAB_FIELDS },
                    },
                ],
                [
                    ModificationType.LOAD_CREATION,
                    {
                        formSchema: loadCreationFormSchema,
                        dtoToForm: loadCreationDtoToForm,
                        formToDto: loadCreationFormToDto,
                        errorHeaderId: 'LoadCreationError',
                        titleId: 'CreateLoad',
                        ModificationForm: LoadForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        isModification: false,
                        removeOptional: false,
                        tabsProps: { defaultTab: LoadDialogTab.CONNECTIVITY_TAB, tabFields: LOAD_TAB_FIELDS },
                    },
                ],
                [
                    ModificationType.LOAD_MODIFICATION,
                    {
                        formSchema: loadModificationFormSchema,
                        dtoToForm: (loadDto) => loadModificationDtoToForm(loadDto, false),
                        formToDto: loadModificationFormToDto,
                        errorHeaderId: 'LoadModificationError',
                        titleId: 'ModifyLoad',
                        ModificationForm: LoadForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        isModification: true,
                        removeOptional: true,
                        tabsProps: { defaultTab: LoadDialogTab.CONNECTIVITY_TAB, tabFields: LOAD_TAB_FIELDS },
                    },
                ],
                [
                    ModificationType.VOLTAGE_LEVEL_CREATION,
                    {
                        formSchema: voltageLevelCreationFormSchema,
                        dtoToForm: (dto) => voltageLevelCreationDtoToForm(dto, intl, false),
                        formToDto: voltageLevelCreationFormToDto,
                        errorHeaderId: 'VoltageLevelCreationError',
                        titleId: 'CreateVoltageLevel',
                        ModificationForm: VoltageLevelCreationForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        removeOptional: false,
                        tabsProps: { defaultTab: VoltageLevelTab.SUBSTATION_TAB, tabFields: VOLTAGE_LEVEL_TAB_FIELDS },
                    },
                ],
                [
                    ModificationType.BALANCES_ADJUSTMENT,
                    {
                        formSchema: balancesAdjustmentFormSchema,
                        dtoToForm: balancesAdjustmentDtoToForm,
                        formToDto: (form, dto) => balancesAdjustmentFormToDto(form, dto?.loadFlowParametersId ?? null),
                        errorHeaderId: 'BalancesAdjustmentError',
                        titleId: 'BalancesAdjustment',
                        ModificationForm: BalancesAdjustmentForm,
                        removeOptional: true,
                        dialogWidth: 'md',
                        tabsProps: {
                            defaultTab: BalancesAdjustmentTab.AREAS_TAB,
                            tabFields: BALANCES_ADJUSTMENT_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.VOLTAGE_LEVEL_MODIFICATION,
                    {
                        formSchema: voltageLevelModificationWithMeasurementsFormSchema,
                        dtoToForm: (dto) => voltageLevelModificationWithMeasurementsDtoToForm(dto, false),
                        formToDto: voltageLevelModificationWithMeasurementsFormToDto,
                        errorHeaderId: 'VoltageLevelModificationError',
                        titleId: 'ModifyVoltageLevel',
                        ModificationForm: VoltageLevelModificationForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        removeOptional: true,
                    },
                ],
                [
                    ModificationType.VOLTAGE_LEVEL_TOPOLOGY_MODIFICATION,
                    {
                        formSchema: voltageLevelTopologyModificationFormSchema,
                        dtoToForm: (dto) => voltageLevelTopologyModificationDtoToForm(dto, false),
                        formToDto: voltageLevelTopologyModificationFormToDto,
                        errorHeaderId: 'VoltageLevelTopologyModificationError',
                        titleId: 'ModifyVoltageLevelTopology',
                        ModificationForm: VoltageLevelTopologyModificationForm,
                        removeOptional: true,
                        isModification: true,
                        getExtraFormProps: getVoltageLevelTopologyModificationExtraFormProps,
                        unscrollableFullHeight: true,
                        dialogWidth: 'md',
                    },
                ],

                [
                    ModificationType.CREATE_VOLTAGE_LEVEL_TOPOLOGY,
                    {
                        formSchema: createVoltageLevelTopologyFormSchema,
                        dtoToForm: (dto) => createVoltageLevelTopologyDtoToForm(dto, intl),
                        formToDto: (form, dto: CreateVoltageLevelTopologyDto) =>
                            createVoltageLevelTopologyFormToDto(form, dto.voltageLevelId),
                        errorHeaderId: 'CreateVoltageLevelTopologyError',
                        titleId: 'CreateVoltageLevelTopology',
                        ModificationForm: CreateVoltageLevelTopologyForm,
                        isModification: true,
                        removeOptional: false,
                        getExtraFormProps: getVoltageLevelTopologyExtraFormProps,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.SHUNT_COMPENSATOR_CREATION,
                    {
                        formSchema: shuntCompensatorCreationFormSchema,
                        dtoToForm: shuntCompensatorCreationDtoToForm,
                        formToDto: shuntCompensatorCreationFormToDto,
                        errorHeaderId: 'ShuntCompensatorCreationError',
                        titleId: 'CreateShuntCompensator',
                        ModificationForm: ShuntCompensatorCreationForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.LINE_SPLIT_WITH_VOLTAGE_LEVEL,
                    {
                        formSchema: lineSplitWithVoltageLevelCreationFormSchema,
                        dtoToForm: lineSplitWithVoltageLevelCreationDtoToForm,
                        formToDto: lineSplitWithVoltageLevelCreationFormToDto,
                        errorHeaderId: 'LineDivisionError',
                        titleId: 'LineSplitWithVoltageLevel',
                        ModificationForm: LineSplitWithVoltageLevelCreationForm,
                        subtitle: <LineSplitWithVoltageLevelIllustration />,
                        getExtraFormProps: getLineSplitWithVoltageLevelExtraFormProps,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.LINE_ATTACH_TO_VOLTAGE_LEVEL,
                    {
                        formSchema: lineAttachToVoltageLevelCreationFormSchema,
                        dtoToForm: lineAttachToVoltageLevelCreationDtoToForm,
                        formToDto: lineAttachToVoltageLevelCreationFormToDto,
                        errorHeaderId: 'LineAttachmentError',
                        titleId: 'LineAttachToVoltageLevel',
                        ModificationForm: LineAttachToVoltageLevelCreationForm,
                        subtitle: <LineAttachToVoltageLevelIllustration />,
                        getExtraFormProps: getLineAttachToVoltageLevelExtraFormProps,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.DELETE_ATTACHING_LINE,
                    {
                        formSchema: deleteAttachingLineFormSchema,
                        dtoToForm: deleteAttachingLineDtoToForm,
                        formToDto: deleteAttachingLineFormToDto,
                        errorHeaderId: 'DeleteAttachingLineError',
                        titleId: 'DeleteAttachingLine',
                        ModificationForm: DeleteAttachingLineForm,
                        subtitle: <DeleteAttachingLineIllustration />,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.SHUNT_COMPENSATOR_MODIFICATION,
                    {
                        formSchema: shuntCompensatorModificationFormSchema,
                        dtoToForm: (shuntDto) => shuntCompensatorModificationDtoToForm(shuntDto, false),
                        formToDto: shuntCompensatorModificationFormToDto,
                        errorHeaderId: 'ShuntCompensatorModificationError',
                        titleId: 'ModifyShuntCompensator',
                        ModificationForm: ShuntCompensatorModificationForm,
                        isModification: true,
                        removeOptional: true,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.STATIC_VAR_COMPENSATOR_CREATION,
                    {
                        formSchema: staticVarCompensatorCreationFormSchema,
                        dtoToForm: staticVarCompensatorDtoToForm,
                        formToDto: staticVarCompensatorCreationFormToDto,
                        errorHeaderId: 'StaticVarCompensatorCreationError',
                        titleId: 'CreateStaticVarCompensator',
                        ModificationForm: StaticVarCompensatorForm,
                        dialogWidth: 'md',
                        unscrollableFullHeight: true,
                        removeOptional: false,
                        tabsProps: {
                            defaultTab: StaticVarCompensatorDialogTab.CONNECTIVITY_TAB,
                            tabFields: STATIC_VAR_COMPENSATOR_TAB_FIELDS,
                        },
                    },
                ],
                [
                    ModificationType.CREATE_COUPLING_DEVICE,
                    {
                        formSchema: couplingDeviceCreationFormSchema,
                        dtoToForm: couplingDeviceCreationDtoToForm,
                        formToDto: couplingDeviceCreationFormToDto,
                        errorHeaderId: 'CreateCouplingDeviceError',
                        titleId: 'CreateCouplingDevice',
                        ModificationForm: CouplingDeviceCreationForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.MOVE_VOLTAGE_LEVEL_FEEDER_BAYS,
                    {
                        formSchema: moveVoltageLevelFeederBaysFormSchema,
                        dtoToForm: moveVoltageLevelFeederBaysDtoToForm,
                        formToDto: moveVoltageLevelFeederBaysFormToDto,
                        errorHeaderId: 'MoveVoltageLevelFeederBaysError',
                        titleId: 'MoveVoltageLevelFeederBays',
                        ModificationForm: MoveVoltageLevelFeederBaysForm,
                        removeOptional: false,
                        unscrollableFullHeight: true,
                        dialogWidth: 'lg',
                    },
                ],
                [
                    ModificationType.MODIFICATION_BY_ASSIGNMENT,
                    {
                        formSchema: modificationByAssignmentFormSchema,
                        dtoToForm: modificationByAssignmentDtoToForm,
                        formToDto: modificationByAssignmentFormToDto,
                        errorHeaderId: 'ModifyByAssignment',
                        titleId: 'ModifyByAssignment',
                        ModificationForm: ModificationByAssignmentForm,
                        removeOptional: false,
                    },
                ],
                [
                    ModificationType.BY_FORMULA_MODIFICATION,
                    {
                        formSchema: modificationByFormulaFormSchema,
                        dtoToForm: modificationByFormulaDtoToForm,
                        formToDto: modificationByFormulaFormToDto,
                        errorHeaderId: 'ModifyByFormula',
                        titleId: 'ModifyByFormula',
                        ModificationForm: ModificationByFormulaForm,
                        removeOptional: false,
                        unscrollableFullHeight: true,
                        dialogWidth: 'xl',
                    },
                ],
                [
                    ModificationType.BY_FILTER_DELETION,
                    {
                        formSchema: byFilterDeletionFormSchema,
                        dtoToForm: byFilterDeletionDtoToForm,
                        formToDto: byFilterDeletionFormToDto,
                        errorHeaderId: 'UnableToDeleteEquipment',
                        titleId: 'DeleteEquipmentByFilter',
                        ModificationForm: ByFilterDeletionForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.TABULAR_CREATION,
                    {
                        formSchema: tabularFormSchema,
                        dtoToForm: tabularCreationDtoToForm,
                        formToDto: tabularCreationFormToDto,
                        errorHeaderId: 'TabularCreationError',
                        titleId: 'TabularCreation',
                        ModificationForm: TabularCreationForm,
                        removeOptional: false,
                        unscrollableFullHeight: true,
                        dialogWidth: 'lg',
                    },
                ],
                [
                    ModificationType.TABULAR_MODIFICATION,
                    {
                        formSchema: tabularFormSchema,
                        dtoToForm: tabularModificationDtoToForm,
                        formToDto: tabularModificationFormToDto,
                        errorHeaderId: 'TabularModificationError',
                        titleId: 'TabularModification',
                        ModificationForm: TabularModificationForm,
                        removeOptional: false,
                        unscrollableFullHeight: true,
                        dialogWidth: 'lg',
                    },
                ],
                [
                    ModificationType.LIMIT_SETS_TABULAR_MODIFICATION,
                    {
                        formSchema: limitSetsTabularModificationFormSchema,
                        dtoToForm: limitSetsTabularModificationDtoToForm,
                        formToDto: limitSetsTabularModificationFormToDto,
                        errorHeaderId: 'TabularModificationError',
                        titleId: 'LimitSetsTabularModification',
                        ModificationForm: LimitSetsTabularModificationForm,
                        removeOptional: false,
                        unscrollableFullHeight: true,
                    },
                ],
                [
                    ModificationType.CREATE_VOLTAGE_LEVEL_SECTION,
                    {
                        formSchema: voltageLevelSectionCreationFormSchema,
                        dtoToForm: voltageLevelSectionCreationDtoToForm,
                        formToDto: (form) => voltageLevelSectionCreationFormToDto(form),
                        errorHeaderId: 'VoltageLevelSectionCreationError',
                        titleId: 'CreateVoltageLevelSection',
                        ModificationForm: VoltageLevelSectionCreationForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.DELETE_VOLTAGE_LEVEL_ON_LINE,
                    {
                        formSchema: deleteVoltageLevelOnLineFormSchema,
                        dtoToForm: deleteVoltageLevelOnLineDtoToForm,
                        formToDto: deleteVoltageLevelOnLineFormToDto,
                        errorHeaderId: 'DeleteVoltageLevelOnLineError',
                        titleId: 'DeleteVoltageLevelOnLine',
                        subtitle: <DeleteVoltageLevelOnLineIllustration />,
                        ModificationForm: DeleteVoltageLevelOnLineForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.GENERATOR_SCALING,
                    {
                        formSchema: generatorScalingFormSchema,
                        dtoToForm: generatorScalingDtoToForm,
                        formToDto: generatorScalingFormToDto,
                        errorHeaderId: 'GeneratorScalingError',
                        titleId: 'GeneratorScaling',
                        ModificationForm: GeneratorScalingForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.LOAD_SCALING,
                    {
                        formSchema: loadScalingFormSchema,
                        dtoToForm: loadScalingDtoToForm,
                        formToDto: loadScalingFormToDto,
                        errorHeaderId: 'LoadScalingError',
                        titleId: 'LoadScaling',
                        ModificationForm: LoadScalingForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.LINES_ATTACH_TO_SPLIT_LINES,
                    {
                        formSchema: linesAttachToSplittingLinesFormSchema,
                        dtoToForm: linesAttachToSplittingLinesDtoToForm,
                        formToDto: linesAttachToSplittingLinesFormToDto,
                        errorHeaderId: 'LinesAttachToSplitLinesError',
                        titleId: 'LinesAttachToSplitLines',
                        subtitle: <LineAttachToSplitLinesIllustration />,
                        ModificationForm: LinesAttachToSplittingLinesForm,
                        removeOptional: false,
                        dialogWidth: 'md',
                    },
                ],
                [
                    ModificationType.NETWORK_REDUCTION,
                    {
                        formSchema: networkReductionFormSchema,
                        dtoToForm: networkReductionDtoToForm,
                        formToDto: networkReductionFormToDto,
                        errorHeaderId: 'NetworkReductionError',
                        titleId: 'NetworkReduction',
                        ModificationForm: NetworkReductionForm,
                        removeOptional: true,
                        dialogWidth: 'md',
                    },
                ],
            ]),
        [intl]
    );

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
