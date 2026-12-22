import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vite.config.ts";

export default mergeConfig(base, defineConfig({ test: { exclude: ["**/node_modules/**", "src/unslop-design-rules.test.tsx"] } }));
