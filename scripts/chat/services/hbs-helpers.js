/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { getOutcomeDisplay } from './data/outcome-display.js';
import { getVisibilityStateConfig } from './data/visibility-states.js';

// The chip that names a visibility or cover state: icon, label, and the state's colour as wash.
function renderStateChip(cfg) {
  const label = Handlebars.escapeExpression(cfg.label);
  return `<span class="sf-state pv-state-chip ${cfg.cssClass}"><i class="${cfg.icon} ${cfg.cssClass}" inert></i><span>${label}</span></span>`;
}

// Register Handlebars helpers once when this module is imported
try {
  // Render a visibility state as a chip with its icon and name
  // Usage: {{{visibilityIcon state}}}
  Handlebars.registerHelper('visibilityIcon', function (state) {
    const cfg = getVisibilityStateConfig(state);
    if (!cfg) return '';
    return new Handlebars.SafeString(renderStateChip(cfg));
  });

  // Same chip for a state whose config the context already holds (a cover level)
  // Usage: {{{stateChip config}}}
  Handlebars.registerHelper('stateChip', function (cfg) {
    if (!cfg?.icon) return '';
    return new Handlebars.SafeString(renderStateChip(cfg));
  });

  // Render the result of a roll as a chip with its icon and name
  // Usage: {{{outcomeChip outcomeClass outcomeLabel}}}
  Handlebars.registerHelper('outcomeChip', function (outcomeClass, label) {
    const { icon, chipClass } = getOutcomeDisplay(outcomeClass);
    const text = Handlebars.escapeExpression(label);
    return new Handlebars.SafeString(
      `<span class="sf-state ${chipClass}"><i class="${icon}" inert></i><span class="outcome-text">${text}</span></span>`,
    );
  });

  // Helper to check if two values are equal (for template conditionals)
  // Usage: {{#if (eq value1 value2)}}
  Handlebars.registerHelper('eq', function (a, b) {
    return a === b;
  });

  // Helper to check if value is greater than another
  // Usage: {{#if (gt value 0)}}
  Handlebars.registerHelper('gt', function (a, b) {
    return a > b;
  });

  // Helper to check if value is less than another
  // Usage: {{#if (lt value 0)}}
  Handlebars.registerHelper('lt', function (a, b) {
    return a < b;
  });

  // Helper to format position transition summary text
  // Usage: {{positionTransitionSummary transition}}
  Handlebars.registerHelper('positionTransitionSummary', function (transition) {
    if (!transition || !transition.hasChanged) {
      return 'No significant position change';
    }

    const parts = [];
    
    if (transition.avsVisibilityChanged) {
      parts.push(`Visibility: ${transition.avsTransition.from} → ${transition.avsTransition.to}`);
    }
    
    if (transition.coverStateChanged) {
      parts.push(`Cover: ${transition.coverTransition.from} → ${transition.coverTransition.to}`);
    }
    
    if (transition.stealthBonusChange !== 0) {
      const sign = transition.stealthBonusChange > 0 ? '+' : '';
      parts.push(`Stealth: ${sign}${transition.stealthBonusChange}`);
    }

    return parts.join(', ') || 'Position changed';
  });

  // Render sense icon with appropriate styling
  // Usage: {{{senseIcon senseName}}}
  Handlebars.registerHelper('senseIcon', function (sense) {
    if (!sense) return '';
    
    const iconMap = {
      'tremorsense': 'fa-solid fa-tower-broadcast',
      'lifesense': 'fa-solid fa-heartbeat',
      'scent': 'fa-solid fa-wind',
      'hearing': 'fa-solid fa-ear-listen',
      'greater-darkvision': 'fa-solid fa-moon',
      'greaterDarkvision': 'fa-solid fa-moon',
      'darkvision': 'fa-regular fa-moon',
      'low-light-vision': 'fa-solid fa-moon-over-sun',
      'lowLightVision': 'fa-solid fa-moon-over-sun',
      'see-invisibility': 'fa-solid fa-user-dashed',
      'light-perception': 'fa-solid fa-eye',
      'vision': 'fa-solid fa-eye',
      'echolocation': 'fa-solid fa-wave-pulse'
    };
    
    const icon = iconMap[sense] || 'fa-solid fa-eye';
    const senseName = sense.replace(/-/g, ' ').replace(/([A-Z])/g, ' $1').trim();
    const label = senseName.charAt(0).toUpperCase() + senseName.slice(1);
    
    const html = `<i class="${icon} sense-icon" role="img" aria-label="${label}" data-tooltip="${label}"></i>`;
    return new Handlebars.SafeString(html);
  });

} catch (_) {
  // In non-Foundry environments Handlebars may be unavailable; ignore
}
