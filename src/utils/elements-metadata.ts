/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { type ElementAttributes, fetchElementsInfos } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { UsersIdentitiesMap } from './user-identities.type';
import { fetchUsersIdentities } from './rest-api';

// users identities rarely change: kept for the app lifetime
const knownUsersIdentities: UsersIdentitiesMap = {};

function getName(userId: string, data: UsersIdentitiesMap): string {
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
}

function fetchUsersIdentitiesWithFallback(elements: ElementAttributes[]) {
    const elementsWithUnknownUsers = elements.filter(
        (e) => knownUsersIdentities[e.owner] === undefined || knownUsersIdentities[e.lastModifiedBy] === undefined
    );
    if (elementsWithUnknownUsers.length === 0) {
        return Promise.resolve(undefined);
    }
    // on failure nothing is cached: ids are displayed and fetched again next time
    return fetchUsersIdentities(elementsWithUnknownUsers.map((e) => e.elementUuid)).catch(() => undefined);
}

/**
 * Infos of the given elements, with their owner and last modifier names.
 */
export async function fetchElementsMetadata(elements: ElementAttributes[]): Promise<Record<UUID, ElementAttributes>> {
    const [usersIdentities, elementsInfos] = await Promise.all([
        fetchUsersIdentitiesWithFallback(elements),
        fetchElementsInfos(elements.map((e) => e.elementUuid)),
    ]);
    Object.assign(knownUsersIdentities, usersIdentities?.data);
    return Object.fromEntries(
        elementsInfos.map((e) => [
            e.elementUuid,
            {
                ...e,
                ownerLabel: getName(e.owner, knownUsersIdentities),
                lastModifiedByLabel: getName(e.lastModifiedBy, knownUsersIdentities),
            },
        ])
    );
}
