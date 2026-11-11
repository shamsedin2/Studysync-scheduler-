const mongoose = require('mongoose');

/**
 * Converts a lean Mongoose document into a plain entity:
 *  - `_id` becomes a string `id`
 *  - ObjectId references (userId, courseId, …) become strings
 *  - internal `__v` is dropped
 * Services therefore never depend on Mongoose types.
 */
function toEntity(doc) {
  if (!doc) return null;
  const entity = {};
  for (const [key, value] of Object.entries(doc)) {
    if (key === '__v') continue;
    if (key === '_id') {
      entity.id = String(value);
    } else if (value instanceof mongoose.Types.ObjectId) {
      entity[key] = String(value);
    } else {
      entity[key] = value;
    }
  }
  return entity;
}

/**
 * Services filter by `id` (storage-agnostic); MongoDB calls it `_id`.
 * Returns null when an id is not a valid ObjectId, meaning "matches nothing",
 * so a malformed id yields a clean 404 instead of a database CastError.
 */
function toMongoFilter(filter = {}) {
  if (!('id' in filter)) return filter;
  const { id, ...rest } = filter;
  if (!mongoose.isValidObjectId(id)) return null;
  return { ...rest, _id: id };
}

/**
 * Design pattern: **Repository**.
 *
 * A repository hides *how* data is stored behind a small, storage-agnostic
 * interface (create / findById / findOne / findMany / updateOne / updateMany /
 * count). The business-logic layer (services) only talks to this interface.
 *
 * Two implementations exist:
 *  - MongooseRepository  → production, backed by MongoDB Atlas
 *  - InMemoryRepository  → tests, backed by a plain array
 * Swapping one for the other requires no change to the services.
 */
class MongooseRepository {
  constructor(model) {
    this.model = model;
  }

  async create(data) {
    const doc = await this.model.create(data);
    return toEntity(doc.toObject());
  }

  async findById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return toEntity(await this.model.findById(id).lean());
  }

  async findOne(filter) {
    const query = toMongoFilter(filter);
    if (!query) return null;
    return toEntity(await this.model.findOne(query).lean());
  }

  async findMany(filter = {}, { sort } = {}) {
    const query = toMongoFilter(filter);
    if (!query) return [];
    const docs = await this.model.find(query).sort(sort || {}).lean();
    return docs.map(toEntity);
  }

  async updateOne(filter, updates) {
    const query = toMongoFilter(filter);
    if (!query) return null;
    const doc = await this.model
      .findOneAndUpdate(query, { $set: updates }, { new: true, runValidators: true })
      .lean();
    return toEntity(doc);
  }

  async updateMany(filter, updates) {
    const query = toMongoFilter(filter);
    if (!query) return 0;
    const result = await this.model.updateMany(query, { $set: updates });
    return result.modifiedCount;
  }

  async count(filter = {}) {
    const query = toMongoFilter(filter);
    if (!query) return 0;
    return this.model.countDocuments(query);
  }
}

module.exports = { MongooseRepository, toEntity, toMongoFilter };
