const { MongooseRepository } = require('./MongooseRepository');
const { InMemoryRepository } = require('./InMemoryRepository');
const User = require('../models/User');
const Course = require('../models/Course');

/** Production repositories, backed by MongoDB through Mongoose. */
function createMongooseRepositories() {
  return {
    userRepository: new MongooseRepository(User),
    courseRepository: new MongooseRepository(Course),
  };
}

/** Test repositories, backed by memory. Mirrors schema defaults + unique index. */
function createInMemoryRepositories() {
  return {
    userRepository: new InMemoryRepository({
      defaults: { availableHoursPerDay: 4, remindersEnabled: true, googleTokens: null },
      uniqueFields: ['email'],
    }),
    courseRepository: new InMemoryRepository({ defaults: { deletedAt: null } }),
  };
}

module.exports = { createMongooseRepositories, createInMemoryRepositories };
