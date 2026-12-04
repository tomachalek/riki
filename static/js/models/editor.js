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
 * Page editor functionality (image insertion, live preview)
 */
define(['models/layout', 'models/math'], function (layout, math) {
    'use strict';

    var lib = {};

    const PREVIEW_DELAY_MS = 400;
    const PREVIEW_STORAGE_KEY = 'riki.editor.preview';

    /**
     * Markdown image for a file located in the page's directory.
     * The path is relative (as the page is served from the same directory).
     */
    function imageMarkdown(name) {
        const alt = name.replace(/\.[^.]+$/, '').replace(/[\[\]\\]/g, '\\$&');
        const url = encodeURIComponent(name).replace(/[()]/g, function (c) {
            return '%' + c.charCodeAt(0).toString(16).toUpperCase();
        });
        return '![' + alt + '](' + url + ')';
    }

    function insertAtCursor(textarea, text) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        textarea.focus();
        textarea.setRangeText(text, start, end, 'end');
    }

    /**
     * Removes the file (after a confirmation) without leaving the editor
     * (i.e. unsaved changes are preserved).
     */
    function initAssetList(conf) {
        const list = document.querySelector('menu .asset-list');
        if (!list) {
            return;
        }
        list.querySelectorAll('li button.delete').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const item = btn.closest('li');
                const name = item.getAttribute('data-name');
                if (!window.confirm('Remove file "' + name + '"?\n\nThe removal will be committed immediately.')) {
                    return;
                }
                btn.disabled = true;
                const body = new URLSearchParams();
                body.append('path', conf.currDir ? conf.currDir + '/' + name : name);
                fetch(conf.appPath + '_delete_file', {method: 'POST', body: body})
                    .then(function (resp) {
                        return resp.json().catch(function () {
                            return {ok: false, error: 'HTTP ' + resp.status};
                        });
                    })
                    .then(function (data) {
                        if (!data.ok) {
                            throw new Error(data.error || 'unknown error');
                        }
                        item.remove();
                        if (!list.querySelector('li')) {
                            list.querySelector('.empty').hidden = false;
                        }
                        // the file must not be offered by the image picker anymore
                        document.querySelectorAll('dialog.image-picker .image-picker-list button').forEach(function (b) {
                            if (b.getAttribute('data-name') === name) {
                                b.closest('li').remove();
                            }
                        });
                    })
                    .catch(function (err) {
                        btn.disabled = false;
                        window.alert('Failed to remove "' + name + '": ' + err.message);
                    });
            });
        });
    }

    /**
     * Rendered page preview (rendered server-side, i.e. exactly as the saved page,
     * math is rendered via KaTeX). While open, the preview follows the text changes.
     */
    function initPreview(conf, textarea) {
        const form = textarea.closest('form');
        const btn = form.querySelector('button.toggle-preview');
        const pane = form.querySelector('.preview');
        const status = form.querySelector('.preview-status');
        if (!btn || !pane) {
            return;
        }
        // relative links in the page are relative to the page URL, not to the editor URL
        const pageUrl = new URL(conf.appPath + 'page/' + conf.pagePath, window.location.href);
        let timer = null;
        let controller = null;
        let renderedText = null;

        function fixUrls() {
            pane.querySelectorAll('[src], a[href]').forEach(function (elm) {
                const attr = elm.hasAttribute('src') ? 'src' : 'href';
                const value = elm.getAttribute(attr);
                if (!value || value.charAt(0) === '#') {
                    return; // in-page anchors work as they are
                }
                elm.setAttribute(attr, new URL(value, pageUrl).href);
                if (elm.tagName === 'A') {
                    // never leave the editor (and lose the unsaved changes) by a click in the preview
                    elm.setAttribute('target', '_blank');
                    elm.setAttribute('rel', 'noopener');
                }
            });
        }

        function update() {
            clearTimeout(timer);
            const text = textarea.value;
            if (text === renderedText) {
                return;
            }
            if (controller) {
                controller.abort();
            }
            controller = new AbortController();
            const body = new URLSearchParams();
            body.append('content', text);
            status.textContent = 'rendering\u2026';
            fetch(conf.appPath + '_edit_preview', {method: 'POST', body: body, signal: controller.signal})
                .then(function (resp) {
                    if (!resp.ok) {
                        throw new Error('HTTP ' + resp.status);
                    }
                    return resp.text();
                })
                .then(function (html) {
                    pane.innerHTML = html;
                    fixUrls();
                    math.render(pane);
                    renderedText = text;
                    status.textContent = '';
                })
                .catch(function (err) {
                    if (err.name !== 'AbortError') {
                        status.textContent = 'preview failed: ' + err.message;
                    }
                });
        }

        function setOpen(open) {
            pane.hidden = !open;
            form.classList.toggle('with-preview', open);
            btn.setAttribute('aria-pressed', open ? 'true' : 'false');
            try {
                window.localStorage.setItem(PREVIEW_STORAGE_KEY, open ? '1' : '0');
            } catch (e) {
                // storage not available - the state just won't be remembered
            }
            if (open) {
                update();

            } else {
                clearTimeout(timer);
                status.textContent = '';
            }
        }

        btn.addEventListener('click', function () {
            setOpen(pane.hidden);
        });
        textarea.addEventListener('input', function () {
            if (!pane.hidden) {
                clearTimeout(timer);
                timer = setTimeout(update, PREVIEW_DELAY_MS);
            }
        });
        document.addEventListener('keydown', function (evt) {
            if ((evt.ctrlKey || evt.metaKey) && evt.shiftKey && evt.key === 'Enter') {
                evt.preventDefault();
                setOpen(pane.hidden);
            }
        });
        let remembered = null;
        try {
            remembered = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
        } catch (e) {
            // see above
        }
        if (remembered === '1') {
            setOpen(true);
        }
    }

    /**
     * @param {{appPath: string, currDir: string, pagePath: string}} conf
     */
    lib.init = function (conf) {
        layout.init();
        initAssetList(conf);
        const previewTextarea = document.querySelector('form.page-editor textarea');
        if (previewTextarea) {
            initPreview(conf, previewTextarea);
        }
        const textarea = document.querySelector('form.page-editor textarea');
        const dialog = document.querySelector('dialog.image-picker');
        const openBtn = document.querySelector('form.page-editor button.insert-image');
        if (!textarea || !dialog || !openBtn) {
            return;
        }
        // remember the cursor position, focus moves to the dialog
        let selStart = 0;
        let selEnd = 0;

        openBtn.addEventListener('click', function () {
            selStart = textarea.selectionStart;
            selEnd = textarea.selectionEnd;
            // thumbnails are generated on demand => load them only when needed
            dialog.querySelectorAll('img[data-src]').forEach(function (img) {
                img.src = img.getAttribute('data-src');
                img.removeAttribute('data-src');
            });
            dialog.showModal();
        });

        dialog.querySelector('button.close').addEventListener('click', function () {
            dialog.close();
        });

        // click on the backdrop closes the dialog
        dialog.addEventListener('click', function (evt) {
            if (evt.target === dialog) {
                dialog.close();
            }
        });

        dialog.querySelectorAll('.image-picker-list button').forEach(function (btn) {
            btn.addEventListener('click', function () {
                dialog.close();
                textarea.setSelectionRange(selStart, selEnd);
                insertAtCursor(textarea, imageMarkdown(btn.getAttribute('data-name')));
            });
        });
    };

    return lib;
});
