/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { PopoverPosition, PopoverReference } from '@mui/material';

export interface AnchorStatesType {
    anchorEl?: Element | null;
    anchorReference?: PopoverReference;
    anchorPosition?: PopoverPosition;
}

export const defaultAnchorStates: AnchorStatesType = {
    anchorReference: 'anchorPosition',
};
