/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { configureStore, type Reducer } from '@reduxjs/toolkit';
import { setCommonStore } from '@gridsuite/commons-ui';
import { Actions, reducer } from './reducer';
import { AppState } from './types';
import { exploreApi } from './explore-api';

export type RootState = AppState & { [exploreApi.reducerPath]: ReturnType<typeof exploreApi.reducer> };

// The app state is flat (not combined slices): the explore api slice is added alongside it.
// The app reducer keeps unknown keys (immer), so it leaves the api slice untouched.
const createRootReducer =
    (appReducer: Reducer<AppState, Actions>): Reducer<RootState> =>
    (state, action) => {
        const appState = appReducer(state as AppState | undefined, action as Actions) as RootState;
        const apiState = exploreApi.reducer(state?.[exploreApi.reducerPath], action);
        return appState[exploreApi.reducerPath] === apiState
            ? appState
            : { ...appState, [exploreApi.reducerPath]: apiState };
    };

export const store = configureStore({
    reducer: createRootReducer(reducer),
    // as with the former legacy store, the app state isn't checked
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(exploreApi.middleware),
});
setCommonStore(store);
export type AppDispatch = typeof store.dispatch;

// to avoid to reset the state with HMR
// https://redux.js.org/usage/configuring-your-store#hot-reloading
if (import.meta.env.DEV && import.meta.hot) {
    import.meta.hot.accept('./reducer', () => store.replaceReducer(createRootReducer(reducer)));
}
