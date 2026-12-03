/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router';
import {
    type ElementAttributes,
    ElementType,
    type MuiStyles,
    snackWithFallback,
    useSnackMessage,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { Box, type BoxProps, type PopoverOrigin, type PopoverPosition, type PopoverReference } from '@mui/material';
import { setActiveDirectory, setSearchedElement } from '../redux/actions';
import DirectoryTreeView from './directory-tree-view';
import * as constants from '../utils/UIconstants';
import DirectoryTreeContextualMenu from './menus/directory-tree-contextual-menu';
import { ElementAttributesES } from '../redux/types';
import { useExportNotification } from '../hooks/use-export-notification';
import { useDirectoryNotifications } from '../hooks/use-directory-notifications';
import { useGetRootDirectoriesQuery } from '../redux/explore-api';
import { useUrlElementPath, useUrlElementUuid } from '../hooks/use-selected-directory';

const initialMousePosition = {
    mouseX: null,
    mouseY: null,
};

const anchorOrigin: PopoverOrigin = {
    vertical: 'top',
    horizontal: 'right',
};

const styles = {
    treeBox: {
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        flexGrow: 1,
    },
} as const satisfies MuiStyles;

export default function TreeViewsContainer() {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { snackError } = useSnackMessage();

    const [openDialog, setOpenDialog] = useState(constants.DialogsId.NONE);
    const [DOMFocusedDirectory, setDOMFocusedDirectory] = useState<ParentNode | null>(null);

    /** Contextual Menus */
    const [openDirectoryMenu, setOpenDirectoryMenu] = useState(false);
    const [menuDirectory, setMenuDirectory] = useState<ElementAttributes | null>(null);

    const { currentData: rootDirectories, error: rootDirectoriesError } = useGetRootDirectoriesQuery();
    const urlElementUuid = useUrlElementUuid();
    const { data: urlElementPath, error: urlElementPathError } = useUrlElementPath();

    useDirectoryNotifications();
    useExportNotification();

    const handleOpenDirectoryMenu = useCallback(
        (event: ReactMouseEvent<HTMLDivElement | HTMLButtonElement, MouseEvent>) => {
            setOpenDirectoryMenu(true);
            event.stopPropagation();
        },
        []
    );
    const handleCloseDirectoryMenu = useCallback(() => {
        setOpenDirectoryMenu(false);
        setMenuDirectory(null);
        dispatch(setActiveDirectory(undefined));
        // so it removes the style that we added ourselves
        if (DOMFocusedDirectory !== null) {
            (DOMFocusedDirectory as HTMLElement).classList.remove('focused');
            setDOMFocusedDirectory(null);
        }
    }, [DOMFocusedDirectory, dispatch]);

    /* Menu states */
    const [mousePosition, setMousePosition] = useState<{
        mouseX: number | null;
        mouseY: number | null;
    }>(initialMousePosition);
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [anchorReference, setAnchorReference] = useState<PopoverReference>('anchorPosition');
    const anchorPosition = useMemo<PopoverPosition | undefined>(
        () =>
            mousePosition.mouseY !== null && mousePosition.mouseX !== null
                ? {
                      top: mousePosition.mouseY,
                      left: mousePosition.mouseX,
                  }
                : undefined,
        [mousePosition.mouseX, mousePosition.mouseY]
    );

    /* User interactions */
    const onContextMenu = useCallback(
        (
            event: ReactMouseEvent<HTMLDivElement | HTMLButtonElement, MouseEvent>,
            node: ElementAttributes | undefined,
            anchorReference2: PopoverReference
        ) => {
            // to keep the focused style (that is normally lost when opening a contextual menu)
            event.currentTarget.classList.add('focused');
            setDOMFocusedDirectory(event.currentTarget);

            setMenuDirectory(node ?? null);
            dispatch(setActiveDirectory(node?.elementUuid));
            setAnchorReference(anchorReference2);
            setAnchorEl(event.currentTarget);
            setMousePosition({
                mouseX: event.clientX + constants.HORIZONTAL_SHIFT,
                mouseY: event.clientY + constants.VERTICAL_SHIFT,
            });
            handleOpenDirectoryMenu(event);
        },
        [dispatch, handleOpenDirectoryMenu]
    );
    const handleOnContextMenuBox = useCallback<NonNullable<BoxProps['onContextMenu']>>(
        (e) => onContextMenu(e, undefined, 'anchorPosition'),
        [onContextMenu]
    );

    const handleOnMouseDown = useCallback<NonNullable<BoxProps['onMouseDown']>>(
        (e) => {
            if (e.button === constants.MOUSE_EVENT_RIGHT_BUTTON && openDialog === constants.DialogsId.NONE) {
                handleCloseDirectoryMenu();
            }
        },
        [handleCloseDirectoryMenu, openDialog]
    );

    useEffect(() => {
        if (rootDirectoriesError) {
            console.warn(`Could not fetch roots ${rootDirectoriesError.message}`);
        }
    }, [rootDirectoriesError]);

    useEffect(() => {
        if (urlElementPathError) {
            // unknown element, or deleted (possibly by someone else)
            snackWithFallback(snackError, urlElementPathError, { headerId: 'pathRetrievingError' });
            navigate('/', { replace: true });
        }
    }, [urlElementPathError, snackError, navigate]);

    // Deep-link / search result pointing at an element (not a directory): highlight it in its directory.
    const highlightedUuidRef = useRef<UUID | undefined>(undefined);
    useEffect(() => {
        const lastElement = urlElementPath?.at(-1);
        if (!urlElementPath || !lastElement || lastElement.elementUuid !== urlElementUuid) {
            return;
        }
        if (lastElement.type === ElementType.DIRECTORY || highlightedUuidRef.current === urlElementUuid) {
            return;
        }
        highlightedUuidRef.current = urlElementUuid;
        const elementToHighlight: ElementAttributesES = {
            id: lastElement.elementUuid,
            name: lastElement.elementName,
            parentId: lastElement.parentUuid as UUID,
            type: lastElement.type,
            owner: lastElement.owner,
            subdirectoriesCount: lastElement.subdirectoriesCount,
            lastModificationDate: lastElement.lastModificationDate,
            pathName: urlElementPath.map((p) => p.elementName),
            pathUuid: urlElementPath.map((p) => p.elementUuid),
        };
        dispatch(setSearchedElement(elementToHighlight));
    }, [urlElementPath, urlElementUuid, dispatch]);

    // Scroll the selected directory into view.
    const selectedDirectoryUuid = urlElementPath?.findLast((e) => e.type === ElementType.DIRECTORY)?.elementUuid;
    useEffect(() => {
        if (!selectedDirectoryUuid) {
            return undefined;
        }
        // Even if the directoryHtmlElement below exists, there are still new renders that will break the scroll on nested directories.
        // Using a delay with timeout is not clean but is the only short and working solution we found.
        const timeout = setTimeout(() => {
            document.getElementById(selectedDirectoryUuid)?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
                inline: 'nearest',
            });
        }, 700);
        return () => clearTimeout(timeout);
    }, [selectedDirectoryUuid]);

    return (
        <>
            <Box style={styles.treeBox} onContextMenu={handleOnContextMenuBox}>
                {rootDirectories?.map((rootDirectory) => (
                    <DirectoryTreeView
                        key={rootDirectory.elementUuid}
                        root={rootDirectory}
                        onContextMenu={onContextMenu}
                    />
                ))}
            </Box>
            <Box onMouseDown={handleOnMouseDown}>
                <DirectoryTreeContextualMenu
                    directory={menuDirectory}
                    open={openDirectoryMenu}
                    openDialog={openDialog}
                    setOpenDialog={setOpenDialog}
                    // TODO why doing a lambda loosing the 2nd parameter here?
                    onClose={handleCloseDirectoryMenu}
                    anchorReference={anchorReference}
                    anchorPosition={anchorPosition}
                    anchorEl={anchorEl}
                    anchorOrigin={anchorOrigin}
                    restrictMenuItems={false}
                />
            </Box>
        </>
    );
}
