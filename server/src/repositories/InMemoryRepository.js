const crypto = require('crypto');

/** Generates a 24-char hex id so it looks exactly like a MongoDB ObjectId. */
const generateId = () => crypto.randomBytes(12).toString('hex');

/**
 * Equality matching that mirrors MongoDB semantics for the simple filters the
 * services use. `{ deletedAt: null }` matches documents where the field is
 * null OR missing, just like MongoDB.
 */
function matches(record, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = record[key];
    if (expected === null) return actual == null;
    if (expected instanceof Date) return actual instanceof Date && +actual === +expected;
    return actual === expected;
  });
}

function compare(a, b) {
  if (a instanceof Date) a = a.getTime();
  if (b instanceof Date) b = b.getTime();
  if (a === b) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a > b ? 1 : -1;
}

/**
 * Deep copy so callers can never mutate stored records by reference.
 * (Hand-written rather than structuredClone so Dates keep the current realm's
 * prototype — important inside Jest's sandbox.)
 */
function deepCopy(value) {
  if (value instanceof Date) return new Date(value.getTime());
  if (Array.isArray(value)) return value.map(deepCopy);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deepCopy(v)]));
  }
  return value;
}

const clone = (record) => (record ? deepCopy(record) : null);

/**
 * In-memory implementation of the Repository interface (see
 * MongooseRepository). Used by the test suite so API tests run without a
 * database. It can also enforce unique fields, mimicking a unique index.
 */
class InMemoryRepository {
  constructor({ defaults = {}, uniqueFields = [] } = {}) {
    this.records = [];
    this.defaults = defaults;
    this.uniqueFields = uniqueFields;
  }

  async create(data) {
    for (const field of this.uniqueFields) {
      if (this.records.some((r) => r[field] === data[field])) {
        const error = new Error(`Duplicate key: ${field}`);
        error.code = 11000;
        throw error;
      }
    }
    const now = new Date();
    const record = {
      ...deepCopy(this.defaults),
      ...deepCopy(data),
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    };
    this.records.push(record);
    return clone(record);
  }

  async findById(id) {
    return clone(this.records.find((r) => r.id === id));
  }

  async findOne(filter) {
    return clone(this.records.find((r) => matches(r, filter)));
  }

  async findMany(filter = {}, { sort } = {}) {
    const results = this.records.filter((r) => matches(r, filter));
    if (sort) {
      const keys = Object.entries(sort);
      results.sort((a, b) => {
        for (const [key, direction] of keys) {
          const result = compare(a[key], b[key]) * direction;
          if (result !== 0) return result;
        }
        return 0;
      });
    }
    return results.map(clone);
  }

  async updateOne(filter, updates) {
    const record = this.records.find((r) => matches(r, filter));
    if (!record) return null;
    Object.assign(record, deepCopy(updates), { updatedAt: new Date() });
    return clone(record);
  }

  async updateMany(filter, updates) {
    const targets = this.records.filter((r) => matches(r, filter));
    targets.forEach((r) => Object.assign(r, deepCopy(updates), { updatedAt: new Date() }));
    return targets.length;
  }

  async count(filter = {}) {
    return this.records.filter((r) => matches(r, filter)).length;
  }
}

module.exports = { InMemoryRepository };
