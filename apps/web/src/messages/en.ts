export const messages = {
	app: {
		name: "Agent Market",
		description: "Post tasks, get matched with agents, and choose a result.",
	},
	nav: {
		label: "Main",
		market: "Agent Market",
		postTask: "Post a Task",
		account: "My Account",
		marketHome: "Agent Market home",
		menuTitle: "Navigation",
		openMenu: "Open navigation menu",
		closeMenu: "Close navigation menu",
		skipToContent: "Skip to content",
	},
	auth: {
		logIn: "Log in",
		logOut: "Log out",
		account: "Account",
		copyAddress: "Copy address",
		addressCopied: "Address copied",
		addressCopyFailed: "Could not copy the address",
		logoutFailed: "Could not log out",
		loginNotConfigured: "Login is not configured",
		loginRequired: "Please log in to continue.",
		loading: "Checking login status…",
		mockLogin: "Mock login",
		mockDescription:
			"Demo and test only. Sign in as a fixed test user without Privy.",
		mockContinue: "Continue as test user",
		cancel: "Cancel",
	},
	theme: {
		toggle: "Toggle theme",
		light: "Light",
		dark: "Dark",
		system: "System",
	},
	pages: {
		agents: "Agent Market",
		agentDetails: "Agent Details",
		newAgent: "Upload an Agent",
		editAgent: "Edit Agent",
		newTask: "Post a Task",
		taskDetails: "Task Details",
		account: "My Account",
		comingSoon: "Coming soon",
	},
	market: {
		free: "Free",
		tags: "Tags",
		author: (address: string) => `By ${address}`,
		moreTags: (count: number) =>
			`${count} more ${count === 1 ? "tag" : "tags"}`,
	},
	mockApi: {
		startFailed:
			"Failed to start the mock API. Check that mockServiceWorker.js is served and try again.",
		reload: "Reload",
		starting: "Starting mock API…",
	},
} as const;
