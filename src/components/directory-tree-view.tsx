/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { MouseEvent as ReactMouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import { type PopoverReference } from '@mui/material';
import { SimpleTreeView, SimpleTreeViewSlotProps } from '@mui/x-tree-view';
import { type ElementAttributes } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { useNavigate } from 'react-router';
import { useDispatch } from 'react-redux';
import { styles } from './treeview-utils';
import CustomTreeItem from './custom-tree-item';
import { useCurrentPath, useUrlElementUuid } from '../hooks/use-selected-directory';
import { prefillElementPath } from '../redux/explore-api';
import type { AppDispatch } from '../redux/store';

export interface DirectoryTreeViewProps {
    root: ElementAttributes;
    onContextMenu: (
        event: ReactMouseEvent<HTMLDivElement | HTMLButtonElement, MouseEvent>,
        node: ElementAttributes,
        anchorReference: PopoverReference
    ) => void;
}

export default function DirectoryTreeView({ root, onContextMenu }: Readonly<DirectoryTreeViewProps>) {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();
    const urlElementUuid = useUrlElementUuid();
    const currentPath = useCurrentPath();
    const [expanded, setExpanded] = useState<UUID[]>([]);

    const expandedRef = useRef<UUID[]>([]);
    expandedRef.current = expanded;

    const ensureInOutExpansion = useCallback(
        (inIds: any[], outIds: any[] = []) => {
            const prevAsSet = new Set(expandedRef.current);
            // if on both side : no-op
            const inIdsSet = new Set(inIds.filter((id) => !outIds.includes(id) && !prevAsSet.has(id)));
            const outIdsSet = new Set(outIds.filter((id) => !inIds.includes(id) && prevAsSet.has(id)));

            if (inIdsSet.size > 0 || outIdsSet.size > 0) {
                const purged = [...prevAsSet].filter((id) => !outIdsSet.has(id));
                const grown = purged.concat(...inIdsSet);
                setExpanded(grown);
            }
        },
        [expandedRef]
    );

    const toggleDirectories = useCallback(
        (ids: UUID[]) => {
            const ins: UUID[] = [];
            const outs: UUID[] = [];
            ids.forEach((id) => {
                if (!expandedRef.current.includes(id)) {
                    ins.push(id);
                } else {
                    outs.push(id);
                }
            });
            ensureInOutExpansion(ins, outs);
        },
        [expandedRef, ensureInOutExpansion]
    );

    /* User interaction */
    const handleLabelClick = useCallback(
        (node: ElementAttributes) => {
            if (urlElementUuid !== node.elementUuid) {
                dispatch(prefillElementPath(node));
                void navigate(`/elements/${node.elementUuid}`);
            }
            if (!expandedRef.current.includes(node.elementUuid)) {
                // update fold status of item
                toggleDirectories([node.elementUuid]);
            }
        },
        [dispatch, navigate, urlElementUuid, toggleDirectories]
    );

    const handleIconClick = useCallback((nodeId: UUID) => toggleDirectories([nodeId]), [toggleDirectories]);

    useEffect(() => {
        if (currentPath.length === 0) {
            return;
        }
        if (currentPath[0].elementUuid !== root.elementUuid) {
            return;
        }
        ensureInOutExpansion(currentPath.map((n) => n.elementUuid));
    }, [currentPath, ensureInOutExpansion, root.elementUuid]);

    return (
        <SimpleTreeView
            expandedItems={expanded}
            selectedItems={currentPath.at(-1)?.elementUuid ?? null}
            slotProps={
                {
                    collapseIcon: { sx: styles.icon },
                    expandIcon: { sx: styles.icon },
                } as SimpleTreeViewSlotProps
            }
        >
            <CustomTreeItem
                node={root}
                expanded={expanded}
                onExpand={handleIconClick}
                onSelect={handleLabelClick}
                onContextMenu={onContextMenu}
            />
        </SimpleTreeView>
    );
}
