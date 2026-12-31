/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { useCallback } from 'react';
import { ElementAttributes, ElementType, snackWithFallback, useSnackMessage } from '@gridsuite/commons-ui';
import { duplicateElement } from '../utils/rest-api';

function getDuplicateRequest(element: ElementAttributes) {
    const { elementUuid, type } = element;
    switch (type) {
        case ElementType.CASE:
        case ElementType.STUDY:
        case ElementType.FILTER:
        case ElementType.MODIFICATION:
        case ElementType.DIAGRAM_CONFIG:
        case ElementType.WORKSPACE:
        case ElementType.SPREADSHEET_CONFIG:
        case ElementType.SPREADSHEET_CONFIG_COLLECTION:
        case ElementType.PROCESS_CONFIG:
        case ElementType.DYNAMIC_MAPPING:
            return () => duplicateElement(elementUuid, undefined, type);
        case ElementType.CONTINGENCY_LIST:
            return () => duplicateElement(elementUuid, undefined, type, element.specificMetadata.type);
        case ElementType.VOLTAGE_INIT_PARAMETERS:
        case ElementType.SENSITIVITY_PARAMETERS:
        case ElementType.SECURITY_ANALYSIS_PARAMETERS:
        case ElementType.LOADFLOW_PARAMETERS:
        case ElementType.SHORT_CIRCUIT_PARAMETERS:
        case ElementType.PCC_MIN_PARAMETERS:
        case ElementType.NETWORK_VISUALIZATIONS_PARAMETERS:
            return () => duplicateElement(elementUuid, undefined, type, type);
        default:
            return null;
    }
}

/**
 * Returns a function duplicating a list of elements. Nothing is duplicated
 * if one of them has an unsupported type.
 */
export function useDuplicateElements() {
    const { snackError } = useSnackMessage();

    return useCallback(
        (elements: ElementAttributes[]) => {
            const requests = elements.map((element) => ({ element, send: getDuplicateRequest(element) }));
            if (requests.some(({ send }) => !send)) {
                snackError({ headerId: 'unsupportedItem' });
                return;
            }
            requests.forEach(({ element, send }) => {
                send?.().catch((error: unknown) =>
                    snackWithFallback(snackError, error, {
                        headerId: 'duplicateElementFailure',
                        headerValues: {
                            itemName: element.elementName,
                        },
                    })
                );
            });
        },
        [snackError]
    );
}
