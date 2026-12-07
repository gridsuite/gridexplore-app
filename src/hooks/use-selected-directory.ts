/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { useMemo } from 'react';
import { useMatch } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { type ElementAttributes, ElementType } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { useGetDirectoryElementsQuery, useGetPathQuery, useGetRootDirectoriesQuery } from '../redux/explore-api';

/** The selection is the URL's `/elements/:uuid` (a directory or an element). */
export function useUrlElementUuid(): UUID | undefined {
    return useMatch('/elements/:uuid')?.params.uuid as UUID | undefined;
}

/** Path (root first) of the element in the URL, the element itself included. */
export function useUrlElementPath() {
    const elementUuid = useUrlElementUuid();
    const { currentData, error } = useGetPathQuery(elementUuid ?? skipToken);
    return { data: currentData, error };
}

/** Directories from the root to the selected directory (included). */
export function useCurrentPath(): ElementAttributes[] {
    const { data: urlElementPath } = useUrlElementPath();
    return useMemo(() => urlElementPath?.filter((e) => e.type === ElementType.DIRECTORY) ?? [], [urlElementPath]);
}

/**
 * The selected directory: the last directory of the URL element path.
 * Its attributes come from its parent's listing (or the roots): the path endpoint doesn't carry the
 * user's permissions.
 */
export function useSelectedDirectory(): ElementAttributes | null {
    const currentPath = useCurrentPath();
    const lastDirectory = currentPath.at(-1);
    const parentDirectory = currentPath.at(-2);
    const { currentData: rootDirectories } = useGetRootDirectoriesQuery();
    const { currentData: parentDirectoryElements } = useGetDirectoryElementsQuery(
        parentDirectory?.elementUuid ?? skipToken
    );

    return useMemo(() => {
        if (!lastDirectory) {
            return null;
        }
        const parentElements = parentDirectory ? parentDirectoryElements : rootDirectories;
        return parentElements?.find((e) => e.elementUuid === lastDirectory.elementUuid) ?? lastDirectory;
    }, [lastDirectory, parentDirectory, parentDirectoryElements, rootDirectories]);
}
