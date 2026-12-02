/**
 * Copyright (c) 2024, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

const BackendLocaleEn = {
    DIE: 'ARCADE',
    XIIDM: 'XIIDM',
    CGMES: 'CGMES',
    'PSS/E': 'PSS/E',
    UCTE: 'UCTE',
    MATPOWER: 'MATPOWER',
    POWERFACTORY: 'POWERFACTORY',
    'IEEE CDF': 'IEEE CDF',
    EXPERT_FILTER: 'Filter (Criteria based)',
    FORM_FILTER: 'Filter (Form)',
    IDENTIFIERS_CONTINGENCY_LIST: 'Contingency list (Explicit naming)',
    FILTERS_CONTINGENCY_LIST: 'Contingency list (Filter based)',
    IDENTIFIER_LIST_FILTER: 'Filter (Explicit naming)',
    SECURITY_ANALYSIS_PROCESS_CONFIG: 'Process configuration (Security analysis)',
    LOADFLOW_PROCESS_CONFIG: 'Process configuration (Loadflow)',
    SHORT_CIRCUIT_PROCESS_CONFIG: 'Process configuration (Short circuit)',
    PCC_MIN_PROCESS_CONFIG: 'Process configuration (Contingency Min Icc)',

    // spreadsheet config metadata
    Load: 'Load',
    Generator: 'Generator',
    Battery: 'Battery',
    Line: 'Line',
    Two_windings_transformer: 'Two Windings Transformer',
    Three_windings_transformer: 'Three Windings Transformer',
    Busbar_section: 'Bus Bar Section',
    Bus: 'Bus',
    Boundary_line: 'Boundary Line',
    Hvdc_line: 'HVDC Line',
    Lcc_converter_station: 'LCC Converter Station',
    Vsc_converter_station: 'VSC Converter Station',
    Static_var_compensator: 'Static Var Compensator',
    Voltage_level: 'Voltage Level',
    Tie_line: 'Tie Line',
    Shunt_compensator: 'Shunt Compensator',
    Substation: 'Substation',
    Branch: 'Branch',
};

export default BackendLocaleEn;
