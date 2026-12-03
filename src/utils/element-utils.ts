/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { ElementAttributes } from '@gridsuite/commons-ui';

/**
 * Number of elements using the given element, each reference being a "sharing link".
 */
export function getSharingLinksCount(element: ElementAttributes): number {
    return element.references?.length ?? 0;
}

/**
 * An element is shared as soon as another element references it.
 */
export function isElementShared(element: ElementAttributes): boolean {
    return getSharingLinksCount(element) > 0;
}

/**
 * Elements sorted by name, in a new array.
 */
export function sortByElementName<T extends Pick<ElementAttributes, 'elementName'>>(elements: T[]): T[] {
    return [...elements].sort((a, b) => a.elementName.localeCompare(b.elementName));
}
