/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, type NavigateFunction, useLocation, useNavigate } from 'react-router';
import { Provider } from 'react-redux';
import { IntlProvider } from 'react-intl';
import { createTheme, ThemeProvider } from '@mui/material';
import {
    type ElementAttributes,
    ElementType,
    fetchDirectoryContent,
    fetchDirectoryElementPath,
    fetchRootFolders,
} from '@gridsuite/commons-ui';
import type { UUID } from 'node:crypto';
import TreeViewsContainer from './tree-views-container';
import { exploreApi } from '../redux/explore-api';
import { store } from '../redux/store';
import { setActiveDirectory, setSearchedElement } from '../redux/actions';

jest.mock('uuid', () => ({ v4: () => '00000000-0000-0000-0000-000000000000' }));
jest.mock('@gridsuite/commons-ui', () => ({
    ...jest.requireActual('@gridsuite/commons-ui'),
    fetchRootFolders: jest.fn(),
    fetchDirectoryContent: jest.fn(),
    fetchDirectoryElementPath: jest.fn(),
    useSnackMessage: () => ({ snackError: jest.fn(), snackWarning: jest.fn(), snackInfo: jest.fn() }),
    useNotificationsListener: jest.fn(),
}));
jest.mock('../hooks/use-export-notification', () => ({ useExportNotification: jest.fn() }));

const fetchRootsMock = fetchRootFolders as jest.MockedFunction<typeof fetchRootFolders>;
const fetchContentMock = fetchDirectoryContent as jest.MockedFunction<typeof fetchDirectoryContent>;
const fetchPathMock = fetchDirectoryElementPath as jest.MockedFunction<typeof fetchDirectoryElementPath>;

const element = (uuid: string, type: ElementType, parentUuid: string | null, subdirectoriesCount = 0) =>
    ({
        elementUuid: uuid,
        elementName: uuid,
        type,
        parentUuid,
        subdirectoriesCount,
        owner: 'me',
    }) as unknown as ElementAttributes;

// root
//  └─ folder
//      ├─ subfolder
//      └─ study
const ROOT = element('root', ElementType.DIRECTORY, null, 1);
const FOLDER = element('folder', ElementType.DIRECTORY, 'root', 1);
const SUBFOLDER = element('subfolder', ElementType.DIRECTORY, 'folder', 0);
const STUDY = element('study', ElementType.STUDY, 'folder');
const CONTENT: Record<string, ElementAttributes[]> = { root: [FOLDER], folder: [SUBFOLDER, STUDY], subfolder: [] };
const PATHS: Record<string, ElementAttributes[]> = {
    root: [ROOT],
    folder: [ROOT, FOLDER],
    subfolder: [ROOT, FOLDER, SUBFOLDER],
    study: [ROOT, FOLDER, STUDY],
};

let location = '';
let navigate: NavigateFunction;
function LocationProbe() {
    location = useLocation().pathname;
    navigate = useNavigate();
    return null;
}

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

describe('TreeViewsContainer', () => {
    let container: HTMLDivElement;
    let root: Root;

    const render = async (url: string) => {
        await act(async () =>
            root.render(
                <Provider store={store}>
                    <IntlProvider locale="en" onError={() => {}}>
                        <ThemeProvider theme={createTheme({ aggrid: { highlightColor: 'red' } } as object)}>
                            <MemoryRouter initialEntries={[url]}>
                                <TreeViewsContainer />
                                <LocationProbe />
                            </MemoryRouter>
                        </ThemeProvider>
                    </IntlProvider>
                </Provider>
            )
        );
        await settle();
    };

    const treeItem = (uuid: string) => container.querySelector<HTMLElement>(`[id="${uuid}"]`);
    const contentRequests = (uuid: string) => fetchContentMock.mock.calls.filter(([id]) => id === uuid);

    beforeAll(() => {
        Element.prototype.scrollIntoView = jest.fn(); // not implemented by jsdom
    });

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        store.dispatch(exploreApi.util.resetApiState());
        store.dispatch(setSearchedElement(null));
        store.dispatch(setActiveDirectory(undefined));
        fetchRootsMock.mockReset().mockResolvedValue([ROOT]);
        fetchContentMock.mockReset().mockImplementation((uuid) => Promise.resolve(CONTENT[uuid] ?? []));
        fetchPathMock.mockReset().mockImplementation((uuid) => Promise.resolve(PATHS[uuid] ?? []));
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('displays the roots, without fetching any content when nothing is selected', async () => {
        await render('/');

        expect(treeItem(ROOT.elementUuid)).not.toBeNull();
        expect(fetchContentMock).not.toHaveBeenCalled();
    });

    it('expands the path of the selected directory, fetching only its directories', async () => {
        await render(`/elements/${FOLDER.elementUuid}`);

        expect(contentRequests(ROOT.elementUuid)).toHaveLength(1);
        expect(contentRequests(FOLDER.elementUuid)).toHaveLength(1);
        expect(treeItem(SUBFOLDER.elementUuid)).not.toBeNull(); // folder's subdirectories are displayed
        expect(contentRequests(SUBFOLDER.elementUuid)).toHaveLength(0); // collapsed: not fetched
    });

    it('selects a directory on click', async () => {
        await render(`/elements/${FOLDER.elementUuid}`);

        await act(async () => treeItem(SUBFOLDER.elementUuid)!.click());
        await settle();

        expect(location).toBe(`/elements/${SUBFOLDER.elementUuid}`);
    });

    it('fetches the subdirectories of a directory when expanded', async () => {
        await render('/');
        expect(contentRequests(ROOT.elementUuid)).toHaveLength(0);

        const expandIcon = treeItem(ROOT.elementUuid)!.querySelector<HTMLElement>('.MuiTreeItem-iconContainer')!;
        await act(async () => expandIcon.click());
        await settle();

        expect(contentRequests(ROOT.elementUuid)).toHaveLength(1);
        expect(treeItem(FOLDER.elementUuid)).not.toBeNull();
        expect(location).toBe('/'); // expanding doesn't select
    });

    it('highlights an element targeted by the URL in its directory', async () => {
        await render(`/elements/${STUDY.elementUuid}`);

        expect(store.getState().searchedElement).toEqual(
            expect.objectContaining({
                id: STUDY.elementUuid,
                pathUuid: [ROOT.elementUuid, FOLDER.elementUuid, STUDY.elementUuid],
            })
        );
        expect(contentRequests(FOLDER.elementUuid)).toHaveLength(1); // its directory is expanded
    });

    it('targets the right-clicked directory with the contextual menu', async () => {
        await render('/');

        const rootItem = treeItem(ROOT.elementUuid)!;
        await act(async () => {
            rootItem.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }));
        });
        await settle();

        expect(store.getState().activeDirectory).toBe(ROOT.elementUuid as UUID);
    });

    it('highlights an element again when the URL targets it after targeting something else', async () => {
        await render(`/elements/${STUDY.elementUuid}`);
        expect(store.getState().searchedElement?.id).toBe(STUDY.elementUuid);
        store.dispatch(setSearchedElement(null)); // consumed by the content table

        await act(async () => navigate(`/elements/${FOLDER.elementUuid}`));
        await settle();
        expect(store.getState().searchedElement).toBeNull();

        await act(async () => navigate(`/elements/${STUDY.elementUuid}`));
        await settle();
        expect(store.getState().searchedElement?.id).toBe(STUDY.elementUuid);
    });

    it('copies an /elements link to a directory, whatever the current URL', async () => {
        const writeText = jest.fn(() => Promise.resolve());
        Object.assign(navigator, { clipboard: { writeText } });
        await render('/');

        const content = treeItem(ROOT.elementUuid)!.querySelector<HTMLElement>('.MuiTreeItem-content')!;
        await act(async () => {
            content.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); // the icons show on hover
        });
        await act(async () => container.querySelector<HTMLElement>('[data-testid="CopyLinkIconButton"]')!.click());

        expect(writeText).toHaveBeenCalledWith(new URL(`elements/${ROOT.elementUuid}`, document.baseURI).toString());
        expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/elements\/root$/));
    });
});
