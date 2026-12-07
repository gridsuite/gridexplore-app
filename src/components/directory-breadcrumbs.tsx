/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Box, Breadcrumbs, emphasize, Link, Tooltip, Typography } from '@mui/material';
import { FolderOpen as FolderOpenIcon } from '@mui/icons-material';
import { type ElementAttributes, mergeSx, type MuiStyles } from '@gridsuite/commons-ui';
import { MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import { useDispatch } from 'react-redux';
import { useCurrentPath, useSelectedDirectory } from '../hooks/use-selected-directory';
import { prefillElementPath } from '../redux/explore-api';
import type { AppDispatch } from '../redux/store';

const styles = {
    link: (theme) => ({
        display: 'inline-grid',
        alignItems: 'center',
        textAlign: 'center',
        color: theme.link.color,

        backgroundColor: theme.row.primary as string,
        padding: theme.spacing(0.5, 2, 0.5),
        borderRadius: theme.spacing(2),

        '&:hover, &:focus': {
            backgroundColor: theme.row.hover as string,
            textDecoration: 'none',
        },
        '&:active': {
            backgroundColor: emphasize(theme.row.hover as string, 0.15),
        },
    }),
    directory: (theme) => ({
        display: 'inline-grid',
        alignItems: 'center',
        textAlign: 'center',

        backgroundColor: theme.row.hover as string,
        padding: theme.spacing(0.5, 2, 0.5),
        borderRadius: theme.spacing(2),

        cursor: 'initial',
    }),
    selectedLabel: {
        fontWeight: 'bold',
    },
    icon: (theme) => ({
        marginRight: theme.spacing(1),
        width: theme.spacing(2.25),
        height: theme.spacing(2.25),
        position: 'relative',
        top: theme.spacing(0.5),
    }),
    breadcrumbs: (theme) => ({
        padding: theme.spacing(0.5, 0, 0.5),
        marginLeft: theme.spacing(1),
    }),
    limitTextSize: {
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
    },
} as const satisfies MuiStyles;

export default function DirectoryBreadcrumbs() {
    const navigate = useNavigate();
    const dispatch = useDispatch<AppDispatch>();

    const selectedDirectory = useSelectedDirectory();
    const currentPath = useCurrentPath();

    /* Handle User interactions */
    const handleSelect = (event: MouseEvent<HTMLElement>, dir: ElementAttributes | null) => {
        event.preventDefault();
        if (dir !== null) {
            dispatch(prefillElementPath(dir.elementUuid));
        }
        // The URL is the single source of truth (selection/content handled in TreeViewsContainer).
        navigate(dir !== null ? `/elements/${dir.elementUuid}` : '/');
    };

    /* Handle Rendering */
    const renderBreadCrumbsLinks = () => {
        if (selectedDirectory !== null && currentPath !== null && currentPath.length > 1) {
            return currentPath.slice(0, currentPath.length - 1).map((dir, index) => (
                <Link
                    sx={styles.link}
                    key={dir.elementUuid}
                    href="/"
                    onClick={(event: MouseEvent<HTMLElement>) => handleSelect(event, dir)}
                    onDragStart={(event: MouseEvent<HTMLElement>) => {
                        event.preventDefault();
                    }}
                    underline="hover"
                >
                    <Tooltip title={dir.elementName}>
                        <Box sx={styles.limitTextSize}>
                            {index === 0 ? <FolderOpenIcon sx={styles.icon} /> : null}
                            {dir.elementName}
                        </Box>
                    </Tooltip>
                </Link>
            ));
        }
        return undefined;
    };

    const renderBreadCrumbsTypography = () => {
        if (selectedDirectory !== null && currentPath !== null && currentPath.length > 0) {
            return (
                <Tooltip title={currentPath[currentPath.length - 1].elementName}>
                    <Box sx={styles.directory}>
                        <Typography sx={mergeSx(styles.selectedLabel, styles.limitTextSize)} color="textPrimary">
                            {currentPath.length === 1 && <FolderOpenIcon sx={styles.icon} />}
                            {currentPath[currentPath.length - 1].elementName}
                        </Typography>
                    </Box>
                </Tooltip>
            );
        }
        return undefined;
    };

    return selectedDirectory !== null && currentPath !== null && currentPath.length > 0 ? (
        <Breadcrumbs aria-label="breadcrumb" sx={styles.breadcrumbs}>
            {renderBreadCrumbsLinks()}
            {renderBreadCrumbsTypography()}
        </Breadcrumbs>
    ) : undefined;
}
