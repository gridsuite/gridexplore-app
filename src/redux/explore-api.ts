/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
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

// The server doesn't send parentUuid: it is filled in from where the elements are fetched.
const withParent = (elements: ElementAttributes[], parentUuid: UUID | null) =>
    elements.map((element) => ({ ...element, parentUuid }));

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
            queryFn: () => run(async () => withParent(sortByElementName(await fetchRootFolders([])), null)),
            providesTags: ['RootDirectories'],
        }),
        getDirectoryElements: build.query<ElementAttributes[], UUID>({
            queryFn: (directoryUuid) =>
                run(async () =>
                    withParent(sortByElementName(await fetchDirectoryContent(directoryUuid)), directoryUuid)
                ),
            providesTags: (_result, _error, directoryUuid) => [{ type: 'DirectoryElements', id: directoryUuid }],
        }),
        getPath: build.query<ElementAttributes[], UUID>({
            queryFn: (elementUuid) =>
                run(async () =>
                    (await fetchDirectoryElementPath(elementUuid)).map((element, index, path) => ({
                        ...element,
                        parentUuid: path[index - 1]?.elementUuid ?? null,
                    }))
                ),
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

type ExploreApiState = { [exploreApi.reducerPath]: ReturnType<typeof exploreApi.reducer> };

const selectCachedDirectoryElements = (state: ExploreApiState) => {
    const { getRootDirectories, getDirectoryElements } = exploreApi.endpoints;
    const roots = getRootDirectories.select()(state).data ?? [];
    const children = exploreApi.util
        .selectCachedArgsForQuery(state, 'getDirectoryElements')
        .flatMap((uuid) => getDirectoryElements.select(uuid)(state).data ?? []);
    return new Map([...roots, ...children].map((e) => [e.elementUuid, e]));
};

// Path (root first) of an element, or undefined if one of its ancestors isn't cached.
const buildPath = (
    element: ElementAttributes,
    cachedElements: Map<UUID, ElementAttributes>
): ElementAttributes[] | undefined => {
    if (!element.parentUuid) {
        return [element];
    }
    const parent = cachedElements.get(element.parentUuid);
    const parentPath = parent && buildPath(parent, cachedElements);
    return parentPath && [...parentPath, element];
};

/**
 * Fills in the path of an element about to be selected from the cached directory listings, so that the selection
 * doesn't wait for a path request. A directory displayed in the tree has all its ancestors expanded, so their
 * listings are cached. If one isn't, the path is left to be fetched.
 */
export const prefillElementPath =
    (element: ElementAttributes): ThunkAction<void, ExploreApiState, unknown, UnknownAction> =>
    (dispatch, getState) => {
        const state = getState();
        if (exploreApi.endpoints.getPath.select(element.elementUuid)(state).data) {
            return;
        }
        const path = buildPath(element, selectCachedDirectoryElements(state));
        if (path) {
            dispatch(exploreApi.util.upsertQueryData('getPath', element.elementUuid, path));
        }
    };
