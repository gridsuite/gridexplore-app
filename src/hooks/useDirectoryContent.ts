/**
 * Copyright (c) 2024, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useMemo } from 'react';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { ElementAttributes, ElementType } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { AppState, UploadingElement } from '../redux/types';
import { setUploadingElements } from '../redux/actions';
import { useGetDirectoryElementsQuery, useGetElementsMetadataQuery } from '../redux/explore-api';
import { useSelectedDirectory } from './use-selected-directory';

const isUploadedIn = (uploading: UploadingElement, elements: ElementAttributes[]) =>
    elements.some((e) => e.elementName === uploading.elementName && e.type === uploading.type);

/**
 * Elements (non-directories) of the selected directory, with the ghosts of elements still uploading into it.
 */
const useCurrentChildren = () => {
    const dispatch = useDispatch();
    const selectedDirectory = useSelectedDirectory();
    // `currentData` (not `data`): `data` would be the previous directory's while switching
    const {
        currentData: content,
        fulfilledTimeStamp,
        isError,
    } = useGetDirectoryElementsQuery(selectedDirectory?.elementUuid ?? skipToken);
    const uploadingElements = useSelector((state: AppState) => state.uploadingElements);

    const elements = useMemo(() => content?.filter((e) => e.type !== ElementType.DIRECTORY), [content]);

    const uploadingInDirectory = useMemo(
        () => Object.values(uploadingElements).filter((e) => e.directory === selectedDirectory?.elementUuid),
        [uploadingElements, selectedDirectory?.elementUuid]
    );

    // the upload succeeded once the element is listed: its ghost is no longer needed
    useEffect(() => {
        const uploaded = uploadingInDirectory.filter((u) => elements && isUploadedIn(u, elements));
        if (uploaded.length > 0) {
            const remaining = { ...uploadingElements };
            uploaded.forEach((u) => delete remaining[u.id]);
            dispatch(setUploadingElements(remaining));
        }
    }, [dispatch, elements, uploadingElements, uploadingInDirectory]);

    const rows = useMemo(() => {
        if (!elements) {
            return undefined;
        }
        const ghosts = uploadingInDirectory.filter((u) => !isUploadedIn(u, elements));
        if (ghosts.length === 0) {
            return elements;
        }
        return [...elements, ...(ghosts as unknown as ElementAttributes[])].sort((a, b) =>
            a.elementName.localeCompare(b.elementName)
        );
    }, [elements, uploadingInDirectory]);

    return {
        directoryUuid: selectedDirectory?.elementUuid,
        elements,
        elementsFetchedAt: content ? fulfilledTimeStamp : undefined,
        rows,
        isContentPending: !!selectedDirectory && !content && !isError,
    };
};

type Metadata = Record<UUID, ElementAttributes>;

const NO_METADATA: Metadata = {};

export const useDirectoryContent = () => {
    const {
        directoryUuid,
        elements,
        elementsFetchedAt,
        rows: currentChildren,
        isContentPending,
    } = useCurrentChildren();
    // Cached alongside the directory content: browsing back to a visited directory doesn't refetch it.
    // `data` (not `currentData`): the last metadata, kept while it is refreshed. Labels are looked up by element:
    // another directory's metadata matches no row.
    const { data: childrenMetadata = NO_METADATA, isError: isMetadataError } = useGetElementsMetadataQuery(
        directoryUuid && elementsFetchedAt && elements?.length
            ? { directoryUuid, elementsFetchedAt, elements }
            : skipToken
    );

    // TODO remove this when currentChildren and metadata are fetched at once
    const currentChildrenWithOwnerNames = useMemo(() => {
        if (!currentChildren) {
            return currentChildren;
        }
        return currentChildren.map((x) => ({
            ...x,
            ownerLabel: childrenMetadata?.[x.elementUuid]?.ownerLabel,
            lastModifiedByLabel: childrenMetadata?.[x.elementUuid]?.lastModifiedByLabel,
        }));
    }, [currentChildren, childrenMetadata]);

    // waiting for the metadata of a newly browsed directory (an empty one has none to wait for)
    const isMetadataPending =
        !!elements?.length && !isMetadataError && !elements.some((e) => childrenMetadata[e.elementUuid]);
    const isLoading = isContentPending || isMetadataPending;

    return [currentChildrenWithOwnerNames, childrenMetadata, isLoading] as const;
};
