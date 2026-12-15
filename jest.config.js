export default {
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/src/test/polyfills.js'],
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.js'],
  // Pages import their stylesheet as text (`page.css?inline`); tests don't need it.
  moduleNameMapper: { '\\.css(\\?inline)?$': '<rootDir>/src/test/cssStub.js' },
  // bcryptjs is published as ES modules, so Babel has to transform it too.
  transformIgnorePatterns: ['/node_modules/(?!bcryptjs/)'],
  collectCoverageFrom: ['src/**/*.{js,jsx}', '!src/test/**', '!src/main.jsx'],
};
