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
    fetchElementsInfos,
    fetchRootFolders,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { UsersIdentities, UsersIdentitiesMap } from '../utils/user-identities.type';
import { fetchUsersIdentities } from '../utils/rest-api';

const sortByName = (elements: ElementAttributes[]) =>
    [...elements].sort((a, b) => a.elementName.localeCompare(b.elementName));

// users identities rarely change: kept for the app lifetime
const knownUsersIdentities: UsersIdentitiesMap = {};

const getName = (userId: string, data: UsersIdentitiesMap): string => {
    const firstName = data?.[userId]?.firstName;
    const lastName = data?.[userId]?.lastName;
    if (firstName && lastName) {
        return `${firstName} ${lastName}`;
    }
    if (firstName) {
        return firstName;
    }
    if (lastName) {
        return lastName;
    }
    // fallback to id
    return userId;
};

const fetchUsersIdentitiesWithFallback = (elements: ElementAttributes[]) => {
    const unknown = elements.filter(
        (e) => knownUsersIdentities[e.owner] === undefined || knownUsersIdentities[e.lastModifiedBy] === undefined
    );
    if (unknown.length === 0) {
        return Promise.resolve(undefined);
    }
    return fetchUsersIdentities(unknown.map((e) => e.elementUuid)).catch(() => {
        // Last resort, server down, error 500, fallback to subs as users Identities
        // We write this code to have the same behavior as when there are partial results,
        // (missing users identities), see getName()
        const fallbackUsersIdentities: UsersIdentities = {
            data: Object.fromEntries(
                [...new Set(elements.flatMap((e) => [e.owner, e.lastModifiedBy]))].map((sub) => [
                    sub,
                    { sub, firstName: '', lastName: '' },
                ])
            ),
            errors: {},
        };
        return fallbackUsersIdentities;
    });
};

const fetchElementsMetadata = async (elements: ElementAttributes[]): Promise<Record<UUID, ElementAttributes>> => {
    const [usersIdentities, infos] = await Promise.all([
        fetchUsersIdentitiesWithFallback(elements),
        fetchElementsInfos(elements.map((e) => e.elementUuid)),
    ]);
    Object.assign(knownUsersIdentities, usersIdentities?.data);
    return Object.fromEntries(
        infos.map((e) => [
            e.elementUuid,
            {
                ...e,
                ownerLabel: getName(e.owner, knownUsersIdentities),
                lastModifiedByLabel: getName(e.lastModifiedBy, knownUsersIdentities),
            },
        ])
    );
};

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
            queryFn: () => run(async () => sortByName(await fetchRootFolders([]))),
            providesTags: ['RootDirectories'],
        }),
        getDirectoryElements: build.query<ElementAttributes[], UUID>({
            queryFn: (directoryUuid) => run(async () => sortByName(await fetchDirectoryContent(directoryUuid))),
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
