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
import { sortByElementName } from '../utils/element-utils';

const isListedIn = (uploadingElement: UploadingElement, elements: ElementAttributes[]) =>
    elements.some((e) => e.elementName === uploadingElement.elementName && e.type === uploadingElement.type);

/**
 * Elements (non-directories) of the selected directory, with the elements still uploading into it.
 */
const useCurrentChildren = () => {
    const dispatch = useDispatch();
    const selectedDirectory = useSelectedDirectory();
    const {
        currentData: directoryElements,
        fulfilledTimeStamp,
        isError,
    } = useGetDirectoryElementsQuery(selectedDirectory?.elementUuid ?? skipToken);
    const uploadingElements = useSelector((state: AppState) => state.uploadingElements);

    const elements = useMemo(
        () => directoryElements?.filter((e) => e.type !== ElementType.DIRECTORY),
        [directoryElements]
    );

    const uploadingElementsInDirectory = useMemo(
        () => Object.values(uploadingElements).filter((e) => e.directory === selectedDirectory?.elementUuid),
        [uploadingElements, selectedDirectory?.elementUuid]
    );

    // an upload succeeded once its element is listed: it is no longer an uploading element
    useEffect(() => {
        const uploadedElements = uploadingElementsInDirectory.filter(
            (uploadingElement) => elements && isListedIn(uploadingElement, elements)
        );
        if (uploadedElements.length > 0) {
            const stillUploadingElements = { ...uploadingElements };
            uploadedElements.forEach((uploadedElement) => delete stillUploadingElements[uploadedElement.id]);
            dispatch(setUploadingElements(stillUploadingElements));
        }
    }, [dispatch, elements, uploadingElements, uploadingElementsInDirectory]);

    const currentChildren = useMemo(() => {
        if (!elements) {
            return undefined;
        }
        const unlistedUploadingElements = uploadingElementsInDirectory.filter(
            (uploadingElement) => !isListedIn(uploadingElement, elements)
        );
        if (unlistedUploadingElements.length === 0) {
            return elements;
        }
        return sortByElementName([...elements, ...(unlistedUploadingElements as unknown as ElementAttributes[])]);
    }, [elements, uploadingElementsInDirectory]);

    return {
        directoryUuid: selectedDirectory?.elementUuid,
        elements,
        elementsFetchedAt: directoryElements ? fulfilledTimeStamp : undefined,
        currentChildren,
        isContentPending: !!selectedDirectory && !directoryElements && !isError,
    };
};

type ElementsMetadata = Record<UUID, ElementAttributes>;

const NO_ELEMENTS_METADATA: ElementsMetadata = {};

export const useDirectoryContent = () => {
    const { directoryUuid, elements, elementsFetchedAt, currentChildren, isContentPending } = useCurrentChildren();
    // `data`: the previous metadata is kept while refreshing (rows are matched by element).
    const { data: childrenMetadata = NO_ELEMENTS_METADATA, isError: isMetadataError } = useGetElementsMetadataQuery(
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
