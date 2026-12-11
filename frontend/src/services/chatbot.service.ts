import { post } from './api';

export interface ChatbotItemRef {
    id: string;
    itemName: string;
    itemType: string;
    itemStatus: string;
    reportRef: string;
}

export interface ChatbotReply {
    reply: string;
    suggestions: string[];
    items: ChatbotItemRef[];
}

export const chatbotService = {
    async send(message: string): Promise<ChatbotReply> {
        const response = await post<ChatbotReply>('/chatbot', { message });
        return response.data!;
    },
};
