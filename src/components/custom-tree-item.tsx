/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { forwardRef, MouseEventHandler, Ref, useCallback, useEffect, useMemo, useState } from 'react';
import type { UUID } from 'node:crypto';
import { PopoverReference } from '@mui/material';
import { TreeItem, TreeItemSlotProps } from '@mui/x-tree-view';
import { ElementAttributes, ElementType, useStateBoolean } from '@gridsuite/commons-ui';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { AppState } from '../redux/types';
import { styles } from './treeview-utils';
import CustomTreeItemLabel from './custom-tree-item-label';
import { useGetDirectoryElementsQuery } from '../redux/explore-api';

export type CustomTreeItemProps = {
    node: ElementAttributes;
    expanded: UUID[];
    onExpand: (itemId: UUID) => void;
    onSelect: (node: ElementAttributes) => void;
    onContextMenu: (event: any, node: ElementAttributes, anchorReference: PopoverReference) => void;
};

const CustomTreeItem = forwardRef(function CustomTreeItemInner(props: CustomTreeItemProps, ref: Ref<HTMLLIElement>) {
    const { node, expanded, onExpand, onSelect, onContextMenu } = props;
    const activeDirectory = useSelector((state: AppState) => state.activeDirectory);

    // Only an expanded node's query is active: it's the only one fetched, and refetched on notification.
    const isExpanded = expanded.includes(node.elementUuid);
    const { currentData: content } = useGetDirectoryElementsQuery(isExpanded ? node.elementUuid : skipToken);
    const subdirectories = useMemo(() => content?.filter((e) => e.type === ElementType.DIRECTORY), [content]);

    const isMenuOpen = activeDirectory === node.elementUuid;
    const { value: hover, setTrue: enableHover, setFalse: disableHover, setValue: setHover } = useStateBoolean(false);
    const [isLinkCopied, setIsLinkCopied] = useState<boolean>(false);
    // fresher than the count from the parent's listing when this node's content is displayed
    const hasSubdirectories = subdirectories ? subdirectories.length > 0 : node.subdirectoriesCount > 0;

    const handleExpansionClick = useCallback<MouseEventHandler>(
        (event) => {
            event.stopPropagation();
            onExpand(node.elementUuid);
        },
        [node.elementUuid, onExpand]
    );

    const handleSelectionClick = useCallback<MouseEventHandler>(
        (event) => {
            event.stopPropagation();
            onSelect(node);
        },
        [node, onSelect]
    );

    const handleAddIconClick = useCallback<MouseEventHandler>(
        (event) => {
            event.stopPropagation();
            onContextMenu(event, node, 'anchorEl');
        },
        [node, onContextMenu]
    );

    const handleCopyLinkIconClick = useCallback<MouseEventHandler>(
        (event) => {
            event.stopPropagation();
            if (!node.elementUuid) return;
            const url = new URL(`elements/${node.elementUuid}`, document.baseURI);
            navigator.clipboard.writeText(url.toString()).then();
            setIsLinkCopied(true);
            setTimeout(() => setIsLinkCopied(false), 2000);
        },
        [node.elementUuid]
    );

    // We don't get a onMouseLeave event when using or leaving the contextual menu by
    // clicking outside the concerned div, so we must update the hover state manually.
    useEffect(() => {
        if (!isMenuOpen) {
            setHover(false);
        }
    }, [isMenuOpen, setHover]);

    return (
        <TreeItem
            ref={ref}
            id={node.elementUuid}
            itemId={node.elementUuid}
            onContextMenu={(e) => onContextMenu(e, node, 'anchorPosition')}
            onClick={handleSelectionClick}
            // MUI slot doesn't work for this one, maybe some extra work to do.
            label={
                <CustomTreeItemLabel
                    node={node}
                    hover={hover}
                    isMenuOpen={isMenuOpen}
                    isLinkCopied={isLinkCopied}
                    onAddIconClick={handleAddIconClick}
                    onCopyLinkIconClick={handleCopyLinkIconClick}
                />
            }
            slotProps={
                {
                    content: {
                        /* It's not a good idea to rely on the hover state provided by those mouse events
                           because those events could be skipped with the web-browser's html optimization.
                           Therefore, we choose to use this simple way because the
                           contextual menu opened by the AddIcon Button is shared for all the app.
                           Using the :hover CSS pseudo class and the isMenuOpen prop to determine the style can be done but
                           causes issues when the menu is opened from another event in the app.
                        */
                        onMouseEnter: enableHover,
                        onMouseLeave: disableHover,
                        sx: styles?.treeItemContent,
                    },
                    iconContainer: {
                        onClick: handleExpansionClick,
                        sx: styles?.treeItemIconContainer,
                    },
                } as TreeItemSlotProps
            }
            sx={styles?.treeItemRoot}
        >
            {isExpanded &&
                subdirectories?.map((childNode) => (
                    // @ts-ignore : TS issue with the ref
                    <CustomTreeItem {...props} key={childNode.elementUuid} node={childNode} />
                ))}
            {/* Placeholder to simulate children so MUI TreeItem displays the expand icon before data is loaded */}
            {!(isExpanded && subdirectories?.length) && hasSubdirectories && (
                <span key="placeholder" style={{ display: 'none' }} />
            )}
        </TreeItem>
    );
});

export default CustomTreeItem;
