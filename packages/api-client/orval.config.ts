import { defineConfig } from "orval";

export default defineConfig({
	marketAgent: {
		input: {
			target: "./openapi.yaml",
		},
		output: {
			mode: "tags-split",
			client: "react-query",
			httpClient: "fetch",
			workspace: "./src/generated/",
			target: "./endpoints",
			schemas: "./model",
			indexFiles: true,
			clean: true,
			mock: {
				indexMockFiles: true,
				generators: [{ type: "msw" }],
			},
			override: {
				mutator: {
					path: "../custom-fetch.ts",
					name: "customFetch",
				},
				fetch: {
					includeHttpResponseReturnType: false,
				},
			},
		},
	},
});
