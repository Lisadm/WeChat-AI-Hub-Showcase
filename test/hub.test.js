import assert from 'node:assert/strict';
import test from 'node:test';
import { HubDemo } from '../src/hub.js';

test('reconnection mirrors queued events in their own chats and ignores duplicates', () => {
  const hub = new HubDemo();
  hub.setSyncEnabled(false);
  hub.simulateIncoming();
  hub.simulateIncoming();
  assert.equal(hub.outbox.size, 1);
  assert.equal(hub.activeChat.messages.size, 2);

  hub.selectChat('drawing');
  hub.simulateIncoming();
  assert.equal(hub.setSyncEnabled(true), 2);
  assert.equal(hub.outbox.size, 0);
  assert.equal(hub.chats.get('samples').messages.size, 3);
  assert.equal(hub.activeChat.messages.size, 3);
  assert.equal(hub.simulateIncoming(), 0);
  assert.equal(hub.activeChat.messages.size, 3);
});

test('drafts stay with their chat and edits invalidate the translation and insertion', () => {
  const hub = new HubDemo();
  hub.useSampleDraft();
  const originalDraft = hub.activeChat.draft;
  assert.match(hub.translateDraft().zh, /24/);
  assert.equal(hub.insertDraft(), true);

  hub.selectChat('drawing');
  assert.equal(hub.activeChat.draft, '');
  assert.equal(hub.sendDraft(), null);
  hub.useSampleDraft();
  assert.match(hub.translateDraft().zh, /320 毫米/);
  hub.selectChat('samples');
  assert.equal(hub.activeChat.draft, originalDraft);

  hub.editDraft(originalDraft.replace('24', '36'));
  assert.equal(hub.sendDraft(), null);
  assert.equal(hub.insertDraft(), false);
  const translation = hub.translateDraft();
  assert.match(translation.zh, /36/);
  assert.match(translation.back, /36/);
  hub.editDraft('Свободный текст');
  assert.equal(hub.translateDraft(), null);
});

test('insertion does not send and only the matching receipt confirms one send', () => {
  const hub = new HubDemo();
  hub.useSampleDraft();
  hub.translateDraft();
  assert.equal(hub.sendDraft(), null);
  hub.insertDraft();
  assert.equal(hub.activeChat.messages.size, 2);

  const receiptId = hub.sendDraft();
  assert.equal(hub.sendDraft(), null);
  assert.equal(hub.activeChat.messages.get(receiptId).receipt, 'pending');
  assert.equal(hub.observeReceipt('drawing', receiptId), false);
  assert.equal(hub.observeReceipt('samples', 'another-receipt'), false);
  assert.equal(hub.observeReceipt('samples', receiptId), true);
  assert.equal(hub.observeReceipt('samples', receiptId), false);
  assert.equal(hub.activeChat.messages.get(receiptId).receipt, 'confirmed');
});
