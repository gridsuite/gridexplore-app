/*
 * Copyright © 2024, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { MuiStyles } from '@gridsuite/commons-ui';

export const styles = {
    treeItemRoot: (theme) => ({
        // applied from onContextMenu
        '&.focused > .MuiTreeItem-content': {
            borderRadius: theme.spacing(0.5),
            backgroundColor: `${theme.aggrid.highlightColor}!important`,
        },
    }),
    treeItemContent: (theme) => ({
        '&[data-selected]': {
            backgroundColor: `${theme.aggrid.highlightColor}!important`,
        },
        '&[data-focused]': {
            backgroundColor: 'inherit', // to remove the focus color when we click out the context menu
        },
    }),
    treeItemIconContainer: {
        width: '18px',
    },
    treeItemLabelRoot: (theme) => ({
        position: 'relative',
        display: 'flex',
        padding: theme.spacing(0.5, 0),
    }),
    treeItemLabelText: {
        flexGrow: 1,
    },
    treeItemAddIcon: {
        padding: 0,
    },
    icon: (theme) => ({
        marginRight: theme.spacing(1),
    }),
} as const satisfies MuiStyles;
