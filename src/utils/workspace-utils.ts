/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { isJsonObject, type JsonObject } from './diagram-config-utils';

// The files exported before the workspaces were self-contained only have the id of the NAD configs: they cannot be imported
const isPanel = (value: unknown): boolean =>
    isJsonObject(value) && typeof value.type === 'string' && (value.type !== 'NAD' || isJsonObject(value.nadConfig));

const isFilter = (value: unknown): boolean =>
    isJsonObject(value) && typeof value.uuid === 'string' && isJsonObject(value.content);

/**
 * Parses and checks the content of an imported workspace file. Only its shape is checked here, the server checks the rest.
 * Throws an error if the content is not a valid workspace.
 */
export const parseWorkspace = (content: string): JsonObject => {
    const parsed: unknown = JSON.parse(content);
    if (
        !isJsonObject(parsed) ||
        typeof parsed.name !== 'string' ||
        !(Array.isArray(parsed.panels) && parsed.panels.every(isPanel)) ||
        (parsed.filters !== undefined && !(Array.isArray(parsed.filters) && parsed.filters.every(isFilter)))
    ) {
        throw new Error('Invalid workspace');
    }
    return parsed;
};
