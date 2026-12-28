/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { UUID } from 'node:crypto';
import { ElementType } from '@gridsuite/commons-ui';
import { createDiagramConfig, importWorkspace } from '../../utils/rest-api';
import { parseDiagramConfig } from '../../utils/diagram-config-utils';
import { parseWorkspace } from '../../utils/workspace-utils';

export interface ImportJsonElementConfig {
    elementType: ElementType;
    titleId: string;
    invalidFileId: string;
    importErrorId: string;
    // Throws an error if the content of the file is not valid
    parse: (content: string) => Record<string, unknown>;
    create: (
        content: Record<string, unknown>,
        name: string,
        description: string,
        parentDirectoryUuid: UUID
    ) => Promise<UUID>;
}

export const IMPORT_DIAGRAM_CONFIG: ImportJsonElementConfig = {
    elementType: ElementType.DIAGRAM_CONFIG,
    titleId: 'importDiagramConfig',
    invalidFileId: 'invalidDiagramConfigFile',
    importErrorId: 'diagramConfigImportError',
    parse: parseDiagramConfig,
    create: createDiagramConfig,
};

export const IMPORT_WORKSPACE: ImportJsonElementConfig = {
    elementType: ElementType.WORKSPACE,
    titleId: 'importWorkspace',
    invalidFileId: 'invalidWorkspaceFile',
    importErrorId: 'workspaceImportError',
    parse: parseWorkspace,
    create: importWorkspace,
};
