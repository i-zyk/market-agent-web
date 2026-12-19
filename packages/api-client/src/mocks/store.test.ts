import { afterEach, expect, it, vi } from "vitest";

import { createSeedDatabase } from "./seed";
import type { MockStorage, ReadonlyMockDatabase } from "./store";
import {
	createMockStore,
	MOCK_STORE_STORAGE_KEY,
	MOCK_STORE_VERSION,
} from "./store";

/** 内存实现的 `localStorage`；用同一个实例新建 store 即模拟刷新页面后重新加载。 */
const createMemoryStorage = (
	initial: Record<string, string> = {}
): MockStorage & { readonly items: Map<string, string> } => {
	const items = new Map(Object.entries(initial));
	return {
		items,
		getItem: (key) => items.get(key) ?? null,
		setItem: (key, value) => {
			items.set(key, value);
		},
	};
};

const readPersisted = (storage: { readonly items: Map<string, string> }) =>
	JSON.parse(storage.items.get(MOCK_STORE_STORAGE_KEY) ?? "null");

const RENAMED_AGENT = "Renamed Agent";

it("loads the seed on first read and persists it", () => {
	const storage = createMemoryStorage();
	const store = createMockStore({ storage });

	const agentCount = store.read((database) => database.agents.length);

	expect(agentCount).toBe(createSeedDatabase().agents.length);
	expect(readPersisted(storage)).toEqual({
		version: MOCK_STORE_VERSION,
		data: createSeedDatabase(),
	});
});

it("returns updates on later reads and keeps them after reloading", () => {
	const storage = createMemoryStorage();
	const store = createMockStore({ storage });

	const agentId = store.update((database) => {
		const [agent] = database.agents;
		if (!agent) {
			throw new Error("Seed has no agents.");
		}
		agent.name = RENAMED_AGENT;
		return agent.id;
	});
	const findName = (database: ReadonlyMockDatabase) =>
		database.agents.find((agent) => agent.id === agentId)?.name;

	expect(store.read(findName)).toBe(RENAMED_AGENT);
	expect(createMockStore({ storage }).read(findName)).toBe(RENAMED_AGENT);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

it("persists to window.localStorage by default and restores it in a fresh store", () => {
	// 模拟浏览器环境：不传 `storage`，store 应自己选用 `window.localStorage`。
	const localStorage = createMemoryStorage();
	vi.stubGlobal("window", { localStorage });

	const agentId = createMockStore().update((database) => {
		const [agent] = database.agents;
		if (!agent) {
			throw new Error("Seed has no agents.");
		}
		agent.name = RENAMED_AGENT;
		return agent.id;
	});

	expect(
		readPersisted(localStorage).data.agents.find(
			(agent: { id: string }) => agent.id === agentId
		)?.name
	).toBe(RENAMED_AGENT);
	expect(
		createMockStore().read(
			(database) => database.agents.find((agent) => agent.id === agentId)?.name
		)
	).toBe(RENAMED_AGENT);
});

it("keeps no changes when the mutator throws", () => {
	const storage = createMemoryStorage();
	const store = createMockStore({ storage });
	const failure = new Error("Validation failed");

	expect(() =>
		store.update((database) => {
			database.agents = [];
			throw failure;
		})
	).toThrow(failure);
	expect(store.read((database) => database.agents.length)).toBe(
		createSeedDatabase().agents.length
	);
	expect(
		createMockStore({ storage }).read((database) => database.agents.length)
	).toBe(createSeedDatabase().agents.length);
});

it("resets to the seed", () => {
	const storage = createMemoryStorage();
	const store = createMockStore({ storage });
	store.update((database) => {
		database.tasks = [];
	});

	store.reset();

	expect(store.read((database) => database.tasks.length)).toBe(
		createSeedDatabase().tasks.length
	);
	expect(readPersisted(storage).data).toEqual(createSeedDatabase());
});

const validData = createSeedDatabase();

it.each([
	["invalid JSON", "{not json"],
	["a non-object value", "null"],
	["another version", JSON.stringify({ version: 0, data: validData })],
	["missing data", JSON.stringify({ version: MOCK_STORE_VERSION })],
	[
		"a missing table",
		JSON.stringify({
			version: MOCK_STORE_VERSION,
			data: { ...validData, agents: undefined },
		}),
	],
	[
		"a broken record",
		JSON.stringify({
			version: MOCK_STORE_VERSION,
			data: { ...validData, tasks: [{ id: "task-without-fields" }] },
		}),
	],
	[
		"a broken nested tag",
		JSON.stringify({
			version: MOCK_STORE_VERSION,
			data: {
				...validData,
				categories: [{ id: "category", name: "Category", tags: [null] }],
			},
		}),
	],
])("resets %s to the seed and rewrites it", (_description, raw) => {
	const storage = createMemoryStorage({ [MOCK_STORE_STORAGE_KEY]: raw });
	const store = createMockStore({ storage });

	const database = store.read((current) => current);

	expect(database).toEqual(createSeedDatabase());
	expect(readPersisted(storage)).toEqual({
		version: MOCK_STORE_VERSION,
		data: createSeedDatabase(),
	});
});
