module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.test.js'],
  moduleFileExtensions: ['js', 'json'],
  collectCoverageFrom: [
    'controllers/**/*.js',
    'services/**/*.js',
    '!services/adapters/bridge.js',
  ],
  coverageDirectory: 'coverage',
  verbose: true,
};
