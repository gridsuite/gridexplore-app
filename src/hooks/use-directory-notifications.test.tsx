/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { Provider } from 'react-redux';
import {
    type ElementAttributes,
    ElementType,
    fetchDirectoryContent,
    fetchDirectoryElementPath,
    fetchRootFolders,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { useDirectoryNotifications } from './use-directory-notifications';
import { useSelection } from './use-selection';
import { exploreApi, useGetDirectoryElementsQuery, useGetRootDirectoriesQuery } from '../redux/explore-api';
import { store } from '../redux/store';

let mockNotify: (event: MessageEvent) => void = () => {};

jest.mock('uuid', () => ({ v4: () => '00000000-0000-0000-0000-000000000000' }));
jest.mock('@gridsuite/commons-ui', () => ({
    ...jest.requireActual('@gridsuite/commons-ui'),
    fetchDirectoryContent: jest.fn(() => Promise.resolve([])),
    fetchDirectoryElementPath: jest.fn(() => Promise.resolve([])),
    fetchRootFolders: jest.fn(() => Promise.resolve([])),
    useSnackMessage: () => ({ snackError: jest.fn(), snackWarning: jest.fn() }),
    useNotificationsListener: (_key: string, { listenerCallbackMessage }: { listenerCallbackMessage: any }) => {
        mockNotify = listenerCallbackMessage;
    },
}));

const ROOT = 'root' as UUID;
const SELECTED = 'selected' as UUID;
const dir = (uuid: string) => ({ elementUuid: uuid, type: ElementType.DIRECTORY }) as ElementAttributes;

// what the tree and the breadcrumbs display: the roots, an expanded root, the path of the selection
function Probe() {
    useDirectoryNotifications();
    useGetRootDirectoriesQuery();
    useGetDirectoryElementsQuery(ROOT);
    useSelection();
    return null;
}

// The store batches subscriber notifications per animation frame: wait a few frames.
async function settle() {
    for (let i = 0; i < 5; i++) {
        // eslint-disable-next-line no-await-in-loop
        await act(async () => {
            await new Promise<void>((resolve) => {
                requestAnimationFrame(() => setTimeout(resolve, 0));
            });
        });
    }
}

async function notify({ directoryUuids = [] as string[], changedRoots = [] as string[] }) {
    await act(async () =>
        mockNotify(
            new MessageEvent('message', {
                data: JSON.stringify({
                    headers: {
                        notificationType: 'UPDATE_DIRECTORY',
                        directoryUuids: JSON.stringify(directoryUuids),
                        changedRoots: JSON.stringify(changedRoots),
                    },
                }),
            })
        )
    );
    await settle();
}

const callsFor = (fetcher: unknown, uuid?: string) =>
    (fetcher as jest.Mock).mock.calls.filter((args) => uuid === undefined || args[0] === uuid).length;

describe('useDirectoryNotifications', () => {
    let root: Root;

    beforeEach(async () => {
        jest.clearAllMocks();
        store.dispatch(exploreApi.util.resetApiState());
        store.dispatch(exploreApi.util.upsertQueryData('getPath', SELECTED, [dir(ROOT), dir(SELECTED)]));
        root = createRoot(document.createElement('div'));
        await act(async () =>
            root.render(
                <Provider store={store}>
                    <MemoryRouter initialEntries={[`/elements/${SELECTED}`]}>
                        <Probe />
                    </MemoryRouter>
                </Provider>
            )
        );
        await settle();
    });

    afterEach(() => act(() => root.unmount()));

    it('refetches only the displayed directories', async () => {
        await notify({ directoryUuids: ['not-displayed'] });
        expect(callsFor(fetchDirectoryContent, 'not-displayed')).toBe(0);

        await notify({ directoryUuids: [ROOT] });
        expect(callsFor(fetchDirectoryContent, ROOT)).toBe(2); // initial load + refetch
    });

    it('refetches the roots list only when a root itself changed', async () => {
        await notify({ directoryUuids: [ROOT] }); // an element added in a root
        expect(callsFor(fetchRootFolders)).toBe(1);

        await notify({ changedRoots: [ROOT] });
        expect(callsFor(fetchRootFolders)).toBe(2);
    });

    it('refetches the path of the selection only when one of its ancestors changed', async () => {
        await notify({ directoryUuids: [SELECTED] });
        expect(callsFor(fetchDirectoryElementPath)).toBe(0);

        await notify({ directoryUuids: [ROOT] });
        expect(callsFor(fetchDirectoryElementPath)).toBe(1);
    });
});
