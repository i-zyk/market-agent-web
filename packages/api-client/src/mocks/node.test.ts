import { afterAll, afterEach, beforeAll, expect, it } from "vitest";

import { configureApiClient, resetApiClientConfig } from "../custom-fetch";
import { listCategories } from "../generated";
import { server } from "./node";
import { resetStore } from "./store";

const API_BASE_URL = "http://localhost:8080";
const MIN_SEED_CATEGORIES = 3;

beforeAll(() => {
	server.listen({ onUnhandledRequest: "error" });
	configureApiClient({ baseUrl: API_BASE_URL });
});

afterEach(() => {
	server.resetHandlers();
	resetStore();
});

afterAll(() => {
	server.close();
	resetApiClientConfig();
});

it("answers generated request functions with the stateful mock handlers", async () => {
	const categories = await listCategories();

	expect(categories.length).toBeGreaterThanOrEqual(MIN_SEED_CATEGORIES);
});

it("returns 401 for endpoints that require a token", async () => {
	const response = await fetch(`${API_BASE_URL}/api/v1/me/agents`);

	expect(response.status).toBe(401);
});
