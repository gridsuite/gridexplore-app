/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { type ElementAttributes, ElementType } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { sortByElementName, withParent, withPathParents } from './element-utils';

jest.mock('uuid', () => ({ v4: () => '00000000-0000-0000-0000-000000000000' }));

const directory = (elementUuid: string, elementName = elementUuid) =>
    ({ elementUuid, elementName, type: ElementType.DIRECTORY }) as ElementAttributes;

test('sortByElementName sorts by name without changing the given list', () => {
    const elements = [directory('1', 'b name'), directory('2', 'c name'), directory('3', 'a1 name')];

    expect(sortByElementName(elements).map((e) => e.elementName)).toEqual(['a1 name', 'b name', 'c name']);
    expect(elements.map((e) => e.elementName)).toEqual(['b name', 'c name', 'a1 name']);
});

test('withParent sets the parent of listed elements, null for roots', () => {
    expect(withParent([directory('root')], null)[0].parentUuid).toBeNull();
    expect(withParent([directory('child')], 'root' as UUID)[0].parentUuid).toBe('root');
});

test('withPathParents sets each element of a path as the parent of the next one', () => {
    const path = withPathParents([directory('root'), directory('child'), directory('grandchild')]);

    expect(path.map((e) => e.parentUuid)).toEqual([null, 'root', 'child']);
});
