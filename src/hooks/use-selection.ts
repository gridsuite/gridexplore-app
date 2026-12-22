/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { useMemo } from 'react';
import { useMatch } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { ElementType } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { useGetDirectoryElementsQuery, useGetPathQuery, useGetRootDirectoriesQuery } from '../redux/explore-api';

/**
 * The selection is the URL's `/elements/:uuid`, a directory or an element:
 * - `urlElementPath`: its path (root first), the element itself included;
 * - `currentPath`: the directories of that path;
 * - `selectedDirectory`: the last of them, with its attributes from its parent's listing (or the roots), as the path
 *   endpoint doesn't carry the user's permissions.
 */
export function useSelection() {
    const urlElementUuid = useMatch('/elements/:uuid')?.params.uuid as UUID | undefined;
    const { currentData: urlElementPath } = useGetPathQuery(urlElementUuid ?? skipToken);
    const currentPath = useMemo(
        () => urlElementPath?.filter((e) => e.type === ElementType.DIRECTORY) ?? [],
        [urlElementPath]
    );
    const lastDirectory = currentPath.at(-1);
    const parentDirectory = currentPath.at(-2);
    const { currentData: rootDirectories } = useGetRootDirectoriesQuery();
    const { currentData: parentDirectoryElements } = useGetDirectoryElementsQuery(
        parentDirectory?.elementUuid ?? skipToken
    );

    const selectedDirectory = useMemo(() => {
        if (!lastDirectory) {
            return null;
        }
        const parentElements = parentDirectory ? parentDirectoryElements : rootDirectories;
        // The path endpoint doesn't return the user's permissions, so `lastDirectory` doesn't have the permissions data.
        // We look for the same directory in its parent's listing, which includes them.
        // While that listing is loading, we fall back to `lastDirectory`, which is treated as read-only.
        return parentElements?.find((e) => e.elementUuid === lastDirectory.elementUuid) ?? lastDirectory;
    }, [lastDirectory, parentDirectory, parentDirectoryElements, rootDirectories]);

    return { urlElementUuid, urlElementPath, currentPath, selectedDirectory };
}
