/*
 * Copyright (C) 2026 Tomas Machalek <tomas.machalek@gmail.com>
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Rendering of math (produced by the arithmatex markdown extension) via KaTeX
 */
define(['katex'], function (katex) {
    'use strict';

    var lib = {};

    /**
     * Render all the arithmatex elements within the root element.
     * Invalid TeX does not stop the rendering - the erroneous source
     * is shown (highlighted) instead.
     *
     * @param {ParentNode} root
     */
    lib.render = function (root) {
        root.querySelectorAll('.arithmatex').forEach(function (elm) {
            const tex = elm.textContent;
            let displayMode;
            if (tex.startsWith('\\(') && tex.endsWith('\\)')) {
                displayMode = false;

            } else if (tex.startsWith('\\[') && tex.endsWith('\\]')) {
                displayMode = true;

            } else {
                return;
            }
            katex.render(tex.slice(2, -2), elm, {displayMode: displayMode, throwOnError: false});
        });
    };

    return lib;
});
