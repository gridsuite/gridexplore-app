/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { ElementAttributes } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';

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

export function sortByElementName<T extends Pick<ElementAttributes, 'elementName'>>(elements: T[]): T[] {
    return [...elements].sort((a, b) => a.elementName.localeCompare(b.elementName));
}

/**
 * The server doesn't send parentUuid: it is filled in from where the elements are fetched.
 */
export function withParent(elements: ElementAttributes[], parentUuid: UUID | null): ElementAttributes[] {
    return elements.map((element) => ({ ...element, parentUuid }));
}

/**
 * Each element of a path (root first) has the previous one as parent.
 */
export function withPathParents(path: ElementAttributes[]): ElementAttributes[] {
    return path.map((element, index) => ({ ...element, parentUuid: path[index - 1]?.elementUuid ?? null }));
}

/**
 * Path (root first) of an element, rebuilt from its ancestors by uuid; undefined if one of them is missing.
 */
export function buildPath(
    element: ElementAttributes,
    elementsByUuid: Map<UUID, ElementAttributes>
): ElementAttributes[] | undefined {
    if (!element.parentUuid) {
        return [element];
    }
    const parentDirectory = elementsByUuid.get(element.parentUuid);
    const parentPath = parentDirectory && buildPath(parentDirectory, elementsByUuid);
    return parentPath && [...parentPath, element];
}
