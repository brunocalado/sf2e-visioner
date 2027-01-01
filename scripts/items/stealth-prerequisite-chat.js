/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID, TOOLKIT_ID } from '../constants.js';
import {
  applyStealthBypassEffect,
  getStealthPrerequisiteItemConfig,
} from './stealth-prerequisite-items.js';

const BUTTON_CLASS = 'sf2e-sightlines-stealth-bypass-btn';

function getOrigin(message) {
  return message?.flags?.[SYSTEM_ID]?.origin ?? null;
}

export function resolveMessageItem(message) {
  const origin = getOrigin(message);
  if (!origin) return null;
  try {
    return fromUuidSync(origin.uuid) ?? fromUuidSync(origin.sourceId) ?? null;
  } catch {
    return null;
  }
}

function isItemCard(message) {
  return String(message?.content ?? '').includes('item-card');
}

function getSpeakerActor(message) {
  const speaker = message?.speaker ?? {};
  const token = speaker.token ? canvas?.tokens?.get(speaker.token) : null;
  return token?.actor ?? game.actors?.get(speaker.actor) ?? null;
}

function shouldShowButton(message) {
  if (!isItemCard(message)) return null;
  const item = resolveMessageItem(message);
  const config = getStealthPrerequisiteItemConfig(item);
  return config ? { item, config } : null;
}

function createPanel(button) {
  const panel = document.createElement('div');
  panel.className = `sf2e-sightlines-automation-panel ${MODULE_ID} ${TOOLKIT_ID} hide-panel`;
  const actions = document.createElement('div');
  actions.className = 'automation-actions';
  actions.appendChild(button);
  panel.appendChild(actions);
  return panel;
}

function createButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `sightlines-btn sightlines-btn-stealth-item ${BUTTON_CLASS}`;
  button.dataset.tooltip = game.i18n.localize('SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.BUTTON_TOOLTIP');
  button.innerHTML = `<i class="fas fa-user-secret"></i> ${game.i18n.localize(
    'SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.BUTTON',
  )}`;
  return button;
}

export async function onStealthBypassButtonClick(message, item, config) {
  // These abilities only ever hide whoever uses them, whatever is targeted.
  const actor = getSpeakerActor(message);
  if (!actor?.isOwner) {
    ui.notifications?.warn(game.i18n.localize('SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.NO_PERMISSION'));
    return;
  }
  await applyStealthBypassEffect(actor, config, item);
  ui.notifications?.info(
    game.i18n.format('SF2E_SIGHTLINES.STEALTH_PREREQ_ITEMS.APPLIED', {
      item: item?.name ?? config.slug,
      actor: actor.name,
    }),
  );
}

export function injectStealthBypassButton(message, element) {
  try {
    const match = shouldShowButton(message);
    if (!match || !element || element.querySelector(`.${BUTTON_CLASS}`)) return;
    const button = createButton();
    button.addEventListener('click', () => onStealthBypassButtonClick(message, match.item, match.config));
    (element.querySelector('.message-content') ?? element).appendChild(createPanel(button));
  } catch (error) {
    console.warn('SF2e Sightlines | Failed to add stealth prerequisite item button:', error);
  }
}

let hooksRegistered = false;

export function registerStealthPrerequisiteItemHooks() {
  if (hooksRegistered) return;
  hooksRegistered = true;
  Hooks.on('renderChatMessageHTML', (message, element) => injectStealthBypassButton(message, element));
}
