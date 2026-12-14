// Small, self-contained Sun/Earth geometry used by the lessons. A port of Astronomy.swift.
// Times are "sun-clock" hours: 12:00 is the moment the Sun is highest.

export const obliquityDegrees = 23.44;
export const daysPerYear = 365.25;
export const juneSolsticeDay = 172.0;
export const orbitCircumferenceKm = 940_000_000.0;
export const orbitalSpeedKmPerSecond = 29.78;

/** Sun's declination in radians for a day of the year (1...365). */
export function declination(dayOfYear) {
  const g = 2 * Math.PI / 365 * (dayOfYear - 1);
  return 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
}

/** Distance from the Sun in millions of km (closest in early January). */
export function sunDistanceMillionKm(dayOfYear) {
  const meanAnomaly = 2 * Math.PI * (dayOfYear - 3) / daysPerYear;
  return 149.6 * (1 - 0.0167 * Math.cos(meanAnomaly));
}

/**
 * Sunrise and sunset for a latitude (degrees) and day.
 * Returns { kind: 'normal' | 'midnightSun' | 'polarNight', sunrise, sunset, daylight } in hours.
 */
export function sunTimes(latitude, dayOfYear) {
  const phi = latitude * Math.PI / 180;
  const delta = declination(dayOfYear);
  // -0.833° accounts for the Sun's size and bending of light by the air.
  const cosH = (Math.cos(90.833 * Math.PI / 180) - Math.sin(phi) * Math.sin(delta)) / (Math.cos(phi) * Math.cos(delta));
  if (cosH <= -1) return { kind: 'midnightSun', sunrise: 0, sunset: 24, daylight: 24 };
  if (cosH >= 1) return { kind: 'polarNight', sunrise: 12, sunset: 12, daylight: 0 };
  const halfDay = Math.acos(cosH) * 12 / Math.PI;
  return { kind: 'normal', sunrise: 12 - halfDay, sunset: 12 + halfDay, daylight: 2 * halfDay };
}

/**
 * Sun's place in the sky. `hourAngle` is 0 at noon, negative in the morning (radians).
 * Returns { altitude, azimuth } in radians; azimuth is measured clockwise from north (east = 90°).
 */
export function sunPosition(latitude, declinationRadians, hourAngle) {
  const phi = latitude * Math.PI / 180;
  const sinAlt = Math.sin(phi) * Math.sin(declinationRadians) + Math.cos(phi) * Math.cos(declinationRadians) * Math.cos(hourAngle);
  const east = -Math.cos(declinationRadians) * Math.sin(hourAngle);
  const north = Math.sin(declinationRadians) * Math.cos(phi) - Math.cos(declinationRadians) * Math.sin(phi) * Math.cos(hourAngle);
  let azimuth = Math.atan2(east, north);
  if (azimuth < 0) azimuth += 2 * Math.PI;
  return { altitude: Math.asin(Math.max(-1, Math.min(1, sinAlt))), azimuth };
}

// ---- Formatting

const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
export const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** { month (0-based), day } for a day of the year. */
export function monthAndDay(dayOfYear) {
  let d = Math.floor(dayOfYear);
  d = ((d - 1) % 365 + 365) % 365 + 1;
  for (let i = 0; i < 12; i++) {
    if (d <= monthLengths[i]) return { month: i, day: d };
    d -= monthLengths[i];
  }
  return { month: 11, day: 31 };
}

/** Day of the year on which a month (0-based) starts. */
export function firstDayOfMonth(month) {
  return monthLengths.slice(0, month).reduce((a, b) => a + b, 0) + 1;
}

export function dateString(dayOfYear) {
  const { month, day } = monthAndDay(dayOfYear);
  return `${monthNames[month]} ${day}`;
}

export function clockString(hours) {
  let total = Math.round(hours * 60);
  total = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60), m = total % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function durationString(hours) {
  const total = Math.round(hours * 60);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

export function seasonName(dayOfYear, northern) {
  const d = dayOfYear;
  const index = d >= 80 && d < 172 ? 0 : d >= 172 && d < 266 ? 1 : d >= 266 && d < 355 ? 2 : 3;
  return (northern ? ['Spring', 'Summer', 'Autumn', 'Winter'] : ['Autumn', 'Winter', 'Spring', 'Summer'])[index];
}

export const CITIES = [
  { name: 'Singapore', latitude: 1.35, longitude: 103.8 },
  { name: 'New Delhi', latitude: 28.6, longitude: 77.2 },
  { name: 'New York', latitude: 40.7, longitude: -74.0 },
  { name: 'London', latitude: 51.5, longitude: -0.1 },
  { name: 'Tromsø', latitude: 69.65, longitude: 18.96 },
  { name: 'Sydney', latitude: -33.87, longitude: 151.2 },
  { name: 'Melbourne', latitude: -37.81, longitude: 144.96 },
];

export const latitudeLabel = city => `${Math.abs(city.latitude).toFixed(0)}°${city.latitude >= 0 ? 'N' : 'S'}`;
