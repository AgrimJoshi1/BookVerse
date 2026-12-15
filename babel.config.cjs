// Only used by Jest: turns JSX and ES modules into something Node can run.
// (Vite does its own transform for dev and build.)
module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
  ],
};
