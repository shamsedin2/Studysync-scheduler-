const { EventBus } = require('../../src/utils/EventBus');

describe('EventBus (Observer pattern)', () => {
  it('notifies every subscriber and awaits async handlers', async () => {
    const bus = new EventBus();
    const calls = [];
    bus.subscribe('thing.happened', async (payload) => {
      await new Promise((r) => setTimeout(r, 5));
      calls.push(['a', payload]);
    });
    bus.subscribe('thing.happened', (payload) => calls.push(['b', payload]));

    await bus.publish('thing.happened', 42);
    expect(calls).toEqual(expect.arrayContaining([['a', 42], ['b', 42]]));
  });

  it('supports unsubscribing and ignores events with no listeners', async () => {
    const bus = new EventBus();
    const handler = jest.fn();
    const unsubscribe = bus.subscribe('x', handler);
    expect(bus.listenerCount('x')).toBe(1);

    unsubscribe();
    await bus.publish('x', {});
    await bus.publish('nobody-listens', {});
    expect(handler).not.toHaveBeenCalled();
    expect(bus.listenerCount('x')).toBe(0);
  });

  it('propagates subscriber errors to the publisher', async () => {
    const bus = new EventBus();
    bus.subscribe('boom', () => {
      throw new Error('subscriber failed');
    });
    await expect(bus.publish('boom')).rejects.toThrow('subscriber failed');
  });
});
