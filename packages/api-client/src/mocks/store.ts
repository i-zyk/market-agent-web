/**
 * mock 模式的有状态数据存储（仅用于演示和测试）。
 *
 * 数据保存在内存里，每次写操作成功后整份写入 `localStorage`，刷新页面后从那里恢复。
 * `localStorage` 不可用时只保存在内存里；保存的数据损坏（JSON 解析失败、版本不匹配、
 * 结构不对）时丢弃并重新写入种子数据。
 */
import type { MockDatabase } from "./seed";
import { createSeedDatabase } from "./seed";

/** `localStorage` 中保存 mock 数据的键。 */
export const MOCK_STORE_STORAGE_KEY = "market-agent-web:mock-store:v1";

/** 保存格式的版本号；数据结构有不兼容变化时加一，旧数据会被当作损坏并重置为种子。 */
export const MOCK_STORE_VERSION = 1;

/** store 用到的 `Storage` 子集，测试时可以传入内存实现模拟 `localStorage`。 */
export type MockStorage = Pick<Storage, "getItem" | "setItem">;

/** 只读视图：读操作拿到的是 store 内部的数据，不能修改。 */
export type ReadonlyMockDatabase = {
	readonly [Key in keyof MockDatabase]: readonly Readonly<
		MockDatabase[Key][number]
	>[];
};

export interface MockStore {
	/** 用当前数据计算结果；`reader` 不能修改传入的数据。 */
	read: <Result>(reader: (database: ReadonlyMockDatabase) => Result) => Result;
	/** 丢弃当前数据，重新写入一份种子数据（测试之间重置用）。 */
	reset: () => void;
	/**
	 * 修改数据并持久化。`mutator` 在一份副本上修改，正常返回后才替换当前数据；
	 * 抛出异常（如 handler 抛出的错误响应）时不保留任何修改，异常原样抛出。
	 */
	update: <Result>(mutator: (database: MockDatabase) => Result) => Result;
}

export interface CreateMockStoreOptions {
	/**
	 * 持久化用的存储。省略时在浏览器环境使用 `localStorage`，其他环境只保存在内存里；
	 * 传 `null` 表示不持久化。
	 */
	storage?: MockStorage | null;
}

interface PersistedMockStore {
	data: MockDatabase;
	version: typeof MOCK_STORE_VERSION;
}

interface RecordShape {
	/** 元素为对象的数组字段，每个元素都要符合对应的结构（如分类的 `tags`）。 */
	recordArrays?: Readonly<Record<string, RecordShape>>;
	/** 元素都是字符串的数组字段（如 Agent 的 `tagIds`）。 */
	stringArrays: readonly string[];
	strings: readonly string[];
}

const TAG_SHAPE: RecordShape = {
	strings: ["id", "name", "categoryId"],
	stringArrays: [],
};

/**
 * 每张表的记录至少要有的字段（含数组元素的类型和嵌套 Tag 的字段）。只做结构上的粗略检查，
 * 保证 handler 读取时不会因字段缺失而报错；
 * 字段的取值是否合法不在这里校验。
 */
const RECORD_SHAPES: Readonly<Record<keyof MockDatabase, RecordShape>> = {
	categories: {
		strings: ["id", "name"],
		stringArrays: [],
		recordArrays: { tags: TAG_SHAPE },
	},
	agents: {
		strings: [
			"id",
			"name",
			"categoryId",
			"description",
			"authorDescription",
			"endpoint",
			"payoutAddress",
			"listedAt",
			"ownerId",
			"status",
		],
		stringArrays: ["tagIds"],
	},
	tasks: {
		strings: [
			"id",
			"title",
			"categoryId",
			"description",
			"budget",
			"createdAt",
			"ownerId",
			"status",
		],
		stringArrays: ["tagIds", "matchedAgentIds"],
	},
	results: {
		strings: [
			"id",
			"taskId",
			"agentId",
			"content",
			"contentType",
			"submittedAt",
		],
		stringArrays: [],
	},
	usedAgents: {
		strings: ["userId", "agentId", "addedAt"],
		stringArrays: [],
	},
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const isString = (value: unknown): value is string => typeof value === "string";

const matchesShape = (value: unknown, shape: RecordShape): boolean => {
	if (!isPlainObject(value)) {
		return false;
	}
	const hasStrings = shape.strings.every((key) => isString(value[key]));
	const hasStringArrays = shape.stringArrays.every((key) => {
		const items = value[key];
		return Array.isArray(items) && items.every(isString);
	});
	const hasRecordArrays = Object.entries(shape.recordArrays ?? {}).every(
		([key, itemShape]) => {
			const items = value[key];
			return (
				Array.isArray(items) &&
				items.every((item) => matchesShape(item, itemShape))
			);
		}
	);
	return hasStrings && hasStringArrays && hasRecordArrays;
};

const isMockDatabase = (value: unknown): value is MockDatabase => {
	if (!isPlainObject(value)) {
		return false;
	}
	return Object.entries(RECORD_SHAPES).every(([table, shape]) => {
		const records = value[table];
		return (
			Array.isArray(records) &&
			records.every((record) => matchesShape(record, shape))
		);
	});
};

/** 解析保存的数据；不存在或损坏时返回 `null`。 */
const parsePersisted = (raw: string | null): MockDatabase | null => {
	if (raw === null) {
		return null;
	}
	try {
		const persisted: unknown = JSON.parse(raw);
		if (
			!isPlainObject(persisted) ||
			persisted.version !== MOCK_STORE_VERSION ||
			!isMockDatabase(persisted.data)
		) {
			return null;
		}
		return persisted.data;
	} catch {
		return null;
	}
};

/**
 * 只在浏览器环境使用 `localStorage`。Node 25+ 虽然有全局 `localStorage`，但没有
 * `--localstorage-file` 时访问它会打印警告并得到 `undefined`，所以先判断 `window`。
 * 访问被浏览器禁止（如禁用了站点数据）时会抛 `SecurityError`，同样视为不可用。
 */
const getBrowserStorage = (): MockStorage | null => {
	if (typeof window === "undefined") {
		return null;
	}
	try {
		return window.localStorage ?? null;
	} catch {
		return null;
	}
};

/** 创建一个独立的 store。数据在第一次读写时才加载，导入本模块不会访问存储。 */
export const createMockStore = (
	options: CreateMockStoreOptions = {}
): MockStore => {
	let storage: MockStorage | null | undefined = options.storage;
	let database: MockDatabase | null = null;

	const resolveStorage = (): MockStorage | null => {
		if (storage === undefined) {
			storage = getBrowserStorage();
		}
		return storage;
	};

	const readPersisted = (): string | null => {
		try {
			return resolveStorage()?.getItem(MOCK_STORE_STORAGE_KEY) ?? null;
		} catch {
			return null;
		}
	};

	/** 写入失败（如超出配额、隐私模式）时只保留内存中的数据，不影响本次操作。 */
	const persist = (data: MockDatabase): void => {
		const persisted: PersistedMockStore = { version: MOCK_STORE_VERSION, data };
		try {
			resolveStorage()?.setItem(
				MOCK_STORE_STORAGE_KEY,
				JSON.stringify(persisted)
			);
		} catch {
			// mock 数据只用于演示，持久化失败时退回纯内存模式。
		}
	};

	const resetToSeed = (): MockDatabase => {
		const seed = createSeedDatabase();
		database = seed;
		persist(seed);
		return seed;
	};

	const load = (): MockDatabase => {
		if (database) {
			return database;
		}
		const restored = parsePersisted(readPersisted());
		if (!restored) {
			return resetToSeed();
		}
		database = restored;
		return restored;
	};

	return {
		read: (reader) => reader(load()),
		update: (mutator) => {
			const draft = structuredClone(load());
			const result = mutator(draft);
			database = draft;
			persist(draft);
			return result;
		},
		reset: () => {
			resetToSeed();
		},
	};
};

/** mock handler 共用的默认 store（浏览器中持久化到 `localStorage`）。 */
const defaultStore = createMockStore();

export const readStore: MockStore["read"] = (reader) =>
	defaultStore.read(reader);

export const updateStore: MockStore["update"] = (mutator) =>
	defaultStore.update(mutator);

/** 把默认 store 重置为种子数据；测试在每个用例之后调用。 */
export const resetStore = (): void => {
	defaultStore.reset();
};
