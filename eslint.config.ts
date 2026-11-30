import antfu from "@antfu/eslint-config";

export default antfu({
  stylistic: false,
  unocss: true,
  vue: {
    // https://github.com/antfu/eslint-config/issues/367
    sfcBlocks: {
      blocks: {
        styles: false,
      },
    },
  },
  ignores: ["**/vendor/**", "assets/**", "index.js"],
}).append({
  rules: {
    // Ignore rules clashing with Oxfmt
    "unicorn/number-literal-case": "off",
    "vue/html-closing-bracket-newline": "off",
    "vue/html-indent": "off",
    "vue/html-quotes": "off",
    "vue/html-self-closing": "off",
    "vue/multiline-html-element-content-newline": "off",
    "vue/singleline-html-element-content-newline": "off",
  },
});
