// .eslintrc.js (CommonJS, compatible ESLint v8)
module.exports = {
  root: true,
  ignorePatterns: ['frontend'],
  env: {
    node: true,
    es2021: true,
  },
  extends: [
    'standard'
  ],
  parserOptions: {
    ecmaVersion: 12,
    sourceType: 'module',
  },
  rules: {
    // Ajoute ici tes règles personnalisées si besoin
  },
};