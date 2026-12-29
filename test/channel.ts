import {afterEach} from 'vitest';

import {CHANNEL_NAME, type Message} from '../src/messages';

/** Stands in for another tab: it keeps the messages that a view sends, and can send some itself. */
export class OtherTab {
    constructor() {
        this.channel.onmessage = (event: MessageEvent<Message>) => {
            this.messages.push(event.data);
        };
        openTabs.push(this);
    }

    readonly messages: Message[] = [];

    close(): void {
        this.channel.close();
    }

    send(message: Message): void {
        this.channel.postMessage(message);
    }

    private readonly channel = new BroadcastChannel(CHANNEL_NAME);
}

const openTabs: OtherTab[] = [];

afterEach(() => {
    for (const tab of openTabs.splice(0)) {
        tab.close();
    }
});
