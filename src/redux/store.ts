/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { configureStore, type UnknownAction } from '@reduxjs/toolkit';
import { setCommonStore } from '@gridsuite/commons-ui';
import { Actions, reducer } from './reducer';
import { AppState } from './types';
import { exploreApi } from './explore-api';

export type RootState = AppState & { [exploreApi.reducerPath]: ReturnType<typeof exploreApi.reducer> };

const rootReducer = (state: RootState | undefined, action: UnknownAction): RootState => ({
    ...reducer(state, action as Actions),
    [exploreApi.reducerPath]: exploreApi.reducer(state?.[exploreApi.reducerPath], action),
});

export const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(exploreApi.middleware),
});
setCommonStore(store);
export type AppDispatch = typeof store.dispatch;

// to avoid to reset the state with HMR
// https://redux.js.org/usage/configuring-your-store#hot-reloading
if (import.meta.env.DEV && import.meta.hot) {
    import.meta.hot.accept('./reducer', () => store.replaceReducer(rootReducer));
}
