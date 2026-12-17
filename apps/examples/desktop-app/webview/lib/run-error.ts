import { isClineNotSubscribedMessage } from "@cline/llms/browser";
import {
	CLINE_CREDIT_PURCHASES_ENDED,
	CLINE_PASS_CLOSED,
	type ProviderAuthInfo,
} from "@cline/shared/browser";
import {
	isCredentialFailure,
	resolveCredentialFailureHint,
} from "@/hooks/chat-session/helpers";
import {
	CLINE_PROVIDER_REMOVED_GUIDANCE,
	isClineManagedProvider,
} from "@/lib/cline-provider-stage";
import { getLocale, t } from "@/lib/i18n";

/** Error-role notice that is not a failure and is shown verbatim. */
export const HUB_INTERRUPTED_MESSAGE_KIND = "hub_interrupted";

export const CLINE_PASS_SUBSCRIBERS_ONLY_MESSAGE = `${CLINE_PASS_CLOSED} Choose another provider to continue.`;
export const CLINE_CREDIT_PURCHASES_ENDED_HINT = `${CLINE_CREDIT_PURCHASES_ENDED} Choose another provider to continue.`;

/** Errors only another provider fixes; the transcript adds an Open settings button. */
export function needsAnotherProvider(text: string): boolean {
	return (
		text.endsWith(CLINE_PROVIDER_REMOVED_GUIDANCE) ||
		text === CLINE_PASS_SUBSCRIBERS_ONLY_MESSAGE ||
		text.endsWith(CLINE_CREDIT_PURCHASES_ENDED_HINT)
	);
}

/** Swaps the SDK ClinePass error, which links to the subscribe page, once purchases stop. */
export function withoutClinePassOffer(text: string, canPurchase: boolean) {
	return !canPurchase && isClineNotSubscribedMessage(text)
		? CLINE_PASS_SUBSCRIBERS_ONLY_MESSAGE
		: text;
}

/** The same presentation for live failures and restored transcript errors. */
export function formatRunError(
	detail: string,
	providerId = "",
	providerAuth?: ProviderAuthInfo,
	canPurchase = true,
): string {
	// Guidance, not a failure: no "The run failed" prefix.
	const guidanceAt = detail.indexOf(CLINE_PROVIDER_REMOVED_GUIDANCE);
	if (guidanceAt >= 0) {
		// Drop prefixes such as "The run failed: ". The title (built-in or the
		// PostHog payload) leads the rest.
		// Keep this English: the transcript matches on the English guidance
		// suffix, then translates it for display.
		return detail
			.slice(0, guidanceAt + CLINE_PROVIDER_REMOVED_GUIDANCE.length)
			.replace(/^(?:[\w ]+: )+/, "");
	}
	if (withoutClinePassOffer(detail, canPurchase) !== detail) {
		// Keep English so needsAnotherProvider still recognizes it.
		return CLINE_PASS_SUBSCRIBERS_ONLY_MESSAGE;
	}
	const description = detail.trim();
	const guidance = resolveCredentialFailureHint(providerId, providerAuth);
	const looksCredentialRelated =
		!description || isCredentialFailure(description);
	// The Cline API's 402 says `insufficient_credits` / "Not enough credits available".
	const outOfCredits =
		!canPurchase &&
		isClineManagedProvider(providerId) &&
		/insufficient_credits|not enough credits/i.test(description) &&
		!description.includes(CLINE_CREDIT_PURCHASES_ENDED_HINT);
	const runFailedPrefix = t("The run failed:");
	const alreadyHasPrefix =
		description.startsWith("The run failed") ||
		description.startsWith("运行失败") ||
		(Boolean(runFailedPrefix) &&
			description.startsWith(runFailedPrefix.trim()));
	const translatedDescription = t(description);
	const failure = description
		? alreadyHasPrefix
			? description
			: `${runFailedPrefix} ${translatedDescription}`
		: t("The run failed before a response was produced.");
	return [
		// End the API's sentence before the hint that follows it.
		outOfCredits && !/[.!?]$/.test(failure) ? `${failure}.` : failure,
		looksCredentialRelated &&
		!translatedDescription.includes(guidance) &&
		!description.includes(guidance)
			? t(guidance)
			: "",
		outOfCredits ? t(CLINE_CREDIT_PURCHASES_ENDED_HINT) : "",
	]
		.filter(Boolean)
		.join(" ");
}

const MONTHS: Record<string, number> = {
	January: 1,
	February: 2,
	March: 3,
	April: 4,
	May: 5,
	June: 6,
	July: 7,
	August: 8,
	September: 9,
	October: 10,
	November: 11,
	December: 12,
};

function localizeNoticeDate(date: string): string {
	if (getLocale() !== "zh-CN") return date;
	const match = date.match(
		/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})$/,
	);
	if (!match) return date;
	return `${match[3]}年${MONTHS[match[1]]}月${Number(match[2])}日`;
}

/**
 * Translates the built-in Cline credits / ClinePass stage messages for display.
 * Call this only after matching on the English text. Custom PostHog copy and
 * unknown messages are returned unchanged unless the dictionary has them.
 */
export function translateClineProviderStageText(text: string): string {
	const exact = t(text);
	if (exact !== text) return exact;

	const title = text.match(/^Cline credits and ClinePass (end|ended) on (.+)$/);
	if (title) {
		return t(
			title[1] === "ended"
				? "Cline credits and ClinePass ended on {date}"
				: "Cline credits and ClinePass end on {date}",
			{ date: localizeNoticeDate(title[2]) },
		);
	}

	if (text.endsWith(`. ${CLINE_PROVIDER_REMOVED_GUIDANCE}`)) {
		const head = text.slice(
			0,
			text.length - CLINE_PROVIDER_REMOVED_GUIDANCE.length - 2,
		);
		return `${translateClineProviderStageText(head)}。${t(CLINE_PROVIDER_REMOVED_GUIDANCE)}`;
	}

	const removedNotice = text.match(
		/^Choose another provider or a local model to continue\. Your (conversations|tasks) and settings are not affected\. Thank you for building with us\.$/,
	);
	if (removedNotice) {
		return t(
			removedNotice[1] === "tasks"
				? "Choose another provider or a local model to continue. Your tasks and settings are not affected. Thank you for building with us."
				: "Choose another provider or a local model to continue. Your conversations and settings are not affected. Thank you for building with us.",
		);
	}

	const warning = text.match(
		/^Thank you for supporting Cline over the years\. The Cline team is onto a new journey; read full announcement and timeline here: (\S+)\n\nYou can keep using your Cline account until (.+)\. To continue afterward, choose another provider\. Your local (conversations and projects|tasks) will stay available\.$/,
	);
	if (warning) {
		return t(
			warning[3] === "tasks"
				? "Thank you for supporting Cline over the years. The Cline team is onto a new journey; read full announcement and timeline here: {url}\n\nYou can keep using your Cline account until {date}. To continue afterward, choose another provider. Your local tasks will stay available."
				: "Thank you for supporting Cline over the years. The Cline team is onto a new journey; read full announcement and timeline here: {url}\n\nYou can keep using your Cline account until {date}. To continue afterward, choose another provider. Your local conversations and projects will stay available.",
			{ url: warning[1], date: localizeNoticeDate(warning[2]) },
		);
	}
	return text;
}

/** Translates a local-model action error when it is one we wrote. */
export function translateLocalModelError(message: string): string {
	const exact = t(message);
	if (exact !== message) return exact;
	const memory = message.match(
		/^Not enough memory to load (.+)\. Unload another model or pick a smaller context length, then try again\.$/,
	);
	if (memory) {
		return t(
			"Not enough memory to load {model}. Unload another model or pick a smaller context length, then try again.",
			{ model: memory[1] },
		);
	}
	return message;
}
