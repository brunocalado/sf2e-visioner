/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Layout of what Sightlines adds to a chat message. The message is the system's, so its buttons keep
 * the look the system gives every chat button, and the text keeps the message's own colour.
 */

/**
 * Initialize and inject CSS styles for chat automation
 */
export function injectChatAutomationStyles() {
    // Re-enable CSS injection for chat automation styles
    const css = getChatAutomationCSS();

    // Check if styles are already injected
    if (document.getElementById('sf2e-sightlines-chat-styles')) {
        return;
    }

    // Create and inject style element
    const style = document.createElement('style');
    style.id = 'sf2e-sightlines-chat-styles';
    style.textContent = css;
    document.head.appendChild(style);
}

/**
 * Get the complete CSS for chat automation
 * @returns {string} Complete CSS string
 */
function getChatAutomationCSS() {
    return `
        .sf2e-sightlines-automation-panel {
            margin: 8px 0 4px;
            padding: 8px;
            border: 1px solid color-mix(in srgb, currentColor 40%, transparent);
            border-radius: var(--radius-sm);
        }

        .sf2e-sightlines-automation-panel .automation-actions {
            display: flex;
            gap: 4px;
        }

        /* Core gives a chat button one line's height; these labels may need two */
        .sf2e-sightlines-automation-panel .sightlines-btn {
            flex: 1 1 0;
            height: auto;
            min-height: var(--input-height);
        }

        .sf2e-sightlines-automation-panel .sightlines-row-with-chip {
            flex: 1;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 4px 8px;
        }

        /* The label of a Sneak in progress is a sentence: the distance goes under it */
        .sf2e-sightlines-automation-panel .sightlines-row-with-chip.is-started {
            flex-direction: column;
            align-items: stretch;
        }

        .sneak-max-distance-chip {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 12px;
        }

        /* What the module did to this roll's cover, beside the DC. Only a GM gets it. */
        .pv-roll-note {
            display: inline-flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 4px;
            margin-left: 4px;
            vertical-align: middle;
            font-size: 12px;
            cursor: help;
        }

        /* The state's wash is see-through, and the message behind it is light */
        .pv-roll-note .pv-state-chip {
            height: 22px;
            padding: 0 8px 0 7px;
            background: linear-gradient(var(--pv-state-wash), var(--pv-state-wash)), var(--bg-card);
            font-size: 12px;
        }
    `;
}
