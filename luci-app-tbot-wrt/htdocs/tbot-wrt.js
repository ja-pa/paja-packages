'use strict';
'require view';
'require rpc';
'require ui';
'require poll';

var loadConfig = rpc.declare({ object: 'luci.tbot-wrt', method: 'load', expect: { '': {} } });
var saveConfig = rpc.declare({ object: 'luci.tbot-wrt', method: 'save', params: ['request'], expect: { '': {} } });
var readScript = rpc.declare({ object: 'luci.tbot-wrt', method: 'script', params: ['command', 'revision'], expect: { '': {} } });
var testScript = rpc.declare({ object: 'luci.tbot-wrt', method: 'test_script', params: ['command', 'revision'], expect: { '': {} } });
var generate = rpc.declare({ object: 'luci.tbot-wrt', method: 'generate', params: ['user_id'], expect: { '': {} } });
var getStatus = rpc.declare({ object: 'luci.tbot-wrt', method: 'status', expect: { '': {} } });
var service = rpc.declare({ object: 'luci.tbot-wrt', method: 'service', params: ['action'], expect: { '': {} } });
var fieldId = 0;

function unpack(result) {
    if (!result.ok) throw new Error(result.error || 'Request failed.');
    return result.data;
}

function input(value, type) {
    return E('input', { type: type || 'text', 'class': 'cbi-input-text', value: value == null ? '' : String(value) });
}

function field(label, control, help) {
    control.id = 'tbot-field-' + (++fieldId);
    return E('div', { 'class': 'cbi-value' }, [
        E('label', { 'class': 'cbi-value-title', 'for': control.id }, label),
        E('div', { 'class': 'cbi-value-field' }, [control,
            help ? E('div', { 'class': 'cbi-value-description' }, help) : ''
        ])
    ]);
}

function button(label, handler, style) {
    return E('button', { type: 'button', 'class': 'cbi-button ' + (style || 'cbi-button-neutral'), click: handler }, label);
}

function select(values, value) {
    return E('select', { 'class': 'cbi-input-select' }, values.map(function(pair) {
        return E('option', { value: pair[0], selected: pair[0] === value ? '' : null }, pair[1]);
    }));
}

function idList(values) {
    return E('textarea', { rows: 3, 'class': 'cbi-input-textarea', spellcheck: 'false' }, values.join('\n'));
}

function parseIds(control, positive) {
    var values = control.value.split(/[\s,;]+/).filter(Boolean);
    if (!values.length || values.some(function(value) { return !(positive ? /^[1-9][0-9]*$/ : /^-?[1-9][0-9]*$/).test(value); }))
        throw new Error('Enter at least one valid ID, one per line.');
    return values; // Keep decimal strings: JavaScript numbers cannot represent all int64 IDs.
}

function table(titles, body, label) {
    return E('div', { style: 'overflow-x:auto' }, E('table', { 'class': 'table cbi-section-table', 'aria-label': label }, [
        E('thead', {}, E('tr', { 'class': 'tr table-titles' }, titles.map(function(title) {
            return E('th', { 'class': 'th', scope: 'col' }, title);
        }))), body
    ]));
}

function cell(title, content) { return E('td', { 'class': 'td', 'data-title': title }, content); }

return view.extend({
    handleSave: null,
    handleSaveApply: null,
    handleReset: null,

    load: function() {
        return loadConfig().then(unpack).then(function(data) { return { data: data }; })
            .catch(function(error) { return { error: error.message }; });
    },

    notify: function(error) { ui.addNotification(null, E('p', {}, error.message || String(error)), 'error'); },

    operation: function(work) {
        if (this.busy || !this.writable) return Promise.resolve();
        this.busy = true;
        this.controls.disabled = true;
        return Promise.resolve().then(work).catch(this.notify.bind(this)).finally(L.bind(function() {
            this.busy = false;
            this.controls.disabled = !this.writable;
        }, this));
    },

    refreshStatus: function() {
        return getStatus().then(unpack).then(L.bind(function(state) {
            this.statusText.textContent = (state.running ? 'Process is running.' : 'Process is not running.') +
                (state.enabled ? ' Autostart is enabled.' : ' Autostart is disabled.') +
                ' Process status does not confirm a connection to Telegram.';
            this.drawService(state);
        }, this)).catch(L.bind(function(error) {
            this.statusText.textContent = 'Service status is unavailable: ' + error.message;
            this.drawService(null);
        }, this));
    },

    drawService: function(state) {
        this.serviceBody.textContent = '';
        var actions = state ? [[state.running ? 'stop' : 'start', state.running ? 'Stop' : 'Start'],
            ['restart', 'Restart'], [state.enabled ? 'disable' : 'enable', state.enabled ? 'Disable autostart' : 'Enable autostart']] : [];
        this.serviceBody.appendChild(E('tr', { 'class': 'tr' }, [
            cell('Service', 'tbot-wrt'), cell('Process status', state ? (state.running ? 'Running' : 'Stopped') : 'Status unavailable'),
            cell('Autostart', state ? (state.enabled ? 'Enabled' : 'Disabled') : '—'),
            cell('PID', state && state.running && state.pid != null ? String(state.pid) : '—'),
            cell('Actions', actions.map(L.bind(function(pair) {
                var control = button(pair[1], L.bind(function() {
                    return this.operation(L.bind(function() {
                        return service(pair[0]).then(unpack).finally(this.refreshStatus.bind(this));
                    }, this));
                }, this));
                control.disabled = !this.writable;
                return control;
            }, this)))
        ]));
    },

    userRow: function(user) {
        var userId = input(user.user_id), secret = input('', 'password');
        userId.readOnly = user.secret_action === 'keep';
        userId.placeholder = 'Telegram user_id';
        secret.autocomplete = 'new-password';
        secret.placeholder = '32 Base32 characters';
        var action = select(user.secret_action === 'keep' ?
            [['keep', 'Keep saved secret'], ['replace', 'Replace secret']] :
            [['replace', 'New secret']], user.secret_action || 'replace');
        secret.disabled = action.value === 'keep';
        action.addEventListener('change', function() {
            secret.disabled = action.value === 'keep';
            if (secret.disabled) secret.value = '';
        });
        var row = E('div', { 'class': 'cbi-section' });
        row.readValue = function() {
            var value = { user_id: userId.value.trim(), secret_action: action.value };
            if (action.value === 'replace') value.secret = secret.value.trim();
            return value;
        };
        row.appendChild(field('Telegram user', userId));
        row.appendChild(field('Secret action', action));
        row.appendChild(field('2FA secret', secret));
        row.appendChild(button('Generate and show QR', L.bind(function() {
            return this.operation(L.bind(function() {
                return generate(userId.value.trim()).then(unpack).then(L.bind(function(data) {
                    action.value = 'replace'; secret.disabled = false; secret.value = data.secret;
                    var size = data.qr.length, scale = 6, canvas = E('canvas', {
                        width: (size + 8) * scale, height: (size + 8) * scale,
                        style: 'max-width:100%;height:auto', 'aria-label': 'QR code for authenticator app'
                    });
                    var context = canvas.getContext('2d');
                    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
                    context.fillStyle = '#000';
                    data.qr.forEach(function(line, y) {
                        for (var x = 0; x < line.length; x++)
                            if (line[x] === '1') context.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
                    });
                    ui.showModal('Set up 2FA — ' + data.user_id, [
                        E('p', {}, 'Scan the QR code with your authenticator app. The secret takes effect after saving and restarting the service.'),
                        canvas, E('p', {}, ['Manual secret: ', E('code', {}, data.secret)]),
                        E('p', {}, 'Closing this window keeps the new secret in the draft form. Use “Discard changes” to undo it.'),
                        E('div', { 'class': 'right' }, button('Close', ui.hideModal))
                    ]);
                }, this));
            }, this));
        }, this)));
        row.appendChild(button('Remove 2FA user', function() { row.remove(); }));
        return row;
    },

    editCommand: function(command) {
        if (!this.writable) return;
        var adding = !command;
        command = command || {};
        var name = input(command.name), description = input(command.description), script = input(command.script);
        var text = input(command.button ? command.button.text : '');
        var position = input(command.button ? command.button.row : 0, 'number');
        position.min = '0'; position.max = '100'; position.step = '1';
        name.required = description.required = script.required = true;
        name.pattern = '[a-z0-9_]+';
        var enabled = input('', 'checkbox'); enabled.checked = command.enabled !== false;
        var protectedCommand = input('', 'checkbox'); protectedCommand.checked = !!command.requires_2fa;
        var dialog = E('div', { 'class': 'cbi-section' });
        var commit = L.bind(function() {
            if (!Array.from(dialog.querySelectorAll('input')).every(function(control) { return control.reportValidity(); })) return;
            if (['start', 'help', 'version', 'auth', 'lock'].indexOf(name.value.trim()) >= 0 ||
                this.commandItems.some(function(item) { return item !== command && item.name === name.value.trim(); })) {
                this.notify(new Error('Command name is reserved or already exists.')); return;
            }
            var result = { original_name: command.original_name || '', name: name.value.trim(),
                description: description.value, script: script.value.trim(), requires_2fa: protectedCommand.checked, enabled: enabled.checked };
            if (text.value) result.button = { text: text.value, row: Number(position.value) };
            if (adding) this.commandItems.push(result);
            else this.commandItems.splice(this.commandItems.indexOf(command), 1, result);
            this.drawCommands(); ui.hideModal();
        }, this);
        dialog.appendChild(field('Command name', name, 'No slash; lowercase letters, digits and underscores.'));
        dialog.appendChild(field('Enabled', enabled, 'Disabled commands are unavailable in Telegram, even after 2FA. You can still test their scripts in LuCI. Use Save and apply for changes to take effect.'));
        dialog.appendChild(field('Description', description));
        dialog.appendChild(field('Script path', script, 'Changing the path or removing the last command discards pending edits to its script.'));
        dialog.appendChild(field('Button text', text, 'Leave empty for a command without a button.'));
        dialog.appendChild(field('Button row', position, 'Rows start at 0. Buttons with the same row number appear side by side. Empty rows are skipped. Built-in Help is on row 2. Use Save and apply to update the layout.'));
        dialog.appendChild(field('Require 2FA', protectedCommand));
        ui.showModal(adding ? 'Add command' : 'Edit command /' + command.name, [dialog,
            E('div', { 'class': 'right' }, [button('Cancel', ui.hideModal), button('Accept changes', commit, 'cbi-button-positive')])]);
    },

    savedScript: function(command) {
        return this.data.commands.find(function(saved) {
            return saved.original_name === command.original_name && saved.script === command.script;
        });
    },

    testScript: function(command) {
        var saved = this.savedScript(command);
        if (!saved || this.pendingScripts[saved.script_path]) {
            this.notify(new Error('Save the command and pending script changes first.')); return;
        }
        return this.operation(L.bind(function() {
            var state = E('p', {}, 'Script is running… (up to 10 seconds)'),
                output = E('pre', { style: 'max-height:60vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere' }),
                close = button('Close', ui.hideModal);
            close.disabled = true;
            ui.showModal('Test script /' + saved.name, [E('p', {}, saved.script_path), state, output,
                E('div', { 'class': 'right' }, close)]);
            return testScript(saved.original_name, this.data.revision).then(unpack).then(function(result) {
                state.textContent = result.timed_out ? 'Script exceeded the 10-second limit and was terminated.' :
                    (result.exit_code === 0 ? 'Script completed successfully.' : 'Script exited with code ' + result.exit_code + '.');
                output.textContent = result.output || '(No output)';
                if (result.truncated) state.textContent += ' Output was truncated to 64 KiB.';
            }).catch(function(error) { state.textContent = 'Test failed: ' + error.message; })
                .finally(function() { close.disabled = false; });
        }, this));
    },

    editScript: function(command) {
        var saved = this.savedScript(command);
        if (!saved) { this.notify(new Error('Save the new command or script path change first.')); return; }
        return this.operation(L.bind(function() {
            var existing = this.pendingScripts[saved.script_path];
            var fetch = existing ? Promise.resolve(existing) : readScript(saved.original_name, this.data.revision).then(unpack);
            return fetch.then(L.bind(function(document) {
                var editor = E('textarea', { rows: 24, spellcheck: 'false', 'aria-label': 'Script content',
                    style: 'width:100%;font-family:monospace;white-space:pre;tab-size:4' }, document.content);
                ui.showModal('Edit script', [E('p', {}, document.path),
                    E('p', {}, 'Accept changes only stages the edits. The main Save button writes the script; the running bot uses it on the next command, without a restart.'),
                    editor, E('div', { 'class': 'right' }, [button('Cancel', ui.hideModal),
                        button('Accept changes', L.bind(function() {
                            var content = editor.value.replace(/\r\n/g, '\n');
                            var original = document.original != null ? document.original : document.content;
                            if (content === original) delete this.pendingScripts[document.path];
                            else this.pendingScripts[document.path] = { path: document.path, revision: document.revision,
                                content: content, original: original };
                            this.drawCommands(); ui.hideModal();
                        }, this), 'cbi-button-positive')])]);
            }, this));
        }, this));
    },

    drawCommands: function() {
        this.commandBody.textContent = '';
        Object.keys(this.pendingScripts).forEach(L.bind(function(path) {
            if (!this.commandItems.some(L.bind(function(command) {
                var saved = this.savedScript(command); return saved && saved.script_path === path;
            }, this))) delete this.pendingScripts[path];
        }, this));
        this.commandItems.forEach(L.bind(function(command) {
            var saved = this.savedScript(command);
            var changed = saved && this.pendingScripts[saved.script_path];
            var actions = [button('Edit', this.editCommand.bind(this, command)),
                button('Script', this.editScript.bind(this, command)),
                button('Remove', L.bind(function() { this.commandItems.splice(index, 1); this.drawCommands(); }, this))];
            actions[1].disabled = !saved;
            actions[1].title = saved ? 'Edit an existing bot shell script' : 'Save the command or path change first';
            var test = button('Test script', this.testScript.bind(this, command));
            test.disabled = !saved || !!changed;
            test.title = test.disabled ? 'Save the command and script changes first' :
                'Runs the saved script as root. Performs real actions, just like the bot command.';
            actions.push(test);
            actions.forEach(L.bind(function(action) { action.disabled = action.disabled || !this.writable; }, this));
            this.commandBody.appendChild(E('tr', { 'class': 'tr' }, [
                cell('Command', '/' + command.name), cell('Status', command.enabled === false ? 'Disabled' : 'Enabled'), cell('Description', command.description),
                cell('Button row', command.button ? String(command.button.row) : '—'),
                cell('Script', [E('span', { style: 'overflow-wrap:anywhere' }, command.script), changed ? E('strong', {}, ' • Modified') : '']),
                cell('2FA', command.requires_2fa ? 'Yes' : 'No'), cell('Actions', actions)
            ]));
        }, this));
        if (!this.commandItems.length) this.commandBody.appendChild(E('tr', { 'class': 'tr' },
            E('td', { 'class': 'td', colspan: 7 }, 'No custom commands.')));
    },

    drawEditor: function(data) {
        var activePane = this.editor.querySelector('[data-tab-title][data-tab-active="true"]');
        var activeTab = activePane ? activePane.getAttribute('data-tab') : 'general';
        this.data = data;
        this.commandItems = JSON.parse(JSON.stringify(data.commands)).map(function(command, index) {
            return { command: command, index: index };
        }).sort(function(a, b) {
            var left = a.command.button, right = b.command.button;
            if (!left || !right) return left ? -1 : right ? 1 : a.index - b.index;
            return left.row - right.row || a.index - b.index;
        }).map(function(item) { return item.command; });
        this.pendingScripts = Object.create(null);
        this.editor.textContent = '';
        this.token = input('', 'password'); this.token.autocomplete = 'new-password';
        this.tokenAction = select(data.token_present ? [['keep', 'Keep saved token'], ['replace', 'Replace token']] :
            [['replace', 'Enter token']], data.token_present ? 'keep' : 'replace');
        this.token.disabled = this.tokenAction.value === 'keep';
        this.tokenAction.addEventListener('change', L.bind(function() {
            this.token.disabled = this.tokenAction.value === 'keep';
            if (this.token.disabled) this.token.value = '';
        }, this));
        this.allowed = idList(data.allowed_user_ids);
        this.timeout = input(data.poll_timeout_seconds, 'number');
        this.timeout.min = '1'; this.timeout.max = '50'; this.timeout.step = '1'; this.timeout.required = true;
        this.chats = idList(data.chat_ids); this.socket = input(data.socket_path);
        var http = data.http || { enabled: false, listen_address: '127.0.0.1', port: 8088, username: '', password_present: false };
        this.httpEnabled = input('', 'checkbox'); this.httpEnabled.checked = http.enabled;
        this.httpAddress = input(http.listen_address); this.httpAddress.required = true;
        this.httpPort = input(http.port, 'number');
        this.httpPort.min = '1'; this.httpPort.max = '65535'; this.httpPort.step = '1'; this.httpPort.required = true;
        this.httpUsername = input(http.username); this.httpUsername.autocomplete = 'off';
        this.httpPassword = input('', 'password'); this.httpPassword.autocomplete = 'new-password';
        this.httpPasswordAction = select(http.password_present ? [['keep', 'Keep saved password'], ['replace', 'Replace password']] :
            [['keep', 'Password not set'], ['replace', 'Enter password']], 'keep');
        var updateHttp = L.bind(function() {
            this.httpUsername.required = this.httpEnabled.checked;
            this.httpPassword.disabled = this.httpPasswordAction.value === 'keep';
            this.httpPassword.required = this.httpEnabled.checked && !this.httpPassword.disabled;
            if (this.httpPassword.disabled) this.httpPassword.value = '';
        }, this);
        this.httpPasswordAction.addEventListener('change', updateHttp);
        this.httpEnabled.addEventListener('change', updateHttp);
        updateHttp();
        this.users = E('div', {}, data.two_factor_users.map(this.userRow.bind(this)));
        this.commandBody = E('tbody');
        this.commands = table(['Command', 'Status', 'Description', 'Button row', 'Script', '2FA', 'Actions'], this.commandBody, 'Commands');
        this.drawCommands();
        var sections = [
            ['general', 'General settings', [field('Token', this.tokenAction), field('New token', this.token),
                field('Allowed users', this.allowed, 'Telegram user_id determines who can run commands. One ID per line.'),
                field('Polling interval (seconds)', this.timeout)]],
            ['notifications', 'Notifications', [field('Destination chats', this.chats, 'chat_id determines where the bot sends notifications. Group IDs can be negative. One ID per line.'),
                field('Socket path', this.socket),
                E('h3', {}, 'HTTP API for LAN / VPN'),
                E('p', {}, 'HTTP sends the username, password and message unencrypted over the LAN. Use a trusted network or VPN. Changes require a bot restart.'),
                field('Enable HTTP API', this.httpEnabled),
                field('Listen IPv4 address', this.httpAddress, 'A specific local router address reachable from the LAN/VPN; 127.0.0.1 allows local access only.'),
                field('HTTP port', this.httpPort), field('HTTP username', this.httpUsername),
                field('HTTP password', this.httpPasswordAction), field('New HTTP password', this.httpPassword)]],
            ['two-factor', '2FA', [E('p', {}, 'Each 2FA user must also be an allowed user. Removing a row deletes the secret only when saved.'),
                this.users, button('Add 2FA user', L.bind(function() { this.users.appendChild(this.userRow({})); }, this))]],
            ['commands', 'Commands', [E('p', {}, 'Commands file: ' + data.commands_file + '. Change the path over SSH. Built-in commands cannot be edited.'),
                this.commands, button('Add command', this.editCommand.bind(this, null))]],
            ['service', 'Service', [this.servicePanel]]
        ];
        if (data.validation_warning) this.editor.appendChild(E('p', { 'class': 'alert-message warning' }, data.validation_warning));
        var panes = E('div', { 'class': 'cbi-map-tabbed' }, sections.map(function(section) {
            return E('div', { 'class': 'cbi-section', 'data-tab': section[0],
                'data-tab-title': section[1], 'data-tab-active': String(section[0] === activeTab) }, section[2]);
        }));
        this.editor.appendChild(panes);
        ui.tabs.initTabGroup(panes.childNodes);
        this.editor.appendChild(E('div', { 'class': 'cbi-page-actions' }, [
            button('Discard changes', L.bind(function() {
                return this.operation(L.bind(function() { return loadConfig().then(unpack).then(this.drawEditor.bind(this)); }, this));
            }, this)),
            button('Save', this.save.bind(this, false), 'cbi-button-save'),
            button('Save and apply', this.save.bind(this, true), 'cbi-button-apply')
        ]));
    },

    save: function(apply) {
        var octets = this.httpAddress.value.trim().split('.');
        this.httpAddress.setCustomValidity(octets.length === 4 && octets.every(function(part) {
            return /^(0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255;
        }) && Number(octets[0]) > 0 && Number(octets[0]) < 224 ? '' : 'Enter a specific unicast IPv4 address.');
        this.httpUsername.setCustomValidity(/[:\r\n\x00]/.test(this.httpUsername.value) ? 'Username must not contain a colon or line break.' : '');
        this.httpPasswordAction.setCustomValidity(this.httpEnabled.checked &&
            this.httpPasswordAction.value === 'keep' && !(this.data.http && this.data.http.password_present) ? 'Enter an HTTP password first.' : '');
        [[this.allowed, true], [this.chats, false]].forEach(function(pair) {
            pair[0].setCustomValidity('');
            try { parseIds(pair[0], pair[1]); }
            catch (error) { pair[0].setCustomValidity(error.message); }
        });
        var invalid = Array.from(this.controls.querySelectorAll('input,textarea,select')).find(function(control) {
            return !control.checkValidity();
        });
        if (invalid) {
            var pane = invalid.closest('[data-tab-title]');
            if (pane) this.editor.querySelector('.cbi-tabmenu [data-tab="' + pane.getAttribute('data-tab') + '"] a').click();
            requestAnimationFrame(function() { invalid.reportValidity(); });
            return;
        }
        return this.operation(L.bind(function() {
            var request = { revision: this.data.revision, token_action: this.tokenAction.value,
                allowed_user_ids: parseIds(this.allowed, true), chat_ids: parseIds(this.chats, false),
                poll_timeout_seconds: Number(this.timeout.value), socket_path: this.socket.value.trim(),
                http: { enabled: this.httpEnabled.checked, listen_address: this.httpAddress.value.trim(),
                    port: Number(this.httpPort.value), username: this.httpUsername.value,
                    password_action: this.httpPasswordAction.value },
                two_factor_users: Array.from(this.users.children).map(function(row) { return row.readValue(); }),
                commands: this.commandItems, apply: apply,
                scripts: Object.keys(this.pendingScripts).map(L.bind(function(path) {
                    var entry = this.pendingScripts[path];
                    var command = this.commandItems.find(L.bind(function(item) {
                        var saved = this.savedScript(item); return saved && saved.script_path === path;
                    }, this));
                    return { command: command.original_name, revision: entry.revision, content: entry.content };
                }, this)) };
            if (request.token_action === 'replace') request.token = this.token.value.trim();
            if (request.http.password_action === 'replace') request.http.password = this.httpPassword.value;
            return saveConfig(request).then(unpack).then(L.bind(function(data) {
                this.drawEditor(data);
                if (data.service_error) this.notify(new Error('Settings saved, but restart failed: ' + data.service_error));
                else ui.addNotification(null, E('p', {}, apply ? 'Settings saved and service restarted.' :
                    'Saved. The bot loads configuration after a restart; modified scripts are used on the next command.'), 'info');
                return this.refreshStatus();
            }, this));
        }, this));
    },

    render: function(loaded) {
        this.writable = L.hasViewPermission();
        this.statusText = E('p', {}, 'Loading service status…');
        this.editor = E('div');
        this.serviceBody = E('tbody');
        this.servicePanel = E('div', {}, [
            E('p', {}, 'Service actions use the saved configuration. Use “Save and apply” to apply pending changes.'),
            table(['Service', 'Process status', 'Autostart', 'PID', 'Actions'], this.serviceBody, 'Service')
        ]);
        this.drawService(null);
        this.controls = E('fieldset', { disabled: this.writable ? null : '' }, [this.editor]);
        if (loaded.error) this.editor.appendChild(E('div', {}, [E('p', { 'class': 'alert-message error' },
            'Cannot load configuration: ' + loaded.error + '. Fix the JSON over SSH and reload the page.'), this.servicePanel]));
        else this.drawEditor(loaded.data);
        poll.add(this.refreshStatus.bind(this), 5);
        this.refreshStatus();
        return E('div', { 'class': 'cbi-map' }, [E('h2', {}, 'Telegram bot'),
            E('p', {}, 'Settings are saved in JSON files. Generating a secret or editing the form does not change the running bot.'),
            this.statusText, this.controls]);
    }
});
