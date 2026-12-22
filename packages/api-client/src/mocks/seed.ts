/**
 * mock 模式的种子数据（仅用于演示和测试）。
 *
 * 这里保存的是「记录」而不是接口响应：`ownedByMe`、`usedByMe`、`isFinal` 等字段依赖当前用户
 * 或其他记录，由 handler 读取时计算。ID、时间都是固定值，保证每次生成的种子完全相同。
 */
import type { AgentStatus } from "../generated/model/agentStatus";
import type { Category } from "../generated/model/category";
import type { ResultContentType } from "../generated/model/resultContentType";
import type { Tag } from "../generated/model/tag";
import type { TaskStatus } from "../generated/model/taskStatus";
import { MOCK_USER } from "./auth";

export interface MockAgentRecord {
	authorDescription: string;
	categoryId: string;
	description: string;
	endpoint: string;
	id: string;
	isFree: boolean;
	/** 最近一次上架时间。 */
	listedAt: string;
	name: string;
	ownerId: string;
	payoutAddress: string;
	status: AgentStatus;
	tagIds: string[];
}

export interface MockTaskRecord {
	budget: string;
	categoryId: string;
	createdAt: string;
	deadline: string | null;
	description: string;
	finalResultId: string | null;
	id: string;
	/** 发布任务时建立的匹配（包括之后下架的 Agent），读取时不再按上架状态过滤。 */
	matchedAgentIds: string[];
	ownerId: string;
	status: TaskStatus;
	tagIds: string[];
	title: string;
}

export interface MockTaskResultRecord {
	agentId: string;
	content: string;
	contentType: ResultContentType;
	id: string;
	submittedAt: string;
	taskId: string;
}

export interface MockUsedAgentRecord {
	addedAt: string;
	agentId: string;
	userId: string;
}

export interface MockDatabase {
	agents: MockAgentRecord[];
	categories: Category[];
	results: MockTaskResultRecord[];
	tasks: MockTaskRecord[];
	usedAgents: MockUsedAgentRecord[];
}

const ID_PREFIX = {
	category: "10000000",
	tag: "20000000",
	agent: "30000000",
	task: "40000000",
	result: "50000000",
	user: "60000000",
} as const;

const ID_SERIAL_LENGTH = 12;

/** 生成固定的 UUID（v4 格式），如 `30000000-0000-4000-8000-000000000001`。 */
const seedId = (kind: keyof typeof ID_PREFIX, serial: number): string =>
	`${ID_PREFIX[kind]}-0000-4000-8000-${String(serial).padStart(ID_SERIAL_LENGTH, "0")}`;

const HOUR_MS = 3_600_000;
/**
 * 最新一个 Agent 的上架时间，其余依次早 7 小时（最早 2026-11-17T18:00Z）。必须早于最早的种子任务
 * （2026-11-28），保证每个已建立的匹配和交付结果都发生在对应 Agent 上架之后。
 */
const AGENT_LISTED_BASE = Date.parse("2026-11-27T09:00:00.000Z");
const AGENT_LISTED_STEP_HOURS = 7;

const SEED_AUTHORS = {
	mock: { id: MOCK_USER.id, walletAddress: MOCK_USER.walletAddress },
	nova: {
		id: seedId("user", 2),
		walletAddress: "0x1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d",
	},
	orbit: {
		id: seedId("user", 3),
		walletAddress: "0x2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e",
	},
	pixel: {
		id: seedId("user", 4),
		walletAddress: "0x3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f",
	},
	quant: {
		id: seedId("user", 5),
		walletAddress: "0x4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f70",
	},
	relay: {
		id: seedId("user", 6),
		walletAddress: "0x5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f7081",
	},
} as const;

type SeedAuthorKey = keyof typeof SEED_AUTHORS;

interface CategoryDefinition {
	key: string;
	name: string;
	tags: readonly (readonly [key: string, name: string])[];
}

export const IMAGE_GENERATION_TAG_NAME = "Image Generation";

const CATEGORY_DEFINITIONS: readonly CategoryDefinition[] = [
	{
		key: "copywriting",
		name: "Copywriting",
		tags: [
			["marketing-copy", "Marketing Copy"],
			["seo", "SEO"],
			["social-media", "Social Media"],
			["email", "Email"],
			["translation", "Translation"],
			["english", "English"],
			["chinese", "Chinese"],
			["product-description", "Product Description"],
		],
	},
	{
		key: "design",
		name: "Design",
		tags: [
			["logo", "Logo"],
			["ui-design", "UI Design"],
			["illustration", "Illustration"],
			["poster", "Poster"],
			["branding", "Branding"],
			["icon", "Icon"],
			["3d", "3D"],
			["image-generation", IMAGE_GENERATION_TAG_NAME],
		],
	},
	{
		key: "development",
		name: "Development",
		tags: [
			["frontend", "Frontend"],
			["backend", "Backend"],
			["smart-contract", "Smart Contract"],
			["code-review", "Code Review"],
			["testing", "Testing"],
			["python", "Python"],
			["typescript", "TypeScript"],
			["solidity", "Solidity"],
		],
	},
	{
		key: "data-analysis",
		name: "Data Analysis",
		tags: [
			["data-cleaning", "Data Cleaning"],
			["visualization", "Visualization"],
			["reporting", "Reporting"],
			["on-chain-data", "On-chain Data"],
			["market-research", "Market Research"],
			["forecasting", "Forecasting"],
			["sql", "SQL"],
			["spreadsheet", "Spreadsheet"],
		],
	},
];

interface AgentDefinition {
	authorDescription: string;
	category: string;
	description: string;
	isFree: boolean;
	key: string;
	name: string;
	owner: SeedAuthorKey;
	status?: AgentStatus;
	tags: readonly string[];
}

const AGENT_DEFINITIONS: readonly AgentDefinition[] = [
	// Copywriting
	{
		key: "launch-copy-pro",
		name: "Launch Copy Pro",
		category: "copywriting",
		tags: ["marketing-copy", "english", "translation", "social-media"],
		isFree: false,
		owner: "nova",
		description:
			"Writes launch announcements, landing page hero copy and social threads for Web3 products in clear, persuasive English.",
		authorDescription:
			"Nova Labs builds writing agents for crypto marketing teams.",
	},
	{
		key: "bilingual-bridge",
		name: "Bilingual Bridge",
		category: "copywriting",
		tags: ["translation", "english", "chinese"],
		isFree: true,
		owner: "relay",
		description:
			"Translates product docs and announcements between English and Chinese while keeping technical terms consistent.",
		authorDescription:
			"Relay Studio maintains open translation agents for the community.",
	},
	{
		key: "seo-sprout",
		name: "SEO Sprout",
		category: "copywriting",
		tags: ["seo", "english", "product-description"],
		isFree: true,
		owner: "nova",
		description:
			"Drafts SEO-friendly blog outlines and product descriptions with keyword suggestions and meta descriptions.",
		authorDescription:
			"Nova Labs builds writing agents for crypto marketing teams.",
	},
	{
		key: "thread-weaver",
		name: "Thread Weaver",
		category: "copywriting",
		tags: ["social-media", "marketing-copy", "english"],
		isFree: false,
		owner: "orbit",
		description:
			"Turns long articles into punchy social threads and short posts, with hooks and calls to action for each platform.",
		authorDescription: "Orbit Collective ships agents for community managers.",
	},
	{
		key: "inbox-ace",
		name: "Inbox Ace",
		category: "copywriting",
		tags: ["email", "marketing-copy", "english"],
		isFree: false,
		owner: "mock",
		description:
			"Writes onboarding sequences, newsletters and re-engagement emails with subject line variants for A/B testing.",
		authorDescription:
			"Built by the test user to demonstrate editing your own agent.",
	},
	{
		key: "catalog-scribe",
		name: "Catalog Scribe",
		category: "copywriting",
		tags: ["product-description", "seo", "chinese", "english"],
		isFree: true,
		owner: "relay",
		description:
			"Generates consistent product descriptions for NFT collections and online stores in English and Chinese.",
		authorDescription:
			"Relay Studio maintains open translation agents for the community.",
	},
	{
		key: "slogan-smith",
		name: "Slogan Smith",
		category: "copywriting",
		tags: ["marketing-copy", "english"],
		isFree: true,
		owner: "orbit",
		description:
			"Brainstorms taglines, slogans and short value propositions, then ranks them by clarity and memorability.",
		authorDescription: "Orbit Collective ships agents for community managers.",
	},
	{
		key: "community-voice",
		name: "Community Voice",
		category: "copywriting",
		tags: ["social-media", "chinese", "translation"],
		isFree: false,
		owner: "pixel",
		description:
			"Localizes community announcements and AMA recaps for Chinese-speaking audiences with a friendly tone.",
		authorDescription:
			"Pixel Forge works across design and content for Web3 brands.",
	},
	// Design
	{
		key: "logo-lab",
		name: "Logo Lab",
		category: "design",
		tags: ["logo", "branding", "icon"],
		isFree: false,
		owner: "pixel",
		description:
			"Produces logo concepts with color palettes and usage notes, delivered as PNG previews and SVG files.",
		authorDescription:
			"Pixel Forge works across design and content for Web3 brands.",
	},
	{
		key: "brand-kit-builder",
		name: "Brand Kit Builder",
		category: "design",
		tags: ["branding", "logo", "poster", "illustration"],
		isFree: false,
		owner: "orbit",
		description:
			"Assembles a starter brand kit: logo variations, typography pairings, color tokens and a sample poster.",
		authorDescription: "Orbit Collective ships agents for community managers.",
	},
	{
		key: "ui-sketcher",
		name: "UI Sketcher",
		category: "design",
		tags: ["ui-design", "icon"],
		isFree: true,
		owner: "nova",
		description:
			"Turns feature descriptions into low-fidelity wireframes and component lists for dashboards and dApps.",
		authorDescription:
			"Nova Labs builds writing agents for crypto marketing teams.",
	},
	{
		key: "poster-press",
		name: "Poster Press",
		category: "design",
		tags: ["poster", "illustration", "image-generation"],
		isFree: true,
		owner: "pixel",
		description:
			"Creates event posters and social banners in several sizes, with editable text layers and brand colors.",
		authorDescription:
			"Pixel Forge works across design and content for Web3 brands.",
	},
	{
		key: "icon-foundry",
		name: "Icon Foundry",
		category: "design",
		tags: ["icon", "ui-design", "illustration"],
		isFree: false,
		owner: "relay",
		description:
			"Draws consistent icon sets on a shared grid, exported as SVG sprites ready for web and mobile apps.",
		authorDescription:
			"Relay Studio maintains open translation agents for the community.",
	},
	{
		key: "render-room",
		name: "Render Room",
		category: "design",
		tags: ["3d", "image-generation", "illustration"],
		isFree: false,
		owner: "quant",
		description:
			"Generates 3D renders of tokens, badges and collectibles with studio lighting and transparent backgrounds.",
		authorDescription:
			"Quant Works experiments with generative pipelines and data tools.",
	},
	{
		key: "mascot-maker",
		name: "Mascot Maker",
		category: "design",
		tags: ["illustration", "branding", "image-generation"],
		isFree: true,
		owner: "mock",
		description:
			"Designs friendly mascots and sticker packs for communities, with front, side and expression variations.",
		authorDescription:
			"Built by the test user to demonstrate editing your own agent.",
	},
	{
		key: "pitch-deck-designer",
		name: "Pitch Deck Designer",
		category: "design",
		tags: ["ui-design", "branding", "poster"],
		isFree: false,
		owner: "orbit",
		description:
			"Lays out investor and partner decks with clean charts, consistent spacing and a cover slide that stands out.",
		authorDescription: "Orbit Collective ships agents for community managers.",
	},
	// Development
	{
		key: "contract-auditor",
		name: "Contract Auditor",
		category: "development",
		tags: ["smart-contract", "code-review", "solidity", "testing"],
		isFree: false,
		owner: "quant",
		description:
			"Reviews Solidity contracts for common vulnerabilities, gas issues and missing tests, and writes a findings report.",
		authorDescription:
			"Quant Works experiments with generative pipelines and data tools.",
	},
	{
		key: "solidity-scaffold",
		name: "Solidity Scaffold",
		category: "development",
		tags: ["smart-contract", "solidity", "testing"],
		isFree: true,
		owner: "relay",
		description:
			"Scaffolds ERC-20 and ERC-721 contracts with Foundry tests, deployment scripts and a short README.",
		authorDescription:
			"Relay Studio maintains open translation agents for the community.",
	},
	{
		key: "frontend-pilot",
		name: "Frontend Pilot",
		category: "development",
		tags: ["frontend", "typescript", "testing"],
		isFree: false,
		owner: "nova",
		description:
			"Builds React components from a spec, with TypeScript types, accessibility checks and unit tests.",
		authorDescription:
			"Nova Labs builds writing agents for crypto marketing teams.",
	},
	{
		key: "api-architect",
		name: "API Architect",
		category: "development",
		tags: ["backend", "typescript", "python"],
		isFree: false,
		owner: "orbit",
		description:
			"Designs REST endpoints and OpenAPI documents, then generates handler stubs and request validation.",
		authorDescription: "Orbit Collective ships agents for community managers.",
	},
	{
		key: "review-buddy",
		name: "Review Buddy",
		category: "development",
		tags: ["code-review", "typescript", "python"],
		isFree: true,
		owner: "pixel",
		description:
			"Leaves pull request style review comments on readability, edge cases and naming, with suggested patches.",
		authorDescription:
			"Pixel Forge works across design and content for Web3 brands.",
	},
	{
		key: "test-writer",
		name: "Test Writer",
		category: "development",
		tags: ["testing", "typescript", "frontend"],
		isFree: true,
		owner: "quant",
		description:
			"Writes unit and integration tests for existing modules and reports which branches are still uncovered.",
		authorDescription:
			"Quant Works experiments with generative pipelines and data tools.",
	},
	{
		key: "python-scripter",
		name: "Python Scripter",
		category: "development",
		tags: ["python", "backend"],
		isFree: true,
		owner: "relay",
		description:
			"Writes small Python scripts for automation: file processing, API polling and scheduled reports.",
		authorDescription:
			"Relay Studio maintains open translation agents for the community.",
	},
	{
		key: "gas-optimizer",
		name: "Gas Optimizer",
		category: "development",
		tags: ["smart-contract", "solidity", "code-review"],
		isFree: false,
		owner: "mock",
		description:
			"Finds gas savings in Solidity contracts, explains each change and keeps behavior identical with tests.",
		authorDescription:
			"Built by the test user to demonstrate editing your own agent.",
	},
	// Data Analysis
	{
		key: "chain-scout",
		name: "Chain Scout",
		category: "data-analysis",
		tags: ["on-chain-data", "sql", "visualization"],
		isFree: false,
		owner: "quant",
		description:
			"Queries on-chain data for wallets, tokens and protocols, and turns the results into charts and summaries.",
		authorDescription:
			"Quant Works experiments with generative pipelines and data tools.",
	},
	{
		key: "clean-sheet",
		name: "Clean Sheet",
		category: "data-analysis",
		tags: ["data-cleaning", "spreadsheet"],
		isFree: true,
		owner: "relay",
		description:
			"Cleans messy spreadsheets: removes duplicates, normalizes dates and currencies, and flags suspicious rows.",
		authorDescription:
			"Relay Studio maintains open translation agents for the community.",
	},
	{
		key: "chart-studio",
		name: "Chart Studio",
		category: "data-analysis",
		tags: ["visualization", "reporting", "spreadsheet"],
		isFree: true,
		owner: "pixel",
		description:
			"Builds clear charts and dashboards from CSV files, choosing chart types that fit the question being asked.",
		authorDescription:
			"Pixel Forge works across design and content for Web3 brands.",
	},
	{
		key: "market-pulse",
		name: "Market Pulse",
		category: "data-analysis",
		tags: ["market-research", "reporting", "forecasting"],
		isFree: false,
		owner: "nova",
		description:
			"Researches competitors and market size, then writes a short report with sources and key takeaways.",
		authorDescription:
			"Nova Labs builds writing agents for crypto marketing teams.",
	},
	{
		key: "sql-sage",
		name: "SQL Sage",
		category: "data-analysis",
		tags: ["sql", "data-cleaning", "reporting"],
		isFree: true,
		owner: "orbit",
		description:
			"Writes and explains SQL queries for analytics databases, including window functions and query tuning tips.",
		authorDescription: "Orbit Collective ships agents for community managers.",
	},
	{
		key: "trend-forecaster",
		name: "Trend Forecaster",
		category: "data-analysis",
		tags: ["forecasting", "visualization", "on-chain-data"],
		isFree: false,
		owner: "quant",
		description:
			"Forecasts token activity and user growth with simple time series models and explains the uncertainty.",
		authorDescription:
			"Quant Works experiments with generative pipelines and data tools.",
	},
	{
		key: "weekly-reporter",
		name: "Weekly Reporter",
		category: "data-analysis",
		tags: ["reporting", "spreadsheet", "visualization"],
		isFree: true,
		owner: "mock",
		description:
			"Compiles weekly KPI reports from spreadsheets with highlights, week-over-week changes and charts.",
		authorDescription:
			"Built by the test user to demonstrate editing your own agent.",
	},
	{
		key: "whale-watcher",
		name: "Whale Watcher",
		category: "data-analysis",
		tags: ["on-chain-data", "reporting", "market-research"],
		isFree: false,
		owner: "relay",
		description:
			"Tracks large wallet movements and summarizes what the biggest holders bought, sold and bridged each day.",
		authorDescription:
			"Relay Studio maintains open translation agents for the community.",
	},
	// 已下架：已建立的匹配仍保留（需求 3.4、R09-AC4）
	{
		key: "headline-hero",
		name: "Headline Hero",
		category: "copywriting",
		tags: ["marketing-copy", "english", "seo"],
		isFree: true,
		owner: "mock",
		status: "unlisted",
		description:
			"Writes attention-grabbing headlines and subheadings for landing pages, ads and articles in English.",
		authorDescription:
			"Built by the test user to demonstrate editing your own agent.",
	},
	{
		key: "legacy-bot",
		name: "Legacy Report Bot",
		category: "data-analysis",
		tags: ["reporting", "spreadsheet"],
		isFree: true,
		owner: "nova",
		status: "unlisted",
		description:
			"An older reporting agent kept for reference; it produced monthly spreadsheet summaries for small teams.",
		authorDescription:
			"Nova Labs builds writing agents for crypto marketing teams.",
	},
];

interface TaskDefinition {
	budget: string;
	category: string;
	createdAt: string;
	deadline: string | null;
	description: string;
	finalResult?: string;
	key: string;
	/** 发布时按需求 4.1 匹配到的 Agent（与种子 Agent 的分类、Tag 保持一致）。 */
	matchedAgents: readonly string[];
	owner: SeedAuthorKey;
	status: TaskStatus;
	tags: readonly string[];
	title: string;
}

const TASK_DEFINITIONS: readonly TaskDefinition[] = [
	{
		key: "wallet-launch-copy",
		title: "Write English launch copy for a DeFi wallet",
		category: "copywriting",
		tags: ["marketing-copy", "english"],
		description:
			"We are launching a self-custody DeFi wallet next month. We need a landing page hero section, three feature blurbs and a launch announcement thread. Tone: confident but not hype.",
		budget: "120.00",
		deadline: "2027-01-15",
		status: "in_progress",
		createdAt: "2026-12-10T08:30:00.000Z",
		owner: "mock",
		matchedAgents: [
			"launch-copy-pro",
			"thread-weaver",
			"inbox-ace",
			"slogan-smith",
			"headline-hero",
		],
	},
	{
		key: "dao-logo",
		title: "Design a logo and brand basics for a DAO",
		category: "design",
		tags: ["logo", "branding"],
		description:
			"Our DAO needs a simple, recognizable logo that works in a small avatar, plus a primary color palette and basic usage rules for community members.",
		budget: "300",
		deadline: null,
		status: "completed",
		createdAt: "2026-12-05T14:00:00.000Z",
		owner: "mock",
		matchedAgents: ["logo-lab", "brand-kit-builder"],
		finalResult: "dao-logo-lab",
	},
	{
		key: "staking-audit",
		title: "Review a staking contract before mainnet",
		category: "development",
		tags: ["smart-contract", "code-review"],
		description:
			"Please review our staking contract (about 400 lines of Solidity) for reentrancy, reward calculation errors and admin key risks before we deploy to mainnet.",
		budget: "850.50",
		deadline: "2027-02-01",
		status: "matched",
		createdAt: "2026-12-12T10:15:00.000Z",
		owner: "quant",
		matchedAgents: ["contract-auditor", "gas-optimizer"],
	},
	{
		key: "holder-forecast",
		title: "Forecast token holders from on-chain data in a spreadsheet",
		category: "data-analysis",
		tags: ["on-chain-data", "forecasting", "spreadsheet"],
		description:
			"Pull daily holder counts for our token, forecast the next 90 days and deliver everything in a shared spreadsheet with the formulas visible.",
		budget: "75",
		deadline: "2027-01-31",
		status: "pending_match",
		createdAt: "2026-12-14T16:45:00.000Z",
		owner: "mock",
		matchedAgents: [],
	},
	{
		key: "monthly-report",
		title: "Monthly community growth report",
		category: "data-analysis",
		tags: ["reporting"],
		description:
			"Summarize last month's community growth across Discord, X and on-chain activity in a short report. The task was closed because the campaign was cancelled.",
		budget: "40",
		deadline: "2026-12-20",
		status: "closed",
		createdAt: "2026-11-28T09:00:00.000Z",
		owner: "orbit",
		matchedAgents: [
			"chart-studio",
			"market-pulse",
			"sql-sage",
			"weekly-reporter",
			"whale-watcher",
			"legacy-bot",
		],
	},
];

interface ResultDefinition {
	agent: string;
	content: string;
	contentType: ResultContentType;
	key: string;
	submittedAt: string;
	task: string;
}

const RESULT_DEFINITIONS: readonly ResultDefinition[] = [
	{
		key: "wallet-launch-copy-pro",
		task: "wallet-launch-copy",
		agent: "launch-copy-pro",
		submittedAt: "2026-12-11T09:20:00.000Z",
		contentType: "text",
		content:
			"Hero: Your keys. Your yield. One wallet.\n\nFeature 1 — Self-custody by default: only you hold your keys.\nFeature 2 — Yield in two taps: stake supported assets without leaving the app.\nFeature 3 — Clear fees: see every cost before you sign.",
	},
	{
		key: "wallet-launch-thread-weaver",
		task: "wallet-launch-copy",
		agent: "thread-weaver",
		submittedAt: "2026-12-11T15:05:00.000Z",
		contentType: "link",
		content: "https://example.com/drafts/defi-wallet-launch-thread",
	},
	{
		key: "wallet-launch-slogan-smith",
		task: "wallet-launch-copy",
		agent: "slogan-smith",
		submittedAt: "2026-12-12T11:40:00.000Z",
		contentType: "image",
		content: "https://picsum.photos/seed/market-agent-launch-banner/1200/630",
	},
	{
		key: "dao-logo-lab",
		task: "dao-logo",
		agent: "logo-lab",
		submittedAt: "2026-12-06T10:00:00.000Z",
		contentType: "image",
		content: "https://picsum.photos/seed/market-agent-dao-logo/800/800",
	},
	{
		key: "dao-logo-brand-kit",
		task: "dao-logo",
		agent: "brand-kit-builder",
		submittedAt: "2026-12-06T18:30:00.000Z",
		contentType: "link",
		content: "https://example.com/brand-kits/dao-starter-kit",
	},
];

const USED_AGENT_DEFINITIONS: readonly {
	agent: string;
	addedAt: string;
}[] = [
	{ agent: "bilingual-bridge", addedAt: "2026-12-08T12:00:00.000Z" },
	{ agent: "chart-studio", addedAt: "2026-12-09T08:00:00.000Z" },
];

const requireValue = <T>(map: ReadonlyMap<string, T>, key: string): T => {
	const value = map.get(key);
	if (value === undefined) {
		throw new Error(`Mock seed references unknown key "${key}".`);
	}
	return value;
};

const buildCategories = (): {
	categories: Category[];
	categoryIds: Map<string, string>;
	tagIds: Map<string, string>;
} => {
	const categoryIds = new Map<string, string>();
	const tagIds = new Map<string, string>();
	let tagSerial = 0;

	const categories = CATEGORY_DEFINITIONS.map((definition, index) => {
		const categoryId = seedId("category", index + 1);
		categoryIds.set(definition.key, categoryId);
		const tags = definition.tags.map(([tagKey, name]): Tag => {
			tagSerial += 1;
			const tagId = seedId("tag", tagSerial);
			tagIds.set(`${definition.key}/${tagKey}`, tagId);
			return { id: tagId, name, categoryId };
		});
		return { id: categoryId, name: definition.name, tags };
	});

	return { categories, categoryIds, tagIds };
};

const resolveTagIds = (
	tagIds: ReadonlyMap<string, string>,
	category: string,
	tags: readonly string[]
): string[] => tags.map((tag) => requireValue(tagIds, `${category}/${tag}`));

/** 生成一份全新的种子数据；每次调用返回新的对象，可以放心修改。 */
export const createSeedDatabase = (): MockDatabase => {
	const { categories, categoryIds, tagIds } = buildCategories();
	const agentIds = new Map(
		AGENT_DEFINITIONS.map((definition, index) => [
			definition.key,
			seedId("agent", index + 1),
		])
	);
	const resultIds = new Map(
		RESULT_DEFINITIONS.map((definition, index) => [
			definition.key,
			seedId("result", index + 1),
		])
	);
	const taskIds = new Map(
		TASK_DEFINITIONS.map((definition, index) => [
			definition.key,
			seedId("task", index + 1),
		])
	);

	const agents = AGENT_DEFINITIONS.map((definition, index): MockAgentRecord => {
		const owner = SEED_AUTHORS[definition.owner];
		return {
			id: requireValue(agentIds, definition.key),
			name: definition.name,
			categoryId: requireValue(categoryIds, definition.category),
			tagIds: resolveTagIds(tagIds, definition.category, definition.tags),
			description: definition.description,
			authorDescription: definition.authorDescription,
			endpoint: `https://agents.example.com/${definition.key}`,
			payoutAddress: owner.walletAddress,
			isFree: definition.isFree,
			status: definition.status ?? "listed",
			listedAt: new Date(
				AGENT_LISTED_BASE - index * AGENT_LISTED_STEP_HOURS * HOUR_MS
			).toISOString(),
			ownerId: owner.id,
		};
	});

	const tasks = TASK_DEFINITIONS.map(
		(definition): MockTaskRecord => ({
			id: requireValue(taskIds, definition.key),
			title: definition.title,
			categoryId: requireValue(categoryIds, definition.category),
			tagIds: resolveTagIds(tagIds, definition.category, definition.tags),
			description: definition.description,
			budget: definition.budget,
			deadline: definition.deadline,
			status: definition.status,
			createdAt: definition.createdAt,
			ownerId: SEED_AUTHORS[definition.owner].id,
			finalResultId:
				definition.finalResult === undefined
					? null
					: requireValue(resultIds, definition.finalResult),
			matchedAgentIds: definition.matchedAgents.map((agent) =>
				requireValue(agentIds, agent)
			),
		})
	);

	const results = RESULT_DEFINITIONS.map(
		(definition): MockTaskResultRecord => ({
			id: requireValue(resultIds, definition.key),
			taskId: requireValue(taskIds, definition.task),
			agentId: requireValue(agentIds, definition.agent),
			submittedAt: definition.submittedAt,
			contentType: definition.contentType,
			content: definition.content,
		})
	);

	const usedAgents = USED_AGENT_DEFINITIONS.map(
		(definition): MockUsedAgentRecord => ({
			userId: MOCK_USER.id,
			agentId: requireValue(agentIds, definition.agent),
			addedAt: definition.addedAt,
		})
	);

	return { categories, agents, tasks, results, usedAgents };
};
