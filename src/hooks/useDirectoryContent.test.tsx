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
import { type ElementAttributes, ElementType, fetchDirectoryContent, fetchElementsInfos } from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import { useDirectoryContent } from './useDirectoryContent';
import { exploreApi } from '../redux/explore-api';
import { store } from '../redux/store';
import { fetchUsersIdentities } from '../utils/rest-api';

jest.mock('uuid', () => ({ v4: () => '00000000-0000-0000-0000-000000000000' }));
jest.mock('@gridsuite/commons-ui', () => ({
    ...jest.requireActual('@gridsuite/commons-ui'),
    fetchDirectoryContent: jest.fn(),
    fetchElementsInfos: jest.fn(),
    useSnackMessage: () => ({ snackError: jest.fn(), snackWarning: jest.fn() }),
}));
jest.mock('../utils/rest-api', () => ({
    fetchUsersIdentities: jest.fn(() => Promise.resolve({ data: {}, errors: {} })),
}));

const fetchContentMock = fetchDirectoryContent as jest.MockedFunction<typeof fetchDirectoryContent>;
const fetchInfosMock = fetchElementsInfos as jest.MockedFunction<typeof fetchElementsInfos>;

const element = (uuid: string, type: ElementType) =>
    ({ elementUuid: uuid, elementName: uuid, type, owner: 'me', lastModifiedBy: 'me' }) as unknown as ElementAttributes;

const DIR_A = 'dir-a' as UUID;
const DIR_B = 'dir-b' as UUID;

let rows: ElementAttributes[] | undefined;
let isLoading: boolean;
function Probe() {
    [rows, , isLoading] = useDirectoryContent();
    return null;
}

// Let the content fetch, then the dependent metadata fetch, settle.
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

describe('useDirectoryContent', () => {
    let container: HTMLDivElement;
    let root: Root;

    const browse = async (directoryUuid: UUID) => {
        await act(async () =>
            root.render(
                <Provider store={store}>
                    <MemoryRouter key={directoryUuid} initialEntries={[`/elements/${directoryUuid}`]}>
                        <Probe />
                    </MemoryRouter>
                </Provider>
            )
        );
        await settle();
    };

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        store.dispatch(exploreApi.util.resetApiState());
        const dirA = element(DIR_A, ElementType.DIRECTORY);
        const dirB = element(DIR_B, ElementType.DIRECTORY);
        store.dispatch(exploreApi.util.upsertQueryData('getRootDirectories', undefined, [dirA, dirB]));
        store.dispatch(exploreApi.util.upsertQueryData('getPath', DIR_A, [dirA]));
        store.dispatch(exploreApi.util.upsertQueryData('getPath', DIR_B, [dirB]));
        fetchContentMock.mockReset();
        fetchContentMock.mockImplementation((uuid) => Promise.resolve([element(`${uuid}-study`, ElementType.STUDY)]));
        fetchInfosMock.mockReset();
        fetchInfosMock.mockImplementation((uuids) =>
            Promise.resolve(uuids.map((uuid) => element(uuid, ElementType.STUDY)))
        );
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('does not refetch content nor metadata when browsing back to a visited directory', async () => {
        await browse(DIR_A);
        await browse(DIR_B);
        expect(fetchContentMock).toHaveBeenCalledTimes(2);
        expect(fetchInfosMock).toHaveBeenCalledTimes(2);

        await browse(DIR_A);

        expect(fetchContentMock).toHaveBeenCalledTimes(2);
        expect(fetchInfosMock).toHaveBeenCalledTimes(2);
        expect(rows?.map((r) => r.elementUuid)).toEqual([`${DIR_A}-study`]);
    });

    it('is not loading once an empty directory is fetched (empty directory splash)', async () => {
        fetchContentMock.mockResolvedValue([]);

        await browse(DIR_A);

        expect(rows).toEqual([]);
        expect(isLoading).toBe(false);
        expect(fetchInfosMock).not.toHaveBeenCalled();
    });

    it('is loading until the metadata of a newly browsed directory arrives', async () => {
        let resolveInfos: (infos: ElementAttributes[]) => void = () => {};
        fetchInfosMock.mockReturnValue(
            new Promise((resolve) => {
                resolveInfos = resolve;
            })
        );

        await browse(DIR_A);
        expect(isLoading).toBe(true);

        await act(async () => resolveInfos([element(`${DIR_A}-study`, ElementType.STUDY)]));
        await settle();
        expect(isLoading).toBe(false);
    });

    it('keeps displaying the content while the same directory is refreshed with a new element', async () => {
        await browse(DIR_A);
        fetchContentMock.mockResolvedValue([
            element(`${DIR_A}-study`, ElementType.STUDY),
            element(`${DIR_A}-new`, ElementType.STUDY),
        ]);
        fetchInfosMock.mockReturnValue(new Promise(() => {})); // metadata of the new list never arrives

        await act(async () => {
            store.dispatch(exploreApi.util.invalidateTags([{ type: 'DirectoryElements', id: DIR_A }]));
        });
        await settle();

        expect(rows).toHaveLength(2);
        expect(isLoading).toBe(false);
    });

    it('is not loading when the metadata request fails', async () => {
        fetchInfosMock.mockRejectedValue(new Error('server down'));

        await browse(DIR_A);

        expect(rows?.map((r) => r.elementUuid)).toEqual([`${DIR_A}-study`]);
        expect(isLoading).toBe(false);
    });

    it('refetches metadata once when the content is refetched', async () => {
        await browse(DIR_A);
        expect(fetchInfosMock).toHaveBeenCalledTimes(1);

        await act(async () => {
            store.dispatch(exploreApi.util.invalidateTags([{ type: 'DirectoryElements', id: DIR_A }]));
        });
        await settle();

        expect(fetchContentMock).toHaveBeenCalledTimes(2);
        expect(fetchInfosMock).toHaveBeenCalledTimes(2);
    });

    it('falls back to the user ids as owner names when the users identities service fails', async () => {
        (fetchUsersIdentities as jest.Mock).mockClear().mockRejectedValueOnce(new Error('user-identity down'));

        await browse(DIR_A);

        expect(fetchUsersIdentities).toHaveBeenCalledTimes(1);
        expect(rows?.[0]).toEqual(expect.objectContaining({ ownerLabel: 'me', lastModifiedByLabel: 'me' }));

        // the failure isn't cached: the identities are requested again for the next directory
        await browse(DIR_B);
        expect(fetchUsersIdentities).toHaveBeenCalledTimes(2);
    });
});
