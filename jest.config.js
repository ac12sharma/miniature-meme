/**
 * Jest is scoped to the pure logic in `src/lib`. Those modules import only
 * `date-fns` and project types — no React Native or native Expo modules — so the
 * suite runs fast and deterministically in plain Node. We transform TypeScript
 * with Babel (via babel.config.js) and skip the heavyweight `jest-expo` preset,
 * which would try to load native modules the logic layer never touches.
 */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/src/lib/**/*.test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest',
  },
  transformIgnorePatterns: ['node_modules/(?!(date-fns)/)'],
};
