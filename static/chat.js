const chatBox = document.getElementById('chat-box');
const input = document.getElementById('user-input');
const sendButton = document.getElementById('send-btn');
let currentSessionId = crypto.randomUUID();
let busy = false;
let failedMessage = null;

// Render a small Markdown subset using DOM nodes: untrusted text never becomes HTML.
function inlineText(parent, text) {
    for (const part of text.split(/(\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|`[^`\n]+`)/g)) {
        if (part.startsWith('**') && part.endsWith('**')) {
            const strong = document.createElement('strong'); strong.textContent = part.slice(2, -2); parent.append(strong);
        } else if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
            const em = document.createElement('em'); em.textContent = part.slice(1, -1); parent.append(em);
        } else if (part.startsWith('`') && part.endsWith('`')) {
            const code = document.createElement('code'); code.textContent = part.slice(1, -1); parent.append(code);
        } else parent.append(document.createTextNode(part));
    }
}
function formatReply(parent, text) {
    let list = null, paragraph = null;
    for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
        if (!line.trim()) { list = null; paragraph = null; continue; }
        const heading = line.match(/^#{1,6}\s+(.+)$/);
        const item = line.match(/^(\s*)(?:([-*])|(\d+)[.)])\s+(.+)$/);
        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { list = null; paragraph = null; continue; }
        if (heading) {
            const h = document.createElement('h3'); inlineText(h, heading[1]); parent.append(h); list = null; paragraph = null;
        } else if (item) {
            const type = item[2] ? 'UL' : 'OL';
            const li = document.createElement('li'); inlineText(li, item[4]); paragraph = null;
            // An indented bullet is a note on the item above, so the numbering around it continues.
            if (item[1].length > 1 && list) {
                const owner = list.lastElementChild;
                let notes = owner.querySelector('ul');
                if (!notes) { notes = document.createElement('ul'); owner.append(notes); }
                notes.append(li); continue;
            }
            if (!list || list.tagName !== type) {
                list = document.createElement(type.toLowerCase()); parent.append(list);
                if (item[3]) list.start = Number(item[3]);
            }
            list.append(li);
        } else {
            list = null;
            if (!paragraph) { paragraph = document.createElement('p'); parent.append(paragraph); }
            else paragraph.append(document.createElement('br'));
            inlineText(paragraph, line);
        }
    }
}
function addMessageToUI(text, sender, isLoading = false) {
    const message = document.createElement('article'); message.className = `message ${sender}`;
    const avatar = document.createElement('div'); avatar.className = 'avatar'; avatar.setAttribute('aria-hidden', 'true'); avatar.textContent = sender === 'bot' ? 'G' : 'Y';
    const body = document.createElement('div'); body.className = 'message-body';
    const label = document.createElement('span'); label.className = 'message-label'; label.textContent = sender === 'bot' ? 'GYM BRO' : 'YOU';
    const content = document.createElement('div'); content.className = 'text';
    body.append(label, content); message.append(avatar, body);
    if (isLoading) {
        message.classList.add('loading'); content.textContent = 'Gym Bro sedang fikir';
        const dots = document.createElement('span'); dots.className = 'typing-dots'; dots.setAttribute('aria-hidden', 'true'); dots.textContent = '•••'; content.append(dots);
    } else if (sender === 'bot') {
        formatReply(content, text);
        const copy = document.createElement('button'); copy.className = 'copy-reply'; copy.type = 'button'; copy.textContent = 'Copy reply';
        copy.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { copy.textContent = 'Unable to copy'; }
            setTimeout(() => { copy.textContent = 'Copy reply'; }, 1800);
        }); body.append(copy);
    } else content.textContent = text;
    chatBox.append(message); chatBox.scrollTop = chatBox.scrollHeight; return message;
}
async function api(path, body) {
    const response = await fetch(path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(55000) });
    if (response.status === 401) { location.assign('/login'); throw new Error('Sila login semula.'); }
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Tak dapat sambung sekarang. Cuba lagi sebentar.');
    return data;
}
function setBusy(value) {
    busy = value; sendButton.disabled = value; input.disabled = value; document.querySelector('.new-chat-btn').disabled = value; chatBox.setAttribute('aria-busy', String(value));
}
function showError(error) {
    document.getElementById('error-text').textContent = error.name === 'TimeoutError' ? 'Balasan mengambil masa terlalu lama. Cuba semula.' : error.message;
    document.getElementById('chat-error').hidden = false;
}
async function sendMessage(retry = false) {
    if (busy) return;
    const text = retry ? failedMessage : input.value.trim(); if (!text) return;
    document.getElementById('chat-error').hidden = true;
    if (!retry) addMessageToUI(text, 'user');
    input.value = ''; input.style.height = 'auto'; setBusy(true);
    const loading = addMessageToUI('', 'bot', true);
    try {
        const data = await api('/api/chat', { message: text, session_id: currentSessionId });
        if (!data.reply) throw new Error('Balasan kosong. Cuba hantar semula.');
        loading.remove(); addMessageToUI(data.reply, 'bot'); failedMessage = null; await loadSidebarHistory();
    } catch (error) { loading.remove(); failedMessage = text; showError(error); }
    finally { setBusy(false); input.focus(); }
}
async function loadSidebarHistory() {
    const container = document.getElementById('history-container');
    try {
        const { history } = await api('/api/get_history', {}); container.replaceChildren();
        if (!history.length) { const empty = document.createElement('p'); empty.className = 'history-empty'; empty.textContent = 'Your next chapter starts here.'; container.append(empty); }
        for (const chat of history) {
            const button = document.createElement('button'); button.type = 'button'; button.className = 'history-item'; button.textContent = chat.title;
            if (chat.session_id === currentSessionId) button.setAttribute('aria-current', 'true');
            button.addEventListener('click', () => loadOldChat(chat.session_id)); container.append(button);
        }
    } catch { container.textContent = 'History unavailable. Refresh to try again.'; }
}
function welcome() { addMessageToUI('Apa macam, bro? Ready untuk progress?\n\nAku boleh bantu dengan **workout**, **pemakanan**, dan **recovery**. Cerita sikit target kau hari ini.', 'bot'); }
function startNewChat() {
    if (busy) return;
    currentSessionId = crypto.randomUUID(); failedMessage = null; chatBox.replaceChildren(); welcome(); document.getElementById('chat-error').hidden = true; loadSidebarHistory(); input.focus();
}
async function loadOldChat(sessionId) {
    if (busy) return;
    setBusy(true);
    try {
        const data = await api('/api/load_chat', { session_id: sessionId }); currentSessionId = sessionId; failedMessage = null;
        document.getElementById('chat-error').hidden = true; chatBox.replaceChildren(); data.messages.forEach(m => addMessageToUI(m.text, m.sender === 'user' ? 'user' : 'bot')); await loadSidebarHistory();
        document.querySelector('.sidebar').classList.remove('is-open'); document.getElementById('history-toggle').setAttribute('aria-expanded', 'false');
    } catch (error) { showError(error); } finally { setBusy(false); }
}
document.getElementById('chat-form').addEventListener('submit', e => { e.preventDefault(); sendMessage(); });
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); } });
input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 160)}px`; });
document.getElementById('retry-btn').addEventListener('click', () => { if (failedMessage) sendMessage(true); else loadOldChat(currentSessionId); });
document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => { if (!busy) { input.value = button.dataset.prompt; input.focus(); } }));
document.getElementById('history-toggle').addEventListener('click', e => { const open = document.querySelector('.sidebar').classList.toggle('is-open'); e.currentTarget.setAttribute('aria-expanded', String(open)); });
document.getElementById('logout-btn').addEventListener('click', async () => {
    try { await api('/api/logout', {}); localStorage.removeItem('current_user'); location.assign('/login'); } catch (error) { showError(error); }
});
welcome();
api('/api/me').then(user => { document.getElementById('display-username').textContent = user.username; loadSidebarHistory(); }).catch(showError);
