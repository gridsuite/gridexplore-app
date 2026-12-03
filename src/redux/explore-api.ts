/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';
import {
    type ElementAttributes,
    fetchDirectoryContent,
    fetchDirectoryElementPath,
    fetchRootFolders,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { sortByElementName } from '../utils/element-utils';
import { fetchElementsMetadata } from '../utils/elements-metadata';

/** Runs a commons-ui fetcher as an RTK Query `queryFn`: its errors are kept as is, for `snackWithFallback`. */
const run = async <T>(fetcher: () => Promise<T>) => {
    try {
        return { data: await fetcher() };
    } catch (error) {
        return { error: error as Error };
    }
};

/**
 * Directory data is server state: it lives in this cache, refreshed by the directory notifications
 * (see use-directory-notifications). An invalidated query is refetched if displayed, dropped otherwise.
 */
export const exploreApi = createApi({
    reducerPath: 'exploreApi',
    baseQuery: fakeBaseQuery<Error>(),
    tagTypes: ['RootDirectories', 'DirectoryElements', 'ElementPath'],
    endpoints: (build) => ({
        getRootDirectories: build.query<ElementAttributes[], void>({
            queryFn: () => run(async () => sortByElementName(await fetchRootFolders([]))),
            providesTags: ['RootDirectories'],
        }),
        getDirectoryElements: build.query<ElementAttributes[], UUID>({
            queryFn: (directoryUuid) => run(async () => sortByElementName(await fetchDirectoryContent(directoryUuid))),
            providesTags: (_result, _error, directoryUuid) => [{ type: 'DirectoryElements', id: directoryUuid }],
        }),
        getPath: build.query<ElementAttributes[], UUID>({
            queryFn: (elementUuid) => run(() => fetchDirectoryElementPath(elementUuid)),
            providesTags: (_result, _error, elementUuid) => [{ type: 'ElementPath', id: elementUuid }],
        }),
        /**
         * Metadata of a directory's elements, fetched once per elements fetch (identified by its timestamp),
         * never when the elements come from the cache. No tag: it follows the elements refetches.
         */
        getElementsMetadata: build.query<
            Record<UUID, ElementAttributes>,
            { directoryUuid: UUID; elementsFetchedAt: number; elements: ElementAttributes[] }
        >({
            queryFn: ({ elements }) => run(() => fetchElementsMetadata(elements)),
            serializeQueryArgs: ({ queryArgs }) => `${queryArgs.directoryUuid}/${queryArgs.elementsFetchedAt}`,
        }),
    }),
});

export const {
    useGetRootDirectoriesQuery,
    useGetDirectoryElementsQuery,
    useGetPathQuery,
    useGetElementsMetadataQuery,
} = exploreApi;
