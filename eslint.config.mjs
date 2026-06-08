import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTypescript,
  {
    ignores: [".next/**", "build/**", "dist/**", "node_modules/**", "release/**", "electron/**"],
  },
];

export default eslintConfig;
