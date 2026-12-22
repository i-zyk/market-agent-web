"use client";

import type { Category, Tag } from "@market-agent-web/api-client";
import { Button } from "@market-agent-web/ui/components/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@market-agent-web/ui/components/collapsible";
import { Input } from "@market-agent-web/ui/components/input";
import { Label } from "@market-agent-web/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@market-agent-web/ui/components/select";
import { Switch } from "@market-agent-web/ui/components/switch";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@market-agent-web/ui/components/toggle-group";
import { ChevronDown } from "lucide-react";
import type { ChangeEvent } from "react";
import { useId, useState, useSyncExternalStore } from "react";

import { messages } from "@/messages/en";

import type { useMarketFilters } from "./use-market-filters";

const DESKTOP_QUERY = "(min-width: 48rem)";
const allCategories = { label: messages.market.allCategories, value: null };

const subscribeToDesktop = (onChange: () => void) => {
	const mediaQuery = window.matchMedia(DESKTOP_QUERY);
	mediaQuery.addEventListener("change", onChange);
	return () => mediaQuery.removeEventListener("change", onChange);
};

const getDesktopSnapshot = () => window.matchMedia(DESKTOP_QUERY).matches;
const getServerDesktopSnapshot = () => false;

interface MarketFiltersProps {
	categories?: readonly Category[];
	controls: Pick<
		ReturnType<typeof useMarketFilters>,
		| "filters"
		| "searchText"
		| "setCategoryId"
		| "setKeyword"
		| "toggleFreeOnly"
		| "toggleTag"
	>;
}

const TagOption = ({
	tag,
	onToggle,
}: {
	tag: Tag;
	onToggle: (tag: Tag) => void;
}) => {
	const toggle = () => onToggle(tag);
	return (
		<ToggleGroupItem
			className="h-auto min-h-8 max-w-full break-all whitespace-normal"
			onPressedChange={toggle}
			value={tag.id}
		>
			{tag.name}
		</ToggleGroupItem>
	);
};

export const MarketFilters = ({ categories, controls }: MarketFiltersProps) => {
	const categoryLabelId = useId();
	const freeOnlyId = useId();
	const searchId = useId();
	const tagLabelId = useId();
	const [mobileOpen, setMobileOpen] = useState(false);
	const isDesktop = useSyncExternalStore(
		subscribeToDesktop,
		getDesktopSnapshot,
		getServerDesktopSnapshot
	);
	const {
		filters,
		searchText,
		setCategoryId,
		setKeyword,
		toggleFreeOnly,
		toggleTag,
	} = controls;
	const selectedCategory = categories?.find(
		({ id }) => id === filters.categoryId
	);
	const categoryOptions = [
		allCategories,
		...(categories ?? []).map(({ id, name }) => ({ label: name, value: id })),
	];
	const tags = selectedCategory?.tags;
	const updateSearch = (event: ChangeEvent<HTMLInputElement>) =>
		setKeyword(event.currentTarget.value);

	return (
		<Collapsible onOpenChange={setMobileOpen} open={isDesktop || mobileOpen}>
			<CollapsibleTrigger
				className="group w-full justify-between md:hidden"
				render={<Button variant="outline" />}
			>
				{messages.market.filters}
				<ChevronDown
					aria-hidden="true"
					className="group-data-panel-open:rotate-180"
				/>
			</CollapsibleTrigger>
			<CollapsibleContent className="mt-3 space-y-3 border p-4 md:mt-0">
				<div className="flex flex-col items-start gap-3 md:flex-row md:items-end">
					<div className="flex w-full min-w-0 flex-col gap-2 md:w-48">
						<p className="text-xs" id={categoryLabelId}>
							{messages.market.category}
						</p>
						<Select
							disabled={categories === undefined}
							items={categoryOptions}
							onValueChange={setCategoryId}
							value={selectedCategory?.id ?? null}
						>
							<SelectTrigger
								aria-labelledby={categoryLabelId}
								className="w-full"
							>
								<SelectValue className="min-w-0 overflow-hidden" />
							</SelectTrigger>
							<SelectContent>
								{categoryOptions.map(({ label, value }) => (
									<SelectItem key={value ?? ""} value={value}>
										{label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="w-full min-w-0 md:flex-1">
						<Label className="sr-only" htmlFor={searchId}>
							{messages.market.search}
						</Label>
						<Input
							className="text-base md:text-xs"
							id={searchId}
							onChange={updateSearch}
							placeholder={messages.market.search}
							type="search"
							value={searchText}
						/>
					</div>
					<div className="flex h-8 items-center gap-3">
						<Switch
							checked={filters.freeOnly}
							id={freeOnlyId}
							nativeButton
							onCheckedChange={toggleFreeOnly}
							render={<button type="button" />}
						/>
						<Label className="cursor-pointer" htmlFor={freeOnlyId}>
							{messages.market.freeOnly}
						</Label>
					</div>
				</div>
				{tags?.length ? (
					<div className="space-y-2">
						<p className="text-xs" id={tagLabelId}>
							{messages.market.tags}
						</p>
						<ToggleGroup
							aria-labelledby={tagLabelId}
							className="w-full flex-wrap gap-2"
							multiple
							value={filters.tagIds}
							variant="outline"
						>
							{tags.map((tag) => (
								<TagOption key={tag.id} onToggle={toggleTag} tag={tag} />
							))}
						</ToggleGroup>
					</div>
				) : null}
			</CollapsibleContent>
		</Collapsible>
	);
};
