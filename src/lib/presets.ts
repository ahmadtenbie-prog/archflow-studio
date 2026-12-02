export interface ArchitecturalPreset {
  id: string;
  tag: string;
  prompt: string;
}

export const ARCHITECTURAL_PRESETS: ArchitecturalPreset[] = [
  {
    id: 'daylight-interior',
    tag: 'Daylight Interior',
    prompt:
      'Sunlit double-height minimalist living space with warm travertine stone walls, pale oak joinery, floor-to-ceiling black steel glazing, soft morning sunbeams casting crisp architectural shadows, bespoke linen seating, Architectural Digest photography, 35mm lens.',
  },
  {
    id: 'modern-facade',
    tag: 'Modern Facade',
    prompt:
      'Cantilevered board-formed concrete and warm cedar timber villa exterior at golden hour, infinity pool reflecting warm interior glow, desert-modern landscaping with ornamental grasses, V-Ray photorealistic render, 24mm tilt-shift.',
  },
  {
    id: 'warm-evening',
    tag: 'Warm Evening Lighting',
    prompt:
      'Twilight architectural exterior of a contemporary glass and limestone pavilion, warm 2700K recessed soffit lighting, glowing courtyard hearth, deep cobalt dusk sky, crisp reflections on wet stone terrace, architectural visualization.',
  },
  {
    id: 'sketch-to-render',
    tag: 'Sketch to Render',
    prompt:
      'Transform architectural massing sketch into a photorealistic concrete and glass cultural pavilion, natural overcast diffused daylight, subtle human scale figures, olive courtyard trees, competition-grade architectural render.',
  },
];
