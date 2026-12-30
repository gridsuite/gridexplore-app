/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { UUID } from 'node:crypto';
import { useCallback } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { ElementAttributes, ElementType, ItemSelectionForCopy, useSnackMessage } from '@gridsuite/commons-ui';
import { setItemsSelectionForCopy } from '../redux/actions';
import { AppState } from '../redux/types';

const COPYABLE_TYPES = new Set<ElementType>([
    ElementType.CASE,
    ElementType.STUDY,
    ElementType.FILTER,
    ElementType.MODIFICATION,
    ElementType.DIAGRAM_CONFIG,
    ElementType.VOLTAGE_INIT_PARAMETERS,
    ElementType.SECURITY_ANALYSIS_PARAMETERS,
    ElementType.SENSITIVITY_PARAMETERS,
    ElementType.LOADFLOW_PARAMETERS,
    ElementType.SHORT_CIRCUIT_PARAMETERS,
    ElementType.PCC_MIN_PARAMETERS,
    ElementType.NETWORK_VISUALIZATIONS_PARAMETERS,
    ElementType.SPREADSHEET_CONFIG,
    ElementType.SPREADSHEET_CONFIG_COLLECTION,
    ElementType.WORKSPACE,
    ElementType.PROCESS_CONFIG,
    ElementType.DYNAMIC_MAPPING,
    ElementType.CONTINGENCY_LIST,
]);

/**
 * Stores the copied elements and shares them with the other tabs
 */
function useSetCopiedElements(broadcastChannel: BroadcastChannel) {
    const dispatch = useDispatch();
    return useCallback(
        (selection: ItemSelectionForCopy[]) => {
            dispatch(setItemsSelectionForCopy(selection));
            broadcastChannel.postMessage(selection);
        },
        [broadcastChannel, dispatch]
    );
}

/**
 * Returns a function copying a list of elements. Nothing is copied, and false is returned,
 * if one of them has an unsupported type.
 */
export function useCopyElements(broadcastChannel: BroadcastChannel) {
    const setCopiedElements = useSetCopiedElements(broadcastChannel);
    const { snackError } = useSnackMessage();

    return useCallback(
        (elements: ElementAttributes[], parentDirectoryUuid?: UUID) => {
            if (elements.some((element) => !COPYABLE_TYPES.has(element.type))) {
                snackError({ headerId: 'unsupportedItem' });
                return false;
            }
            setCopiedElements(
                elements.map((element) => {
                    console.info(
                        `${element.type} with uuid ${element.elementUuid} from directory ${parentDirectoryUuid} selected for copy`
                    );
                    return {
                        sourceItemUuid: element.elementUuid,
                        typeItem: element.type,
                        nameItem: element.elementName,
                        descriptionItem: element.description,
                        parentDirectoryUuid: parentDirectoryUuid ?? null,
                        specificTypeItem:
                            element.type === ElementType.CONTINGENCY_LIST ? element.specificMetadata.type : null,
                    };
                })
            );
            return true;
        },
        [setCopiedElements, snackError]
    );
}

/**
 * Returns a function removing an element from the copied ones, if it is one of them
 */
export function useRemoveCopiedElement(broadcastChannel: BroadcastChannel) {
    const store = useStore<AppState>();
    const setCopiedElements = useSetCopiedElements(broadcastChannel);

    return useCallback(
        (elementUuid: UUID) => {
            const copiedElements = store.getState().itemsSelectionForCopy;
            if (copiedElements.some((item) => item.sourceItemUuid === elementUuid)) {
                setCopiedElements(copiedElements.filter((item) => item.sourceItemUuid !== elementUuid));
            }
        },
        [store, setCopiedElements]
    );
}
