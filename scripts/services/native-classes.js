/*!
 * SF2e Sightlines
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { ledgeWallColorWrapper } from '../cover/ledge/ledge-wall-color.js';
import { wrapMovementCostFunction, wrapWaypointLabelContext } from '../hooks/movement-cost.js';
import { createSenseSuppressionDetectionModesWrapper } from '../regions/sense-suppression-vision-integration.js';
import { trackTokenDeletion } from '../stores/token-deletion-guard.js';
import { wrapTokenCanHover, wrapTokenHoverIn } from './Detection/current-view-hard-hide.js';
import { createCanDetectVisibilityWrapper } from './Detection/detection-can-detect.js';
import { wrapCanvasVisibilityTest } from './Detection/detection-canvas-visibility.js';
import { wrapTokenRenderDetectionFilter } from './Detection/detection-filter-render.js';
import { testDetectionModeVisibility } from './Detection/detection-mode-visibility.js';
import {
  wrapPrimaryTokenMeshRender,
  wrapTokenControl,
  wrapTokenRefreshTooltip,
  wrapTokenRefreshVisibility,
} from './Detection/detection-token-refresh.js';
import {
  wrapTokenDocumentPrepareBaseData,
  wrapTokenVisionSource,
} from './Detection/detection-vision-sharing.js';
import { VISIBILITY_DETECTION_THRESHOLDS } from './Detection/detection-visibility-context.js';
import { wrapMultiLevelDragPreviewInitializeSources } from './Detection/multi-level-control-view.js';
import { wrapGmObserverVisionSourceAdd } from './GmObserverView/gm-observer-view.js';
import { wrapDoorControlDraw } from './Peek/partial-door-indicator.js';
import { peekVisionController } from './Peek/peek-bootstrap.js';
import { wrapDoorControlMouseOut, wrapDoorControlMouseOver } from './Peek/peek-door-control.js';
import {
  createPeekLightSourceDataWrapper,
  createPeekSourceInitializeWrapper,
  createPeekVisionPolygonConfigurationWrapper,
  createPeekVisionSourceDataWrapper,
} from './Peek/peek-vision-wrapper.js';
import { startDuringMoveSoundwaveOnDrag } from './during-move-soundwave.js';

// The least visible state each sense still detects. Modes not listed keep their own answer.
const CAN_DETECT_THRESHOLDS = {
  basicSight: VISIBILITY_DETECTION_THRESHOLDS.hidden,
  lightPerception: VISIBILITY_DETECTION_THRESHOLDS.hidden,
  hearing: VISIBILITY_DETECTION_THRESHOLDS.undetected,
  feelTremor: VISIBILITY_DETECTION_THRESHOLDS.undetected,
};

/**
 * Set the module's subclasses of the classes Foundry and the system draw and detect with.
 * Must run synchronously in `init`: Foundry reads these entries of CONFIG right after it.
 *
 * Plain subclasses rather than lib-wrapper: it would report conflicts between modules, but it is a module
 * the user has to install, and its exclusive override of a detection mode shuts out every other module.
 * Extending whatever class is already in CONFIG keeps the changes of a module that ran first.
 */
export function installNativeClasses() {
  installTokenClasses();
  installSourceClasses();
  installCanvasClasses();
  installDetectionModes();
  installMovementClasses();
}

function installTokenClasses() {
  const visionSourceData = createPeekVisionSourceDataWrapper(peekVisionController);
  const lightSourceData = createPeekLightSourceDataWrapper(peekVisionController);
  const prepareDetectionModes = createSenseSuppressionDetectionModesWrapper();

  CONFIG.Token.objectClass = class SightlinesToken extends CONFIG.Token.objectClass {
    _canHover(...args) {
      return wrapTokenCanHover.call(this, (...a) => super._canHover(...a), ...args);
    }

    _onHoverIn(...args) {
      return wrapTokenHoverIn.call(this, (...a) => super._onHoverIn(...a), ...args);
    }

    _isVisionSource(...args) {
      // The system alone decides for a controlled token, blinded or sharing vision included.
      if (this.controlled) return super._isVisionSource(...args);
      return wrapTokenVisionSource.call(this, (...a) => super._isVisionSource(...a), ...args);
    }

    _refreshVisibility(...args) {
      return wrapTokenRefreshVisibility.call(this, (...a) => super._refreshVisibility(...a), ...args);
    }

    // Core sizes the turn marker's mesh even while its image is loading or being drawn again, which
    // throws and drops the rest of the refresh. The marker asks for a new size once it is drawn.
    _refreshSize(...args) {
      const marker = this.turnMarker;
      if (!marker || (marker.mesh && !marker.mesh.destroyed)) return super._refreshSize(...args);
      this.turnMarker = null;
      try {
        return super._refreshSize(...args);
      } finally {
        this.turnMarker = marker;
      }
    }

    _refreshTooltip(...args) {
      return wrapTokenRefreshTooltip.call(this, (...a) => super._refreshTooltip(...a), ...args);
    }

    control(...args) {
      return wrapTokenControl.call(this, (...a) => super.control(...a), ...args);
    }

    _renderDetectionFilter(...args) {
      return wrapTokenRenderDetectionFilter.call(
        this,
        (...a) => super._renderDetectionFilter(...a),
        ...args,
      );
    }

    _onDragLeftMove(...args) {
      return startDuringMoveSoundwaveOnDrag.call(this, (...a) => super._onDragLeftMove(...a), ...args);
    }

    initializeSources(...args) {
      return wrapMultiLevelDragPreviewInitializeSources.call(
        this,
        (...a) => super.initializeSources(...a),
        ...args,
      );
    }

    _getVisionSourceData(...args) {
      return visionSourceData.call(this, (...a) => super._getVisionSourceData(...a), ...args);
    }

    _getLightSourceData(...args) {
      return lightSourceData.call(this, (...a) => super._getLightSourceData(...a), ...args);
    }
  };

  CONFIG.Token.documentClass = class SightlinesTokenDocument extends CONFIG.Token.documentClass {
    static deleteDocuments(...args) {
      return trackTokenDeletion.call(this, (...a) => super.deleteDocuments(...a), ...args);
    }

    prepareBaseData(...args) {
      return wrapTokenDocumentPrepareBaseData.call(
        this,
        (...a) => super.prepareBaseData(...a),
        ...args,
      );
    }

    _prepareDetectionModes(...args) {
      return prepareDetectionModes.call(this, (...a) => super._prepareDetectionModes(...a), ...args);
    }

    // The system gives a token its actor's senses in this phase, over what was prepared above, so
    // the limits have to be applied again.
    applyActiveEffects(phase) {
      if (phase !== 'initial') return super.applyActiveEffects(phase);
      return prepareDetectionModes.call(this, () => super.applyActiveEffects(phase));
    }
  };

  // The base class of a token's mesh is chosen by a hook, not by CONFIG. It runs for every token
  // drawn, so each base gets its subclass once.
  const meshClasses = new Map();
  Hooks.on('createTokenMesh', (_token, config) => {
    const base = config.meshClass;
    if (!meshClasses.has(base)) {
      meshClasses.set(
        base,
        class SightlinesTokenMesh extends base {
          _render(...args) {
            return wrapPrimaryTokenMeshRender.call(this, (...a) => super._render(...a), ...args);
          }
        },
      );
    }
    config.meshClass = meshClasses.get(base);
  });
}

function installSourceClasses() {
  const canvasConfig = CONFIG.Canvas;
  const initializeSource = createPeekSourceInitializeWrapper(peekVisionController);
  const polygonConfiguration = createPeekVisionPolygonConfigurationWrapper(peekVisionController);

  canvasConfig.visionSourceClass = class SightlinesVisionSource extends canvasConfig.visionSourceClass {
    add(...args) {
      return wrapGmObserverVisionSourceAdd.call(this, (...a) => super.add(...a), ...args);
    }

    initialize(...args) {
      return initializeSource.call(this, (...a) => super.initialize(...a), ...args);
    }

    _getPolygonConfiguration(...args) {
      return polygonConfiguration.call(this, (...a) => super._getPolygonConfiguration(...a), ...args);
    }
  };

  canvasConfig.lightSourceClass = class SightlinesLightSource extends canvasConfig.lightSourceClass {
    initialize(...args) {
      return initializeSource.call(this, (...a) => super.initialize(...a), ...args);
    }
  };

  canvasConfig.darknessSourceClass = class SightlinesDarknessSource extends (
    canvasConfig.darknessSourceClass
  ) {
    initialize(...args) {
      return initializeSource.call(this, (...a) => super.initialize(...a), ...args);
    }
  };
}

function installCanvasClasses() {
  const canvasConfig = CONFIG.Canvas;

  CONFIG.Wall.objectClass = class SightlinesWall extends CONFIG.Wall.objectClass {
    _getWallColor(...args) {
      return ledgeWallColorWrapper.call(this, (...a) => super._getWallColor(...a), ...args);
    }
  };

  canvasConfig.doorControlClass = class SightlinesDoorControl extends canvasConfig.doorControlClass {
    draw(...args) {
      return wrapDoorControlDraw.call(this, (...a) => super.draw(...a), ...args);
    }

    _onMouseOver(...args) {
      return wrapDoorControlMouseOver.call(this, (...a) => super._onMouseOver(...a), ...args);
    }

    _onMouseOut(...args) {
      return wrapDoorControlMouseOut.call(this, (...a) => super._onMouseOut(...a), ...args);
    }
  };

  const visibilityGroup = canvasConfig.groups.visibility;
  visibilityGroup.groupClass = class SightlinesCanvasVisibility extends visibilityGroup.groupClass {
    testVisibility(...args) {
      return wrapCanvasVisibilityTest.call(this, (...a) => super.testVisibility(...a), ...args);
    }
  };
}

// Detection modes are instances, so each is replaced by an instance of a subclass of its own class.
function installDetectionModes() {
  const modes = CONFIG.Canvas.detectionModes;
  for (const [id, mode] of Object.entries(modes)) {
    const threshold = CAN_DETECT_THRESHOLDS[id];
    const canDetect = threshold ? createCanDetectVisibilityWrapper(threshold) : null;
    modes[id] = new (class SightlinesDetectionMode extends mode.constructor {
      testVisibility(...args) {
        return testDetectionModeVisibility.call(this, ...args);
      }

      _canDetect(...args) {
        if (!canDetect) return super._canDetect(...args);
        return canDetect.call(this, (...a) => super._canDetect(...a), ...args);
      }
    })(mode.toObject());
  }
}

function installMovementClasses() {
  CONFIG.Token.rulerClass = class SightlinesTokenRuler extends CONFIG.Token.rulerClass {
    _getWaypointLabelContext(...args) {
      return wrapWaypointLabelContext.call(
        this,
        (...a) => super._getWaypointLabelContext(...a),
        ...args,
      );
    }
  };

  const movement = CONFIG.Token.movement;
  const SystemTerrainData = movement.TerrainData;
  movement.TerrainData = class SightlinesTerrainData extends SystemTerrainData {
    static getMovementCostFunction(...args) {
      // Not through `super`: the system's function reads a private static of its own class, which
      // throws when `this` is a subclass.
      return wrapMovementCostFunction(
        (...a) => SystemTerrainData.getMovementCostFunction(...a),
        ...args,
      );
    }
  };
}
