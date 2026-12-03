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

/** The URL is the single source of truth for the selection: `/elements/:uuid` (a directory or an element). */
export function useUrlElementUuid(): UUID | undefined {
    return useMatch('/elements/:uuid')?.params.uuid as UUID | undefined;
}

/** Path (root first) of the element in the URL, the element itself included. */
export function useUrlElementPath() {
    const elementUuid = useUrlElementUuid();
    const { currentData, error } = useGetPathQuery(elementUuid ?? skipToken);
    // `currentData` (not `data`): `data` would be the previous element's path while switching
    return { data: currentData, error };
}

/** Directories from the root to the selected directory (included). */
export function useCurrentPath(): ElementAttributes[] {
    const { data } = useUrlElementPath();
    return useMemo(() => data?.filter((e) => e.type === ElementType.DIRECTORY) ?? [], [data]);
}

/**
 * The selected directory: the last directory of the URL element path.
 * Its attributes come from its parent's listing (or the roots), as the path endpoint doesn't carry the
 * user's permissions. Both queries are shared with the tree, so this costs no extra request.
 */
export function useSelectedDirectory(): ElementAttributes | null {
    const currentPath = useCurrentPath();
    const selected = currentPath.at(-1);
    const parent = currentPath.at(-2);
    const { currentData: roots } = useGetRootDirectoriesQuery();
    const { currentData: siblings } = useGetDirectoryElementsQuery(parent?.elementUuid ?? skipToken);

    return useMemo(() => {
        if (!selected) {
            return null;
        }
        const listing = parent ? siblings : roots;
        return listing?.find((e) => e.elementUuid === selected.elementUuid) ?? selected;
    }, [selected, parent, siblings, roots]);
}
