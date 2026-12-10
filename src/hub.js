import { scenarios } from './scenarios.js';

export class HubDemo {
  constructor() {
    this.chats = new Map(scenarios.map(scenario => [scenario.id, {
      scenario,
      messages: new Map(scenario.messages.map(message => [message.id, message])),
      draft: '',
      revision: 0,
      translation: null,
      composer: null,
      pendingReceiptId: null,
    }]));
    this.activeChatId = scenarios[0].id;
    this.syncEnabled = true;
    this.outbox = new Map();
    this.nextReceiptNumber = 1;
  }

  get activeChat() {
    return this.chats.get(this.activeChatId);
  }

  selectChat(chatId) {
    if (this.chats.has(chatId)) this.activeChatId = chatId;
  }

  setSyncEnabled(enabled) {
    this.syncEnabled = enabled;
    return this.syncIncoming();
  }

  simulateIncoming() {
    const message = this.activeChat.scenario.incoming;
    this.outbox.set(message.id, { chatId: this.activeChatId, message });
    return this.syncIncoming();
  }

  syncIncoming() {
    if (!this.syncEnabled) return 0;

    let added = 0;
    for (const [eventId, { chatId, message }] of this.outbox) {
      const { messages } = this.chats.get(chatId);
      if (!messages.has(eventId)) {
        messages.set(eventId, message);
        added += 1;
      }
      this.outbox.delete(eventId);
    }
    return added;
  }

  useSampleDraft() {
    const { reply } = this.activeChat.scenario;
    this.editDraft(reply.ru.replace('{value}', reply.value));
  }

  editDraft(text) {
    const chat = this.activeChat;
    if (chat.draft === text) return;

    chat.draft = text;
    chat.revision += 1;
    chat.translation = null;
    chat.composer = null;
  }

  translateDraft() {
    const chat = this.activeChat;
    const { reply } = chat.scenario;
    const [prefix, suffix] = reply.ru.split('{value}');
    const draft = chat.draft.trim();
    if (!draft.startsWith(prefix) || !draft.endsWith(suffix)) return null;

    const value = draft.slice(prefix.length, draft.length - suffix.length);
    if (!/^[1-9][0-9]{0,3}$/.test(value)) return null;

    chat.translation = {
      zh: reply.zh.replace('{value}', value),
      back: reply.back.replace('{value}', value),
      revision: chat.revision,
    };
    return chat.translation;
  }

  insertDraft() {
    const chat = this.activeChat;
    if (chat.translation?.revision !== chat.revision) return false;

    chat.composer = chat.translation;
    return true;
  }

  sendDraft() {
    const chat = this.activeChat;
    if (chat.pendingReceiptId || chat.composer?.revision !== chat.revision) return null;

    const receiptId = `demo-reply-${this.nextReceiptNumber++}`;
    chat.messages.set(receiptId, {
      id: receiptId,
      zh: chat.composer.zh,
      ru: chat.composer.back,
      receipt: 'pending',
    });
    chat.pendingReceiptId = receiptId;
    this.editDraft('');
    return receiptId;
  }

  observeReceipt(chatId, receiptId) {
    const chat = this.chats.get(chatId);
    if (!receiptId || chat?.pendingReceiptId !== receiptId) return false;

    chat.messages.get(receiptId).receipt = 'confirmed';
    chat.pendingReceiptId = null;
    return true;
  }
}
