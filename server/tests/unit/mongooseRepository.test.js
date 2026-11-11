const mongoose = require('mongoose');
const { toEntity, toMongoFilter } = require('../../src/repositories/MongooseRepository');

describe('MongooseRepository helpers', () => {
  it('toEntity converts _id and ObjectId references to strings and drops __v', () => {
    const _id = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const due = new Date();

    const entity = toEntity({ _id, userId, title: 'Essay', dueDate: due, __v: 0 });

    expect(entity).toEqual({ id: String(_id), userId: String(userId), title: 'Essay', dueDate: due });
    expect(toEntity(null)).toBeNull();
  });

  it('toMongoFilter maps id to _id and leaves other filters untouched', () => {
    const id = new mongoose.Types.ObjectId().toString();
    expect(toMongoFilter({ id, userId: 'u1' })).toEqual({ _id: id, userId: 'u1' });
    expect(toMongoFilter({ userId: 'u1' })).toEqual({ userId: 'u1' });
  });

  it('toMongoFilter returns null (match nothing) for malformed ids', () => {
    expect(toMongoFilter({ id: 'not-an-object-id' })).toBeNull();
  });
});
