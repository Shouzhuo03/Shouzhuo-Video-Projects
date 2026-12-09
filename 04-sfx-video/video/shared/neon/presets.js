export const NEON_COLOR_PRESETS = {
    geminiOrange: {
        id: 'geminiOrange',
        coreHotColor: [1.0, 0.30, 0.012],
        coreColor: [1.0, 0.10, 0.001],
        glassRimColor: [1.0, 0.22, 0.006],
        spillColor: [1.0, 0.10, 0.001],
        specTint: [1.0, 0.88, 0.68],
        unlitTint: [0.14, 0.12, 0.11],
        spillGamma: [1.12, 1.32, 1.55],
        coreIntensity: 11.4,
    },
    deepseekBlue: {
        id: 'deepseekBlue',
        coreHotColor: [0.06, 0.22, 1.0],
        coreColor: [0.006, 0.088, 1.0],
        glassRimColor: [0.025, 0.22, 1.0],
        spillColor: [0.006, 0.08, 1.0],
        specTint: [0.74, 0.88, 1.0],
        unlitTint: [0.09, 0.13, 0.22],
        spillGamma: [1.55, 1.30, 1.06],
        coreIntensity: 11.6,
    },
};
export const DEFAULT_OPTICAL_SETTINGS = {
    exposure: 1.06,
    bloomIntensity: 0.78,
    bloomThreshold: 1.12,
    bloomRadius: 0.62,
    backdropSpill: 0.88,
    vignette: 0.64,
    glassReflectivity: 1.22,
    coreBrightness: 1.0,
    filmGrain: 0.012,
    transparentBackground: false,
};
export function resolveColorPreset(input) {
    if (!input)
        return NEON_COLOR_PRESETS.geminiOrange;
    if (typeof input === 'string') {
        return NEON_COLOR_PRESETS[input] ?? NEON_COLOR_PRESETS.geminiOrange;
    }
    return {
        ...NEON_COLOR_PRESETS.geminiOrange,
        ...input,
    };
}
