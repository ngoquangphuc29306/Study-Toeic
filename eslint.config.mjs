import { defineConfig } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([{ ignores: ["references/**", "features/toeic-knowledge/generated/**"] }, {
    extends: [...next],
}]);
