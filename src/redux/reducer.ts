/**
 * Copyright (c) 2021, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/* eslint
   no-param-reassign: ["error", {"props": true, "ignorePropertyModificationsFor": ["state"]}],
   "@typescript-eslint/no-unused-vars": ["error", {"vars": "all", "args": "after-used", "ignoreRestSiblings": true, "argsIgnorePattern": "^action$"}]
   --------
   source: https://github.com/airbnb/javascript/blob/main/packages/eslint-config-airbnb-base/
       and https://github.com/iamturns/eslint-config-airbnb-typescript
   Special case for redux usage. */

import { createReducer } from '@reduxjs/toolkit';
import {
    AuthenticationActions,
    AuthenticationRouterErrorAction,
    LOGOUT_ERROR,
    LogoutErrorAction,
    RESET_AUTHENTICATION_ROUTER_ERROR,
    SHOW_AUTH_INFO_LOGIN,
    ShowAuthenticationRouterLoginAction,
    SIGNIN_CALLBACK_ERROR,
    SignInCallbackErrorAction,
    UNAUTHORIZED_USER_INFO,
    UnauthorizedUserAction,
    USER,
    USER_VALIDATION_ERROR,
    UserAction,
    UserValidationErrorAction,
    PARAM_LANGUAGE,
    PARAM_THEME,
} from '@gridsuite/commons-ui';
import {
    getLocalStorageComputedLanguage,
    getLocalStorageLanguage,
    getLocalStorageTheme,
    saveLocalStorageLanguage,
    saveLocalStorageTheme,
} from './local-storage';
import {
    ACTIVE_DIRECTORY,
    ActiveDirectoryAction,
    ADD_UPLOADING_ELEMENT,
    AddUploadingElementAction,
    AppActions,
    ComputedLanguageAction,
    ENABLE_DEVELOPER_MODE,
    EnableDeveloperModeAction,
    LanguageAction,
    REORDERED_COLUMNS,
    ReorderedColumnsAction,
    SEARCHED_ELEMENT,
    SearchedElementAction,
    SELECT_COMPUTED_LANGUAGE,
    SELECT_LANGUAGE,
    SELECT_THEME,
    ITEM_SELECTION_FOR_COPY,
    ItemSelectionForCopyAction,
    SET_APPS_AND_URLS,
    SET_UPLOADING_ELEMENTS,
    SetAppsAndUrlsAction,
    SetUploadingElementsAction,
    ThemeAction,
    REMOVE_UPLOADING_ELEMENT,
    RemoveUploadingElementAction,
} from './actions';
import { AppState } from './types';

const initialState: AppState = {
    // authentication
    user: null,
    signInCallbackError: null,
    authenticationRouterError: null,
    showAuthenticationRouterLogin: false,

    // params
    computedLanguage: getLocalStorageComputedLanguage(),
    [PARAM_THEME]: getLocalStorageTheme(),
    [PARAM_LANGUAGE]: getLocalStorageLanguage(),
    isDeveloperMode: false,

    activeDirectory: undefined,
    searchedElement: null,
    appsAndUrls: [],
    selectedFile: null,
    uploadingElements: {},
    itemSelectionForCopy: {
        sourceItemUuid: null,
        typeItem: null,
        nameItem: null,
        descriptionItem: null,
        parentDirectoryUuid: null,
        specificTypeItem: null,
    },
    reorderedColumns: [],
};

export type Actions = AuthenticationActions | AppActions;

export type ArrayFilter<V> = (value: V, index: number, array: V[]) => boolean;

export const reducer = createReducer(initialState, (builder) => {
    builder.addCase(SELECT_THEME, (state, action: ThemeAction) => {
        state.theme = action.theme;
        saveLocalStorageTheme(state.theme);
    });

    builder.addCase(SELECT_LANGUAGE, (state, action: LanguageAction) => {
        state.language = action.language;
        saveLocalStorageLanguage(state.language);
    });

    builder.addCase(ENABLE_DEVELOPER_MODE, (state, action: EnableDeveloperModeAction) => {
        state.isDeveloperMode = action.isDeveloperMode;
    });

    builder.addCase(USER, (state, action: UserAction) => {
        state.user = action.user;
    });

    builder.addCase(SIGNIN_CALLBACK_ERROR, (state, action: SignInCallbackErrorAction) => {
        state.signInCallbackError = action.signInCallbackError;
    });

    builder.addCase(SELECT_COMPUTED_LANGUAGE, (state, action: ComputedLanguageAction) => {
        state.computedLanguage = action.computedLanguage;
    });

    builder.addCase(UNAUTHORIZED_USER_INFO, (state, action: UnauthorizedUserAction) => {
        state.authenticationRouterError = action.authenticationRouterError;
    });

    builder.addCase(LOGOUT_ERROR, (state, action: LogoutErrorAction) => {
        state.authenticationRouterError = action.authenticationRouterError;
    });

    builder.addCase(USER_VALIDATION_ERROR, (state, action: UserValidationErrorAction) => {
        state.authenticationRouterError = action.authenticationRouterError;
    });

    builder.addCase(RESET_AUTHENTICATION_ROUTER_ERROR, (state, action: AuthenticationRouterErrorAction) => {
        state.authenticationRouterError = null;
    });

    builder.addCase(SHOW_AUTH_INFO_LOGIN, (state, action: ShowAuthenticationRouterLoginAction) => {
        state.showAuthenticationRouterLogin = action.showAuthenticationRouterLogin;
    });

    builder.addCase(ACTIVE_DIRECTORY, (state, action: ActiveDirectoryAction) => {
        state.activeDirectory = action.activeDirectory;
    });

    builder.addCase(SEARCHED_ELEMENT, (state, action: SearchedElementAction) => {
        state.searchedElement = action.searchedElement;
    });

    builder.addCase(SET_APPS_AND_URLS, (state, action: SetAppsAndUrlsAction) => {
        // @ts-expect-error: "WritableDraft<AppMetadataCommon>[]" not correctly inferred
        state.appsAndUrls = action.appsAndUrls;
    });

    builder.addCase(ADD_UPLOADING_ELEMENT, (state, action: AddUploadingElementAction) => {
        state.uploadingElements = {
            ...state.uploadingElements,
            ...{ [action.uploadingElement.id]: action.uploadingElement },
        };
    });

    builder.addCase(SET_UPLOADING_ELEMENTS, (state, action: SetUploadingElementsAction) => {
        state.uploadingElements = action.uploadingElements;
    });

    builder.addCase(REMOVE_UPLOADING_ELEMENT, (state, action: RemoveUploadingElementAction) => {
        delete state.uploadingElements[action.uploadingElement.id];
    });

    builder.addCase(ITEM_SELECTION_FOR_COPY, (state, action: ItemSelectionForCopyAction) => {
        state.itemSelectionForCopy = action.itemSelectionForCopy;
    });

    builder.addCase(REORDERED_COLUMNS, (state, action: ReorderedColumnsAction) => {
        state.reorderedColumns = action.reorderedColumns;
    });
});
