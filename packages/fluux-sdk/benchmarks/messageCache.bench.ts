import { bench, describe, vi, beforeEach, afterEach } from 'vitest';
import { iterateAllMessages, iterateAllRoomMessages, saveMessages, saveRoomMessages, _resetDBForTesting } from '../src/utils/messageCache';
import { Message, RoomMessage } from '../src/core/types';
import 'fake-indexeddb/auto'; // Mock indexeddb if needed, though happy-dom might have it. Let's see.

const generateMessages = (count: number): Message[] => {
  const messages: Message[] = [];
  for (let i = 0; i < count; i++) {
    messages.push({
      id: `msg-${i}`,
      conversationId: `conv-${i % 10}`,
      from: `user${i % 5}@example.com`,
      body: `Message body ${i}`,
      timestamp: new Date(),
      direction: 'in',
    });
  }
  return messages;
};

describe('iterateAllMessages', () => {
  beforeEach(async () => {
    _resetDBForTesting();
    // we need an environment with indexeddb.
    const msgs = generateMessages(1000);
    await saveMessages(msgs);
  });

  afterEach(() => {
    _resetDBForTesting();
  });

  bench('iterateAllMessages (with async work)', async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    await iterateAllMessages(10, async (batch) => {
      // Simulate some async work taking 10ms per batch
      await sleep(10);
    });
  }, { time: 5000 });
});
