// ==LICENSE-BEGIN==
// Copyright 2017 European Digital Reading Lab. All rights reserved.
// Licensed to the Readium Foundation under one or more contributor license agreements.
// Use of this source code is governed by a BSD-style license
// that can be found in the LICENSE file exposed on Github (readium) in the project repository.
// ==LICENSE-END==

// Drox: "light" = Papel y bosque, "dark" = Tinta nocturna, "plum" = Papel y ciruela.
export type TTheme = "system" | "dark" | "light" | "plum";

export interface ITheme {
    name: TTheme,
}
export const themesList: Array<TTheme> = ["system", "dark", "light", "plum"];
export const DROX_DEFAULT_THEME: TTheme = "light";
