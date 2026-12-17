import {
	formatDisplayUserInput,
	type ProviderAuthInfo,
} from "@cline/shared/browser";
import type { ChatMessage } from "@/lib/chat-schema";
import { formatRunError, HUB_INTERRUPTED_MESSAGE_KIND } from "@/lib/run-error";
import { t } from "@/lib/i18n";

export function formatChatMessageContent(
	role: ChatMessage["role"],
	content: string,
	providerId?: string,
	providerAuth?: ProviderAuthInfo,
	messageKind?: string,
	canPurchase = true,
): string {
	const trimmed = content.trim();
	if (role === "error" && messageKind === HUB_INTERRUPTED_MESSAGE_KIND)
		return t(trimmed);
	if (role === "error")
		return formatRunError(trimmed, providerId, providerAuth, canPurchase);
	return role === "user" ? formatDisplayUserInput(trimmed) : trimmed;
}
