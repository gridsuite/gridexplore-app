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
import { buildPath, sortByElementName, withParent, withPathParents } from '../utils/element-utils';
import { fetchElementsMetadata } from '../utils/elements-metadata';

/** Runs a commons-ui fetcher as an RTK Query `queryFn`: its errors are kept as is, for `snackWithFallback`. */
const toQueryResult = async <T>(label: string, fetcher: () => Promise<T>) => {
    try {
        return { data: await fetcher() };
    } catch (error) {
        console.warn(`Could not fetch ${label}`, error);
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
    tagTypes: ['RootDirectories', 'DirectoryElements', 'ElementPath', 'PathRoot'],
    endpoints: (build) => ({
        getRootDirectories: build.query<ElementAttributes[], void>({
            queryFn: () =>
                toQueryResult('root directories', async () =>
                    withParent(sortByElementName(await fetchRootFolders([])), null)
                ),
            providesTags: ['RootDirectories'],
        }),
        getDirectoryElements: build.query<ElementAttributes[], UUID>({
            queryFn: (directoryUuid) =>
                toQueryResult(`elements of directory ${directoryUuid}`, async () =>
                    withParent(sortByElementName(await fetchDirectoryContent(directoryUuid)), directoryUuid)
                ),
            providesTags: (_result, _error, directoryUuid) => [{ type: 'DirectoryElements', id: directoryUuid }],
        }),
        getPath: build.query<ElementAttributes[], UUID>({
            queryFn: (elementUuid) =>
                toQueryResult(`path of element ${elementUuid}`, async () =>
                    withPathParents(await fetchDirectoryElementPath(elementUuid))
                ),
            providesTags: (path, error, elementUuid) => [
                { type: 'ElementPath', id: elementUuid },
                // renamed, moved or deleted in one of its directories
                ...(path ?? []).slice(0, -1).map((e) => ({ type: 'DirectoryElements' as const, id: e.elementUuid })),
                // its root itself changed
                ...(path ?? []).slice(0, 1).map((e) => ({ type: 'PathRoot' as const, id: e.elementUuid })),
                // its directories are unknown: retried on any directory notification
                ...(error ? [{ type: 'ElementPath' as const, id: 'Failed' }] : []),
            ],
        }),
        // Metadata of a directory's elements, fetched once per elements fetch (identified by its timestamp)
        getElementsMetadata: build.query<
            Record<UUID, ElementAttributes>,
            { directoryUuid: UUID; elementsFetchedAt: number; elements: ElementAttributes[] }
        >({
            queryFn: ({ directoryUuid, elements }) =>
                toQueryResult(`metadata of directory ${directoryUuid}`, () => fetchElementsMetadata(elements)),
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

// Only the up-to-date listings: one being refetched, or whose refetch failed, may still hold an element since moved
const selectCachedDirectoryElements = (state: ExploreApiState) => {
    const { getRootDirectories, getDirectoryElements } = exploreApi.endpoints;
    const cachedListings = [
        getRootDirectories.select()(state),
        ...exploreApi.util
            .selectCachedArgsForQuery(state, 'getDirectoryElements')
            .map((uuid) => getDirectoryElements.select(uuid)(state)),
    ];
    const elements = cachedListings.flatMap((listing) => (listing.isSuccess ? listing.data : []));
    return new Map(elements.map((e) => [e.elementUuid, e]));
};

// Caches the path of an element from the cached directory listings, when its ancestors' listings are all cached
export const prefillElementPath =
    (elementUuid: UUID): ThunkAction<void, ExploreApiState, unknown, UnknownAction> =>
    (dispatch, getState) => {
        const state = getState();
        if (exploreApi.endpoints.getPath.select(elementUuid)(state).data) {
            return;
        }
        const cachedElements = selectCachedDirectoryElements(state);
        const element = cachedElements.get(elementUuid);
        const path = element && buildPath(element, cachedElements);
        if (path) {
            // as from the path endpoint, without the user's permissions: only the listings provide them
            const pathWithoutPermissions = path.map((e) => ({ ...e, writePermission: undefined }));
            void dispatch(exploreApi.util.upsertQueryData('getPath', elementUuid, pathWithoutPermissions));
        }
    };
