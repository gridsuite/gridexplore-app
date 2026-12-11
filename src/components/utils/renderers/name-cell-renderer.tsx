/**
 * Copyright (c) 2024, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { UUID } from 'node:crypto';
import { FormattedMessage, IntlShape, useIntl } from 'react-intl';
import { Box, CircularProgress, Tooltip } from '@mui/material';
import { Lock as LockIcon } from '@mui/icons-material';
import {
    type ElementAttributes,
    getFileIcon,
    mergeSx,
    type MuiStyles,
    OverflowableText,
    ElementStatus,
} from '@gridsuite/commons-ui';
import type { DirectoryContentGridContext } from '../directory-content-utils';

const isCreating = (data: ElementAttributes) => data.status === ElementStatus.CREATING;

const isDeleting = (data: ElementAttributes) => data.status === ElementStatus.DELETING;

const isUnloading = (data: ElementAttributes) => data.status === ElementStatus.UNLOADING;

function isPending(data: ElementAttributes) {
    return isCreating(data) || isDeleting(data) || isUnloading(data);
}

function getDisplayedElementName(
    data: ElementAttributes,
    childrenMetadata: Record<UUID, ElementAttributes>,
    intl: IntlShape
) {
    const { elementName, uploading, elementUuid } = data;
    const { formatMessage } = intl;
    if (uploading) {
        return `${elementName}\n${formatMessage({ id: 'uploading' })}`;
    }
    if (isDeleting(data)) {
        return `${elementName}\n${formatMessage({ id: 'deletionInProgress' })}`;
    }
    if (isCreating(data)) {
        return `${elementName}\n${formatMessage({ id: 'creationInProgress' })}`;
    }
    if (isUnloading(data)) {
        return `${elementName}\n${formatMessage({ id: 'unloadingInProgress' })}`;
    }
    return childrenMetadata[elementUuid]?.elementName ?? elementName;
}

const styles = {
    tableCell: {
        fontSize: '1rem',
        display: 'flex',
        alignItems: 'center',
    },
    icon: (theme) => ({
        marginRight: theme.spacing(1),
        width: '18px',
        minWidth: '18px',
        height: '18px',
        minHeight: '18px',
    }),
    right: {
        marginLeft: 'auto',
    },
    tooltip: {
        maxWidth: '1000px',
    },
    waitingName: {
        display: 'inline-block',
        whiteSpace: 'pre',
        overflow: 'hidden',
        lineHeight: 'initial',
        verticalAlign: 'middle',
    },
    singleName: {
        marginTop: 1,
    },
} as const satisfies MuiStyles;

export type NameCellRendererProps = {
    data: ElementAttributes;
    context: DirectoryContentGridContext;
};

export function NameCellRenderer({
    data,
    context: { childrenMetadata, directoryWritable },
}: Readonly<NameCellRendererProps>) {
    const intl = useIntl();
    const metadata = childrenMetadata[data.elementUuid];
    const pending = isPending(data);

    return (
        <Box sx={styles.tableCell}>
            {/* Icon */}
            {pending && <CircularProgress size={18} sx={styles.icon} />}
            {metadata && !isDeleting(data) && !isUnloading(data) && getFileIcon(data.type, styles.icon)}
            {/* Name */}
            <OverflowableText
                text={getDisplayedElementName(data, childrenMetadata, intl)}
                tooltipSx={styles.tooltip}
                style={pending ? styles.waitingName : styles.singleName}
                data-testid="ElementName"
            />
            {!directoryWritable && (
                <Tooltip title={<FormattedMessage id="protectedElement" />}>
                    <LockIcon sx={mergeSx(styles.icon, styles.right)} />
                </Tooltip>
            )}
        </Box>
    );
}
