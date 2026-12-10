import { HubDemo } from './hub.js';

const hub = new HubDemo();
const chatList = document.querySelector('#chats');
const chatTitle = document.querySelector('#chat-title');
const messageList = document.querySelector('#messages');
const syncStatus = document.querySelector('#sync-status');
const queueStatus = document.querySelector('#queue-status');
const toggleSync = document.querySelector('#toggle-sync');
const draft = document.querySelector('#draft');
const translate = document.querySelector('#translate');
const translation = document.querySelector('#translation');
const translationZh = document.querySelector('#translation-zh');
const translationBack = document.querySelector('#translation-back');
const insert = document.querySelector('#insert');
const composer = document.querySelector('#composer');
const send = document.querySelector('#send');
const receipt = document.querySelector('#receipt');
const notice = document.querySelector('#notice');

function textElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

for (const { scenario } of hub.chats.values()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chat-button';
  button.dataset.chatId = scenario.id;
  button.append(
    textElement('strong', 'chat-name', scenario.name),
    textElement('span', 'chat-topic', scenario.topic),
  );
  button.addEventListener('click', () => {
    hub.selectChat(scenario.id);
    notice.textContent = '';
    render();
  });
  chatList.append(button);
}

function renderMessage(message) {
  const outgoing = Boolean(message.receipt);
  const item = document.createElement('li');
  item.className = outgoing ? 'message outbound' : 'message';
  const meta = textElement('div', 'message-meta', outgoing ? 'Исходящее' : 'Входящее');
  if (outgoing) {
    const confirmed = message.receipt === 'confirmed';
    meta.append(textElement('span', confirmed ? 'message-receipt confirmed' : 'message-receipt',
      confirmed ? 'Подтверждено' : 'Ожидает подтверждения'));
  } else {
    const time = textElement('time', 'message-time', message.time);
    time.dateTime = message.time;
    meta.append(time);
  }
  const original = textElement('p', 'message-original', message.zh);
  original.lang = 'zh-Hans';
  item.append(meta, original, textElement('p', 'message-translation', message.ru));
  return item;
}

function renderDraft() {
  const chat = hub.activeChat;
  if (draft.value !== chat.draft) draft.value = chat.draft;
  translate.disabled = !chat.draft.trim();
  translation.hidden = !chat.translation;
  translationZh.textContent = chat.translation?.zh ?? '';
  translationBack.textContent = chat.translation?.back ?? '';
  insert.disabled = !chat.translation;
  composer.textContent = chat.composer?.zh ?? 'Поле пустое';
  composer.lang = chat.composer ? 'zh-Hans' : 'ru';
  composer.classList.toggle('empty', !chat.composer);
  send.disabled = !chat.composer || Boolean(chat.pendingReceiptId);
  receipt.hidden = !chat.pendingReceiptId;
}

function render() {
  for (const button of chatList.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.chatId === hub.activeChatId));
  }
  const chat = hub.activeChat;
  chatTitle.textContent = chat.scenario.name;
  messageList.replaceChildren(...Array.from(chat.messages.values(), renderMessage));
  syncStatus.textContent = hub.syncEnabled ? 'Включена' : 'Приостановлена';
  syncStatus.dataset.enabled = String(hub.syncEnabled);
  queueStatus.textContent = `В очереди: ${hub.outbox.size}`;
  toggleSync.textContent = hub.syncEnabled ? 'Приостановить' : 'Возобновить';
  renderDraft();
}

toggleSync.addEventListener('click', () => {
  const added = hub.setSyncEnabled(!hub.syncEnabled);
  notice.textContent = hub.syncEnabled
    ? `Синхронизация возобновлена. Новых сообщений: ${added}.`
    : 'Входящие события будут ждать в очереди.';
  render();
});

document.querySelector('#simulate-incoming').addEventListener('click', () => {
  const added = hub.simulateIncoming();
  if (!hub.syncEnabled) {
    notice.textContent = 'Событие в очереди. Возобновите синхронизацию, чтобы увидеть его в чате.';
  } else {
    notice.textContent = added ? 'Сообщение появилось в чате.' : 'Это событие уже есть в чате.';
  }
  render();
});

document.querySelector('#use-sample').addEventListener('click', () => {
  hub.useSampleDraft();
  notice.textContent = '';
  renderDraft();
  draft.focus();
});

draft.addEventListener('input', () => {
  hub.editDraft(draft.value);
  notice.textContent = '';
  renderDraft();
});

translate.addEventListener('click', () => {
  const result = hub.translateDraft();
  notice.textContent = result
    ? 'Перевод готов. Проверьте его перед вставкой.'
    : 'Демо переводит фразу из примера. В ней можно изменить число от 1 до 9999.';
  renderDraft();
});

insert.addEventListener('click', () => {
  if (hub.insertDraft()) notice.textContent = 'Перевод в поле симулятора. Для отправки нажмите отдельную кнопку.';
  renderDraft();
});

send.addEventListener('click', () => {
  if (hub.sendDraft()) notice.textContent = 'Ответ появился в чате. Симулятор ждёт подтверждения.';
  render();
});

receipt.addEventListener('click', () => {
  if (hub.observeReceipt(hub.activeChatId, hub.activeChat.pendingReceiptId)) {
    notice.textContent = 'Симулятор подтвердил отправку.';
  }
  render();
});

render();
