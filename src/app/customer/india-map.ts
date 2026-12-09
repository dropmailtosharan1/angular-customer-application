export function mapPosition(location: { latitude: number; longitude: number }): { x: number; y: number } | null {
  if (location.longitude < 67.5 || location.longitude > 97.5
    || location.latitude < 6.5 || location.latitude > 35.5) {
    return null;
  }
  return {
    x: 10 + (location.longitude - 67.5) / 30 * 600,
    y: 10 + (35.5 - location.latitude) / 29 * 600
  };
}
 