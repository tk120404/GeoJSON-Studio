/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Encodes a list of [lng, lat] coordinate pairs into a Google polyline string.
 * Uses 5-decimal precision (multiplied by 1e5).
 */
export function encodePolyline(coordinates: number[][]): string {
  let result = '';
  let prevLat = 0;
  let prevLng = 0;

  for (const coord of coordinates) {
    const lng = coord[0];
    const lat = coord[1];

    const latVal = Math.round(lat * 1e5);
    const lngVal = Math.round(lng * 1e5);

    const deltaLat = latVal - prevLat;
    const deltaLng = lngVal - prevLng;

    prevLat = latVal;
    prevLng = lngVal;

    result += encodeSignedNumber(deltaLat) + encodeSignedNumber(deltaLng);
  }

  return result;
}

/**
 * Decodes a Google encoded polyline string into a list of [lng, lat] coordinate pairs.
 */
export function decodePolyline(encoded: string): number[][] {
  const points: number[][] = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const deltaLat = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lat += deltaLat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const deltaLng = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lng += deltaLng;

    points.push([lng * 1e-5, lat * 1e-5]);
  }

  return points;
}

function encodeSignedNumber(num: number): string {
  let sgnNum = num << 1;
  if (num < 0) {
    sgnNum = ~sgnNum;
  }
  return encodeUnsignedNumber(sgnNum);
}

function encodeUnsignedNumber(num: number): string {
  let result = '';
  let value = num;
  while (value >= 0x20) {
    result += String.fromCharCode(((value & 0x1f) | 0x20) + 63);
    value >>= 5;
  }
  result += String.fromCharCode(value + 63);
  return result;
}
