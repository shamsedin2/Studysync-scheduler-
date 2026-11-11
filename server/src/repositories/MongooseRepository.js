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
    return toEntity(await this.model.findOne(filter).lean());
  }

  async findMany(filter = {}, { sort } = {}) {
    const docs = await this.model.find(filter).sort(sort || {}).lean();
    return docs.map(toEntity);
  }

  async updateOne(filter, updates) {
    const doc = await this.model
      .findOneAndUpdate(filter, { $set: updates }, { new: true, runValidators: true })
      .lean();
    return toEntity(doc);
  }

  async updateMany(filter, updates) {
    const result = await this.model.updateMany(filter, { $set: updates });
    return result.modifiedCount;
  }

  async count(filter = {}) {
    return this.model.countDocuments(filter);
  }
}

module.exports = { MongooseRepository, toEntity };
