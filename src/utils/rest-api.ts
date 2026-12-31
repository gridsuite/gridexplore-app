/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
    backendFetch,
    backendFetchJson,
    backendFetchText,
    ElementType,
    fetchElementNames,
    fetchEnv,
    getRequestParamFromList,
    type GsLang,
    type GsTheme,
    hasElementPermission,
    LAST_SELECTED_DIRECTORY,
    PARAM_DEVELOPER_MODE,
    PARAM_LANGUAGE,
    PARAM_THEME,
    PermissionType,
    ProcessConfigBackend,
    ProcessType,
} from '@gridsuite/commons-ui';
import type { LiteralUnion } from 'type-fest';
import { IncomingHttpHeaders } from 'node:http';
import type { UUID } from 'node:crypto';
import { ContingencyListType } from './elementType';
import { CONTINGENCY_ENDPOINTS } from './constants-endpoints';
import { UsersIdentities } from './user-identities.type';
import { ReferencingElementInfos } from './referencing-element-infos.type';
import {
    FilterAttributes,
    FilterBasedContingencyList,
    FilteredIdentifiables,
    FiltersWithEquipmentTypes,
    isFilterBasedContingencyList,
    PrepareContingencyListForBackend,
} from './contingency-list.type';

const PREFIX_USER_ADMIN_SERVER_QUERIES = `${import.meta.env.VITE_API_GATEWAY}/user-admin`;
const PREFIX_EXPLORE_SERVER_QUERIES = `${import.meta.env.VITE_API_GATEWAY}/explore`;
const PREFIX_STUDY_QUERIES = `${import.meta.env.VITE_API_GATEWAY}/study`;
const PREFIX_SPREADSHEET_CONFIG_QUERIES = `${import.meta.env.VITE_API_GATEWAY}/study-config`;

export type KeyOfWithoutIndexSignature<T> = {
    // copy every declared property from T but remove index signatures
    [K in keyof T as string extends K ? never : number extends K ? never : K]: T[K];
};

export type HttpMethod = 'GET' | 'POST' | 'HEAD' | 'OPTIONS' | 'PUT' | 'DELETE' | 'TRACE'; // Limited by HttpURLConnection in JDK
type StandardHeader = keyof KeyOfWithoutIndexSignature<IncomingHttpHeaders>;
export type HttpHeaderName = LiteralUnion<StandardHeader, string>;
type HeadersInitExt = [HttpHeaderName, string][] | Partial<Record<HttpHeaderName, string>> | Headers;

type RequestInitExt = RequestInit & {
    method?: HttpMethod;
    headers?: HeadersInitExt;
};

export type Token = string;
export type Url = string | URL;
export type InitRequest = HttpMethod | Partial<RequestInitExt>;

export interface ErrorWithStatus extends Error {
    status?: number;
}

export const getWsBase = () => document.baseURI.replace(/^http:\/\//, 'ws://').replace(/^https:\/\//, 'wss://');

export interface PermissionDTO {
    allUsers: boolean;
    groups: UUID[];
    type: PermissionType;
}

export interface GroupDTO {
    id: UUID;
    name: string;
    users: string[];
}

const getContingencyUriParamType = (contingencyListType: string | null | undefined) => {
    switch (contingencyListType) {
        case ContingencyListType.EXPLICIT_NAMING.id:
            return CONTINGENCY_ENDPOINTS.IDENTIFIER_CONTINGENCY_LISTS;
        case ContingencyListType.FILTERS.id:
            return CONTINGENCY_ENDPOINTS.FILTERS_CONTINGENCY_LISTS;
        default:
            return null;
    }
};

export function fetchIdpSettings() {
    return fetch('idpSettings.json').then((res) => res.json());
}

export function fetchVersion() {
    console.info(`Fetching global metadata...`);
    return fetchEnv()
        .then((env) => fetch(`${env.appsMetadataServerUrl}/version.json`))
        .then((response) => response.json())
        .catch((reason) => {
            console.error(`Error while fetching the version : ${reason}`);
            return reason;
        });
}

export function fetchUsersIdentities(elementUuids: string[]) {
    if (elementUuids.length === 0) {
        return Promise.resolve();
    }
    console.info('fetching users identities for %s elements.', elementUuids.length);
    const idsParams = getRequestParamFromList('ids', elementUuids).toString();
    const fetchParams = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/elements/users-identities?${idsParams}`;
    return backendFetchJson(fetchParams, {
        method: 'get',
    }) as Promise<UsersIdentities>;
}

export function fetchReferencingElementInfos(elementUuid: UUID) {
    console.info('fetching the elements using the shared element %s.', elementUuid);
    const fetchParams = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/elements/${elementUuid}/referencing-element-infos`;
    return backendFetchJson(fetchParams, {
        method: 'get',
    }) as Promise<ReferencingElementInfos[]>;
}

export type ConfigParameter =
    | {
          readonly name: typeof PARAM_LANGUAGE;
          value: GsLang;
      }
    | {
          readonly name: typeof PARAM_THEME;
          value: GsTheme;
      }
    | {
          readonly name: typeof PARAM_DEVELOPER_MODE;
          value: boolean;
      }
    | {
          readonly name: typeof LAST_SELECTED_DIRECTORY;
          value: UUID | null;
      };
export type ConfigParameters = ConfigParameter[];

export function deleteElement(elementUuid: UUID) {
    console.info("Deleting element %s'", elementUuid);
    const fetchParams = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/elements/${elementUuid}`;
    return backendFetch(fetchParams, {
        method: 'delete',
    });
}

const deleteElementsChunkSize = 50;

export async function deleteElements(elementUuids: UUID[], activeDirectory: string) {
    console.info('Deleting elements : %s', elementUuids);
    for (let i = 0; i < elementUuids.length; i += deleteElementsChunkSize) {
        const idsParams = getRequestParamFromList('ids', elementUuids.slice(i, i + deleteElementsChunkSize)).toString();
        // eslint-disable-next-line no-await-in-loop -- we use await here to avoid to do too many request to the server
        await backendFetch(`${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/elements/${activeDirectory}?${idsParams}`, {
            method: 'delete',
        });
    }
}

export function moveElementsToDirectory(elementsUuids: UUID[], targetDirectoryUuid: UUID) {
    console.info('Moving elements to directory %s', targetDirectoryUuid);

    const fetchParams = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/elements?targetDirectoryUuid=${targetDirectoryUuid}`;
    return backendFetch(fetchParams, {
        method: 'put',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(elementsUuids),
    });
}

export function insertDirectory(directoryName: string, parentUuid: UUID, ownerId: string) {
    console.info("Inserting a new folder '%s'", directoryName);
    const insertDirectoryUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/directories/${parentUuid}/directories`;
    return backendFetchJson(insertDirectoryUrl, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            elementUuid: null,
            elementName: directoryName,
            type: 'DIRECTORY',
            owner: ownerId,
        }),
    });
}

export function insertRootDirectory(directoryName: string, ownerId: string) {
    console.info("Inserting a new root folder '%s'", directoryName);
    const insertRootDirectoryUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/directories/root-directories`;
    return backendFetchJson(insertRootDirectoryUrl, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            elementName: directoryName,
            owner: ownerId,
        }),
    });
}

export function createStudy(
    studyName: string,
    studyDescription: string,
    caseUuid: UUID,
    duplicateCase: boolean,
    parentDirectoryUuid: UUID,
    importParameters: string,
    caseFormat: string
) {
    console.info('Creating a new study...');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('duplicateCase', duplicateCase.toString());
    urlSearchParams.append('description', studyDescription);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid);
    urlSearchParams.append('caseFormat', caseFormat);

    const createStudyUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/studies/${encodeURIComponent(
        studyName
    )}/cases/${encodeURIComponent(caseUuid)}?${urlSearchParams.toString()}`;
    console.debug(createStudyUrl);
    return backendFetch(createStudyUrl, {
        method: 'post',
        body: importParameters,
        headers: { 'Content-Type': 'application/json' },
    });
}

export function createCase(name: string, description: string, file: Blob, parentDirectoryUuid: UUID) {
    console.info('Creating a new case...');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('description', description);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid);

    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/cases/${encodeURIComponent(
        name
    )}?${urlSearchParams.toString()}`;
    const formData = new FormData();
    formData.append('caseFile', file);
    console.debug(url);

    return backendFetch(url, {
        method: 'post',
        body: formData,
    });
}

export function persistCase(name: string, description: string, caseUuid: string, parentDirectoryUuid: UUID) {
    console.info('Persist case %s with uuid %s', name, caseUuid);
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('description', description);
    urlSearchParams.append('caseUuid', caseUuid);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid);

    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/cases/${encodeURIComponent(
        name
    )}/persist?${urlSearchParams.toString()}`;
    console.debug(url);

    return backendFetch(url, {
        method: 'post',
    });
}

const getDuplicateEndpoint = (type: ElementType) => {
    switch (type) {
        case ElementType.CASE:
            return '/cases';
        case ElementType.STUDY:
            return '/studies';
        case ElementType.FILTER:
            return '/filters';
        case ElementType.CONTINGENCY_LIST:
            return '/contingency-lists';
        case ElementType.VOLTAGE_INIT_PARAMETERS:
        case ElementType.SECURITY_ANALYSIS_PARAMETERS:
        case ElementType.SENSITIVITY_PARAMETERS:
        case ElementType.LOADFLOW_PARAMETERS:
        case ElementType.SHORT_CIRCUIT_PARAMETERS:
        case ElementType.PCC_MIN_PARAMETERS:
        case ElementType.NETWORK_VISUALIZATIONS_PARAMETERS:
            return '/parameters';
        case ElementType.MODIFICATION:
            return '/composite-modifications';
        case ElementType.DIAGRAM_CONFIG:
            return '/diagram-config';
        case ElementType.WORKSPACE:
            return '/workspaces';
        case ElementType.SPREADSHEET_CONFIG:
            return '/spreadsheet-configs';
        case ElementType.SPREADSHEET_CONFIG_COLLECTION:
            return '/spreadsheet-config-collections';
        case ElementType.PROCESS_CONFIG:
            return '/process-configs';
        case ElementType.DYNAMIC_MAPPING:
            return '/dynamic-mappings';
        default:
            return undefined;
    }
};

export function duplicateElement(
    sourceElementUuid: UUID,
    parentDirectoryUuid: UUID | undefined,
    type: ElementType,
    specificType?: string
) {
    console.info(`Duplicating an element of type ${type} ...`);
    const queryParams = new URLSearchParams();
    if (parentDirectoryUuid) {
        queryParams.append('parentDirectoryUuid', parentDirectoryUuid);
    }
    if (specificType) {
        queryParams.append('type', specificType);
    }
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore${getDuplicateEndpoint(type)}/${sourceElementUuid}/duplicate?${queryParams.toString()}`;

    console.debug(url);

    return backendFetch(url, {
        method: 'post',
    });
}

export function downloadSpreadsheetConfig(configId: string) {
    console.info(`Downloading spreadsheet config with id: ${configId}`);
    const fetchUrl = `${PREFIX_SPREADSHEET_CONFIG_QUERIES}/v1/spreadsheet-configs/${configId}`;

    return backendFetch(fetchUrl, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    });
}

export function downloadSpreadsheetConfigCollection(collectionId: string) {
    console.info(`Downloading spreadsheet config collection with id: ${collectionId}`);
    const fetchUrl = `${PREFIX_SPREADSHEET_CONFIG_QUERIES}/v1/spreadsheet-config-collections/${collectionId}`;

    return backendFetch(fetchUrl, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    });
}

export function downloadWorkspace(workspaceId: string) {
    console.info(`Downloading workspace with id: ${workspaceId}`);
    const fetchUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/workspaces/${workspaceId}`;

    return backendFetch(fetchUrl, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    });
}

export function importWorkspace(
    workspace: unknown,
    name: string,
    description: string,
    parentDirectoryUuid: UUID
): Promise<UUID> {
    console.info('Importing workspace ...');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('name', name);
    urlSearchParams.append('description', description);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid);
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/workspaces?${urlSearchParams.toString()}`;

    return backendFetchJson(url, {
        method: 'post',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(workspace),
    });
}

export function downloadDiagramConfig(diagramConfigId: string) {
    console.info(`Downloading diagram config with id: ${diagramConfigId}`);
    const fetchUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/diagram-config/${diagramConfigId}`;

    return backendFetch(fetchUrl, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    });
}

export function createDiagramConfig(
    diagramConfig: unknown,
    name: string,
    description: string,
    parentDirectoryUuid: UUID
): Promise<UUID> {
    console.info('Creating diagram config ...');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('name', name);
    urlSearchParams.append('description', description);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid);
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/diagram-config?${urlSearchParams.toString()}`;

    return backendFetchJson(url, {
        method: 'post',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(diagramConfig),
    });
}

export function createSpreadsheetConfigCollectionFromConfigIds(
    name: string,
    description: string,
    directoryUuid: UUID,
    configUuidList: string[]
) {
    console.info(`Creating a spreadsheet config collection from models ids: ${configUuidList}`);
    const queryParams = new URLSearchParams();
    queryParams.append('name', name);
    queryParams.append('description', description);
    queryParams.append('parentDirectoryUuid', directoryUuid);
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/spreadsheet-config-collections/merge?${queryParams.toString()}`;
    console.debug(url);
    return backendFetch(url, {
        method: 'post',
        body: JSON.stringify(configUuidList),
        headers: { 'Content-Type': 'application/json' },
    });
}

export function replaceAllSpreadsheetConfigsInCollection(
    collectionId: string,
    name: string,
    description: string,
    configUuidList: string[]
) {
    console.info(`Replacing all spreadsheet configs in collection with id: ${collectionId}`);
    const queryParams = new URLSearchParams();
    queryParams.append('name', name);
    queryParams.append('description', description);
    const url = `${PREFIX_SPREADSHEET_CONFIG_QUERIES}/v1/spreadsheet-config-collections/${collectionId}/spreadsheet-configs/replace-all?${queryParams.toString()}`;
    console.debug(url);
    return backendFetch(url, {
        method: 'put',
        body: JSON.stringify(configUuidList),
        headers: { 'Content-Type': 'application/json' },
    });
}

export function getNameCandidate(directoryUuid: UUID, elementName: string, type: string) {
    const nameCandidateUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/directories/${directoryUuid}/${elementName}/newNameCandidate?type=${type}`;
    console.debug(nameCandidateUrl);
    return backendFetchText(nameCandidateUrl, {
        method: 'GET',
    });
}

export function rootDirectoryExists(directoryName: string) {
    const existsRootDirectoryUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/directories/root-directories?${new URLSearchParams(
        { directoryName }
    ).toString()}`;
    console.debug(existsRootDirectoryUrl);
    return backendFetch(existsRootDirectoryUrl, { method: 'head' }).then(
        (response) => response.status !== 204 // HTTP 204 : No-content
    );
}

export function createContingencyList(
    contingencyListType: string | null | undefined,
    contingencyListName: string,
    description: string,
    formContent: any,
    parentDirectoryUuid: UUID
) {
    console.info('Creating a new contingency list...');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('description', description);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid);

    const typeUriParam = getContingencyUriParamType(contingencyListType);

    const createContingencyListUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore${typeUriParam}/${encodeURIComponent(
        contingencyListName
    )}?${urlSearchParams.toString()}`;
    console.debug(createContingencyListUrl);

    return backendFetch(createContingencyListUrl, {
        method: 'post',
        body: JSON.stringify(formContent),
    });
}

export function createFilterBasedContingency(
    name: string,
    description: string,
    contingency: FilterBasedContingencyList,
    parentDirectoryUuid: UUID | undefined
) {
    console.info('Creating a new filter based contingency list...');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('description', description);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid ?? '');

    const createContingencyListUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore${CONTINGENCY_ENDPOINTS.FILTERS_CONTINGENCY_LISTS}/${encodeURIComponent(
        name
    )}?${urlSearchParams.toString()}`;
    console.debug(createContingencyListUrl);

    return backendFetch(createContingencyListUrl, {
        method: 'post',
        body: JSON.stringify(contingency),
    });
}

/**
 * Enriches a `FilterBasedContingencyList` with element names; returns other types as-is.
 */
function enrichContingencyList(contingencyList: FilterBasedContingencyList | PrepareContingencyListForBackend) {
    if (isFilterBasedContingencyList(contingencyList)) {
        const filterIds = new Set(contingencyList.filters?.map((filter: FilterAttributes) => filter.id));
        return filterIds.size > 0
            ? fetchElementNames(filterIds).then((elementNames: Record<string, string>) => {
                  return {
                      ...contingencyList,
                      filters: contingencyList.filters?.map((filter: FilterAttributes) => {
                          return {
                              ...filter,
                              name: elementNames[filter.id],
                          };
                      }),
                  };
              })
            : contingencyList;
    }
    return contingencyList;
}

/**
 * Retrieves `FilterBasedContingencyList` based on identifier.
 *
 * @param {('FILTERS')} type - Must be 'FILTERS'.
 * @param {string} id - The unique identifier associated with the contingency list.
 * @return {Promise<FilterBasedContingencyList>} A promise that resolves to the contingency list of type `FilterBasedContingencyList`.
 */
export function getContingencyList(type: 'FILTERS', id: string): Promise<FilterBasedContingencyList>;
/**
 * Retrieves `PrepareContingencyListForBackend` based on identifier.
 *
 * @param {'IDENTIFIERS'} type - Must be 'IDENTIFIERS'.
 * @param {string} id - The unique identifier associated with the contingency list.
 * @return {Promise<PrepareContingencyListForBackend>} A promise that resolves to the contingency list of type `PrepareContingencyListForBackend`.
 */
export function getContingencyList(type: 'IDENTIFIERS', id: string): Promise<PrepareContingencyListForBackend>;
export function getContingencyList(
    type: string,
    id: string
): Promise<FilterBasedContingencyList | PrepareContingencyListForBackend> {
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore${getContingencyUriParamType(type)}/${id}`;
    const contingencyListPromise = backendFetchJson(url, {
        method: 'get',
    });

    return contingencyListPromise.then((contingencyList) => enrichContingencyList(contingencyList));
}

export function getIdentifiablesFromFilters(
    studyUuid: UUID,
    filters: FiltersWithEquipmentTypes
): Promise<FilteredIdentifiables> {
    console.info('get identifiables resulting from application of filters list on study root network');

    return backendFetchJson(`${PREFIX_STUDY_QUERIES}/v1/studies/${studyUuid}/filters/elements`, {
        method: 'post',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(filters),
    });
}

/**
 * Get the basic data of the network modifications contained in a composite modification
 */
export function fetchCompositeModificationContent(id: string) {
    const url: string = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${id}/network-modifications`;

    return backendFetchJson(url, {
        method: 'get',
    });
}

export function fetchCompositeModification(modificationUuid: UUID): Promise<Response> {
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${encodeURIComponent(modificationUuid)}`;
    return backendFetch(url, { method: 'get' });
}

export function fetchNetworkModification(
    networkModificationUuid: UUID,
    compositeModificationUuid: UUID
): Promise<Response> {
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${encodeURIComponent(compositeModificationUuid)}/network-modifications/${encodeURIComponent(networkModificationUuid)}`;
    return backendFetch(url, { method: 'get' });
}

export function updateNetworkModification({
    networkModificationUuid,
    compositeModificationUuid,
    body,
}: {
    networkModificationUuid: UUID;
    compositeModificationUuid: UUID;
    body: string;
}) {
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${encodeURIComponent(compositeModificationUuid)}/network-modifications/${encodeURIComponent(networkModificationUuid)}`;
    return backendFetch(url, {
        method: 'put',
        headers: { 'Content-Type': 'application/json' },
        body,
    });
}

// for each root network tag, the number of studies using the composite modification with that tag
export function fetchRootNetworkTagsStudyCount(compositeModificationId: UUID): Promise<Record<string, number>> {
    return backendFetchJson(
        `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${compositeModificationId}/root-network-tags/study-count`,
        {
            method: 'get',
        }
    );
}

export function updateCompositeModificationActivation(
    compositeModificationId: UUID,
    childrenModificationUuids: UUID[],
    active: boolean
) {
    const urlSearchParams = new URLSearchParams({ active: String(active) });
    return backendFetch(
        `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${compositeModificationId}/network-modifications/activation?${urlSearchParams.toString()}`,
        {
            method: 'put',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(childrenModificationUuids),
        }
    );
}

export function updateCompositeModificationApplicability(
    compositeModificationId: UUID,
    childrenModificationUuids: UUID[],
    rootNetworkTag: string,
    applicable: boolean
) {
    const urlSearchParams = new URLSearchParams({ rootNetworkTag, applicable: String(applicable) });
    return backendFetch(
        `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${compositeModificationId}/network-modifications/root-network-applicability?${urlSearchParams.toString()}`,
        {
            method: 'put',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(childrenModificationUuids),
        }
    );
}

export function deleteCompositeModificationRootNetworkTags(compositeModificationId: UUID, rootNetworkTags: string[]) {
    const urlSearchParams = new URLSearchParams();
    rootNetworkTags.forEach((tag) => urlSearchParams.append('rootNetworkTags', tag));
    return backendFetch(
        `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${compositeModificationId}/root-network-tags?${urlSearchParams.toString()}`,
        { method: 'delete' }
    );
}

export function saveCompositeModification(id: string, moidificationUuids: UUID[], name: string, description?: string) {
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('name', name);
    urlSearchParams.append('description', description ?? '');

    const url: string = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/composite-modifications/${id}?${urlSearchParams.toString()}`;

    return backendFetch(url, {
        method: 'put',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(moidificationUuids),
    });
}

/**
 * Saves a Filter contingency list
 * @returns {Promise<Response>}
 */
export function saveFilterBasedContingencyList(
    id: string,
    name: string,
    description: string,
    contingencyList: FilterBasedContingencyList
) {
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('name', name);
    urlSearchParams.append('description', description ?? '');
    urlSearchParams.append('contingencyListType', ContingencyListType.FILTERS.id);

    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/contingency-lists/${id}?${urlSearchParams.toString()}`;

    return backendFetch(url, {
        method: 'put',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contingencyList),
    });
}

/**
 * Saves an explicit naming contingency list
 * @returns {Promise<Response>}
 */
export function saveExplicitNamingContingencyList(
    explicitNamingContingencyList: PrepareContingencyListForBackend,
    name: string,
    description: string
) {
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('name', name);
    urlSearchParams.append('description', description);
    urlSearchParams.append('contingencyListType', ContingencyListType.EXPLICIT_NAMING.id);
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/contingency-lists/${
        explicitNamingContingencyList.id
    }?${urlSearchParams.toString()}`;
    return backendFetch(url, {
        method: 'put',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(explicitNamingContingencyList),
    });
}

/**
 * Get filter by id
 * @returns {Promise<Response>}
 */
export function getFilterById(id: string) {
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/filters/${id}`;
    return backendFetchJson(url, { method: 'get' });
}

export function getCaseImportParameters(caseUuid: UUID) {
    console.info(`get import parameters for case '${caseUuid}' ...`);
    const getExportFormatsUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/cases/${caseUuid}/import-parameters`;
    console.debug(getExportFormatsUrl);
    return backendFetchJson(getExportFormatsUrl, {
        method: 'get',
    });
}

export function createCaseWithoutDirectoryElementCreation(selectedFile: Blob) {
    const createCaseUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/cases`;
    const formData = new FormData();
    formData.append('file', selectedFile);
    console.debug(createCaseUrl);

    return backendFetchJson(createCaseUrl, {
        method: 'post',
        body: formData,
    });
}

export const convertCase = (
    caseUuid: UUID,
    fileName: string,
    format: string,
    compression: string,
    formatParameters: unknown,
    abortController: AbortController
): Promise<UUID> =>
    backendFetchJson(
        `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/cases/${caseUuid}/convert/${format}?compression=${compression}&fileName=${fileName}`,
        {
            method: 'post',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formatParameters),
            signal: abortController.signal,
        }
    );

export const fetchExportNetworkFile = (exportUuid: UUID) =>
    backendFetch(`${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/download-file/${exportUuid}`, {
        method: 'get',
        headers: { 'Content-Type': 'application/json' },
    });

export const downloadCase = (caseUuid: string) =>
    backendFetch(`${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/cases/${caseUuid}`, {
        method: 'get',
        headers: { 'Content-Type': 'application/json' },
    });

export function getServersInfos() {
    console.info('get backend servers informations');
    return backendFetchJson(`${PREFIX_STUDY_QUERIES}/v1/servers/about?view=explore`, {
        method: 'get',
    }).catch((reason) => {
        console.error(`Error while fetching the servers infos : ${reason}`);
        return reason;
    });
}

export const getExportFormats = () => {
    console.info('get export formats');
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/export/formats`;
    console.debug(url);
    return backendFetchJson(url, {
        method: 'get',
    });
};

export function searchElementsInfos(searchTerm: string, currentDirectoryUuid: UUID | undefined) {
    console.info("Fetching elements infos matching with '%s' term ... ", searchTerm);
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('userInput', searchTerm);
    if (currentDirectoryUuid) {
        urlSearchParams.append('directoryUuid', currentDirectoryUuid);
    }
    return backendFetchJson(
        `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/directories/elements/indexation-infos?${urlSearchParams.toString()}`,
        {
            method: 'get',
        }
    );
}

export const getBaseName = (caseName: string) => {
    const caseNameUrl = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/cases/caseBaseName?caseName=${encodeURIComponent(caseName)}`;
    console.info('Get base name for case', caseName);
    return backendFetchText(caseNameUrl, {
        method: 'GET',
    });
};

export function fetchDirectoryPermissions(directoryUuid: UUID): Promise<PermissionDTO[]> {
    console.info(`Fetching permissions for directory ${directoryUuid}`);
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/directories/${directoryUuid}/permissions`;
    return backendFetchJson(url, {
        method: 'get',
    }) as Promise<PermissionDTO[]>;
}

export function updateDirectoryPermissions(directoryUuid: UUID, permissions: PermissionDTO[]): Promise<Response> {
    console.info(`Updating permissions for directory ${directoryUuid}`);
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/directories/${directoryUuid}/permissions`;
    return backendFetch(url, {
        method: 'put',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(permissions),
    });
}

export function fetchGroups(): Promise<GroupDTO[]> {
    console.info('Fetching groups from user-admin server');
    const url = `${PREFIX_USER_ADMIN_SERVER_QUERIES}/v1/groups`;
    return backendFetchJson(url, {
        method: 'get',
    }) as Promise<GroupDTO[]>;
}

// Function to check if user has MANAGE permission on directory
export function hasManagePermission(directoryUuid: UUID): Promise<boolean> {
    return hasElementPermission(directoryUuid, PermissionType.MANAGE);
}

export function fetchProcessConfig(processConfigUuid: UUID) {
    console.info('Fetching process config from explore server');
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/process-configs/${processConfigUuid}`;
    return backendFetchJson(url, {
        method: 'get',
    });
}

export function updateProcessConfig<TProcessType extends ProcessType>(
    processConfigUuid: UUID,
    name: string,
    description: string,
    processConfig: ProcessConfigBackend<TProcessType>
) {
    console.info('Updating process config on explore server');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('description', description);
    urlSearchParams.append('name', name);

    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/process-configs/${processConfigUuid}?${urlSearchParams.toString()}`;

    return backendFetch(url, {
        method: 'put',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(processConfig),
    });
}

export function exportStudy(studyUuid: UUID, studyName: string) {
    console.info('Exporting study %s', studyUuid);
    const url = `${PREFIX_STUDY_QUERIES}/v1/studies/${encodeURIComponent(studyUuid)}/export/${encodeURIComponent(studyName)}`;
    return backendFetch(url, {
        method: 'get',
    });
}

export function importStudy(studyName: string, description: string, archiveFile: File, parentDirectoryUuid: UUID) {
    console.info('Importing study ...');
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('studyName', studyName);
    urlSearchParams.append('description', description);
    urlSearchParams.append('parentDirectoryUuid', parentDirectoryUuid);

    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/studies/import?${urlSearchParams.toString()}`;
    const formData = new FormData();
    formData.append('archiveFile', archiveFile);
    return backendFetch(url, {
        method: 'post',
        body: formData,
    });
}

export function unloadStudy(studyUuid: UUID) {
    console.info('Unloading study %s', studyUuid);
    const url = `${PREFIX_EXPLORE_SERVER_QUERIES}/v1/explore/studies/${encodeURIComponent(studyUuid)}/unload`;
    return backendFetch(url, {
        method: 'post',
    });
}
