const { errorHandler } = require('../../src/middleware/errorHandler');
const AppError = require('../../src/utils/AppError');

function run(err) {
  const req = { id: 'abc12345', method: 'GET', originalUrl: '/api/tasks' };
  const res = {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  errorHandler(err, req, res, () => {});
  return res;
}

describe('errorHandler', () => {
  let consoleError;
  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => consoleError.mockRestore());

  it('hides internal errors behind a generic 500 with the request id, and logs the detail', () => {
    const res = run(new Error('connection string mongodb://user:secret@host leaked'));
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      error: { message: 'Something went wrong. Please try again.', requestId: 'abc12345' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/secret/);
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('[abc12345]'), expect.any(Error));
  });

  it('passes operational errors through with their status and details', () => {
    const res = run(AppError.validation({ title: 'Title is required' }));
    expect(res.statusCode).toBe(422);
    expect(res.body.error).toEqual({
      message: 'Please fix the highlighted fields.',
      details: { title: 'Title is required' },
    });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('maps Mongo duplicate keys to 409 and bad ObjectIds to 400', () => {
    expect(run(Object.assign(new Error('dup'), { code: 11000 })).statusCode).toBe(409);
    expect(run(Object.assign(new Error('cast'), { name: 'CastError', path: 'courseId' })).body.error.message).toBe(
      'Invalid courseId'
    );
  });
});
