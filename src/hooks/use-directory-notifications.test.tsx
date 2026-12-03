/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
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
import { useUrlElementPath } from './use-selected-directory';
import { exploreApi, useGetDirectoryElementsQuery, useGetRootDirectoriesQuery } from '../redux/explore-api';
import { store } from '../redux/store';

let mockNotify: (event: MessageEvent) => void = () => {};
const mockSnackError = jest.fn();
let currentLocation = '';

jest.mock('uuid', () => ({ v4: () => '00000000-0000-0000-0000-000000000000' }));
jest.mock('@gridsuite/commons-ui', () => ({
    ...jest.requireActual('@gridsuite/commons-ui'),
    fetchDirectoryContent: jest.fn(),
    fetchDirectoryElementPath: jest.fn(),
    fetchRootFolders: jest.fn(),
    useSnackMessage: () => ({ snackError: mockSnackError, snackWarning: jest.fn() }),
    useNotificationsListener: (_key: string, { listenerCallbackMessage }: { listenerCallbackMessage: any }) => {
        mockNotify = listenerCallbackMessage;
    },
}));

const fetchContentMock = fetchDirectoryContent as jest.MockedFunction<typeof fetchDirectoryContent>;
const fetchPathMock = fetchDirectoryElementPath as jest.MockedFunction<typeof fetchDirectoryElementPath>;
const fetchRootsMock = fetchRootFolders as jest.MockedFunction<typeof fetchRootFolders>;

const dir = (uuid: string, parentUuid: string | null = null) =>
    ({ elementUuid: uuid, elementName: uuid, type: ElementType.DIRECTORY, parentUuid }) as unknown as ElementAttributes;

const DISPLAYED = 'displayed' as UUID;
const HIDDEN = 'hidden' as UUID;

function Probe() {
    useDirectoryNotifications();
    useGetDirectoryElementsQuery(DISPLAYED); // e.g. an expanded tree node
    useUrlElementPath(); // e.g. the breadcrumbs
    useGetRootDirectoriesQuery(); // the tree
    currentLocation = useLocation().pathname;
    return null;
}

const directoriesNotification = (uuids: string[], { isRoot = false, notificationType = 'UPDATE_DIRECTORY' } = {}) =>
    new MessageEvent('message', {
        data: JSON.stringify({
            headers: {
                notificationType,
                directoriesInfos: JSON.stringify(uuids.map((uuid) => ({ uuid, isRoot }))),
            },
        }),
    });

// The store batches subscriber notifications per animation frame: wait a few frames.
const settle = async () => {
    for (let i = 0; i < 5; i++) {
        // eslint-disable-next-line no-await-in-loop
        await act(async () => {
            await new Promise<void>((resolve) => {
                requestAnimationFrame(() => setTimeout(resolve, 0));
            });
        });
    }
};

describe('useDirectoryNotifications', () => {
    let container: HTMLDivElement;
    let root: Root;

    const render = async (url: string) => {
        await act(async () =>
            root.render(
                <Provider store={store}>
                    <MemoryRouter initialEntries={[url]}>
                        <Probe />
                    </MemoryRouter>
                </Provider>
            )
        );
        await settle();
    };

    const elementsRequests = (directoryUuid: string) =>
        fetchContentMock.mock.calls.filter(([uuid]) => uuid === directoryUuid);

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        store.dispatch(exploreApi.util.resetApiState());
        // e.g. a collapsed tree node, with elements cached earlier: not subscribed
        store.dispatch(exploreApi.util.upsertQueryData('getDirectoryElements', HIDDEN, []));
        fetchContentMock.mockReset();
        fetchContentMock.mockResolvedValue([]);
        fetchPathMock.mockReset();
        fetchPathMock.mockResolvedValue([]);
        fetchRootsMock.mockReset();
        fetchRootsMock.mockResolvedValue([]);
        mockSnackError.mockReset();
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('refetches only the displayed directories', async () => {
        await render('/');
        expect(elementsRequests(DISPLAYED)).toHaveLength(1); // initial load of the displayed one

        await act(async () => mockNotify(directoriesNotification([DISPLAYED, HIDDEN, 'unknown'])));
        await settle();

        expect(elementsRequests(DISPLAYED)).toHaveLength(2);
        expect(elementsRequests(HIDDEN)).toHaveLength(0);
        expect(elementsRequests('unknown')).toHaveLength(0);
        // not refetched, dropped from the cache: fetched again when displayed
        expect(exploreApi.endpoints.getDirectoryElements.select(HIDDEN)(store.getState()).data).toBeUndefined();
    });

    it('refetches the path of the selection only when one of its ancestors changed', async () => {
        const selected = 'selected' as UUID;
        store.dispatch(
            exploreApi.util.upsertQueryData('getPath', selected, [dir(DISPLAYED), dir(selected, DISPLAYED)])
        );
        await render(`/elements/${selected}`);

        await act(async () => mockNotify(directoriesNotification(['unrelated'])));
        await settle();
        expect(fetchPathMock).not.toHaveBeenCalled();

        await act(async () => mockNotify(directoriesNotification([selected]))); // e.g. an element added in it
        await settle();
        expect(fetchPathMock).not.toHaveBeenCalled();

        await act(async () => mockNotify(directoriesNotification([DISPLAYED]))); // e.g. `selected` renamed
        await settle();
        expect(fetchPathMock).toHaveBeenCalledTimes(1);
    });

    it('refetches the path of a selected root when it is itself updated, e.g. moved into a directory', async () => {
        store.dispatch(exploreApi.util.upsertQueryData('getPath', DISPLAYED, [dir(DISPLAYED)]));
        await render(`/elements/${DISPLAYED}`);

        await act(async () =>
            mockNotify(
                directoriesNotification([DISPLAYED], { isRoot: true, notificationType: 'UPDATE_ROOT_DIRECTORY' })
            )
        );
        await settle();
        expect(fetchPathMock).toHaveBeenCalledTimes(1);
    });

    it('refetches the roots list only when a root is created, deleted or itself updated', async () => {
        await render('/');
        expect(fetchRootsMock).toHaveBeenCalledTimes(1);

        // an element added in a root: like any directory, only its elements, if displayed
        await act(async () => mockNotify(directoriesNotification([DISPLAYED], { isRoot: true })));
        await settle();
        expect(fetchRootsMock).toHaveBeenCalledTimes(1);
        expect(elementsRequests(DISPLAYED)).toHaveLength(2);

        // a root renamed: the roots list, not its elements
        await act(async () =>
            mockNotify(
                directoriesNotification([DISPLAYED], { isRoot: true, notificationType: 'UPDATE_ROOT_DIRECTORY' })
            )
        );
        await settle();
        expect(fetchRootsMock).toHaveBeenCalledTimes(2);
        expect(elementsRequests(DISPLAYED)).toHaveLength(2);

        await act(async () =>
            mockNotify(directoriesNotification(['new-root'], { isRoot: true, notificationType: 'ADD_DIRECTORY' }))
        );
        await settle();
        expect(fetchRootsMock).toHaveBeenCalledTimes(3);
    });
    it('navigates silently to the notifying ancestor when the selected directory was deleted', async () => {
        const selected = 'selected' as UUID;
        store.dispatch(
            exploreApi.util.upsertQueryData('getPath', selected, [dir(DISPLAYED), dir(selected, DISPLAYED)])
        );
        fetchPathMock.mockImplementation(async (uuid) =>
            uuid === selected ? Promise.reject(new Error('404')) : [dir(DISPLAYED)]
        );
        await render(`/elements/${selected}`);

        await act(async () => mockNotify(directoriesNotification([DISPLAYED]))); // `selected` deleted
        await settle();

        expect(currentLocation).toBe(`/elements/${DISPLAYED}`);
        expect(mockSnackError).not.toHaveBeenCalled();
    });

    it('navigates to the roots when a root of the path is deleted', async () => {
        const selected = 'selected' as UUID;
        store.dispatch(
            exploreApi.util.upsertQueryData('getPath', selected, [dir(DISPLAYED), dir(selected, DISPLAYED)])
        );
        await render(`/elements/${selected}`);

        await act(async () =>
            mockNotify(directoriesNotification([DISPLAYED], { isRoot: true, notificationType: 'DELETE_DIRECTORY' }))
        );
        await settle();

        expect(currentLocation).toBe('/');
        expect(mockSnackError).not.toHaveBeenCalled();
    });

    it('navigates to the roots when the selected root itself is deleted', async () => {
        store.dispatch(exploreApi.util.upsertQueryData('getPath', DISPLAYED, [dir(DISPLAYED)]));
        await render(`/elements/${DISPLAYED}`);

        await act(async () =>
            mockNotify(directoriesNotification([DISPLAYED], { isRoot: true, notificationType: 'DELETE_DIRECTORY' }))
        );
        await settle();

        expect(currentLocation).toBe('/');
    });

    it('reports an unknown element of the URL and navigates to the roots', async () => {
        fetchPathMock.mockRejectedValue(new Error('404'));
        await render('/elements/unknown');

        expect(currentLocation).toBe('/');
        expect(mockSnackError).toHaveBeenCalledTimes(1);
    });

    it('drops the cached path of another element when a notification affects it', async () => {
        const selected = 'selected' as UUID;
        const visitedEarlier = 'visited-earlier' as UUID;
        store.dispatch(
            exploreApi.util.upsertQueryData('getPath', selected, [dir(DISPLAYED), dir(selected, DISPLAYED)])
        );
        store.dispatch(
            exploreApi.util.upsertQueryData('getPath', visitedEarlier, [
                dir('other-root'),
                dir(visitedEarlier, 'other-root'),
            ])
        );
        await render(`/elements/${selected}`);

        await act(async () => mockNotify(directoriesNotification(['other-root']))); // e.g. `visited-earlier` moved
        await settle();

        const cachedPath = (uuid: UUID) => exploreApi.endpoints.getPath.select(uuid)(store.getState()).data;
        expect(cachedPath(visitedEarlier)).toBeUndefined(); // fetched again if visited again
        expect(cachedPath(selected)).toBeDefined(); // not affected
        expect(fetchPathMock).not.toHaveBeenCalled(); // nothing displayed was affected: no request
    });
});
